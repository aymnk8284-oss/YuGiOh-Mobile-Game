// duelEngine.ts — the heart of the offline duel.
// Implements the lifecycle and legal actions of a Yu-Gi-Oh! duel using only
// the pure board model and tcgCoreRules. All state lives in memory and is
// persisted to localStorage; there is NO server, NO database, NO fetch.
//
// Implemented: phases, Normal Summon with Tributes, official battle damage,
// direct attacks, position changes, hand limit at the End Phase, deck-out
// loss, Swords of Revealing Light attack lock, Change of Heart control,
// real spell effects (Pot of Greed, Raigeki, Dark Hole, Monster Reborn,
// Heavy Storm, MST, Book of Moon, ROTA, Scapegoat, Polymerization,
// Graceful Charity), real trap response windows (Mirror Force, Sakuretsu
// Armor, Magic Cylinder, Dimensional Prison, Trap Hole, Bottomless Trap
// Hole, Torrential Tribute, Solemn Judgment, Call of the Haunted), field
// spells (Forest/Mountain) and graveyard floats (Sangan, Witch of the
// Black Forest, Magician of Faith).

import {
  createDuelState,
  HAND_LIMIT,
  MONSTER_ZONES,
  type CardDef,
  type DuelState,
  type FieldMonster,
  type MonsterPosition,
  type PendingAttack,
  type PlayerState,
} from "./boardModel";
import {
  STARTING_HAND,
  canSummonToField,
  computeBattleDamage,
  createRng,
  effectiveAtk,
  effectiveDef,
  isMonster,
  shuffle,
  tributesRequired,
} from "./tcgCoreRules";
import { extraDeckCards } from "./decks";

const SAVE_KEY = "yugioh-duel-save-v1";

export interface NewDuelOptions {
  playerName: string;
  opponentName: string;
  playerDeck: CardDef[];
  opponentDeck: CardDef[];
  seed?: number;
}

/** A card eligible to respond in the currently open response window. */
export interface ResponseOption {
  zone: number;
  card: CardDef;
}

/** Sheep Token created by Scapegoat (no image — UI renders a fallback). */
export const SHEEP_TOKEN: CardDef = {
  id: "sheep-token",
  name: "Sheep Token",
  type: "Monster",
  monsterType: "Normal",
  attribute: "EARTH",
  race: "Sheep",
  level: 1,
  atk: 0,
  def: 0,
  description:
    "A harmless sheep. Special Summoned by Scapegoat. Cannot be Normal Summoned from the Deck.",
};

/** Fusion recipes: fusion id -> required material races (hand or field). */
const FUSION_RECIPES: Record<string, string[]> = {
  "flame-swordsman": ["Warrior", "Warrior"],
};

export class DuelEngine {
  state: DuelState;
  private rng: () => number;

  constructor() {
    this.state = createDuelState("Player", "CPU");
    this.rng = createRng(Date.now() & 0xffffffff);
  }

  // ------------------------------------------------------------------
  // Setup
  // ------------------------------------------------------------------

  /** Build a fresh duel from two decks and draw opening hands. */
  newDuel(opts: NewDuelOptions): DuelState {
    const seed = opts.seed ?? (Date.now() & 0xffffffff);
    this.rng = createRng(seed);

    const p1Deck = shuffle(opts.playerDeck, this.rng);
    const p2Deck = shuffle(opts.opponentDeck, this.rng);
    const fusions = extraDeckCards();

    this.state = createDuelState(opts.playerName, opts.opponentName);
    this.state.players[0].deck = p1Deck;
    this.state.players[1].deck = p2Deck;
    this.state.players[0].extraDeck = fusions.slice();
    this.state.players[1].extraDeck = fusions.slice();

    this.draw(0, STARTING_HAND);
    this.draw(1, STARTING_HAND);

    this.log(`${opts.playerName} vs ${opts.opponentName} — duel begins!`);
    this.log(`Turn 1 — Draw Phase (${opts.playerName}).`);
    this.save();
    return this.state;
  }

  private player(i: 0 | 1): PlayerState {
    return this.state.players[i];
  }

  private other(i: 0 | 1): 0 | 1 {
    return i === 0 ? 1 : 0;
  }

  private log(msg: string): void {
    this.state.log.unshift(msg);
    if (this.state.log.length > 60) this.state.log.length = 60;
  }

  /** True while a trap response window is waiting to be resolved. */
  get windowOpen(): boolean {
    return this.state.responseWindow !== null;
  }

  // ------------------------------------------------------------------
  // Drawing / deck-out
  // ------------------------------------------------------------------

  /** Move the top card of `player`'s deck to hand. Returns the last card drawn. */
  draw(player: 0 | 1, count = 1): CardDef | null {
    let drawn: CardDef | null = null;
    for (let n = 0; n < count; n++) {
      const p = this.player(player);
      if (p.deck.length === 0) {
        this.log(`${p.name} cannot draw — Deck Out!`);
        this.state.winner = this.other(player);
        break;
      }
      const card = p.deck.shift()!;
      p.hand.push(card);
      drawn = card;
      this.log(`${p.name} draws a card.`);
    }
    return drawn;
  }

