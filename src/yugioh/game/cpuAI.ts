// cpuAI.ts — decision making for the offline CPU opponent.
// Pure heuristics over the DuelEngine state: what to activate, what to
// summon, which attack to declare, and when to flip a trap.
// No network, no server — just rule-based choices.

import type { CardDef, MonsterPosition } from "./boardModel";
import type { DuelEngine } from "./duelEngine";
import { effectiveAtk, effectiveDef, isMonster, tributesRequired } from "./tcgCoreRules";

const ME: 0 | 1 = 1; // the CPU
const OPP: 0 | 1 = 0;

function tryActivate(engine: DuelEngine, id: string): void {
  const hand = engine.state.players[ME].hand;
  const i = hand.findIndex((c) => c.id === id);
  if (i >= 0) engine.activateFromHand(ME, i);
}

function hasDeckTarget(engine: DuelEngine, id: string): boolean {
  if (id === "reinforcement-of-the-army") {
    return engine.state.players[ME].deck.some(
      (c) => isMonster(c) && (c.level ?? 0) <= 4 && (c.race ?? "") === "Warrior"
    );
  }
  return false;
}

function myAtk(engine: DuelEngine, m: CardDef): number {
  return effectiveAtk(m, engine.state.players[ME].fieldSpell?.card ?? null);
}

function oppAtk(engine: DuelEngine, m: CardDef): number {
  return effectiveAtk(m, engine.state.players[OPP].fieldSpell?.card ?? null);
}

function oppDef(engine: DuelEngine, m: CardDef): number {
  return effectiveDef(m, engine.state.players[OPP].fieldSpell?.card ?? null);
}

function liveMonsters(engine: DuelEngine, who: 0 | 1) {
  return engine.state.players[who].monsters.filter(
    (m): m is NonNullable<typeof m> => m !== null
  );
}

/**
 * Play the CPU's Main Phase: activate spells, set traps, then make its
 * one Normal Summon/Set (the summon is last so its response window opens
 * only after everything else resolved).
 */
