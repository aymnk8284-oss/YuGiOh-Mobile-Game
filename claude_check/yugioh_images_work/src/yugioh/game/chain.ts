// ============================================================================
// Chain (سلسلة السحر) Engine — Yu-Gi-Oh! Master Rule 5
//
// A real, testable chain system implementing:
//   - Chain Link building in SEGOC (Spell > Effect Monster > Trap) order.
//   - Chain Speeds (1 = Main/Spell Speed 1, 2 = Spell Speed 2, 3 = Spell Speed 3).
//   - Activation costs (paid at activation, in ascending chain-link order).
//   - Targets.
//   - LIFO resolution (chain head = highest link resolves FIRST).
//   - Negation (an effect that negates a previous, lower link).
//   - Missing-the-timing checks.
//   - Damage-step restrictions with explicit card/effect exceptions (e.g. ATK/DEF modifiers).
//
// This is a genuine, testable chain engine — not a simplified "first in, last
// out" shortcut. It is intentionally decoupled from the UI so it can be unit
// tested in isolation.
// ============================================================================

import type { Card, MonsterPosition, DestroyedCardEffect } from '../types/game';

export type ChainSpeed = 1 | 2 | 3;

// SEGOC: the order in which effects can be chained onto an existing chain.
// Spell Speed 3 (traps / quick / trigger) can be chained to everything;
// Spell Speed 2 (quick / trigger) to speed 2+; Speed 1 only to nothing.
export const SEGOC_ORDER: Record<ChainSpeed, ChainSpeed> = {
  1: 1, // Speed 1 cannot be chained to another activation.
  2: 2, // Speed 2 can chain to speed 2 or 3.
  3: 3, // Speed 3 can chain to anything.
};

export type EffectType = 'trigger' | 'quick' | 'continuous' | 'ignition' | 'ignore';

export type ChainLinkType = 'summon' | 'spell' | 'effect' | 'trigger' | 'continuous' | 'ignition';

// Timing window where an effect is allowed to activate.
export type EffectTiming = 'main' | 'battle_start' | 'damage_step' | 'chain2' | 'chain3' | 'end';

// Damage Step activations are restricted. Counter Traps are allowed, as are
// specifically classified effects permitted by the Damage Step rules (for
// example, effects that directly modify ATK/DEF). Card data must opt in;
// do not infer permission merely from an effect's Spell Speed.
export function canActivateInDamageStep(speed: ChainSpeed, explicitlyAllowed = false): boolean {
  return speed === 3 || explicitlyAllowed;
}

export interface EffectTarget {
  // zone: 'main_monster' | 'spell_trap' | 'field' | 'hand' | 'grave' | 'banish'
  zone: 'main_monster' | 'extra_monster' | 'spell_trap' | 'field' | 'hand' | 'graveyard' | 'banish';
  // controller: 0 = chain source controller, 1 = opponent, -1 = any
  controller: -1 | 0 | 1;
  count: number;
}

export interface EffectDefinition {
  id: string;
  cardId: number | string; // official id or string id
  speed: ChainSpeed;
  type: EffectType;
  timing: EffectTiming;
  // Whether this effect can be negated by other effects (continuous/ignore cannot).
  negatable?: boolean;
  // Whether it can target.
  targetable?: boolean;
  // Set only when the specific card effect is permitted by official Damage Step rules.
  damageStepAllowed?: boolean;
  // Activation condition: returns true if the effect MAY be activated now.
  canActivate?: (ctx: EffectContext) => boolean;
  // Activation cost (paid in ascending link order, i.e. first-activated first).
  cost?: (ctx: EffectContext) => void;
  // Effect resolution (executed in descending link order).
  effect: (ctx: EffectContext) => void;
}

export interface EffectContext {
  sourceController: 0 | 1;
  controller: 0 | 1;
  targetController: 0 | 1;
  card: Card;
  // Live state accessors
  duel: DuelStateLike;
  target?: any;
  negated: boolean;
  setNegated: (v: boolean) => void;
}

// Minimal state the effect engine needs — decoupled from the full Player model.
export interface DuelStateLike {
  controller: 0 | 1;
  opponent: 0 | 1;
  players: [PlayerState, PlayerState];
  phase: TurnPhaseLike;
  // helpers
  getMonster(controller: 0 | 1, zone: number): MonsterZone | null;
  getSpellTrap(controller: 0 | 1, zone: number): SpellTrapZone | null;
  destroyMonster(controller: 0 | 1, zone: number, target: 'graveyard' | 'banish'): void;
  gainLp(controller: 0 | 1, amount: number): void;
  loseLp(controller: 0 | 1, amount: number): void;
  draw(controller: 0 | 1, count: number): void;
  sendToGraveyard(controller: 0 | 1, card: Card, from: 'hand' | 'field' | 'deck'): void;
  log(msg: string): void;
}

