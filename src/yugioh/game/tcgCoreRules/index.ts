// tcgCoreRules — official-ish TCG core rule constants and pure helpers.
// Everything here is deterministic and offline; no network, no server.

import type { CardDef, PlayerState } from "../boardModel";

/** Official starting Life Points. */
export const STARTING_LP = 8000;

/** Opening hand size. */
export const STARTING_HAND = 5;

/** Minimum legal main deck size. */
export const MIN_DECK_SIZE = 40;

/** Maximum legal main deck size. */
export const MAX_DECK_SIZE = 60;

/** Maximum extra deck size. */
export const MAX_EXTRA_DECK = 15;

/** Monster / spell-trap zones per player. */
export const MONSTER_ZONE_COUNT = 5;
export const SPELL_ZONE_COUNT = 5;

/** LP at or below which a player loses. */
export const LP_DEFEAT_THRESHOLD = 0;

/** Mulleable deterministic RNG (Mulberry32) so duels can be seeded/replayed. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle using a provided rng. Returns a new array. */
export function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function isMonster(card: CardDef): boolean {
  return card.type === "Monster";
}

export function isSpell(card: CardDef): boolean {
  return card.type === "Spell";
}

export function isTrap(card: CardDef): boolean {
  return card.type === "Trap";
}

export function isExtraDeckCard(card: CardDef): boolean {
  return (
    card.monsterType === "Fusion" ||
    card.monsterType === "Synchro" ||
    card.monsterType === "Xyz" ||
    card.monsterType === "Link"
  );
}

/** Count free monster zones for a player. */
export function freeMonsterZones(player: PlayerState): number {
  return player.monsters.filter((z) => z === null).length;
}

/** Count free spell/trap zones (back row) for a player. */
export function freeSpellZones(player: PlayerState): number {
  return player.spells.filter((z) => z === null).length;
}

/** True if a normal/special summon is currently legal (zone available). */
export function canSummonToField(player: PlayerState): boolean {
  return freeMonsterZones(player) > 0;
}

/**
 * Tributes required to Normal Summon a monster by Level.
 * Level 5-6: 1 tribute. Level 7+: 2 tributes. Level 4 and below: none.
 */
export function tributesRequired(level: number | undefined): number {
  const lvl = level ?? 1;
  if (lvl >= 7) return 2;
  if (lvl >= 5) return 1;
  return 0;
}

/** Result of a single battle between an attacking monster and a defender. */
export interface BattleResult {
  /** LP damage taken by the attacking player (0 when the attacker wins). */
  damageToAttacker: number;
  /** True when the attacking monster is destroyed. */
  attackerDestroyed: boolean;
  /** True when the defending monster is destroyed. */
  defenderDestroyed: boolean;
}

/**
 * Official Yu-Gi-Oh! battle damage calculation.
 *
 * Attacking an ATK-position monster:
 *  - Attacker ATK > defender ATK: defender destroyed, no damage.
 *  - Attacker ATK < defender ATK: attacker destroyed, attacking player
 *    takes the difference as battle damage.
 *  - Equal ATK: BOTH monsters are destroyed, no damage.
 *
 * Attacking a DEF-position monster (face-up or face-down):
 *  - Attacker ATK > defender DEF: defender destroyed, no damage.
 *  - Attacker ATK < defender DEF: nothing destroyed, attacking player
 *    takes the difference as battle damage.
 *  - Equal: nothing happens.
 */
export function computeBattleDamage(
  attackerAtk: number,
  defender: {
    atk?: number;
    def?: number;
    position: "ATK" | "DEF";
    faceDown?: boolean;
  }
): BattleResult {
  if (defender.position === "ATK") {
    const defAtk = defender.atk ?? 0;
    if (attackerAtk > defAtk) {
      return {
        damageToAttacker: 0,
        attackerDestroyed: false,
        defenderDestroyed: true,
      };
    }
    if (attackerAtk < defAtk) {
      return {
        damageToAttacker: defAtk - attackerAtk,
        attackerDestroyed: true,
        defenderDestroyed: false,
      };
    }
    // Equal ATK: both monsters are destroyed, no battle damage.
    return {
      damageToAttacker: 0,
      attackerDestroyed: true,
      defenderDestroyed: true,
    };
  }

  // DEF position (face-up or face-down — the DEF value is used either way).
  const def = defender.def ?? 0;
  if (attackerAtk > def) {
    return {
      damageToAttacker: 0,
      attackerDestroyed: false,
      defenderDestroyed: true,
    };
  }
  if (attackerAtk < def) {
    return {
      damageToAttacker: def - attackerAtk,
      attackerDestroyed: false,
      defenderDestroyed: false,
    };
  }
  return {
    damageToAttacker: 0,
    attackerDestroyed: false,
    defenderDestroyed: false,
  };
}

/**
 * Field-spell ATK/DEF boosts. Forest boosts Beast / Beast-Warrior / Plant
 * monsters by 200 ATK/DEF; Mountain boosts Dragon / Winged Beast / Thunder
 * monsters by 200 ATK/DEF. Returns the bonus for a given card.
 */
export function fieldBoostFor(card: CardDef, fieldSpell: CardDef | null): number {
  if (!fieldSpell || fieldSpell.type !== "Spell") return 0;
  const race = card.race ?? "";
  if (fieldSpell.id === "forest") {
    return race === "Beast" || race === "Beast-Warrior" || race === "Plant"
      ? 200
      : 0;
  }
  if (fieldSpell.id === "mountain") {
    return race === "Dragon" || race === "Winged Beast" || race === "Thunder"
      ? 200
      : 0;
  }
  return 0;
}

/** Effective ATK of a monster on a player's field (base + field boost). */
export function effectiveAtk(
  card: CardDef,
  fieldSpell: CardDef | null
): number {
  return (card.atk ?? 0) + fieldBoostFor(card, fieldSpell);
}

/** Effective DEF of a monster on a player's field (base + field boost). */
export function effectiveDef(
  card: CardDef,
  fieldSpell: CardDef | null
): number {
  return (card.def ?? 0) + fieldBoostFor(card, fieldSpell);
}