export function cpuPlayMainPhase(engine: DuelEngine): void {
  const s = engine.state;
  if (s.winner !== null) return;
  if (s.currentPlayer !== ME) return;

  const mine = s.players[ME];

  // 1. Draw spells first (more cards → more options).
  tryActivate(engine, "pot-of-greed");
  tryActivate(engine, "graceful-charity");

  // 2. Field spells (activate immediately when placed).
  for (const id of ["forest", "mountain"]) {
    const i = mine.hand.findIndex((c) => c.id === id);
    if (i >= 0 && !engine.setSpellTrap(ME, i)) break;
  }

  // 3. Board removal / steals.
  const oppMons = liveMonsters(engine, OPP);
  const myMons = liveMonsters(engine, ME);
  if (oppMons.length >= 2) tryActivate(engine, "raigeki");
  if (oppMons.length >= 2 || (oppMons.length >= 1 && myMons.length === 0)) {
    tryActivate(engine, "dark-hole");
  }

  const zoneFree = myMons.length < 5;
  if (zoneFree) {
    const gyBest = [...mine.graveyard, ...s.players[OPP].graveyard]
      .filter((c) => isMonster(c))
      .reduce((best, c) => Math.max(best, c.atk ?? 0), 0);
    if (gyBest >= 1500) tryActivate(engine, "monster-reborn");
  }

  const oppStrongest = oppMons.reduce(
    (best, m) => Math.max(best, oppAtk(engine, m.card)),
    0
  );
  const myStrongest = myMons.reduce(
    (best, m) => Math.max(best, myAtk(engine, m.card)),
    0
  );

  if (zoneFree && oppStrongest >= 1800) {
    tryActivate(engine, "change-of-heart");
  }
  if (oppMons.length >= 2 && s.swordsTurns[OPP] === 0) {
    tryActivate(engine, "swords-of-revealing-light");
  }
  if (oppMons.length >= 0 && oppMons.length > 0 && oppStrongest >= myStrongest) {
    tryActivate(engine, "book-of-moon");
  }
  if (hasDeckTarget(engine, "reinforcement-of-the-army")) {
    tryActivate(engine, "reinforcement-of-the-army");
  }
  const oppBackrow = s.players[OPP].spells.some((sp) => sp !== null);
  if (oppBackrow) tryActivate(engine, "mystical-space-typhoon");
  if (myMons.length <= 1) tryActivate(engine, "scapegoat");

  // 4. Polymerization: two Warriors (hand or face-up field) + Fusion in ED.
  const warriors = [
    ...mine.hand.filter((c) => isMonster(c) && c.race === "Warrior"),
    ...myMons.filter((m) => !m.faceDown && m.card.race === "Warrior").map((m) => m.card),
  ];
  const hasFusion = mine.extraDeck.some((c) => c.id === "flame-swordsman");
  const fieldWarriors = myMons.filter(
    (m) => !m.faceDown && m.card.race === "Warrior"
  ).length;
  if (warriors.length >= 2 && hasFusion && (zoneFree || fieldWarriors >= 1)) {
    tryActivate(engine, "polymerization");
  }

  // 5. Set every trap in hand (back row first).
  let guard = 0;
  while (guard++ < 10) {
    const i = mine.hand.findIndex((c) => c.type === "Trap");
    if (i < 0) break;
    if (!engine.setSpellTrap(ME, i)) break;
  }

  // 6. The one Normal Summon/Set — strongest monster first (last action,
  //    because it opens the human player's trap response window).
  const handMons = mine.hand
    .map((c, i) => ({ c, i }))
    .filter((x) => isMonster(x.c))
    .sort((a, b) => myAtk(engine, b.c) - myAtk(engine, a.c));

  for (const { c, i } of handMons) {
    const need = tributesRequired(c.level);
    const own = mine.monsters.filter((m) => m !== null).length;
    if (own < need) continue;
    const mode: "summon" | "set" = (c.atk ?? 0) >= 1000 ? "summon" : "set";
    if (engine.summon(ME, i, mode)) break;
  }
}

export interface CpuAttack {
  zone: number; // attacker monster zone
  target: number; // defender monster zone, -1 = direct attack
}

/**
 * Pick the CPU's next attack: strongest monster first, preferring safe
 * destructions (no recoil), then even trades vs. big threats, then
 * direct attacks when the path is clear. Returns null to end the Battle
 * Phase.
 */
export function cpuPickAttack(engine: DuelEngine): CpuAttack | null {
  const s = engine.state;
  const attackers = engine
    .eligibleAttackers(ME)
    .sort(
      (a, b) =>
        myAtk(engine, s.players[ME].monsters[a]!.card) -
        myAtk(engine, s.players[ME].monsters[b]!.card)
    );

  for (const z of attackers) {
    const atk = myAtk(engine, s.players[ME].monsters[z]!.card);
    if (atk <= 0) continue;

    const targets: number[] = [];
    s.players[OPP].monsters.forEach((m, i) => {
      if (m) targets.push(i);
    });

    if (targets.length === 0) return { zone: z, target: -1 };

    let bestSafe = -1;
    let bestSafeVal = -1;
    let bestTrade = -1;
    let bestTradeAtk = -1;

    for (const t of targets) {
      const tm = s.players[OPP].monsters[t]!;
      const faceUpAtk = !tm.faceDown && tm.position === "ATK";
      const value = faceUpAtk
        ? oppAtk(engine, tm.card)
        : oppDef(engine, tm.card);

      if (atk > value) {
        // Safe win: destroys without taking damage.
        if (value > bestSafeVal) {
          bestSafeVal = value;
          bestSafe = t;
        }
      } else if (
        faceUpAtk &&
        atk >= oppAtk(engine, tm.card) &&
        oppAtk(engine, tm.card) >= 1500
      ) {
        // Even trade vs. a threatening monster.
        if (oppAtk(engine, tm.card) > bestTradeAtk) {
          bestTradeAtk = oppAtk(engine, tm.card);
          bestTrade = t;
        }
      }
    }

    if (bestSafe >= 0) return { zone: z, target: bestSafe };
    if (bestTrade >= 0) return { zone: z, target: bestTrade };
    // This monster has no profitable attack — try the next one.
  }

  return null;
}

