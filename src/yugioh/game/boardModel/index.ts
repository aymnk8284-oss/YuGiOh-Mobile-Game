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

export interface DuelState {
  players: [PlayerState, PlayerState];
  currentPlayer: 0 | 1;
  phase: Phase;
  turn: number;
  log: string[];
  winner: 0 | 1 | null;
}

export const MONSTER_ZONES = 5;
export const SPELL_ZONES = 5;
export const HAND_LIMIT = 60; // Unlimited hand; over-limit burn is omitted for simplicity.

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
  };
}
