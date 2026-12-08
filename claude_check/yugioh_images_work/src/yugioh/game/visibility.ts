import type { Card, MonsterSlot, Player } from '../types/game';

/**
 * What the human is allowed to see of a hand.
 * Concealed slots carry no name, image, text, or real card id — the engine
 * keeps the real cards elsewhere and the AI still reads them.
 */
export type HandViewSlot =
  | { kind: 'back'; key: string }
  | { kind: 'face'; key: string; card: Card };

export function projectHand(
  hand: Card[],
  opts: { conceal: boolean; revealedIds?: ReadonlySet<string> }
): HandViewSlot[] {
  return hand.map((card, index) => {
    const legallyRevealed = opts.revealedIds?.has(card.id) === true;
    if (opts.conceal && !legallyRevealed) {
      // Index only. Never the real id or name, so the DOM cannot leak identity.
      return { kind: 'back', key: `opp-back-${index}` };
    }
    return { kind: 'face', key: `face-${card.id}`, card };
  });
}

/** A reveal shows only the listed cards, and only while they are still in hand. */
export function revealHandCards(player: Player, cardIds: readonly string[]): Player {
  const inHand = new Set(player.hand.map(c => c.id));
  const next = new Set(player.revealedHandIds ?? []);
  for (const id of cardIds) {
    if (inHand.has(id)) next.add(id);
  }
  return { ...player, revealedHandIds: [...next] };
}

/** Reveals last until the end of the turn unless a card says otherwise. */
export function expireHandReveals(player: Player): Player {
  if (!player.revealedHandIds?.length) return player;
  return { ...player, revealedHandIds: [] };
}

export type DuelView = {
  bottom: Player;
  top: Player;
  bottomCanAct: boolean;
  /** The top hand is private. Pass-and-play and local seats included. */
  concealTopHand: boolean;
};

/**
 * AI duels never rotate the camera onto the computer.
 * That rotation was showing the AI hand face-up in the player's hand row.
 * Pass-and-play still rotates so each human sees their own hand on their turn.
 * Local two-phone play stays locked to the device's seat.
 */
export function selectDuelView(args: {
  mode: 'ai' | 'pass_and_play' | 'local_p2p';
  player1: Player;
  player2: Player;
  activePlayerIndex: 1 | 2;
  localSeat: 1 | 2;
}): DuelView {
  const { mode, player1, player2, activePlayerIndex, localSeat } = args;
  if (mode === 'ai') {
    return {
      bottom: player1,
      top: player2,
      bottomCanAct: activePlayerIndex === 1,
      concealTopHand: true,
    };
  }
  if (mode === 'local_p2p') {
    const bottomIsP1 = localSeat === 1;
    return {
      bottom: bottomIsP1 ? player1 : player2,
      top: bottomIsP1 ? player2 : player1,
      bottomCanAct: activePlayerIndex === localSeat,
      concealTopHand: true,
    };
  }
  const bottomIsP1 = activePlayerIndex === 1;
  return {
    bottom: bottomIsP1 ? player1 : player2,
    top: bottomIsP1 ? player2 : player1,
    bottomCanAct: true,
    concealTopHand: true,
  };
}

/** Maps a bottom/top view update back onto seats 1 and 2. Inverse of selectDuelView. */
export function assignFromBottomView(args: {
  mode: 'ai' | 'pass_and_play' | 'local_p2p';
  activePlayerIndex: 1 | 2;
  localSeat: 1 | 2;
  bottom: Player;
  top: Player;
}): { player1: Player; player2: Player } {
  if (args.mode === 'ai') {
    return { player1: args.bottom, player2: args.top };
  }
  if (args.mode === 'local_p2p') {
    return args.localSeat === 1
      ? { player1: args.bottom, player2: args.top }
      : { player1: args.top, player2: args.bottom };
  }
  return args.activePlayerIndex === 1
    ? { player1: args.bottom, player2: args.top }
    : { player1: args.top, player2: args.bottom };
}

/** The player who goes first does not draw in their opening Draw Phase. */
export function mustSkipOpeningDraw(turnNumber: number): boolean {
  return turnNumber <= 1;
}

/**
 * Official rule: if a player is required to draw and the deck is empty, they lose.
 * Applies to the Draw Phase and to mandatory effect draws.
 */
export function emptyDeckLosesOnDraw(deckLength: number): boolean {
  return deckLength <= 0;
}

/**
 * Change of Heart / Brain Control give control until the End Phase.
 * If the original owner has no free monster zone, the monster is sent to their GY.
 */
export function releaseBorrowedMonsters(
  controller: Player,
  owner: Player
): { controller: Player; owner: Player } {
  const monsters = controller.monsters.slice();
  const ownerMonsters = owner.monsters.slice();
  const ownerGY = owner.graveyard.slice();
  let moved = false;
  for (let i = 0; i < monsters.length; i++) {
    const slot = monsters[i];
    if (!slot?.borrowedUntilEnd) continue;
    moved = true;
    monsters[i] = null;
    const empty = ownerMonsters.findIndex(s => s === null);
    const returned: MonsterSlot = { ...slot, borrowedUntilEnd: false, hasAttacked: false };
    if (empty === -1) ownerGY.push(slot.card);
    else ownerMonsters[empty] = returned;
  }
  if (!moved) return { controller, owner };
  return {
    controller: { ...controller, monsters },
    owner: { ...owner, monsters: ownerMonsters, graveyard: ownerGY },
  };
}

export function endOfTurnHandoff(ending: Player, waiting: Player): { ending: Player; waiting: Player } {
  const released = releaseBorrowedMonsters(ending, waiting);
  return {
    ending: expireHandReveals(released.controller),
    waiting: expireHandReveals(released.owner),
  };
}