  // ------------------------------------------------------------------
  // Sending cards to zones (with floating effects)
  // ------------------------------------------------------------------

  /**
   * Send a card to the owner's graveyard. Floating effects (Sangan, Witch
   * of the Black Forest, Magician of Faith) trigger only from the field.
   */
  private sendToGrave(
    owner: 0 | 1,
    card: CardDef,
    from: "field" | "hand" | "deck" | "extra"
  ): void {
    const p = this.player(owner);
    p.graveyard.push(card);
    if (from !== "field") return;

    if (card.id === "sangan") {
      const idx = p.deck.findIndex(
        (c) => isMonster(c) && (c.atk ?? 0) <= 1500
      );
      if (idx >= 0) {
        const [found] = p.deck.splice(idx, 1);
        p.hand.push(found);
        this.log(`Sangan's effect: ${p.name} adds ${found.name} to hand.`);
      }
    } else if (card.id === "witch-of-the-black-forest") {
      const idx = p.deck.findIndex(
        (c) => isMonster(c) && (c.def ?? 0) <= 1500
      );
      if (idx >= 0) {
        const [found] = p.deck.splice(idx, 1);
        p.hand.push(found);
        this.log(
          `Witch of the Black Forest's effect: ${p.name} adds ${found.name} to hand.`
        );
      }
    } else if (card.id === "magician-of-faith") {
      const spells = p.graveyard.filter((c) => c.type === "Spell");
      if (spells.length > 0) {
        const best = spells.reduce((a, b) =>
          spellValue(a) >= spellValue(b) ? a : b
        );
        const gi = p.graveyard.lastIndexOf(best);
        if (gi >= 0) {
          p.graveyard.splice(gi, 1);
          p.hand.push(best);
          this.log(
            `Magician of Faith's effect: ${p.name} returns ${best.name} from the GY to hand.`
          );
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // Summoning
  // ------------------------------------------------------------------

  /**
   * Normal Summon (face-up ATK) or Set (face-down DEF) a monster from hand.
   * Level 5+ requires Tributes (auto-selected: the weakest monsters you
   * control). Only one Normal Summon/Set per turn. Opens the opponent's
   * trap response window on success.
   */
  summon(
    player: 0 | 1,
    handIndex: number,
    mode: "summon" | "set"
  ): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== player) return false;
    if (this.state.phase !== "MP1" && this.state.phase !== "MP2") return false;
    if (this.state.normalSummoned) return false;
    if (this.state.responseWindow !== null) return false;

    const p = this.player(player);
    const card = p.hand[handIndex];
    if (!card || !isMonster(card)) return false;
    if (!canSummonToField(p)) return false;

    // Tributes for Level 5+ (required for both Summon and Set).
    const need = tributesRequired(card.level);
    if (need > 0) {
      const own = p.monsters
        .map((m, i) => ({ m, i }))
        .filter((x) => x.m !== null);
      if (own.length < need) return false;
      // Tribute the weakest monsters first.
      own.sort(
        (a, b) =>
          effectiveAtk(a.m!.card, p.fieldSpell?.card ?? null) -
          effectiveAtk(b.m!.card, p.fieldSpell?.card ?? null)
      );
      for (let n = 0; n < need; n++) {
        const victim = own[n].m!;
        p.monsters[own[n].i] = null;
        this.sendToGrave(player, victim.card, "field");
      }
      this.log(
        `${p.name} Tributes ${need} monster(s) to ${
          mode === "set" ? "Set" : "Summon"
        } ${card.name}.`
      );
    }

    const zoneIndex = p.monsters.findIndex((z) => z === null);
    const faceDown = mode === "set";
    const field: FieldMonster = {
      card,
      position: faceDown ? "DEF" : "ATK",
      faceDown,
      hasAttacked: false,
      positionChanged: false,
      summonedThisTurn: true,
      specialSummoned: false,
    };
    p.monsters[zoneIndex] = field;
    p.hand.splice(handIndex, 1);
    this.state.normalSummoned = true;

    this.log(
      faceDown
        ? `${p.name} Sets ${card.name} face-down.`
        : `${p.name} Normal Summons ${card.name}!`
    );

    // Open the trap response window for the opponent.
    this.state.pendingSummon = { controller: player, zone: zoneIndex };
    this.state.responseWindow = "summon";
    this.save();
    return true;
  }

  /** Special Summon a monster (from effects) to the first free zone. */
  specialSummon(
    owner: 0 | 1,
    card: CardDef,
    position: MonsterPosition = "ATK"
  ): boolean {
    const p = this.player(owner);
    const zoneIndex = p.monsters.findIndex((z) => z === null);
    if (zoneIndex < 0) return false;
    p.monsters[zoneIndex] = {
      card,
      position,
      faceDown: false,
      hasAttacked: false,
      positionChanged: false,
      summonedThisTurn: true,
      specialSummoned: true,
    };
    this.log(`${p.name} Special Summons ${card.name}!`);
    return true;
  }

  /**
   * Change a monster's battle position (Set → Flip Summon, ATK → DEF,
   * DEF → ATK). Once per turn; monsters Set this turn cannot change;
   * monsters Special Summoned this turn cannot change.
   */
  changePosition(
    player: 0 | 1,
    zoneIndex: number,
    to: MonsterPosition
  ): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== player) return false;
    if (this.state.phase !== "MP1" && this.state.phase !== "MP2") return false;
    if (this.state.responseWindow !== null) return false;

    const p = this.player(player);
    const m = p.monsters[zoneIndex];
    if (!m || m.positionChanged) return false;
    if (m.faceDown && m.summonedThisTurn) return false; // Set this turn
    if (m.specialSummoned && m.summonedThisTurn) return false;
    if (m.position === to && !m.faceDown) return false;

    const wasFaceDown = m.faceDown;
    m.faceDown = false;
    m.position = to;
    m.positionChanged = true;

    this.log(
      wasFaceDown && to === "ATK"
        ? `${p.name} Flip Summons ${m.card.name}!`
        : `${p.name} changes ${m.card.name} to ${to} Position.`
    );
    this.save();
    return true;
  }

