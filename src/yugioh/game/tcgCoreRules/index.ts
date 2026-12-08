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

/** Standard battle damage: attacker ATK vs defender. Returns damage to defender LP. */
export function computeBattleDamage(
  attackerAtk: number,
  defender: { atk?: number; def?: number; position: "ATK" | "DEF"; faceDown?: boolean }
): { damage: number; destroyed: boolean; defenderDestroyed: boolean } {
  const def = defender.def ?? 0;
  const atk = defender.atk ?? 0;
  if (defender.position === "ATK") {
    if (attackerAtk >= atk) {
      return { damage: 0, destroyed: true, defenderDestroyed: true };
    }
    return { damage: 0, destroyed: false, defenderDestroyed: false };
  }
  // DEF position
  if (attackerAtk > def) {
    return { damage: 0, destroyed: true, defenderDestroyed: true };
  }
  if (attackerAtk < def) {
    return { damage: def - attackerAtk, destroyed: false, defenderDestroyed: false };
  }
  return { damage: 0, destroyed: false, defenderDestroyed: false };
}
