// boardModel — pure data structures describing a Yu-Gi-Oh! duel board.
// No server, no database: this is the single source of truth for board state.

export type CardType = "Monster" | "Spell" | "Trap";

export type MonsterType =
  | "Normal"
  | "Effect"
  | "Fusion"
  | "Ritual"
  | "Synchro"
  | "Xyz"
  | "Link";

export type Attribute =
  | "DARK"
  | "LIGHT"
  | "FIRE"
  | "WATER"
  | "EARTH"
  | "WIND"
  | "DIVINE";

export type SpellType =
  | "Normal"
  | "Continuous"
  | "Equip"
  | "Quick-Play"
  | "Field"
  | "Ritual";

export type TrapType = "Normal" | "Continuous" | "Counter";

export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  monsterType?: MonsterType;
  attribute?: Attribute;
  level?: number;
  rank?: number;
  atk?: number;
  def?: number;
  race?: string;
  spellType?: SpellType;
  trapType?: TrapType;
  description: string;
  /** Path to a local image under public/ (e.g. /cards/blue-eyes.jpg). */
  image?: string;
  /** Fusion materials (card names) for Fusion monsters, used by Polymerization. */
  fusionMaterials?: string[];
}

export type Phase = "DP" | "SP" | "MP1" | "BP" | "MP2" | "EP";

export const PHASE_LABELS: Record<Phase, string> = {
  DP: "Draw Phase",
  SP: "Standby Phase",
  MP1: "Main Phase 1",
  BP: "Battle Phase",
  MP2: "Main Phase 2",
  EP: "End Phase",
};

export type MonsterPosition = "ATK" | "DEF";

export interface FieldMonster {
  card: CardDef;
  position: MonsterPosition;
  faceDown: boolean;
  hasAttacked: boolean;
  /** True once this monster has changed position this turn. */
  positionChanged: boolean;
  /** True when this monster was Normal Summoned/Set this turn. */
  summonedThisTurn: boolean;
  /** True when this monster was Special Summoned this turn. */
  specialSummoned?: boolean;
}

export interface FieldSpell {
  card: CardDef;
  faceDown: boolean;
}

export interface PlayerState {
  name: string;
  lifePoints: number;
  deck: CardDef[];
  hand: CardDef[];
  extraDeck: CardDef[];
  /** 5 main monster zones. */
  monsters: (FieldMonster | null)[];
  /** 5 spell/trap zones (back row). */
  spells: (FieldSpell | null)[];
  /** Dedicated field spell zone. */
  fieldSpell: FieldSpell | null;
  graveyard: CardDef[];
  banished: CardDef[];
}

/** A monster whose control was taken by Change of Heart (returns at EP). */
export interface ControlChange {
  /** The player who originally controlled the monster. */
  from: 0 | 1;
  /** Monster zone index on the original controller's field. */
  zone: number;
  /** Card id of the stolen monster (survives save/load). */
  cardId: string;
}

/** A declared attack waiting for the defender's trap response window. */
export interface PendingAttack {
  attacker: 0 | 1;
  attackerZone: number;
  defenderZone: number; // -1 = direct attack
  /** True when a trap (e.g. Magic Cylinder) negated this attack. */
  negated?: boolean;
}

/** A successful summon waiting for the opponent's trap response window. */
export interface PendingSummon {
  controller: 0 | 1;
  zone: number;
}

export type ResponseWindow = "attack" | "summon" | null;

export interface DuelState {
  players: [PlayerState, PlayerState];
  currentPlayer: 0 | 1;
  phase: Phase;
  turn: number;
  log: string[];
  winner: 0 | 1 | null;
  /** True once the current player has used their Normal Summon this turn. */
  normalSummoned: boolean;
  /**
   * Swords of Revealing Light: remaining turns during which each player's
   * monsters cannot attack. swordsTurns[i] = turns player i is locked out.
   */
  swordsTurns: [number, number];
  /** True when the current player is locked out of attacking (Swords). */
  attackLocked: boolean;
  /** Monsters currently under Change of Heart control. */
  controlChanges: ControlChange[];
  /** Set while an attack is declared and traps may respond. */
  pendingAttack: PendingAttack | null;
  /** Set while a summon just happened and traps may respond. */
  pendingSummon: PendingSummon | null;
  /** Which response window is open (null = none). */
  responseWindow: ResponseWindow;
}

export const MONSTER_ZONES = 5;
export const SPELL_ZONES = 5;
export const HAND_LIMIT = 6; // Official hand limit at the End Phase.

export function createPlayer(name: string): PlayerState {
  return {
    name,
    lifePoints: 8000,
    deck: [],
    hand: [],
    extraDeck: [],
    monsters: [null, null, null, null, null],
    spells: [null, null, null, null, null],
    fieldSpell: null,
    graveyard: [],
    banished: [],
  };
}

export function createDuelState(
  player1Name: string,
  player2Name: string
): DuelState {
  return {
    players: [createPlayer(player1Name), createPlayer(player2Name)],
    currentPlayer: 0,
    phase: "DP",
    turn: 1,
    log: ["Duel started."],
    winner: null,
    normalSummoned: false,
    swordsTurns: [0, 0],
    attackLocked: false,
    controlChanges: [],
    pendingAttack: null,
    pendingSummon: null,
    responseWindow: null,
  };
}