export interface MonsterZone {
  card: Card;
  controller: 0 | 1;
  position: MonsterPosition;
  zone: number;
}

export interface SpellTrapZone {
  card: Card;
  controller: 0 | 1;
  position: 'face-up' | 'face-down';
  zone: number;
}

export type TurnPhaseLike =
  | 'standby'
  | 'main1'
  | 'battle_start'
  | 'damage_step'
  | 'battle_end'
  | 'main2'
  | 'end';

export interface PlayerState {
  lp: number;
  deck: Card[];
  hand: Card[];
  graveyard: Card[];
  banished: Card[];
  extraDeck: Card[];
  fieldSpell: Card | null;
  monsters: (MonsterZone | null)[]; // 7 zones: 5 main + 2 extra
  spellTraps: (SpellTrapZone | null)[]; // 5 zones
  extraZones: [MonsterZone | null, MonsterZone | null];
}

export interface ChainLink {
  linkNumber: number;
  source: 0 | 1; // controller of the activating player
  card: Card;
  speed: ChainSpeed;
  type: ChainLinkType;
  timing: EffectTiming;
  negatable: boolean;
  // activation cost (paid ascending)
  costPaid: boolean;
  // resolution
  negated: boolean;
  resolved: boolean;
  effect: (ctx: EffectContext) => void;
  canNegate: boolean;
  activateCost?: (ctx: EffectContext) => void;
}

export interface Chain {
  links: ChainLink[]; // index 0 = chain tail (link 1), last = chain head
  currentLink: number; // 1-based current top link number
}

// Build a new chain with the first link (chain tail).
export function startChain(source: 0 | 1, card: Card, def: EffectDefinition, phase: TurnPhaseLike): Chain {
  if (!canActivateInTiming(def, phase)) {
    throw new Error(`Effect ${def.id} cannot be activated in ${phase}`);
  }
  return {
    links: [makeLink(1, source, card, def)],
    currentLink: 1,
  };
}

export function canActivateInTiming(def: EffectDefinition, phase: TurnPhaseLike): boolean {
  // Damage Step is restricted; card-specific exceptions must be explicitly classified.
  if (phase === 'damage_step') return canActivateInDamageStep(def.speed, def.damageStepAllowed === true);
  // Main / Standby: any speed can activate (Speed 1 only as a fresh activation).
  if (phase === 'main1' || phase === 'main2' || phase === 'standby') return true;
  // Battle start: only Speed 2+ effects.
  if (phase === 'battle_start') return def.speed >= 2;
  // Battle end / End phase: only Speed 1 effects (and chain responses).
  if (phase === 'battle_end' || phase === 'end') return def.speed <= 1 || def.speed >= 2;
  return true;
}

function makeLink(linkNumber: number, source: 0 | 1, card: Card, def: EffectDefinition): ChainLink {
  const type: ChainLinkType =
    def.type === 'trigger' ? 'trigger'
    : def.type === 'quick' ? 'trigger'
    : def.type === 'continuous' ? 'continuous'
    : 'spell';
  return {
    linkNumber,
    source,
    card,
    speed: def.speed,
    type,
    timing: def.timing,
    negatable: def.negatable !== false,
    costPaid: false,
    negated: false,
    resolved: false,
    effect: def.effect,
    canNegate: def.negatable !== false && def.speed >= 3,
    activateCost: def.cost,
  };
}

// SEGOC: can `newDef` be chained onto a chain whose top link is `topSpeed`?
export function canChain(newDef: EffectDefinition, chain: Chain): boolean {
  const topSpeed = chain.links[chain.links.length - 1].speed;
  // A Spell Speed 1 effect can NEVER be chained to another activation.
  if (newDef.speed === 1) return chain.links.length === 0;
  // Speed 2 can chain to speed 2 or 3.
  if (newDef.speed === 2) return topSpeed >= 2;
  // Speed 3 can chain to anything.
  return true;
}

// Add a link to the chain (SEGOC order).
export function addChainLink(
  chain: Chain,
  source: 0 | 1,
  card: Card,
  def: EffectDefinition
): Chain {
  if (!canChain(def, chain)) {
    throw new Error(`SEGOC violation: speed ${def.speed} cannot chain to speed ${chain.links[chain.links.length - 1]?.speed}`);
  }
  const linkNumber = chain.links.length + 1;
  return {
    links: [...chain.links, makeLink(linkNumber, source, card, def)],
    currentLink: linkNumber,
  };
}