interface Scored {
  zone: number;
  score: number;
}

/**
 * Decide whether the responding player should flip a trap in the open
 * response window. Returns the back-row zone to activate, or null to
 * pass. Scores effects by LP saved/dealt; traps below the threshold
 * are held back.
 */
export function cpuPickResponse(
  engine: DuelEngine,
  responder: 0 | 1
): number | null {
  const opts = engine.availableResponses(responder);
  if (opts.length === 0) return null;

  const s = engine.state;
  const scored: Scored[] = [];

  if (s.responseWindow === "attack") {
    const pa = s.pendingAttack;
    if (!pa || pa.attacker === responder) return null;
    const ap = s.players[pa.attacker];
    const am = ap.monsters[pa.attackerZone];
    if (!am) return null;
    const atk = effectiveAtk(am.card, ap.fieldSpell?.card ?? null);
    const atkCount = ap.monsters.filter(
      (m) => m !== null && m.position === "ATK" && !m.faceDown
    ).length;

    for (const o of opts) {
      let score = 0;
      switch (o.card.id) {
        case "mirror-force":
          score =
            atkCount >= 2 ? 2500 : atkCount === 1 && atk >= 1000 ? 1600 : 0;
          break;
        case "sakuretsu-armor":
          score = atk >= 1200 ? atk : 0;
          break;
        case "magic-cylinder":
          score =
            ap.lifePoints <= atk
              ? 5000 // it would be lethal — always reflect
              : atk >= 1500
                ? atk + 100
                : 0;
          break;
        case "dimensional-prison":
          // Banish: avoids graveyard floats (Sangan etc.) — preferred.
          score = atk >= 1500 ? atk + 150 : 0;
          break;
      }
      if (score > 0) scored.push({ zone: o.zone, score });
    }
  } else if (s.responseWindow === "summon") {
    const ps = s.pendingSummon;
    if (!ps || ps.controller === responder) return null;
    const sm = s.players[ps.controller].monsters[ps.zone];
    const atk = sm ? sm.card.atk ?? 0 : 0;
    const me = s.players[responder];
    const oppIndex: 0 | 1 = responder === 0 ? 1 : 0;
    const opp = s.players[oppIndex];

    for (const o of opts) {
      let score = 0;
      switch (o.card.id) {
        case "trap-hole":
          score = atk; // eligible only at >= 1000
          break;
        case "bottomless-trap-hole":
          score = atk + 200; // banish is better than destroy
          break;
        case "torrential-tribute": {
          const ownSum = me.monsters.reduce(
            (n, m) => n + (m ? effectiveAtk(m.card, me.fieldSpell?.card ?? null) : 0),
            0
          );
          const oppSum = opp.monsters.reduce(
            (n, m) => n + (m ? effectiveAtk(m.card, opp.fieldSpell?.card ?? null) : 0),
            0
          );
          score = oppSum - ownSum >= 1200 ? oppSum - ownSum : 0;
          break;
        }
        case "solemn-judgment":
          score = atk >= 2500 && me.lifePoints > 4000 ? 4000 : 0;
          break;
      }
      if (score > 0) scored.push({ zone: o.zone, score });
    }
  }

  if (scored.length === 0) return null;
  scored.sort((a, b) => b.score - a.score);
  return scored[0].score >= 1000 ? scored[0].zone : null;
}

/** Which battle position the UI should offer next for a monster. */
export function nextPosition(m: {
  faceDown: boolean;
  position: MonsterPosition;
}): MonsterPosition {
  if (m.faceDown) return "ATK"; // Flip Summon
  return m.position === "ATK" ? "DEF" : "ATK";
}
