// duelEngine.ts — the heart of the offline duel.
// Implements the lifecycle and legal actions of a Yu-Gi-Oh! duel using only
// the pure board model and tcgCoreRules. All state lives in memory and is
// persisted to localStorage; there is NO server, NO database, NO fetch.

import {
  createDuelState,
  type CardDef,
  type DuelState,
  type FieldMonster,
  type FieldSpell,
  type MonsterPosition,
  type PlayerState,
} from "./boardModel";
import {
  STARTING_HAND,
  canSummonToField,
  computeBattleDamage,
  createRng,
  freeSpellZones,
  isMonster,
  shuffle,
} from "./tcgCoreRules";

const SAVE_KEY = "yugioh-duel-save-v1";

export interface NewDuelOptions {
  playerName: string;
  opponentName: string;
  playerDeck: CardDef[];
  opponentDeck: CardDef[];
  seed?: number;
}

export class DuelEngine {
  state: DuelState;
  private rng: () => number;

  constructor() {
    this.state = createDuelState("Player", "CPU");
    this.rng = createRng(Date.now() & 0xffffffff);
  }

  /** Build a fresh duel from two decks and draw opening hands. */
  newDuel(opts: NewDuelOptions): DuelState {
    const seed = opts.seed ?? (Date.now() & 0xffffffff);
    this.rng = createRng(seed);

    const p1Deck = shuffle(opts.playerDeck, this.rng);
    const p2Deck = shuffle(opts.opponentDeck, this.rng);

    this.state = createDuelState(opts.playerName, opts.opponentName);
    this.state.players[0].deck = p1Deck;
    this.state.players[1].deck = p2Deck;

    this.draw(0, STARTING_HAND);
    this.draw(1, STARTING_HAND);

    this.state.log.unshift(
      `${opts.playerName} vs ${opts.opponentName} — duel begins!`
    );
    this.save();
    return this.state;
  }

  private player(i: 0 | 1): PlayerState {
    return this.state.players[i];
  }

  private other(i: 0 | 1): 0 | 1 {
    return i === 0 ? 1 : 0;
  }

  /** Move the top card of `player`'s deck to hand. Returns the drawn card or null. */
  draw(player: 0 | 1, count = 1): CardDef | null {
    let drawn: CardDef | null = null;
    for (let n = 0; n < count; n++) {
      const p = this.player(player);
      if (p.deck.length === 0) {
        // Deck-out: lose the duel.
        this.state.log.unshift(`${p.name} drew from an empty deck and loses!`);
        this.state.winner = this.other(player);
        break;
      }
      const card = p.deck.shift()!;
      p.hand.push(card);
      drawn = card;
      this.state.log.unshift(`${p.name} draws a card.`);
    }
    return drawn;
  }