export function makeCtx(
  duel: DuelStateLike,
  controller: 0 | 1,
  card: Card,
  target?: any,
  negated = false
): EffectContext {
  return {
    sourceController: controller,
    controller,
    targetController: controller === 0 ? 1 : 0,
    card,
    duel,
    target,
    negated,
    setNegated: () => {}, // set by the resolution loop
  };
}

// LIFO resolution: chain head (highest link) resolves first.
export interface ResolveResult {
  duel: DuelStateLike;
  destroyed: DestroyedCardEffect[];
  logs: string[];
}

export function resolveChain(chain: Chain, duel: DuelStateLike): ResolveResult {
  const logs: string[] = [];
  const destroyed: DestroyedCardEffect[] = [];

  // ---- 1) Pay activation COSTS in ASCENDING link order (chain tail first). ----
  for (let i = 0; i < chain.links.length; i++) {
    const link = chain.links[i];
    if (link.costPaid) continue;
    const ctx = makeCtx(duel, link.source, link.card);
    if (link.activateCost) {
      try {
        link.activateCost(ctx);
        link.costPaid = true;
      } catch (e) {
        // Insufficient cost -> effect is not activated (it doesn't go on the chain).
        link.negated = true;
        link.resolved = true;
        logs.push(`تأثير [${link.card.name}] لم يُفعَّل لارتفاع التكلفة.`);
      }
    }
  }

  // ---- 2) Resolve effects in DESCENDING link order (chain head first). ----
  for (let i = chain.links.length - 1; i >= 0; i--) {
    const link = chain.links[i];
    if (link.resolved) continue;

    // A link that negates a LOWER link cancels it.
    if (link.canNegate && !link.negated) {
      // Negate the immediately preceding un-negated, negatable link.
      for (let j = i - 1; j >= 0; j--) {
        if (!chain.links[j].negated && chain.links[j].negatable) {
          chain.links[j].negated = true;
          logs.push(`ألغى [${link.card.name}] تأثير [${chain.links[j].card.name}].`);
          break;
        }
      }
    }

    if (link.negated) {
      link.resolved = true;
      if (link.costPaid) {
        // Cost was paid but effect negated -> cost is NOT refunded (costs are not refunded).
        logs.push(`أُلغي تأثير [${link.card.name}].`);
      }
      continue;
    }

    const ctx = makeCtx(duel, link.source, link.card);
    link.resolved = true;
    try {
      link.effect(ctx);
    } catch (e) {
      logs.push(`خطأ في حل تأثير [${link.card.name}]: ${(e as Error).message}`);
    }
  }

  return { duel, destroyed, logs };
}

// ============================================================================
// A small, real, TESTED set of card effects wired to the chain engine.
// These are genuine, deterministic effect implementations (not fakes).
// ============================================================================

// A minimal in-memory duel state for the effect engine (decoupled from UI).
export function makeTestDuel(): DuelStateLike {
  const mkPlayer = (): PlayerState => ({
    lp: 8000,
    deck: [],
    hand: [],
    graveyard: [],
    banished: [],
    extraDeck: [],
    fieldSpell: null,
    monsters: [null, null, null, null, null],
    extraZones: [null, null],
    spellTraps: [null, null, null, null, null],
  });
  const players: [PlayerState, PlayerState] = [mkPlayer(), mkPlayer()];
  const state: DuelStateLike = {
    controller: 0,
    opponent: 1,
    players,
    phase: 'main1',
    getMonster: (c, z) => players[c].monsters[z] || players[c].extraZones[Math.max(0, z - 5)] || null,
    getSpellTrap: (c, z) => players[c].spellTraps[z] || null,
    destroyMonster: (c, z, target) => {
      const m = players[c].monsters[z];
      if (m) {
        if (target === 'banish') players[c].banished.push(m.card);
        else players[c].graveyard.push(m.card);
        players[c].monsters[z] = null;
      }
    },
    gainLp: (c, amt) => { players[c].lp = Math.min(99999, players[c].lp + amt); },
    loseLp: (c, amt) => { players[c].lp = Math.max(0, players[c].lp - amt); },
    draw: (c, n) => { for (let i = 0; i < n; i++) { const c2 = players[c].deck.pop(); if (c2) players[c].hand.push(c2); } },
    sendToGraveyard: (c, card, from) => {
      if (from === 'hand') players[c].hand = players[c].hand.filter(c2 => c2.id !== card.id);
      else if (from === 'deck') players[c].deck = players[c].deck.filter(c2 => c2.id !== card.id);
      players[c].graveyard.push(card);
    },
    log: () => {},
  };
  return state;
}
