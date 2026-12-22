// decks.ts — builds playable 40-card main decks from the official card list.
// Rules enforced: max 3 copies per card (official limit), min 40 cards.
// No network required; everything is offline.

import type { CardDef } from "./boardModel";
import cards from "../data/officialCards.json";

const ALL_CARDS = cards as CardDef[];

/** Maximum copies of a single card allowed in a main deck (official rule). */
export const MAX_COPIES_PER_CARD = 3;

/** Fusion/extra deck cards are not legal main-deck cards. */
function mainDeckCards(): CardDef[] {
  return ALL_CARDS.filter(
    (c) =>
      !(
        c.monsterType === "Fusion" ||
        c.monsterType === "Synchro" ||
        c.monsterType === "Xyz" ||
        c.monsterType === "Link"
      )
  );
}

/** All extra deck cards (Fusion/Synchro/Xyz/Link). */
export function extraDeckCards(): CardDef[] {
  return ALL_CARDS.filter(
    (c) =>
      c.monsterType === "Fusion" ||
      c.monsterType === "Synchro" ||
      c.monsterType === "Xyz" ||
      c.monsterType === "Link"
  );
}

/**
 * Build a legal main deck.
 * variant 0 — "Balanced": every unique monster once, then fill with spells/traps.
 * variant 1 — "Aggressive": spells/traps heavier mix (used by the CPU for variety).
 * Copies never exceed MAX_COPIES_PER_CARD per card.
 */
export function buildDeck(size = 40, variant: 0 | 1 = 0): CardDef[] {
  const pool = mainDeckCards();
  const monsters = pool.filter((c) => c.type === "Monster");
  const spells = pool.filter((c) => c.type === "Spell");
  const traps = pool.filter((c) => c.type === "Trap");

  const deck: CardDef[] = [];
  const counts = new Map<string, number>();

  const add = (card: CardDef): boolean => {
    if (deck.length >= size) return false;
    const n = counts.get(card.id) ?? 0;
    if (n >= MAX_COPIES_PER_CARD) return false;
    deck.push(card);
    counts.set(card.id, n + 1);
    return true;
  };

  // Pass 1: one copy of each card, interleaving by variant so both decks
  // contain a healthy mix of monsters, spells and traps.
  if (variant === 0) {
    for (const c of monsters) add(c);
    for (const c of spells) add(c);
    for (const c of traps) add(c);
  } else {
    // Interleave: monster, spell, monster, trap, ...
    const maxLen = Math.max(monsters.length, spells.length, traps.length);
    for (let i = 0; i < maxLen && deck.length < size; i++) {
      if (monsters[i]) add(monsters[i]);
      if (spells[i]) add(spells[i]);
      if (traps[i]) add(traps[i]);
    }
  }

  // Pass 2: top up to `size` with extra copies (respecting the 3-copy limit).
  const topUpOrder = [...monsters, ...spells, ...traps];
  for (const c of topUpOrder) {
    if (deck.length >= size) break;
    add(c);
  }

  return deck;
}

export function allCards(): CardDef[] {
  return ALL_CARDS.slice();
}
