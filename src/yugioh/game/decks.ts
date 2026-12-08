// decks.ts — builds playable 40-card main decks from the official card list.
// Kept simple: every card becomes a single copy, repeated to reach 40 cards so
// a legal duel can always start offline. No network required.

import type { CardDef } from "./boardModel";
import cards from "../data/officialCards.json";

const ALL_CARDS = cards as CardDef[];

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

/** Build a 40-card deck by cycling through available main-deck cards. */
export function buildDeck(size = 40): CardDef[] {
  const pool = mainDeckCards();
  const deck: CardDef[] = [];
  let i = 0;
  while (deck.length < size) {
    deck.push(pool[i % pool.length]);
    i++;
  }
  return deck;
}

export function allCards(): CardDef[] {
  return ALL_CARDS.slice();
}