  // ------------------------------------------------------------------
  // Spells & back row
  // ------------------------------------------------------------------

  /** Set a spell/trap from hand to the back row (Field Spells activate). */
  setSpellTrap(player: 0 | 1, handIndex: number): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== player) return false;
    if (this.state.phase !== "MP1" && this.state.phase !== "MP2") return false;
    if (this.state.responseWindow !== null) return false;

    const p = this.player(player);
    const card = p.hand[handIndex];
    if (!card || isMonster(card)) return false;

    // Field Spells activate immediately when placed (never face-down).
    if (card.type === "Spell" && card.spellType === "Field") {
      if (p.fieldSpell?.card.id === card.id) return false;
      if (p.fieldSpell) {
        this.sendToGrave(player, p.fieldSpell.card, "field");
        this.log(`${p.fieldSpell.card.name} is sent to the GY.`);
      }
      p.hand.splice(handIndex, 1);
      p.fieldSpell = { card, faceDown: false };
      this.log(`${p.name} activates Field Spell ${card.name}!`);
      this.save();
      return true;
    }

    const zoneIndex = p.spells.findIndex((z) => z === null);
    if (zoneIndex < 0) return false;
    p.spells[zoneIndex] = { card, faceDown: true };
    p.hand.splice(handIndex, 1);
    this.log(`${p.name} Sets ${card.name}.`);
    this.save();
    return true;
  }

  /** Activate a Spell directly from hand (Main Phase, own turn). */
  activateFromHand(player: 0 | 1, handIndex: number): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== player) return false;
    if (this.state.phase !== "MP1" && this.state.phase !== "MP2") return false;
    if (this.state.responseWindow !== null) return false;

    const p = this.player(player);
    const card = p.hand[handIndex];
    if (!card || card.type !== "Spell") return false;

    // Field Spells are placed via setSpellTrap (immediate activation).
    if (card.spellType === "Field") {
      return this.setSpellTrap(player, handIndex);
    }

    // The card leaves the hand on activation (before the effect resolves,
    // e.g. Graceful Charity's discards could otherwise eat the spell itself).
    p.hand.splice(handIndex, 1);
    if (!this.resolveSpell(player, card)) {
      p.hand.splice(handIndex, 0, card);
      this.log(`${p.name} cannot activate ${card.name} — no valid target.`);
      this.save();
      return false;
    }
    this.sendToGrave(player, card, "hand");
    this.save();
    return true;
  }

  /**
   * Flip-activate a face-down spell/trap in the back row. Spells and
   * Call of the Haunted work in the owner's Main Phase; combat traps
   * only activate through response windows (activateResponse).
   */
  activateSet(player: 0 | 1, zoneIndex: number): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== player) return false;
    if (this.state.phase !== "MP1" && this.state.phase !== "MP2") return false;
    if (this.state.responseWindow !== null) return false;

    const p = this.player(player);
    const fs = p.spells[zoneIndex];
    if (!fs || !fs.faceDown) return false;
    const card = fs.card;

    if (card.type === "Spell") {
      if (!this.resolveSpell(player, card)) {
        this.log(`${p.name} cannot activate ${card.name} — no valid target.`);
        this.save();
        return false;
      }
      fs.faceDown = false;
      p.spells[zoneIndex] = null;
      this.sendToGrave(player, card, "hand");
      this.save();
      return true;
    }

    // Traps: only Call of the Haunted activates in the owner's Main Phase.
    if (card.id === "call-of-the-haunted") {
      const target = p.graveyard
        .filter((c) => isMonster(c))
        .sort((a, b) => (b.atk ?? 0) - (a.atk ?? 0))[0];
      if (!target || !canSummonToField(p)) {
        this.log(`${p.name} cannot activate Call of the Haunted — no target.`);
        this.save();
        return false;
      }
      p.graveyard.splice(p.graveyard.lastIndexOf(target), 1);
      fs.faceDown = false;
      this.specialSummon(player, target, "ATK");
      this.log(`Call of the Haunted returns ${target.name} to the field!`);
      this.save();
      return true;
    }

    return false; // combat traps respond only in windows
  }

  // ------------------------------------------------------------------
  // Spell effects
  // ------------------------------------------------------------------

  private resolveSpell(player: 0 | 1, card: CardDef): boolean {
    const p = this.player(player);
    const oppIndex = this.other(player);
    const opp = this.player(oppIndex);

    switch (card.id) {
      case "pot-of-greed": {
        this.log("Pot of Greed: draw 2 cards!");
        this.draw(player, 2);
        return true;
      }
      case "graceful-charity": {
        this.log("Graceful Charity: draw 3 cards, then discard 2.");
        this.draw(player, 3);
        for (let n = 0; n < 2 && p.hand.length > 0; n++) {
          let worst = 0;
          let worstVal = Infinity;
          p.hand.forEach((c, i) => {
            const v = cardValue(c);
            if (v < worstVal) {
              worstVal = v;
              worst = i;
            }
          });
          const [gone] = p.hand.splice(worst, 1);
          this.sendToGrave(player, gone, "hand");
          this.log(`${p.name} discards ${gone.name}.`);
        }
        return true;
      }
      case "dark-hole": {
        const total = this.allMonsters(0).length + this.allMonsters(1).length;
        if (total === 0) return false;
        this.log("Dark Hole destroys all monsters on the field!");
        this.destroyAllMonsters();
        return true;
      }
      case "raigeki": {
        const targets = this.monsterIndexes(oppIndex);
        if (targets.length === 0) return false;
        this.log("Raigeki destroys all monsters your opponent controls!");
        for (const z of targets) {
          const m = opp.monsters[z]!;
          opp.monsters[z] = null;
          this.sendToGrave(oppIndex, m.card, "field");
        }
        return true;
      }
      case "monster-reborn": {
        const all: { card: CardDef; owner: 0 | 1 }[] = [];
        for (const i of [0, 1] as const) {
          for (const c of this.player(i).graveyard) {
            if (isMonster(c)) all.push({ card: c, owner: i });
          }
        }
        if (all.length === 0 || !canSummonToField(p)) return false;
        all.sort((a, b) => (b.card.atk ?? 0) - (a.card.atk ?? 0));
        const pick = all[0];
        const gy = this.player(pick.owner).graveyard;
        gy.splice(gy.lastIndexOf(pick.card), 1);
        this.log(`Monster Reborn revives ${pick.card.name}!`);
        this.specialSummon(player, pick.card, "ATK");
        return true;
      }
      case "change-of-heart": {
        const targets = this.monsterIndexes(oppIndex);
        if (targets.length === 0 || !canSummonToField(p)) return false;
        const strongest = targets
          .map((z) => ({ z, m: opp.monsters[z]! }))
          .sort((a, b) => (b.m.card.atk ?? 0) - (a.m.card.atk ?? 0))[0];
        opp.monsters[strongest.z] = null;
        this.state.controlChanges.push({
          from: oppIndex,
          zone: strongest.z,
          cardId: strongest.m.card.id,
        });
        this.log(
          `Change of Heart! ${p.name} takes control of ${strongest.m.card.name}.`
        );
        this.specialSummon(player, strongest.m.card, "ATK");
        return true;
      }
      case "heavy-storm": {
        let total = 0;
        for (const i of [0, 1] as const) {
          total += this.player(i).spells.filter((s) => s !== null).length;
          if (this.player(i).fieldSpell) total++;
        }
        if (total === 0) return false;
        this.log("Heavy Storm destroys all Spell and Trap Cards!");
        for (const i of [0, 1] as const) {
          const pl = this.player(i);
          for (let z = 0; z < pl.spells.length; z++) {
            const s = pl.spells[z];
            if (s) {
              pl.spells[z] = null;
              this.sendToGrave(i, s.card, "field");
            }
          }
          if (pl.fieldSpell) {
            this.sendToGrave(i, pl.fieldSpell.card, "field");
            pl.fieldSpell = null;
          }
        }
        return true;
      }
      case "mystical-space-typhoon": {
        // Prefer the opponent's back row, then their Field Spell, then your own.
        const oppIdx = opp.spells.findIndex((s) => s !== null);
        if (oppIdx >= 0) {
          const s = opp.spells[oppIdx]!;
          opp.spells[oppIdx] = null;
          this.sendToGrave(oppIndex, s.card, "field");
          this.log(`Mystical Space Typhoon destroys ${s.card.name}!`);
          return true;
        }
        if (opp.fieldSpell) {
          this.sendToGrave(oppIndex, opp.fieldSpell.card, "field");
          this.log(
            `Mystical Space Typhoon destroys ${opp.fieldSpell.card.name}!`
          );
          return true;
        }
        const ownIdx = p.spells.findIndex(
          (s) => s !== null && s.card.id !== card.id
        );
        if (ownIdx >= 0) {
          const s = p.spells[ownIdx]!;
          p.spells[ownIdx] = null;
          this.sendToGrave(player, s.card, "field");
          this.log(`Mystical Space Typhoon destroys ${s.card.name}!`);
          return true;
        }
        return false;
      }
      case "book-of-moon": {
        const targets = this.monsterIndexes(oppIndex);
        if (targets.length === 0) return false;
        const strongest = targets
          .map((z) => ({ z, m: opp.monsters[z]! }))
          .sort((a, b) => (b.m.card.atk ?? 0) - (a.m.card.atk ?? 0))[0];
        strongest.m.faceDown = true;
        strongest.m.position = "DEF";
        strongest.m.positionChanged = true;
        this.log(`Book of Moon flips ${strongest.m.card.name} face-down.`);
        return true;
      }
      case "swords-of-revealing-light": {
        this.state.swordsTurns[oppIndex] = 3;
        // Also flip the opponent's face-down monsters face-up.
        for (const z of this.monsterIndexes(oppIndex)) {
          const m = opp.monsters[z]!;
          if (m.faceDown) {
            m.faceDown = false;
            m.position = "DEF";
            this.log(`${m.card.name} is flipped face-up by Swords!`);
          }
        }
        this.log(
          "Swords of Revealing Light! Opponent's monsters cannot attack for 3 turns."
        );
        return true;
      }
      case "reinforcement-of-the-army": {
        // Search the strongest Level 4-or-lower Warrior in the Deck.
        let bestIdx = -1;
        for (let i = 0; i < p.deck.length; i++) {
          const c = p.deck[i];
          if (
            isMonster(c) &&
            (c.level ?? 0) <= 4 &&
            (c.race ?? "") === "Warrior" &&
            (bestIdx < 0 || (c.atk ?? 0) > (p.deck[bestIdx].atk ?? 0))
          ) {
            bestIdx = i;
          }
        }
        if (bestIdx < 0) return false;
        const [found] = p.deck.splice(bestIdx, 1);
        p.hand.push(found);
        this.log(
          `Reinforcement of the Army: ${p.name} adds ${found.name} to hand.`
        );
        return true;
      }
      case "scapegoat": {
        const free = p.monsters.filter((m) => m === null).length;
        if (free === 0) return false;
        const n = Math.min(4, free);
        for (let i = 0; i < n; i++) {
          this.specialSummon(player, SHEEP_TOKEN, "DEF");
        }
        this.log(`Scapegoat! ${n} Sheep Token(s) join the field.`);
        return true;
      }
      case "polymerization": {
        const recipe = FUSION_RECIPES["flame-swordsman"];
        if (!recipe) return false;
        // Find 2 material monsters (hand first, then face-up field).
        const fromHand: number[] = [];
        const fromField: number[] = [];
        for (let i = 0; i < p.hand.length && fromHand.length < 2; i++) {
          const c = p.hand[i];
          if (isMonster(c) && recipe.includes(c.race ?? "")) fromHand.push(i);
        }
        for (
          let z = 0;
          z < MONSTER_ZONES && fromHand.length + fromField.length < 2;
          z++
        ) {
          const m = p.monsters[z];
          if (m && !m.faceDown && recipe.includes(m.card.race ?? "")) {
            fromField.push(z);
          }
        }
        if (fromHand.length + fromField.length < 2) return false;
        const fusion = p.extraDeck.find((c) => c.id === "flame-swordsman");
        if (!fusion || !canSummonToField(p)) return false;

        // Send materials to the GY (hand indices descending to stay valid).
        fromHand.sort((a, b) => b - a);
        const matNames: string[] = [];
        for (const i of fromHand) {
          const [c] = p.hand.splice(i, 1);
          matNames.push(c.name);
          this.sendToGrave(player, c, "hand");
        }
        for (const z of fromField) {
          const m = p.monsters[z]!;
          p.monsters[z] = null;
          matNames.push(m.card.name);
          this.sendToGrave(player, m.card, "field");
        }
        p.extraDeck.splice(p.extraDeck.lastIndexOf(fusion), 1);
        this.log(
          `Polymerization! ${matNames.join(" + ")} fuse into ${fusion.name}!`
        );
        this.specialSummon(player, fusion, "ATK");
        return true;
      }
      default:
        // Unknown spells (none expected) fizzle.
        return false;
    }
  }

  // ------------------------------------------------------------------
  // Attack declaration & response windows
  // ------------------------------------------------------------------

  /** Monster zones that could attack this turn for `player`. */
  eligibleAttackers(player: 0 | 1): number[] {
    if (this.state.winner !== null) return [];
    if (this.state.currentPlayer !== player) return [];
    if (this.state.phase !== "BP") return [];
    if (this.state.attackLocked) return [];
    const p = this.player(player);
    const out: number[] = [];
    p.monsters.forEach((m, i) => {
      if (
        m &&
        !m.faceDown &&
        !m.hasAttacked &&
        !m.positionChanged &&
        m.position === "ATK"
      ) {
        out.push(i);
      }
    });
    return out;
  }

  /** Declare an attack (opens the defender's trap response window). */
  declareAttack(
    attacker: 0 | 1,
    attackerZone: number,
    defenderZone: number
  ): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.currentPlayer !== attacker) return false;
    if (this.state.phase !== "BP") return false;
    if (this.state.attackLocked) return false;
    if (this.state.responseWindow !== null) return false;

    const a = this.player(attacker);
    const am = a.monsters[attackerZone];
    if (!am || am.faceDown || am.hasAttacked || am.positionChanged) return false;
    if (am.position !== "ATK") return false;

    const d = this.player(this.other(attacker));
    if (defenderZone >= 0 && !d.monsters[defenderZone]) return false;

    const pending: PendingAttack = { attacker, attackerZone, defenderZone };
    this.state.pendingAttack = pending;
    this.state.responseWindow = "attack";

    if (defenderZone < 0) {
      this.log(`${a.name}'s ${am.card.name} declares a direct attack!`);
    } else {
      this.log(
        `${a.name}'s ${am.card.name} attacks ${d.monsters[defenderZone]!.card.name}!`
      );
    }
    this.save();
    return true;
  }

  /** Traps `player` may activate in the currently open response window. */
  availableResponses(player: 0 | 1): ResponseOption[] {
    const out: ResponseOption[] = [];
    const w = this.state.responseWindow;
    const p = this.player(player);

    if (w === "attack") {
      const pa = this.state.pendingAttack;
      if (!pa || pa.attacker === player) return out; // defender responds
      const attackerPlayer = this.player(pa.attacker);
      const am = attackerPlayer.monsters[pa.attackerZone];
      const atkCount = attackerPlayer.monsters.filter(
        (m) => m !== null && m.position === "ATK" && !m.faceDown
      ).length;

      p.spells.forEach((fs, zone) => {
        if (!fs || !fs.faceDown || fs.card.type !== "Trap") return;
        const id = fs.card.id;
        if (id === "mirror-force") {
          if (am && atkCount > 0) out.push({ zone, card: fs.card });
        } else if (
          id === "sakuretsu-armor" ||
          id === "magic-cylinder" ||
          id === "dimensional-prison"
        ) {
          if (am) out.push({ zone, card: fs.card });
        }
      });
      return out;
    }

    if (w === "summon") {
      const ps = this.state.pendingSummon;
      if (!ps || ps.controller === player) return out; // non-summoner responds
      const sm = this.player(ps.controller).monsters[ps.zone];
      const totalMonsters =
        this.allMonsters(0).length + this.allMonsters(1).length;

      p.spells.forEach((fs, zone) => {
        if (!fs || !fs.faceDown || fs.card.type !== "Trap") return;
        const id = fs.card.id;
        const atk = sm ? sm.card.atk ?? 0 : 0;
        if (id === "trap-hole") {
          if (sm && atk >= 1000) out.push({ zone, card: fs.card });
        } else if (id === "bottomless-trap-hole") {
          if (sm && atk >= 1500) out.push({ zone, card: fs.card });
        } else if (id === "torrential-tribute") {
          if (totalMonsters > 0) out.push({ zone, card: fs.card });
        } else if (id === "solemn-judgment") {
          if (sm) out.push({ zone, card: fs.card });
        }
      });
      return out;
    }

    return out;
  }

  /** Activate one of `player`'s traps in the open response window. */
  activateResponse(player: 0 | 1, zoneIndex: number): boolean {
    if (this.state.winner !== null) return false;
    const eligible = this.availableResponses(player).some(
      (r) => r.zone === zoneIndex
    );
    if (!eligible) return false;

    const p = this.player(player);
    const fs = p.spells[zoneIndex];
    if (!fs) return false;
    const card = fs.card;
    const w = this.state.responseWindow;

    this.log(`${p.name} activates ${card.name}!`);
    fs.faceDown = false;
    p.spells[zoneIndex] = null; // window traps resolve to the GY

    if (w === "attack") {
      const pa = this.state.pendingAttack!;
      const attacker = pa.attacker;
      const ap = this.player(attacker);
      const am = ap.monsters[pa.attackerZone];
      const atk = am ? effectiveAtk(am.card, ap.fieldSpell?.card ?? null) : 0;

      switch (card.id) {
        case "mirror-force": {
          const victims = ap.monsters
            .map((m, i) => ({ m, i }))
            .filter((x) => x.m !== null && x.m!.position === "ATK");
          for (const v of victims) {
            ap.monsters[v.i] = null;
            this.sendToGrave(attacker, v.m!.card, "field");
          }
          this.log(
            `Mirror Force destroys ${victims.length} attacking monster(s)!`
          );
          break;
        }
        case "sakuretsu-armor": {
          if (am) {
            ap.monsters[pa.attackerZone] = null;
            this.sendToGrave(attacker, am.card, "field");
            this.log(`Sakuretsu Armor destroys ${am.card.name}!`);
          }
          break;
        }
        case "magic-cylinder": {
          this.state.pendingAttack!.negated = true;
          const dmg = Math.max(0, atk);
          ap.lifePoints = Math.max(0, ap.lifePoints - dmg);
          this.log(
            `Magic Cylinder negates the attack and reflects ${dmg} damage!`
          );
          this.checkWin();
          break;
        }
        case "dimensional-prison": {
          if (am) {
            ap.monsters[pa.attackerZone] = null;
            ap.banished.push(am.card);
            this.state.pendingAttack!.negated = true;
            this.log(`Dimensional Prison banishes ${am.card.name}!`);
          }
          break;
        }
      }
      this.state.responseWindow = null;
      this.save();
      return true;
    }

    if (w === "summon") {
      const ps = this.state.pendingSummon!;
      const controller = ps.controller;
      const cp = this.player(controller);
      const sm = cp.monsters[ps.zone];
      const atk = sm ? sm.card.atk ?? 0 : 0;
      void atk;

      switch (card.id) {
        case "trap-hole": {
          if (sm) {
            cp.monsters[ps.zone] = null;
            this.sendToGrave(controller, sm.card, "field");
            this.log(`Trap Hole destroys ${sm.card.name}!`);
          }
          break;
        }
        case "bottomless-trap-hole": {
          if (sm) {
            cp.monsters[ps.zone] = null;
            cp.banished.push(sm.card);
            this.log(`Bottomless Trap Hole banishes ${sm.card.name}!`);
          }
          break;
        }
        case "torrential-tribute": {
          this.log("Torrential Tribute destroys all monsters!");
          this.destroyAllMonsters();
          break;
        }
        case "solemn-judgment": {
          const cost = Math.floor(p.lifePoints / 2);
          p.lifePoints -= cost;
          this.log(
            `Solemn Judgment! ${p.name} pays ${cost} LP to negate the summon.`
          );
          if (sm) {
            cp.monsters[ps.zone] = null;
            this.sendToGrave(controller, sm.card, "field");
          }
          this.checkWin();
          break;
        }
      }
      this.state.responseWindow = null;
      this.state.pendingSummon = null;
      this.save();
      return true;
    }

    return false;
  }

  /** Skip/close the open response window (no trap activated). */
  closeResponseWindow(): void {
    if (this.state.responseWindow === null && !this.state.pendingSummon) {
      return;
    }
    this.state.responseWindow = null;
    this.state.pendingSummon = null;
    this.save();
  }

  /** Resolve the pending attack: apply battle damage and destructions. */
  resolveAttack(): void {
    const pa = this.state.pendingAttack;
    if (!pa) return;
    this.state.pendingAttack = null;
    this.state.responseWindow = null;

    if (this.state.winner !== null) {
      this.save();
      return;
    }

    const attacker = pa.attacker;
    const defender = this.other(attacker);
    const ap = this.player(attacker);
    const dp = this.player(defender);
    const am = ap.monsters[pa.attackerZone];

    if (pa.negated || !am) {
      this.log("The attack ends without a battle.");
      this.save();
      return;
    }

    const atk = effectiveAtk(am.card, ap.fieldSpell?.card ?? null);

    if (pa.defenderZone < 0) {
      // Direct attack.
      am.hasAttacked = true;
      dp.lifePoints = Math.max(0, dp.lifePoints - atk);
      this.log(`${am.card.name} attacks directly for ${atk} damage!`);
      this.checkWin();
      this.save();
      return;
    }

    const dm = dp.monsters[pa.defenderZone];
    if (!dm) {
      am.hasAttacked = true;
      this.log("The target is gone — the attack continues to no effect.");
      this.save();
      return;
    }

    // Attacking a face-down monster flips it face-up first.
    if (dm.faceDown) {
      dm.faceDown = false;
      dm.position = "DEF";
      this.log(`${dm.card.name} is flipped face-up by the attack!`);
    }

    am.hasAttacked = true;
    const defAtk = effectiveAtk(dm.card, dp.fieldSpell?.card ?? null);
    const defDef = effectiveDef(dm.card, dp.fieldSpell?.card ?? null);

    const result = computeBattleDamage(atk, {
      atk: defAtk,
      def: defDef,
      position: dm.position,
      faceDown: dm.faceDown,
    });

    if (result.defenderDestroyed) {
      dp.monsters[pa.defenderZone] = null;
      this.sendToGrave(defender, dm.card, "field");
      this.log(`${am.card.name} destroys ${dm.card.name}!`);
    }
    if (result.attackerDestroyed) {
      ap.monsters[pa.attackerZone] = null;
      this.sendToGrave(attacker, am.card, "field");
      this.log(`${dm.card.name} destroys ${am.card.name}!`);
    }
    if (result.damageToAttacker > 0) {
      ap.lifePoints = Math.max(0, ap.lifePoints - result.damageToAttacker);
      this.log(`${ap.name} takes ${result.damageToAttacker} battle damage!`);
    }
    if (
      !result.attackerDestroyed &&
      !result.defenderDestroyed &&
      result.damageToAttacker === 0
    ) {
      this.log("The battle ends with no destruction and no damage.");
    }

    this.checkWin();
    this.save();
  }

  // ------------------------------------------------------------------
  // Phase machine
  // ------------------------------------------------------------------

  private checkWin(): void {
    for (const i of [0, 1] as const) {
      if (this.state.winner !== null) return;
      if (this.player(i).lifePoints <= 0) {
        this.state.winner = this.other(i);
        this.log(`${this.player(this.other(i)).name} wins the duel!`);
      }
    }
  }

  /** Advance to the next phase (DP → SP → MP1 → BP → MP2 → EP → DP). */
  nextPhase(): boolean {
    if (this.state.winner !== null) return false;
    if (this.state.responseWindow !== null) return false;
    const order: DuelState["phase"][] = ["DP", "SP", "MP1", "BP", "MP2", "EP"];
    const idx = order.indexOf(this.state.phase);
    const next = order[(idx + 1) % order.length];
    this.state.phase = next;

    if (next === "EP") {
      // "Until the End Phase": stolen monsters return to their owner.
      this.returnControlledMonsters();
      // Official hand limit: discard down to 6 at the End Phase.
      this.enforceHandLimit(this.state.currentPlayer);
    }

    if (next === "DP") {
      // New turn for the other player.
      this.state.currentPlayer = this.other(this.state.currentPlayer);
      this.state.turn += 1;
      this.state.normalSummoned = false;
      for (const pl of this.state.players) {
        for (const m of pl.monsters) {
          if (!m) continue;
          m.hasAttacked = false;
          m.positionChanged = false;
          m.summonedThisTurn = false;
          m.specialSummoned = false;
        }
      }
      // Swords of Revealing Light: lock attacks for the turn player.
      const cur = this.state.currentPlayer;
      if (this.state.swordsTurns[cur] > 0) {
        this.state.attackLocked = true;
        this.state.swordsTurns[cur] -= 1;
        this.log(
          `${this.player(cur).name} cannot attack (Swords of Revealing Light).`
        );
      } else {
        this.state.attackLocked = false;
      }
      this.draw(cur, 1);
      this.checkWin();
    }

    this.log(
      `Turn ${this.state.turn} — ${PHASE_NAME(next)} (${this.player(
        this.state.currentPlayer
      ).name}).`
    );
    this.save();
    return true;
  }

  private returnControlledMonsters(): void {
    const changes = this.state.controlChanges;
    if (changes.length === 0) return;
    for (const cc of changes) {
      const thief: 0 | 1 = this.other(cc.from);
      const tp = this.player(thief);
      const owner = this.player(cc.from);
      const zi = tp.monsters.findIndex(
        (m) => m !== null && m.card.id === cc.cardId
      );
      if (zi < 0) continue; // already left the field somehow
      const m = tp.monsters[zi]!;
      tp.monsters[zi] = null;
      if (owner.monsters[cc.zone] === null) {
        owner.monsters[cc.zone] = m;
        this.log(`${m.card.name} returns to ${owner.name}.`);
      } else {
        owner.graveyard.push(m.card);
        this.log(`${m.card.name} has no free zone and is sent to the GY.`);
      }
    }
    changes.length = 0;
    this.save();
  }

  private enforceHandLimit(player: 0 | 1): void {
    const p = this.player(player);
    while (p.hand.length > HAND_LIMIT) {
      let worst = 0;
      let worstVal = Infinity;
      p.hand.forEach((c, i) => {
        const v = cardValue(c);
        if (v < worstVal) {
          worstVal = v;
          worst = i;
        }
      });
      const [gone] = p.hand.splice(worst, 1);
      this.sendToGrave(player, gone, "hand");
      this.log(`${p.name} discards ${gone.name} (hand limit ${HAND_LIMIT}).`);
    }
  }

  // ------------------------------------------------------------------
  // Small helpers for AI / UI
  // ------------------------------------------------------------------

  private monsterIndexes(player: 0 | 1): number[] {
    return this.player(player)
      .monsters.map((m, i) => (m ? i : -1))
      .filter((i) => i >= 0);
  }

  private allMonsters(player: 0 | 1): FieldMonster[] {
    return this.player(player).monsters.filter(
      (m): m is FieldMonster => m !== null
    );
  }

  private destroyAllMonsters(): void {
    for (const i of [0, 1] as const) {
      const pl = this.player(i);
      for (let z = 0; z < pl.monsters.length; z++) {
        const m = pl.monsters[z];
        if (m) {
          pl.monsters[z] = null;
          this.sendToGrave(i, m.card, "field");
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // Persistence (localStorage only)
  // ------------------------------------------------------------------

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
      this.normalize();
      return true;
    } catch {
      return false;
    }
  }

  /** Fill defaults for saves created by older versions of the game. */
  private normalize(): void {
    const s = this.state;
    if (!s.swordsTurns) s.swordsTurns = [0, 0];
    if (!Array.isArray(s.controlChanges)) s.controlChanges = [];
    if (typeof s.normalSummoned !== "boolean") s.normalSummoned = false;
    if (typeof s.attackLocked !== "boolean") s.attackLocked = false;
    s.pendingAttack = null;
    s.pendingSummon = null;
    s.responseWindow = null;
    for (const pl of s.players) {
      if (!pl.extraDeck) pl.extraDeck = [];
      if (!pl.banished) pl.banished = [];
      if (pl.fieldSpell === undefined) pl.fieldSpell = null;
      for (const m of pl.monsters) {
        if (!m) continue;
        if (typeof m.hasAttacked !== "boolean") m.hasAttacked = false;
        if (typeof m.positionChanged !== "boolean") m.positionChanged = false;
        if (typeof m.summonedThisTurn !== "boolean") m.summonedThisTurn = false;
        if (typeof m.specialSummoned !== "boolean") m.specialSummoned = false;
      }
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

// ----------------------------------------------------------------------
// Module-level helpers
// ----------------------------------------------------------------------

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

/** Relative value used for auto-discards (weakest first). */
function cardValue(c: CardDef): number {
  return isMonster(c) ? c.atk ?? 0 : 600;
}

/** Rough value used to pick which spell Magician of Faith returns. */
function spellValue(c: CardDef): number {
  if (c.id === "pot-of-greed") return 1000;
  if (c.id === "raigeki" || c.id === "dark-hole") return 900;
  if (c.id === "monster-reborn" || c.id === "change-of-heart") return 850;
  return 500;
}
