export type CardType = 'monster' | 'spell' | 'trap';

export type MonsterSubtype = 'normal' | 'effect' | 'fusion' | 'ritual' | 'divine' | 'synchro' | 'xyz' | 'link';
export type SpellSubtype = 'normal' | 'continuous' | 'quick-play' | 'field' | 'equip' | 'ritual';
export type TrapSubtype = 'normal' | 'continuous' | 'counter';

export type Attribute = 'DARK' | 'LIGHT' | 'EARTH' | 'WATER' | 'FIRE' | 'WIND' | 'DIVINE';

export type CardRace =
  | 'Spellcaster'
  | 'Dragon'
  | 'Warrior'
  | 'Fiend'
  | 'Machine'
  | 'Zombie'
  | 'Fairy'
  | 'Beast'
  | 'Beast-Warrior'
  | 'Winged Beast'
  | 'Aqua'
  | 'Sea Serpent'
  | 'Thunder'
  | 'Pyro'
  | 'Rock'
  | 'Plant'
  | 'Insect'
  | 'Dinosaur'
  | 'Reptile'
  | 'Psychic'
  | 'Divine-Beast'
  | string;

export type Rarity = 'Common' | 'Rare' | 'Super Rare' | 'Ultra Rare' | 'Secret Rare';

export type LinkArrow = 'top' | 'top-right' | 'right' | 'bottom-right' | 'bottom' | 'bottom-left' | 'left' | 'top-left';

export type CardLocation = 'deck' | 'hand' | 'main_monster' | 'extra_monster' | 'spell_trap' | 'field' | 'graveyard' | 'banished' | 'extra_deck';

export interface Card {
  id: string;
  officialId?: number;
  name: string; // Arabic name
  nameEn: string; // English name
  type: CardType;
  subType: MonsterSubtype | SpellSubtype | TrapSubtype;
  attribute?: Attribute;
  race?: CardRace;
  level?: number; // 1 to 12
  rank?: number; // Xyz Rank
  linkRating?: number; // Link Rating
  linkArrows?: LinkArrow[]; // printed Link Markers; only structured card data is trusted
  atk?: number;
  def?: number;
  image: string;
  desc: string; // Arabic description
  howToUse: string; // "ازاي تستخدمها - الكومبو والحل"
  set: string; // Set / Pack name
  setCode: string; // e.g., LOB-001
  rarity: Rarity;
  isExodia?: boolean;
  exodiaPiece?: 'head' | 'right_arm' | 'left_arm' | 'right_leg' | 'left_leg';
  isGod?: boolean;
  isFusion?: boolean;
  isExtraDeck?: boolean;
  fusionMaterials?: string[];
  effectId?: string;
  tributesRequired?: number; // 0 for 1-4, 1 for 5-6, 2 for 7+, 3 for Gods optional
}

export type MonsterPosition = 'face-up-atk' | 'face-up-def' | 'face-down-def';

export interface MonsterSlot {
  card: Card;
  position: MonsterPosition;
  hasAttacked: boolean;
  canChangePosition: boolean;
  turnsOnField: number;
  summonedTurn: number; // رقم الدور الذي تم فيه الاستدعاء (لمنع الهجوم وتغيير الوضع في نفس الدور)
  positionChangedTurn: number | null; // رقم الدور الذي تم فيه تغيير الوضع (مرة واحدة فقط في الدور)
  /** Change of Heart / Brain Control: control returns to the original owner in the End Phase. */
  borrowedUntilEnd?: boolean;
  /** Stable card ownership/control/location metadata. Optional for legacy save migration. */
  ownerId?: string;
  controllerId?: string;
  location?: CardLocation;
  /** Cards attached beneath an Xyz Monster; these are not treated as field monsters. */
  xyzMaterials?: Card[];
}

export interface SpellTrapSlot {
  card: Card;
  isSet: boolean; // true = face down, false = face up / active
  turnsOnField: number;
  setTurn: number; // رقم الدور الذي وُضعت فيه مقلوبة (الفخ لا يُفعّل في نفس دور وضعه)
  remainingTurns?: number; // e.g., Swords of Revealing Light = 3
  targetMonsterId?: string;
}

// رابط واحد في سلسلة الاستجابات (Chain Link)
// ownerSide: الطرف الذي فعّل الرابط بالنسبة للهجوم الحالي (المدافع يملك فخاخ الاستجابة، والطرفان قد يربطان بالحكم المهيب)
export interface ChainLink {
  id: string;
  ownerSide: 'attacker' | 'defender';
  card: Card;
  trapSlotIndex: number;
  kind: ResponseTrapKind | 'solemn';
  negated?: boolean;
}

export type ResponseTrapKind = 'mirror' | 'cylinder' | 'dprison' | 'sakuretsu' | 'negate';

// نتيجة بناء مجموعة طقوس
export interface RitualOption {
  spellHandIndex: number;
  spell: Card;
  monsterHandIndex: number;
  monster: Card;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  lp: number;
  deck: Card[];
  hand: Card[];
  graveyard: Card[];
  banished: Card[];
  extraDeck: Card[];
  sideDeck?: Card[];
  fieldSpell: Card | null;
  monsters: (MonsterSlot | null)[]; // exactly five Main Monster Zones
  spellsTraps: (SpellTrapSlot | null)[];
  normalSummonedThisTurn: boolean;
  hasDrawnThisTurn: boolean;
  swordsOfRevealingTurns?: number;
  /** Hand card ids an effect has legally revealed to the opponent. Empty means the hand stays hidden. */
  revealedHandIds?: string[];
}

export type TurnPhase = 'draw' | 'standby' | 'main1' | 'battle' | 'main2' | 'end';

export interface DestroyedCardEffect {
  id: string;
  card: Card;
  targetZone: 'graveyard' | 'banished';
  ownerSide: 'player' | 'opponent';
}

export interface DuelLogEntry {
  id: string;
  timestamp: string;
  phase: TurnPhase;
  player: string;
  text: string;
  type: 'summon' | 'spell' | 'trap' | 'attack' | 'damage' | 'phase' | 'info';
}

export type GameMode = 'ai' | 'pass_and_play' | 'local_p2p';
export type AIDifficulty = 'easy' | 'medium' | 'hard';

export interface DeckPreset {
  id: string;
  name: string;
  character: string;
  characterTitle: string;
  avatar: string;
  bannerColor: string;
  description: string;
  cards: Card[];
  extraDeck: Card[];
  sideDeck?: Card[];
}

export interface P2PSyncPayload {
  type: 'STATE_SYNC' | 'TURN_END' | 'EXODIA_WIN' | 'SURRENDER' | 'CHAT';
  player1?: Player;
  player2?: Player;
  activePlayerIndex?: 1 | 2;
  currentPhase?: TurnPhase;
  turnNumber?: number;
  logMsg?: string;
  winnerName?: string;
  bossSummonCard?: Card;
  destroyedCards?: DestroyedCardEffect[];
}