  /** Normal summon (or set) a monster from hand to the first free zone. */
  summon(
    player: 0 | 1,
    handIndex: number,
    mode: "summon" | "set"
  ): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== player) return false;
    if (this.state.phase !== "MP1" && this.state.phase !== "MP2") return false;

    const p = this.player(player);
    const card = p.hand[handIndex];
    if (!card || !isMonster(card)) return false;
    if (!canSummonToField(p)) return false;

    const zoneIndex = p.monsters.findIndex((z) => z === null);
    const faceDown = mode === "set";
    const field: FieldMonster = {
      card,
      position: mode === "set" ? "DEF" : "ATK",
      faceDown,
      hasAttacked: false,
    };
    p.monsters[zoneIndex] = field;
    p.hand.splice(handIndex, 1);

    this.state.log.unshift(
      faceDown
        ? `${p.name} sets ${card.name} face-down.`
        : `${p.name} summons ${card.name}.`
    );
    this.save();
    return true;
  }

  /** Set a spell/trap from hand to the first free back-row zone. */
  setSpellTrap(player: 0 | 1, handIndex: number): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== player) return false;
    if (this.state.phase !== "MP1" && this.state.phase !== "MP2") return false;

    const p = this.player(player);
    const card = p.hand[handIndex];
    if (!card || isMonster(card)) return false;

    if (card.type === "Spell" && card.spellType === "Field") {
      if (p.fieldSpell) return false;
      p.fieldSpell = { card, faceDown: true };
    } else {
      const zoneIndex = p.spells.findIndex((z) => z === null);
      if (zoneIndex < 0) return false;
      p.spells[zoneIndex] = { card, faceDown: true };
    }
    p.hand.splice(handIndex, 1);
    this.state.log.unshift(`${p.name} sets ${card.name}.`);
    this.save();
    return true;
  }

  /** Activate/flip a face-down spell/trap in a back-row zone (basic flip-up). */
  activateSpellTrap(player: 0 | 1, zoneIndex: number): boolean {
    if (this.state.winner !== null) return false;
    const p = this.player(player);
    const fs = p.spells[zoneIndex];
    if (!fs || !fs.faceDown) return false;
    fs.faceDown = false;
    this.state.log.unshift(`${p.name} activates ${fs.card.name}.`);
    // Continuous/Normal spells resolve to the graveyard in this simplified model.
    if (fs.card.type === "Spell" && fs.card.spellType !== "Continuous") {
      p.spells[zoneIndex] = null;
      p.graveyard.push(fs.card);
    } else if (fs.card.type === "Trap" && fs.card.trapType !== "Continuous") {
      p.spells[zoneIndex] = null;
      p.graveyard.push(fs.card);
    }
    this.save();
    return true;
  }

  /** Declare an attack from attackerZone against defenderZone. */
  attack(
    attacker: 0 | 1,
    attackerZone: number,
    defenderZone: number
  ): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== attacker) return false;
    if (this.state.phase !== "BP") return false;

    const a = this.player(attacker);
    const d = this.player(this.other(attacker));
    const am = a.monsters[attackerZone];
    if (!am || am.faceDown || am.hasAttacked) return false;

    const atk = am.card.atk ?? 0;
    const dm = d.monsters[defenderZone];

    if (!dm) {
      // Direct attack.
      d.lifePoints = Math.max(0, d.lifePoints - atk);
      am.hasAttacked = true;
      this.state.log.unshift(
        `${a.name}'s ${am.card.name} attacks directly for ${atk}!`
      );
    } else {
      const def = dm.card.def ?? 0;
      const datk = dm.card.atk ?? 0;
      const result = computeBattleDamage(atk, {
        atk: datk,
        def,
        position: dm.position,
        faceDown: dm.faceDown,
      });
      am.hasAttacked = true;

      if (dm.faceDown) {
        // Attacking a face-down monster flips it face-up (defense).
        dm.faceDown = false;
        dm.position = "DEF";
      }

      if (result.defenderDestroyed) {
        d.graveyard.push(dm.card);
        d.monsters[defenderZone] = null;
        this.state.log.unshift(
          `${a.name}'s ${am.card.name} destroys ${dm.card.name}!`
        );
      } else {
        // Defender survives; defender deals recoil if in ATK and stronger.
        if (!dm.faceDown && dm.position === "ATK") {
          const recoil = datk - atk;
          if (recoil > 0) {
            a.lifePoints = Math.max(0, a.lifePoints - recoil);
            this.state.log.unshift(
              `${dm.card.name} deals ${recoil} recoil damage to ${a.name}.`
            );
          }
        }
        this.state.log.unshift(
          `${a.name}'s ${am.card.name} attacks ${dm.card.name} (no destruction).`
        );
      }
      if (result.damage > 0) {
        a.lifePoints = Math.max(0, a.lifePoints - result.damage);
        this.state.log.unshift(
          `${a.name} takes ${result.damage} battle damage.`
        );
      }
    }

    this.checkWin();
    this.save();
    return true;
  }

  private checkWin() {
    for (const i of [0, 1] as const) {
      if (this.player(i).lifePoints <= 0) {
        this.state.winner = this.other(i);
        this.state.log.unshift(
          `${this.player(this.other(i)).name} wins the duel!`
        );
      }
    }
  }

  /** Advance the phase, drawing on entering Draw Phase for the next turn. */
  nextPhase(): boolean {
    if (this.state.winner !== null) return false;
    const order: DuelState["phase"][] = ["DP", "SP", "MP1", "BP", "MP2", "EP"];
    const idx = order.indexOf(this.state.phase);
    const next = order[(idx + 1) % order.length];
    this.state.phase = next;

    if (next === "DP") {
      // New turn for the other player.
      this.state.currentPlayer = this.other(this.state.currentPlayer);
      this.state.turn += 1;
      this.state.players.forEach((p) =>
        p.monsters.forEach((m) => m && (m.hasAttacked = false))
      );
      this.draw(this.state.currentPlayer, 1);
    }
    this.state.log.unshift(
      `Turn ${this.state.turn} — ${PHASE_NAME(next)} (${this.player(
        this.state.currentPlayer
      ).name}).`
    );
    this.save();
    return true;
  }

  /** Send a card from hand to graveyard (discard helper). */
  discard(player: 0 | 1, handIndex: number): boolean {
    const p = this.player(player);
    const card = p.hand[handIndex];
    if (!card) return false;
    p.hand.splice(handIndex, 1);
    p.graveyard.push(card);
    this.save();
    return true;
  }

  // ---- Persistence (localStorage only) ----

  save(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      /* ignore quota / unavailable storage */
    }
  }

  load(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as DuelState;
      if (!parsed || !parsed.players) return false;
      this.state = parsed;
      return true;
    } catch {
      return false;
    }
  }

  clearSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
  }

  hasSave(): boolean {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch {
      return false;
    }
  }
}

function PHASE_NAME(p: DuelState["phase"]): string {
  return (
    {
      DP: "Draw Phase",
      SP: "Standby Phase",
      MP1: "Main Phase 1",
      BP: "Battle Phase",
      MP2: "Main Phase 2",
      EP: "End Phase",
    } as Record<DuelState["phase"], string>
  )[p];
}

export type { MonsterPosition };
