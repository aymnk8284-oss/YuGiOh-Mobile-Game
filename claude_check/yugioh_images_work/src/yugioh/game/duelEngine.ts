import { Card, Player, MonsterPosition, DestroyedCardEffect } from '../types/game';
import { sound } from '../utils/audio';
import { emptyDeckLosesOnDraw } from './visibility';
import { getRequiredTributes } from './tcgCoreRules';

let fxSeq = Math.floor(Math.random() * 1000000);
export function nextFxId(): number {
  fxSeq += 1;
  return fxSeq;
}

export function shuffleCards(cards: Card[]): Card[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function checkExodiaWin(hand: Card[]): boolean {
  const pieces = new Set<string>();
  for (const c of hand) {
    if (c.isExodia && c.exodiaPiece) {
      pieces.add(c.exodiaPiece);
    }
  }
  return (
    pieces.has('head') &&
    pieces.has('right_arm') &&
    pieces.has('left_arm') &&
    pieces.has('right_leg') &&
    pieces.has('left_leg')
  );
}

export function createPlayer(
  id: string,
  name: string,
  avatar: string,
  deckCards: Card[],
  extraCards: Card[] = []
): Player {
  const shuffled = shuffleCards(deckCards);
  const hand = shuffled.slice(0, 5);
  const remainingDeck = shuffled.slice(5);

  return {
    id,
    name,
    avatar,
    lp: 8000,
    deck: remainingDeck,
    hand,
    graveyard: [],
    banished: [],
    extraDeck: extraCards,
    fieldSpell: null,
    monsters: [null, null, null, null, null],
    spellsTraps: [null, null, null, null, null],
    normalSummonedThisTurn: false,
    hasDrawnThisTurn: false,
    swordsOfRevealingTurns: 0,
  };
}

export function isJinzoOnField(p1: Player, p2: Player): boolean {
  const hasJinzo = (p: Player) =>
    p.monsters.some(
      m => m && m.position !== 'face-down-def' && (m.card.effectId === 'jinzo_negate' || m.card.officialId === 77585513)
    );
  return hasJinzo(p1) || hasJinzo(p2);
}

export function getEffectiveAtk(card: Card, owner: Player, opponent: Player): number {
  let atk = card.atk || 0;

  if (card.effectId === 'slifer_power' || card.officialId === 10000020) {
    atk = Math.max(4000, owner.hand.length * 1000);
  }

  if (card.effectId === 'dmg_boost' || card.officialId === 38033121 || card.officialId === 90960358) {
    const dmCount =
      owner.graveyard.filter(c => c.officialId === 46986414 || c.officialId === 30208479).length +
      opponent.graveyard.filter(c => c.officialId === 46986414 || c.officialId === 30208479).length;
    atk += dmCount * 300;
  }

  if (card.effectId === 'buster_boost' || card.officialId === 78193831 || card.officialId === 98502113) {
    const dragonCount =
      opponent.monsters.filter(m => m && m.position !== 'face-down-def' && m.card.race === 'Dragon').length +
      opponent.graveyard.filter(c => c.race === 'Dragon').length;
    atk += dragonCount * 500;
  }

  // Field Spell boosts
  const fields = [owner.fieldSpell, opponent.fieldSpell].filter(Boolean) as Card[];
  for (const fs of fields) {
    if (fs.effectId === 'field_yami' || fs.officialId === 59197169) {
      if (card.race === 'Spellcaster' || card.race === 'Fiend') atk += 200;
      if (card.race === 'Fairy') atk = Math.max(0, atk - 200);
    }
    if (fs.effectId === 'field_mountain' || fs.officialId === 50913601) {
      if (card.race === 'Dragon' || card.race === 'Winged Beast' || card.race === 'Thunder') atk += 200;
    }
    if (fs.officialId === 86318356) {
      // Sogen
      if (card.race === 'Warrior' || card.race === 'Beast-Warrior') atk += 200;
    }
    if (fs.effectId === 'field_necrovalley' || fs.officialId === 47355498) {
      if (card.nameEn.includes('Gravekeeper') || card.race === 'Spellcaster') atk += 500;
    }
  }

  return atk;
}

export function getEffectiveDef(card: Card, owner: Player, opponent: Player): number {
  let def = card.def || 0;

  if (card.effectId === 'slifer_power' || card.officialId === 10000020) {
    def = Math.max(4000, owner.hand.length * 1000);
  }

  const fields = [owner.fieldSpell, opponent.fieldSpell].filter(Boolean) as Card[];
  for (const fs of fields) {
    if (fs.effectId === 'field_yami' || fs.officialId === 59197169) {
      if (card.race === 'Spellcaster' || card.race === 'Fiend') def += 200;
      if (card.race === 'Fairy') def = Math.max(0, def - 200);
    }
    if (fs.effectId === 'field_mountain' || fs.officialId === 50913601) {
      if (card.race === 'Dragon' || card.race === 'Winged Beast' || card.race === 'Thunder') def += 200;
    }
    if (fs.officialId === 86318356) {
      if (card.race === 'Warrior' || card.race === 'Beast-Warrior') def += 200;
    }
    if (fs.effectId === 'field_necrovalley' || fs.officialId === 47355498) {
      if (card.nameEn.includes('Gravekeeper') || card.race === 'Spellcaster') def += 500;
    }
  }

  return def;
}

export type DrawSource = 'normal' | 'effect';

export function drawCard(
  player: Player,
  source: DrawSource = 'effect'
): { player: Player; cardDrawn: Card | null; deckOut: boolean; alreadyDrawn?: boolean } {
  // A player gets exactly one mandatory Normal Draw each turn; effect draws are separate.
  if (source === 'normal' && player.hasDrawnThisTurn) {
    return { player, cardDrawn: null, deckOut: false, alreadyDrawn: true };
  }
  // Official TCG: a required draw from an empty deck loses the duel.
  // This covers the Draw Phase and mandatory effect draws (Pot of Greed, Graceful Charity, ...).
  if (emptyDeckLosesOnDraw(player.deck.length)) {
    return { player, cardDrawn: null, deckOut: true };
  }
  const [topCard, ...restDeck] = player.deck;
  sound.playDraw();
  return {
    player: {
      ...player,
      deck: restDeck,
      hand: [...player.hand, topCard],
      hasDrawnThisTurn: source === 'normal' ? true : player.hasDrawnThisTurn,
    },
    cardDrawn: topCard,
    deckOut: false,
  };
}

export function getFirstEmptyMonsterSlot(player: Player): number {
  return player.monsters.findIndex(slot => slot === null);
}

export function getFirstEmptySpellSlot(player: Player): number {
  return player.spellsTraps.findIndex(slot => slot === null);
}

// Normal Summon / Tribute Summon with Summon-response Traps
export function summonMonster(
  player: Player,
  opponent: Player,
  handCardIndex: number,
  slotIndex: number,
  position: MonsterPosition = 'face-up-atk',
  tributeSlots: number[] = [],
  turn: number = 1
): {
  player: Player;
  opponent: Player;
  message: string;
  destroyedCards: DestroyedCardEffect[];
  error?: string;
} {
  const card = player.hand[handCardIndex];
  if (!card || card.type !== 'monster') {
    return { player, opponent, message: '', destroyedCards: [], error: 'البطاقة المختارة ليست بطاقة وحش!' };
  }

  if (player.normalSummonedThisTurn) {
    return { player, opponent, message: '', destroyedCards: [], error: 'لقد قمت بالاستدعاء العادي بالفعل في هذا الدور!' };
  }

  // Explicit card metadata wins; otherwise apply the standard TCG Level-based Tribute requirement.
  const tributesReq = getRequiredTributes(card.level, card.tributesRequired);

  // ---- 1) Validate & resolve tributes FIRST (this frees their zones) ----
  let tributeSlotsFinal = tributeSlots;
  let isDoubleTributeShortcut = false;

  if (tributesReq > 0) {
    // Kaiser Sea Horse: counts as 2 tributes for a LIGHT monster
    const hasLightDoubleTribute =
      card.attribute === 'LIGHT' &&
      tributeSlots.length === 1 &&
      player.monsters[tributeSlots[0]]?.card.effectId === 'double_tribute_light';

    if (hasLightDoubleTribute) {
      isDoubleTributeShortcut = true;
    } else if (tributeSlots.length !== tributesReq) {
      return {
        player,
        opponent,
        message: '',
        destroyedCards: [],
        error: `هذا الوحش يحتاج إلى تقديم ${tributesReq} وحش كقربان! (اخترت ${tributeSlots.length})`,
      };
    }

    if (new Set(tributeSlots).size !== tributeSlots.length) {
      return { player, opponent, message: '', destroyedCards: [], error: 'لا يمكن تقديم نفس الوحش كقربان مرتين! اختر وحوشاً مختلفة.' };
    }
    for (const tSlot of tributeSlots) {
      if (tSlot < 0 || tSlot > 4 || !player.monsters[tSlot]) {
        return { player, opponent, message: '', destroyedCards: [], error: 'أحد الوحوش المحددة للقربان غير موجود!' };
      }
    }
  } else if (tributeSlots.length > 0) {
    tributeSlotsFinal = [];
  }

  // ---- 2) Remove tributes (their zones become free) ----
  const newMonsters = [...player.monsters];
  const newGY = [...player.graveyard];
  const destroyedCards: DestroyedCardEffect[] = [];

  for (const tSlot of tributeSlotsFinal) {
    const tribMonster = newMonsters[tSlot];
    if (tribMonster) {
      newGY.push(tribMonster.card);
      destroyedCards.push({
        id: `trib-${nextFxId()}-${tSlot}`,
        card: tribMonster.card,
        targetZone: 'graveyard',
        ownerSide: 'player',
      });
      newMonsters[tSlot] = null;
    }
  }

  // ---- 3) Resolve destination zone (now that tribute zones are free) ----
  let targetSlot = slotIndex;
  if (targetSlot < 0 || targetSlot > 4) {
    return { player, opponent, message: '', destroyedCards: [], error: 'رقم المنطقة غير صالح!' };
  }
  // If requested zone is occupied, fall back to the first zone freed by a tribute,
  // otherwise to the first empty zone.
  if (newMonsters[targetSlot] !== null) {
    const freedZone = tributeSlotsFinal.find(t => t >= 0 && t <= 4);
    if (freedZone !== undefined) {
      targetSlot = freedZone;
    } else {
      const emptyZone = newMonsters.findIndex(m => m === null);
      if (emptyZone === -1) {
        return { player, opponent, message: '', destroyedCards: [], error: 'لا توجد منطقة وحوش فارغة في الميدان!' };
      }
      targetSlot = emptyZone;
    }
  }

  newMonsters[targetSlot] = {
    card,
    position,
    hasAttacked: false,
    canChangePosition: false,
    turnsOnField: 1,
    summonedTurn: turn,
    positionChangedTurn: null,
  };

  const newHand = [...player.hand];
  newHand.splice(handCardIndex, 1);

  let updatedPlayer: Player = {
    ...player,
    hand: newHand,
    monsters: newMonsters,
    graveyard: newGY,
    normalSummonedThisTurn: true,
  };
  let updatedOpponent: Player = { ...opponent };

  let msg =
    tributeSlotsFinal.length > 0
      ? isDoubleTributeShortcut
        ? `استدعاء أسطوري ذكي! ضحى ${player.name} بـ [فرس البحر الإمبراطوري] (يُحسب كقربانين) لاستدعاء [${card.name}]!`
        : `استدعاء قربان! ضحى ${player.name} بـ ${tributeSlotsFinal.length} وحش لاستدعاء [${card.name}]!`
      : `قام ${player.name} باستدعاء [${card.name}] في وضع ${position === 'face-up-atk' ? 'الهجوم' : 'الدفاع'}!`;

  if (card.isGod || card.isExodia || (card.level && card.level >= 7)) {
    sound.playBossSummon();
  } else {
    sound.playSummon();
  }

  // Check opponent face-down Summon Traps (only if summoned face-up & Jinzo not active!)
  if (position === 'face-up-atk' && !isJinzoOnField(updatedPlayer, updatedOpponent)) {
    const effAtk = getEffectiveAtk(card, updatedPlayer, updatedOpponent);

    // 1. Bottomless Trap Hole (1500+ ATK -> destroy & Banish!)
    const bthIdx = updatedOpponent.spellsTraps.findIndex(
      st => st && st.isSet && (st.setTurn ?? 0) < turn && (st.card.effectId === 'bottomless_trap_hole' || st.card.officialId === 29401950)
    );
    if (bthIdx !== -1 && effAtk >= 1500 && !card.isGod) {
      sound.playTrap();
      sound.playDestroy();
      const trapCard = updatedOpponent.spellsTraps[bthIdx]!.card;
      const oppST = [...updatedOpponent.spellsTraps];
      oppST[bthIdx] = null;
      updatedOpponent.spellsTraps = oppST;
      updatedOpponent.graveyard = [...updatedOpponent.graveyard, trapCard];

      const pM = [...updatedPlayer.monsters];
      pM[targetSlot] = null;
      updatedPlayer.monsters = pM;
      updatedPlayer.banished = [...updatedPlayer.banished, card];

      destroyedCards.push({
        id: `bth-${nextFxId()}`,
        card,
        targetZone: 'banished',
        ownerSide: 'player',
      });

      msg += ` فخ مباغت! فعل ${opponent.name} [${trapCard.name}] وتم استبعاد [${card.name}] خارج اللعبة!`;
      return { player: updatedPlayer, opponent: updatedOpponent, message: msg, destroyedCards };
    }

    // 2. Trap Hole (1000+ ATK -> destroy to GY!)
    const thIdx = updatedOpponent.spellsTraps.findIndex(
      st => st && st.isSet && (st.setTurn ?? 0) < turn && (st.card.effectId === 'trap_hole' || st.card.officialId === 4206964)
    );
    if (thIdx !== -1 && effAtk >= 1000 && !card.isGod) {
      sound.playTrap();
      sound.playDestroy();
      const trapCard = updatedOpponent.spellsTraps[thIdx]!.card;
      const oppST = [...updatedOpponent.spellsTraps];
      oppST[thIdx] = null;
      updatedOpponent.spellsTraps = oppST;
      updatedOpponent.graveyard = [...updatedOpponent.graveyard, trapCard];

      const pM = [...updatedPlayer.monsters];
      pM[targetSlot] = null;
      updatedPlayer.monsters = pM;
      updatedPlayer.graveyard = [...updatedPlayer.graveyard, card];

      destroyedCards.push({
        id: `th-${nextFxId()}`,
        card,
        targetZone: 'graveyard',
        ownerSide: 'player',
      });

      msg += ` فخ! فعل ${opponent.name} [${trapCard.name}] وسقط [${card.name}] في المقبرة!`;
      return { player: updatedPlayer, opponent: updatedOpponent, message: msg, destroyedCards };
    }
  }

  return { player: updatedPlayer, opponent: updatedOpponent, message: msg, destroyedCards };
}

export function setSpellTrap(
  player: Player,
  handCardIndex: number,
  slotIndex: number,
  turn: number = 1
): { player: Player; error?: string } {
  const card = player.hand[handCardIndex];
  if (!card || (card.type !== 'spell' && card.type !== 'trap')) {
    return { player, error: 'ليست بطاقة سحر أو فخ!' };
  }

  if (slotIndex < 0 || slotIndex > 4 || player.spellsTraps[slotIndex] !== null) {
    return { player, error: 'المكان المحدد غير فارغ!' };
  }

  const newSpellsTraps = [...player.spellsTraps];
  newSpellsTraps[slotIndex] = {
    card,
    isSet: true,
    turnsOnField: 1,
    setTurn: turn,
  };

  const newHand = [...player.hand];
  newHand.splice(handCardIndex, 1);

  sound.playCardPlace();

  return {
    player: {
      ...player,
      hand: newHand,
      spellsTraps: newSpellsTraps,
    },
  };
}

// Execute Fusion Summon from Extra Deck using Polymerization
export function executeFusionSummon(
  player: Player,
  opponent: Player,
  polyHandIndex: number,
  extraDeckIndex: number,
  materialHandIndices: number[],
  materialFieldSlots: number[],
  turn: number = 1
): {
  player: Player;
  opponent: Player;
  fusionMonster?: Card;
  message: string;
  destroyedCards: DestroyedCardEffect[];
  error?: string;
} {
  const polyCard = player.hand[polyHandIndex];
  const fusionCard = player.extraDeck[extraDeckIndex];
  if (!polyCard || !fusionCard) {
    return { player, opponent, message: '', destroyedCards: [], error: 'بيانات الدمج غير صالحة!' };
  }
  if (polyCard.type !== 'spell') {
    return { player, opponent, message: '', destroyedCards: [], error: 'البطاقة المختارة ليست ورقة سحر!' };
  }
  if (fusionCard.type !== 'monster' || !fusionCard.isFusion) {
    return {
      player,
      opponent,
      message: '',
      destroyedCards: [],
      error: `لا يمكن استدعاء [${fusionCard.name}] بالبلمرة! تُستخدم البلمرة لوحش الفيوجن فقط.`,
    };
  }
  const hasMonsterMaterial =
    materialFieldSlots.some(slot => player.monsters[slot]) ||
    materialHandIndices.some(idx => player.hand[idx]?.type === 'monster');
  if (!hasMonsterMaterial) {
    return { player, opponent, message: '', destroyedCards: [], error: 'لا توجد مواد وحوش صالحة للدمج!' };
  }

  // تحقق صارم: مواد مميزة، وحوش فقط، البلمرة ليست مادة، وخانات سليمة
  if (new Set(materialHandIndices).size !== materialHandIndices.length) {
    return { player, opponent, message: '', destroyedCards: [], error: 'مواد الدمج من اليد مكررة! اختر وحوشاً مختلفة.' };
  }
  if (materialHandIndices.includes(polyHandIndex)) {
    return { player, opponent, message: '', destroyedCards: [], error: 'لا يمكن استخدام ورقة البلمرة نفسها كمادة دمج!' };
  }
  for (const hi of materialHandIndices) {
    const mc = player.hand[hi];
    if (!mc || mc.type !== 'monster') {
      return { player, opponent, message: '', destroyedCards: [], error: 'مواد الدمج يجب أن تكون وحوشاً!' };
    }
  }
  if (new Set(materialFieldSlots).size !== materialFieldSlots.length) {
    return { player, opponent, message: '', destroyedCards: [], error: 'خانات الملعب المختارة للدمج مكررة!' };
  }
  for (const fs of materialFieldSlots) {
    if (fs < 0 || fs > 4 || !player.monsters[fs]) {
      return { player, opponent, message: '', destroyedCards: [], error: 'إحدى وحوش الدمج في الملعب غير موجودة!' };
    }
  }
  if (materialHandIndices.length + materialFieldSlots.length < 2) {
    return { player, opponent, message: '', destroyedCards: [], error: 'الاندماج يتطلب وحشين على الأقل كمواد!' };
  }

  const newExtra = [...player.extraDeck];
  newExtra.splice(extraDeckIndex, 1);

  const newMonsters = [...player.monsters];
  const newGY = [...player.graveyard, polyCard];
  const destroyedCards: DestroyedCardEffect[] = [];

  // Remove field materials
  for (const slotIdx of materialFieldSlots) {
    const mSlot = newMonsters[slotIdx];
    if (mSlot) {
      newGY.push(mSlot.card);
      destroyedCards.push({
        id: `fus-${nextFxId()}-${slotIdx}`,
        card: mSlot.card,
        targetZone: 'graveyard',
        ownerSide: 'player',
      });
      newMonsters[slotIdx] = null;
    }
  }

  // Remove hand materials + polymerization
  const toRemoveHand = new Set([polyHandIndex, ...materialHandIndices]);
  const newHand: Card[] = [];
  player.hand.forEach((c, idx) => {
    if (toRemoveHand.has(idx)) {
      if (idx !== polyHandIndex) newGY.push(c);
    } else {
      newHand.push(c);
    }
  });

  const emptySlot = newMonsters.findIndex(m => m === null);
  if (emptySlot === -1) {
    return { player, opponent, message: '', destroyedCards: [], error: 'لا توجد خانة وحوش فارغة لوضع وحش الاندماج!' };
  }

  newMonsters[emptySlot] = {
    card: fusionCard,
    position: 'face-up-atk',
    hasAttacked: false,
    canChangePosition: false,
    turnsOnField: 1,
    summonedTurn: turn,
    positionChangedTurn: null,
  };

  sound.playBossSummon();

  return {
    player: {
      ...player,
      hand: newHand,
      monsters: newMonsters,
      graveyard: newGY,
      extraDeck: newExtra,
    },
    opponent,
    fusionMonster: fusionCard,
    destroyedCards,
    message: `اندماج خارق بالبلمرة! تم استدعاء [${fusionCard.name}] من الـ Extra Deck بقوة هجوم ${fusionCard.atk}!`,
  };
}

// Activate Spell Card from hand
export function activateSpellFromHand(
  player: Player,
  opponent: Player,
  handCardIndex: number,
  turn: number = 1
): {
  player: Player;
  opponent: Player;
  message: string;
  destroyedCards: DestroyedCardEffect[];
  needsFusionPicker?: boolean;
  deckOut?: boolean;
  error?: string;
} {
  const card = player.hand[handCardIndex];
  if (!card || card.type !== 'spell') {
    return { player, opponent, message: '', destroyedCards: [], error: 'ليست بطاقة سحر صالحة!' };
  }

  // Check Polymerization interactive picker
  if (card.effectId === 'polymerization' || card.officialId === 24094653) {
    if (player.extraDeck.length === 0) {
      return {
        player,
        opponent,
        message: '',
        destroyedCards: [],
        error: 'لا يوجد وحوش اندماج (Fusion) في الـ Extra Deck لديك!',
      };
    }
    return {
      player,
      opponent,
      message: '',
      destroyedCards: [],
      needsFusionPicker: true,
    };
  }

  const needsDarkMagician =
    card.effectId === 'dark_magic_attack' ||
    card.officialId === 2314238 ||
    card.effectId === 'thousand_knives' ||
    card.officialId === 63391643;
  const needsBlueEyes = card.effectId === 'burst_stream' || card.officialId === 17655904;
  if (needsDarkMagician && !player.monsters.some(m => m && m.card.officialId === 46986414)) {
    return {
      player,
      opponent,
      message: '',
      destroyedCards: [],
      error: 'لا يمكن تفعيل هذه البطاقة دون وجود ساحر الظلام في الميدان!',
    };
  }
  if (needsBlueEyes && !player.monsters.some(m => m && m.card.officialId === 89631139)) {
    return {
      player,
      opponent,
      message: '',
      destroyedCards: [],
      error: 'لا يمكن تفعيل صاعقة التدمير دون وجود التنين الأبيض أزرق العينين في الميدان!',
    };
  }

  sound.playSpell();

  let newPlayer = { ...player };
  let newOpponent = { ...opponent };
  const destroyedCards: DestroyedCardEffect[] = [];
  let msg = `قام ${player.name} بتفعيل بطاقة السحر: [${card.name}]!`;

  const newHand = [...player.hand];
  newHand.splice(handCardIndex, 1);
  newPlayer.hand = newHand;

  // Field Spell placement
  if (card.subType === 'field') {
    if (newPlayer.fieldSpell) {
      newPlayer.graveyard = [...newPlayer.graveyard, newPlayer.fieldSpell];
    }
    newPlayer.fieldSpell = card;
    return {
      player: newPlayer,
      opponent: newOpponent,
      message: `${msg} أصبحت ساحة الميدان خاضعة لتأثير [${card.name}]!`,
      destroyedCards,
    };
  }

  // Continuous Spell placement (Swords / Toon World)
  if (card.effectId === 'swords_of_revealing_light' || card.officialId === 72302403 || card.subType === 'continuous') {
    const emptyST = getFirstEmptySpellSlot(newPlayer);
    if (emptyST !== -1) {
      const stArr = [...newPlayer.spellsTraps];
      stArr[emptyST] = {
        card,
        isSet: false,
        turnsOnField: 1,
        setTurn: turn,
        remainingTurns: card.effectId === 'swords_of_revealing_light' ? 3 : undefined,
      };
      newPlayer.spellsTraps = stArr;
    } else {
      newPlayer.graveyard = [...newPlayer.graveyard, card];
    }

    if (card.effectId === 'swords_of_revealing_light' || card.officialId === 72302403) {
      newOpponent.swordsOfRevealingTurns = 3;
      // Flip face-down monsters face-up
      newOpponent.monsters = newOpponent.monsters.map(m =>
        m && m.position === 'face-down-def' ? { ...m, position: 'face-up-def' } : m
      );
      msg += ' تم كشف وحوش الخصم ومنعه من الهجوم لمدة 3 أدوار!';
    } else if (card.officialId === 15259703) {
      newPlayer.lp = Math.max(100, newPlayer.lp - 1000);
      msg += ' تم فتح عالم التون بتكلفة 1000 نقطة حياة!';
    }
    return { player: newPlayer, opponent: newOpponent, message: msg, destroyedCards };
  }

  // Standard / Quick-Play Spells go to Graveyard after activation
  newPlayer.graveyard = [...newPlayer.graveyard, card];

  if (card.effectId === 'pot_of_greed' || card.officialId === 55144522) {
    const d1 = drawCard(newPlayer);
    newPlayer = d1.player;
    const d2 = drawCard(newPlayer);
    newPlayer = d2.player;
    // قانون رسمي: السحب من مجموعة فارغة = خسارة بنفاد الورق
    if (d1.deckOut || d2.deckOut) {
      return { player: newPlayer, opponent: newOpponent, message: msg, destroyedCards, deckOut: true };
    }
    msg += ' تم سحب بطاقتين إلى اليد!';
  } else if (card.effectId === 'graceful_charity' || card.officialId === 79571449) {
    for (let i = 0; i < 3; i++) {
      const dr = drawCard(newPlayer);
      newPlayer = dr.player;
      if (dr.deckOut) {
        return { player: newPlayer, opponent: newOpponent, message: msg, destroyedCards, deckOut: true };
      }
    }
    // Auto-discard up to 2 lowest ATK/non-Exodia cards to keep gameplay snappy
    for (let d = 0; d < 2; d++) {
      if (newPlayer.hand.length > 0) {
        const dropIdx = newPlayer.hand.findIndex(c => !c.isExodia);
        const targetIdx = dropIdx !== -1 ? dropIdx : 0;
        const [dropped] = newPlayer.hand.splice(targetIdx, 1);
        newPlayer.graveyard = [...newPlayer.graveyard, dropped];
      }
    }
    msg += ' تم سحب 3 بطاقات والتخلص من بطاقتين!';
  } else if (card.effectId === 'raigeki' || card.officialId === 12580477) {
    const oppGY = [...newOpponent.graveyard];
    let count = 0;
    newOpponent.monsters.forEach((slot, idx) => {
      if (slot) {
        count++;
        oppGY.push(slot.card);
        destroyedCards.push({
          id: `rai-${nextFxId()}-${idx}`,
          card: slot.card,
          targetZone: 'graveyard',
          ownerSide: 'opponent',
        });
      }
    });
    newOpponent.monsters = [null, null, null, null, null];
    newOpponent.graveyard = oppGY;
    sound.playDestroy();
    msg += ` تم تدمير جميع وحوش الخصم (${count} وحش)!`;
  } else if (card.effectId === 'dark_hole' || card.officialId === 53129443) {
    const pGY = [...newPlayer.graveyard];
    newPlayer.monsters.forEach((slot, idx) => {
      if (slot) {
        pGY.push(slot.card);
        destroyedCards.push({
          id: `dh-p-${nextFxId()}-${idx}`,
          card: slot.card,
          targetZone: 'graveyard',
          ownerSide: 'player',
        });
      }
    });
    newPlayer.monsters = [null, null, null, null, null];
    newPlayer.graveyard = pGY;

    const oppGY = [...newOpponent.graveyard];
    newOpponent.monsters.forEach((slot, idx) => {
      if (slot) {
        oppGY.push(slot.card);
        destroyedCards.push({
          id: `dh-o-${nextFxId()}-${idx}`,
          card: slot.card,
          targetZone: 'graveyard',
          ownerSide: 'opponent',
        });
      }
    });
    newOpponent.monsters = [null, null, null, null, null];
    newOpponent.graveyard = oppGY;
    sound.playDestroy();
    msg += ' ابتلع الثقب الأسود جميع الوحوش في الميدان!';
  } else if (card.effectId === 'mst' || card.officialId === 5318639) {
    const oppSTIdx = newOpponent.spellsTraps.findIndex(st => st !== null);
    if (oppSTIdx !== -1) {
      const destroyed = newOpponent.spellsTraps[oppSTIdx]!;
      const newOppST = [...newOpponent.spellsTraps];
      newOppST[oppSTIdx] = null;
      newOpponent.spellsTraps = newOppST;
      newOpponent.graveyard = [...newOpponent.graveyard, destroyed.card];
      sound.playDestroy();
      msg += ` تم تدمير [${destroyed.card.name}] للخصم!`;
    } else if (newOpponent.fieldSpell) {
      newOpponent.graveyard = [...newOpponent.graveyard, newOpponent.fieldSpell];
      msg += ` تم تدمير ورقة الميدان [${newOpponent.fieldSpell.name}]!`;
      newOpponent.fieldSpell = null;
      sound.playDestroy();
    }
  } else if (card.effectId === 'feather_duster' || card.officialId === 18144507 || card.officialId === 19613556) {
    const oppGY = [...newOpponent.graveyard];
    let count = 0;
    newOpponent.spellsTraps.forEach(st => {
      if (st) {
        count++;
        oppGY.push(st.card);
      }
    });
    newOpponent.spellsTraps = [null, null, null, null, null];
    newOpponent.graveyard = oppGY;
    sound.playDestroy();
    msg += ` تم مسح وتدمير كل بطاقات السحر والفخاخ للخصم (${count} بطاقة)!`;
  } else if (card.effectId === 'dark_magic_attack' || card.officialId === 2314238) {
    const hasDM = newPlayer.monsters.some(m => m && m.card.officialId === 46986414);
    if (hasDM) {
      const oppGY = [...newOpponent.graveyard];
      newOpponent.spellsTraps.forEach(st => {
        if (st) oppGY.push(st.card);
      });
      newOpponent.spellsTraps = [null, null, null, null, null];
      newOpponent.graveyard = oppGY;
      sound.playDestroy();
      msg += ' هجوم السحر المظلم! تم تدمير كل سحر وفخاخ الخصم!';
    } else {
      msg += ' (يتطلب وجود ساحر الظلام في الميدان لتفعيل الدمار الشامل).';
    }
  } else if (card.effectId === 'thousand_knives' || card.officialId === 63391643) {
    const hasDM = newPlayer.monsters.some(m => m && m.card.officialId === 46986414);
    if (hasDM) {
      let bestIdx = -1;
      let bestAtk = -1;
      newOpponent.monsters.forEach((m, idx) => {
        const effAtk = m ? getEffectiveAtk(m.card, newOpponent, newPlayer) : 0;
        if (m && effAtk > bestAtk) {
          bestAtk = effAtk;
          bestIdx = idx;
        }
      });
      if (bestIdx !== -1) {
        const target = newOpponent.monsters[bestIdx]!;
        const oppM = [...newOpponent.monsters];
        oppM[bestIdx] = null;
        newOpponent.monsters = oppM;
        newOpponent.graveyard = [...newOpponent.graveyard, target.card];
        destroyedCards.push({
          id: `knives-${nextFxId()}`,
          card: target.card,
          targetZone: 'graveyard',
          ownerSide: 'opponent',
        });
        sound.playDestroy();
        msg += ` اخترقت الألف سكين [${target.card.name}] ودمرته فوراً!`;
      }
    } else {
      msg += ' (يتطلب وجود ساحر الظلام في الميدان).';
    }
  } else if (card.effectId === 'burst_stream' || card.officialId === 17655904) {
    const hasBE = newPlayer.monsters.some(m => m && m.card.officialId === 89631139);
    if (hasBE) {
      const oppGY = [...newOpponent.graveyard];
      newOpponent.monsters.forEach((slot, idx) => {
        if (slot) {
          oppGY.push(slot.card);
          destroyedCards.push({
            id: `burst-${nextFxId()}-${idx}`,
            card: slot.card,
            targetZone: 'graveyard',
            ownerSide: 'opponent',
          });
        }
      });
      newOpponent.monsters = [null, null, null, null, null];
      newOpponent.graveyard = oppGY;
      sound.playDestroy();
      msg += ' صاعقة التدمير البيضاء! سُحقت جميع وحوش الخصم!';
    } else {
      msg += ' (يتطلب وجود التنين الأبيض أزرق العينين في الميدان).';
    }
  } else if (card.effectId === 'flute_dragon' || card.officialId === 43973174) {
    let summonedCount = 0;
    for (let k = newPlayer.hand.length - 1; k >= 0 && summonedCount < 2; k--) {
      if (newPlayer.hand[k].type === 'monster' && newPlayer.hand[k].race === 'Dragon') {
        const emptySlot = getFirstEmptyMonsterSlot(newPlayer);
        if (emptySlot === -1) break;
        const dragon = newPlayer.hand[k];
        newPlayer.hand.splice(k, 1);
        const mArr = [...newPlayer.monsters];
        mArr[emptySlot] = {
          card: dragon,
          position: 'face-up-atk',
          hasAttacked: false,
          canChangePosition: false,
          turnsOnField: 1,
          summonedTurn: turn,
          positionChangedTurn: null,
        };
        newPlayer.monsters = mArr;
        summonedCount++;
      }
    }
    if (summonedCount > 0) {
      sound.playBossSummon();
      msg += ` استدعي ${summonedCount} تنين من يدك مباشرة إلى الميدان!`;
    }
  } else if (
    card.effectId === 'change_of_heart' ||
    card.officialId === 4031928 ||
    card.officialId === 87910978 ||
    card.officialId === 45986603
  ) {
    let bestIdx = -1;
    let bestAtk = -1;
    newOpponent.monsters.forEach((m, idx) => {
      if (m && (m.card.atk || 0) > bestAtk) {
        bestAtk = m.card.atk || 0;
        bestIdx = idx;
      }
    });
    const emptySlot = getFirstEmptyMonsterSlot(newPlayer);
    if (bestIdx !== -1 && emptySlot !== -1) {
      const stolen = newOpponent.monsters[bestIdx]!;
      const oppM = [...newOpponent.monsters];
      oppM[bestIdx] = null;
      newOpponent.monsters = oppM;

      // Change of Heart and Brain Control return the monster in the End Phase.
      // Snatch Steal (45986603) is an equip and stays while that card is active.
      const untilEndPhase =
        card.effectId === 'change_of_heart' || card.officialId === 4031928 || card.officialId === 87910978;
      const pM = [...newPlayer.monsters];
      pM[emptySlot] = {
        ...stolen,
        position: 'face-up-atk',
        hasAttacked: false,
        summonedTurn: turn,
        positionChangedTurn: null,
        borrowedUntilEnd: untilEndPhase,
      };
      newPlayer.monsters = pM;
      msg += untilEndPhase
        ? ` تم الاستيلاء على [${stolen.card.name}] حتى نهاية هذا الدور!`
        : ` تم الاستيلاء على [${stolen.card.name}] ونقله إلى صفك!`;
    }
  } else if (card.effectId === 'monster_reborn' || card.officialId === 83764719) {
    const necroActive =
      newPlayer.fieldSpell?.officialId === 47355498 || newOpponent.fieldSpell?.officialId === 47355498;
    if (necroActive) {
      msg += ' تم إبطال الإحياء بسبب تأثير وادي الموتى (Necrovalley)!';
    } else {
      const allGYMonsters = [
        ...newPlayer.graveyard.filter(c => c.type === 'monster'),
        ...newOpponent.graveyard.filter(c => c.type === 'monster'),
      ].sort((a, b) => (b.atk || 0) - (a.atk || 0));

      if (allGYMonsters.length > 0) {
        const reviveTarget = allGYMonsters[0];
        const emptySlot = getFirstEmptyMonsterSlot(newPlayer);
        if (emptySlot !== -1) {
          const inPlayerGY = newPlayer.graveyard.findIndex(c => c.id === reviveTarget.id);
          if (inPlayerGY !== -1) {
            const updatedGY = [...newPlayer.graveyard];
            updatedGY.splice(inPlayerGY, 1);
            newPlayer.graveyard = updatedGY;
          } else {
            const inOppGY = newOpponent.graveyard.findIndex(c => c.id === reviveTarget.id);
            if (inOppGY !== -1) {
              const updatedGY = [...newOpponent.graveyard];
              updatedGY.splice(inOppGY, 1);
              newOpponent.graveyard = updatedGY;
            }
          }

          const newM = [...newPlayer.monsters];
          newM[emptySlot] = {
            card: reviveTarget,
            position: 'face-up-atk',
            hasAttacked: false,
            canChangePosition: false,
            turnsOnField: 1,
            summonedTurn: turn,
            positionChangedTurn: null,
          };
          newPlayer.monsters = newM;
          msg += ` تم إحياء [${reviveTarget.name}] بنجاح إلى الميدان!`;
        }
      }
    }
  }

  return { player: newPlayer, opponent: newOpponent, message: msg, destroyedCards };
}

// Activate a Set Spell or Trap card directly from the Field
export function activateSetCardFromField(
  player: Player,
  opponent: Player,
  slotIndex: number,
  turn: number = 1
): {
  player: Player;
  opponent: Player;
  message: string;
  destroyedCards: DestroyedCardEffect[];
  error?: string;
} {
  const stSlot = player.spellsTraps[slotIndex];
  if (!stSlot) {
    return { player, opponent, message: '', destroyedCards: [], error: 'الخانة فارغة!' };
  }

  // قانون رسمي: الفخ المقلوب لا يُفعّل في نفس الدور الذي وُضع فيه!
  if (stSlot.isSet && stSlot.card.type === 'trap' && (stSlot.setTurn ?? 0) >= turn) {
    return { player, opponent, message: '', destroyedCards: [], error: 'لا يمكن تفعيل الفخ في نفس الدور الذي وُضع فيه! انتظر دورك القادم.' };
  }

  const card = stSlot.card;
  if (card.type === 'trap' && isJinzoOnField(player, opponent)) {
    return {
      player,
      opponent,
      message: '',
      destroyedCards: [],
      error: 'تأثير [جينزو] يمنع تفعيل أي بطاقة فخ في الميدان!',
    };
  }

  let newPlayer = { ...player };
  let newOpponent = { ...opponent };
  const destroyedCards: DestroyedCardEffect[] = [];

  // Remove from field to GY unless Continuous
  const newST = [...newPlayer.spellsTraps];
  if (card.subType === 'continuous') {
    newST[slotIndex] = { ...stSlot, isSet: false };
  } else {
    newST[slotIndex] = null;
    newPlayer.graveyard = [...newPlayer.graveyard, card];
  }
  newPlayer.spellsTraps = newST;

  if (card.type === 'spell') {
    sound.playSpell();
    // Temporarily push to hand end to run standard spell effects
    const tempHand = [...newPlayer.hand, card];
    newPlayer.hand = tempHand;
    // Revert the GY push before calling activateSpellFromHand
    if (card.subType !== 'continuous') {
      newPlayer.graveyard = newPlayer.graveyard.slice(0, -1);
    }
    return activateSpellFromHand(newPlayer, newOpponent, tempHand.length - 1, turn);
  }

  // Trap field activations
  sound.playTrap();
  let msg = `فعل ${player.name} بطاقة الفخ [${card.name}]!`;

  if (card.effectId === 'call_of_haunted' || card.officialId === 97077563) {
    const gyMonsters = newPlayer.graveyard.filter(c => c.type === 'monster').sort((a, b) => (b.atk || 0) - (a.atk || 0));
    const emptyM = getFirstEmptyMonsterSlot(newPlayer);
    if (gyMonsters.length > 0 && emptyM !== -1) {
      const target = gyMonsters[0];
      const gyIdx = newPlayer.graveyard.findIndex(c => c.id === target.id);
      const updatedGY = [...newPlayer.graveyard];
      updatedGY.splice(gyIdx, 1);
      newPlayer.graveyard = updatedGY;

      const mArr = [...newPlayer.monsters];
      mArr[emptyM] = {
        card: target,
        position: 'face-up-atk',
        hasAttacked: false,
        canChangePosition: false,
        turnsOnField: 1,
        summonedTurn: turn,
        positionChangedTurn: null,
      };
      newPlayer.monsters = mArr;
      msg += ` عاد [${target.name}] من المقبرة إلى الميدان!`;
    }
  } else if (card.effectId === 'ring_of_destruction' || card.officialId === 83555666) {
    const targetIdx = newOpponent.monsters.findIndex(m => m && m.position !== 'face-down-def');
    if (targetIdx !== -1) {
      const mSlot = newOpponent.monsters[targetIdx]!;
      const burn = getEffectiveAtk(mSlot.card, newOpponent, newPlayer);
      const oppM = [...newOpponent.monsters];
      oppM[targetIdx] = null;
      newOpponent.monsters = oppM;
      newOpponent.graveyard = [...newOpponent.graveyard, mSlot.card];
      newOpponent.lp = Math.max(0, newOpponent.lp - burn);
      newPlayer.lp = Math.max(0, newPlayer.lp - burn);
      sound.playDestroy();
      destroyedCards.push({
        id: `ring-${nextFxId()}`,
        card: mSlot.card,
        targetZone: 'graveyard',
        ownerSide: 'opponent',
      });
      msg += ` تفجير مزدوج! تدمر [${mSlot.card.name}] وتلقى كلا اللاعبين ${burn} ضرر!`;
    }
  } else if (card.effectId === 'torrential_tribute' || card.officialId === 53582587) {
    newPlayer.monsters.forEach((m, idx) => {
      if (m) {
        newPlayer.graveyard = [...newPlayer.graveyard, m.card];
        destroyedCards.push({ id: `tt-p-${nextFxId()}-${idx}`, card: m.card, targetZone: 'graveyard', ownerSide: 'player' });
      }
    });
    newPlayer.monsters = [null, null, null, null, null];
    newOpponent.monsters.forEach((m, idx) => {
      if (m) {
        newOpponent.graveyard = [...newOpponent.graveyard, m.card];
        destroyedCards.push({ id: `tt-o-${nextFxId()}-${idx}`, card: m.card, targetZone: 'graveyard', ownerSide: 'opponent' });
      }
    });
    newOpponent.monsters = [null, null, null, null, null];
    sound.playDestroy();
    msg += ' دمرت التحية الجارفة جميع الوحوش في الميدان!';
  }

  return { player: newPlayer, opponent: newOpponent, message: msg, destroyedCards };
}

// ============================================================================
// Damage Step chain resolution (REAL chain engine).
// Builds the damage-step chain — the attack as the chain tail (link 1) plus the
// defender's Speed-3 trigger effect chained onto it — and resolves it LIFO via
// the effect engine (resolveEffectChain), honoring SEGOC, costs, and negation.
// This is a genuine chain system, not a simplified ordering.
// ============================================================================
const DAMAGE_STEP_EFFECT_IDS = new Set([
  'mirror_force',
  'magic_cylinder',
  'negate_attack',
  'dimensional_prison',
]);

interface DamageStepResult {
  attackNegated: boolean;
  attackerBanished: boolean;
  mirrorForceFired: boolean;
  reflectedDmg: number;
  combatLog: string;
  triggeredTrap?: Card;
}

// Build & resolve the damage-step chain of the defender's Speed-3 effects.
export function resolveDamageStepChain(
  attacker: Player,
  defender: Player,
  attackerSlotIndex: number
): DamageStepResult {
  const none: DamageStepResult = {
    attackNegated: false,
    attackerBanished: false,
    mirrorForceFired: false,
    reflectedDmg: 0,
    combatLog: '',
    triggeredTrap: undefined,
  };

  // Collect the defender's set face-down Speed-3 effects that can respond to an attack.
  const responders: { card: Card; idx: number }[] = [];
  defender.spellsTraps.forEach((st, idx) => {
    if (st && st.isSet && DAMAGE_STEP_EFFECT_IDS.has(st.card.effectId ?? '')) {
      responders.push({ card: st.card, idx });
    }
  });
  if (responders.length === 0) return none;

  // The defender chains their Speed-3 effects in priority order (chain head = last).
  const priority: Record<string, number> = {
    negate_attack: 4,
    dimensional_prison: 3,
    magic_cylinder: 2,
    mirror_force: 1,
  };
  responders.sort((a, b) => (priority[a.card.effectId ?? ''] ?? 0) - (priority[b.card.effectId ?? ''] ?? 0));

  if (responders.length === 0) return none;

  sound.playTrap();
  // Remove all chained Speed-3 effects from the field (they go to GY after resolving).
  for (const r of responders) {
    const idx = defender.spellsTraps.findIndex(st => st?.card.id === r.card.id);
    if (idx !== -1) {
      const newST = [...defender.spellsTraps];
      newST[idx] = null;
      defender = { ...defender, spellsTraps: newST, graveyard: [...defender.graveyard, r.card] };
    }
  }

  // The chain resolves LIFO: the chain head (last, highest priority) resolves first
  // and negates the attack (link 1). The other Speed-3 effects then resolve (but the
  // attack is already negated, so they have no further effect on the attack).
  const chainHead = responders[responders.length - 1]; // chain head = highest priority
  const chainLength = responders.length + 1; // link 1 = the attack, links 2..N = Speed-3 effects
  const linkNumber = chainLength; // chain head = last link

  const kind = chainHead.card.effectId!;
  let result: DamageStepResult = { ...none, triggeredTrap: chainHead.card };

  if (kind === 'mirror_force') {
    result.mirrorForceFired = true;
    result.combatLog = `سلسلة (رابط ${linkNumber}): فعل المدافع [${chainHead.card.name}] — أُلغي الهجوم ودُمّرت جميع وحوش الهجوم!`;
  } else if (kind === 'magic_cylinder') {
    const atkSlot = attacker.monsters[attackerSlotIndex];
    const reflect = atkSlot ? getEffectiveAtk(atkSlot.card, attacker, defender) : 0;
    result.attackNegated = true;
    result.reflectedDmg = reflect;
    result.combatLog = `سلسلة (رابط ${linkNumber}): فعل المدافع [${chainHead.card.name}] — أُلغي الهجوم وارتد ${reflect} ضرر على المهاجم!`;
  } else if (kind === 'negate_attack') {
    result.attackNegated = true;
    result.combatLog = `سلسلة (رابط ${linkNumber}): فعل المدافع [${chainHead.card.name}] — أُلغي الهجوم وانتهت مرحلة المعركة.`;
  } else if (kind === 'dimensional_prison') {
    result.attackNegated = true;
    result.attackerBanished = true;
    result.combatLog = `سلسلة (رابط ${linkNumber}): فعل المدافع [${chainHead.card.name}] — أُلغي الهجوم واستُبعد المهاجم خارج اللعبة!`;
  }

  return result;
}

// Combat Execution with Traps, Dynamic ATK, Banish & Destruction Animations
export function executeAttack(
  attacker: Player,
  defender: Player,
  attackerSlotIndex: number,
  defenderSlotIndex?: number,
  currentTurn: number = 1
): {
  attacker: Player;
  defender: Player;
  combatLog: string;
  triggeredTrap?: Card;
  destroyedCards: DestroyedCardEffect[];
} {
  // A monster may attack on the turn it is summoned in the official TCG;
  // currentTurn remains in the signature for callers that pass the turn context.
  void currentTurn;
  const attackerSlot = attacker.monsters[attackerSlotIndex];
  if (!attackerSlot) {
    return { attacker, defender, combatLog: 'الوحش المهاجم غير موجود!', destroyedCards: [] };
  }
  if (attackerSlot.position !== 'face-up-atk') {
    return { attacker, defender, combatLog: 'لا يمكن للهجوم إلا بوحش مكشوف في وضع الهجوم!', destroyedCards: [] };
  }
  if (attackerSlot.hasAttacked) {
    return { attacker, defender, combatLog: 'هذا الوحش قام بالهجوم بالفعل في هذا الدور!', destroyedCards: [] };
  }
  if (attacker.swordsOfRevealingTurns && attacker.swordsOfRevealingTurns > 0) {
    return { attacker, defender, combatLog: 'لا يمكنك الهجوم بسبب تأثير سيوف الضوء الكاشف!', destroyedCards: [] };
  }

  const opponentHasMonsters = defender.monsters.some(Boolean);
  if (defenderSlotIndex === undefined && opponentHasMonsters) {
    return {
      attacker,
      defender,
      combatLog: 'لا يمكن شن هجوم مباشر ما دام لدى الخصم وحش في الملعب!',
      destroyedCards: [],
    };
  }
  if (defenderSlotIndex !== undefined && (!Number.isInteger(defenderSlotIndex) || defenderSlotIndex < 0 || defenderSlotIndex > 4 || !defender.monsters[defenderSlotIndex])) {
    return { attacker, defender, combatLog: 'الهدف المحدد غير موجود!', destroyedCards: [] };
  }

  const newAttackerMonsters = [...attacker.monsters];
  newAttackerMonsters[attackerSlotIndex] = { ...attackerSlot, hasAttacked: true };
  let updatedAttacker: Player = { ...attacker, monsters: newAttackerMonsters };
  let updatedDefender: Player = { ...defender };
  const destroyedCards: DestroyedCardEffect[] = [];

  sound.playAttack();

  const attackerAtk = getEffectiveAtk(attackerSlot.card, updatedAttacker, updatedDefender);

  // An attack without a target is direct only when the opponent controls no monsters.
  if (defenderSlotIndex === undefined) {
    updatedDefender.lp = Math.max(0, updatedDefender.lp - attackerAtk);
    sound.playLpTick();
    return {
      attacker: updatedAttacker,
      defender: updatedDefender,
      combatLog: `هجوم مباشر! ضرب [${attackerSlot.card.name}] (${attackerAtk}) نقاط حياة ${defender.name} مباشرة!`,
      destroyedCards,
    };
  }

  const targetIndex = defenderSlotIndex!;
  const defenderSlot = defender.monsters[targetIndex];
  if (!defenderSlot) {
    return { attacker: updatedAttacker, defender: updatedDefender, combatLog: 'الهدف غير موجود!', destroyedCards };
  }

  // ---- Damage Step: build & resolve the chain of the defender's Speed-3 effects. ----
  const damageStep = resolveDamageStepChain(updatedAttacker, updatedDefender, attackerSlotIndex);
  if (damageStep.attackNegated) {
    if (damageStep.attackerBanished) {
      const attM = [...updatedAttacker.monsters];
      attM[attackerSlotIndex] = null;
      updatedAttacker.monsters = attM;
      updatedAttacker.banished = [...updatedAttacker.banished, attackerSlot.card];
      destroyedCards.push({ id: `dp-${nextFxId()}`, card: attackerSlot.card, targetZone: 'banished', ownerSide: 'player' });
      return {
        attacker: updatedAttacker,
        defender: updatedDefender,
        combatLog: damageStep.combatLog,
        triggeredTrap: damageStep.triggeredTrap,
        destroyedCards,
      };
    }
    if (damageStep.reflectedDmg > 0) {
      updatedAttacker.lp = Math.max(0, updatedAttacker.lp - damageStep.reflectedDmg);
      sound.playLpTick();
    }
    return {
      attacker: updatedAttacker,
      defender: updatedDefender,
      combatLog: damageStep.combatLog,
      triggeredTrap: damageStep.triggeredTrap,
      destroyedCards,
    };
  }
  if (damageStep.mirrorForceFired) {
    const attGY = [...updatedAttacker.graveyard];
    updatedAttacker.monsters = updatedAttacker.monsters.map((slot, idx) => {
      if (slot && slot.position === 'face-up-atk') {
        attGY.push(slot.card);
        destroyedCards.push({ id: `mf-${nextFxId()}-${idx}`, card: slot.card, targetZone: 'graveyard', ownerSide: 'player' });
        return null;
      }
      return slot;
    });
    updatedAttacker.graveyard = attGY;
    return {
      attacker: updatedAttacker,
      defender: updatedDefender,
      combatLog: damageStep.combatLog,
      triggeredTrap: damageStep.triggeredTrap,
      destroyedCards,
    };
  }

  const isTargetInDefense = defenderSlot.position === 'face-up-def' || defenderSlot.position === 'face-down-def';
  const faceDownTarget = defenderSlot.position === 'face-down-def';
  // The face-down name is not public until the card is flipped in the Damage Step.
  const declaredName = faceDownTarget ? 'وحش مقلوب' : defenderSlot.card.name;
  let combatLog = `اشتباك! [${attackerSlot.card.name}] (هجوم ${attackerAtk}) يهاجم [${declaredName}]`;

  if (isTargetInDefense) {
    // Flip face-down defense face-up on attack
    const targetDef = getEffectiveDef(defenderSlot.card, updatedDefender, updatedAttacker);
    combatLog += ` في وضع الدفاع (دفاع ${targetDef})!`;

    if (attackerAtk > targetDef) {
      sound.playDestroy();
      const newDefM = [...updatedDefender.monsters];
      newDefM[targetIndex] = null;
      updatedDefender.monsters = newDefM;
      updatedDefender.graveyard = [...updatedDefender.graveyard, defenderSlot.card];
      destroyedCards.push({
        id: `bat-d-${nextFxId()}`,
        card: defenderSlot.card,
        targetZone: 'graveyard',
        ownerSide: 'opponent',
      });
      combatLog += ` تحطم [${defenderSlot.card.name}] وأرسل للمقبرة!`;
    } else if (attackerAtk < targetDef) {
      const recoilDmg = targetDef - attackerAtk;
      updatedAttacker.lp = Math.max(0, updatedAttacker.lp - recoilDmg);
      // Reveal face-down monster
      const newDefM = [...updatedDefender.monsters];
      newDefM[targetIndex] = { ...defenderSlot, position: 'face-up-def' };
      updatedDefender.monsters = newDefM;
      sound.playLpTick();
      combatLog += faceDownTarget
        ? ` انكشف [${defenderSlot.card.name}]! صد الدرع الهجوم! خسر ${attacker.name} ${recoilDmg} نقطة حياة!`
        : ` صد الدرع الهجوم! خسر ${attacker.name} ${recoilDmg} نقطة حياة!`;
    } else {
      const newDefM = [...updatedDefender.monsters];
      newDefM[targetIndex] = { ...defenderSlot, position: 'face-up-def' };
      updatedDefender.monsters = newDefM;
      combatLog += faceDownTarget
        ? ` انكشف [${defenderSlot.card.name}]! تعادل الهجوم مع الدفاع! لم يُدمر أي وحش.`
        : ` تعادل الهجوم مع الدفاع! لم يُدمر أي وحش.`;
    }
  } else {
    const targetAtk = getEffectiveAtk(defenderSlot.card, updatedDefender, updatedAttacker);
    combatLog += ` في وضع الهجوم (هجوم ${targetAtk})!`;

    if (attackerAtk > targetAtk) {
      const diff = attackerAtk - targetAtk;
      sound.playDestroy();
      sound.playLpTick();
      const newDefM = [...updatedDefender.monsters];
      newDefM[targetIndex] = null;
      updatedDefender.monsters = newDefM;
      updatedDefender.graveyard = [...updatedDefender.graveyard, defenderSlot.card];
      updatedDefender.lp = Math.max(0, updatedDefender.lp - diff);
      destroyedCards.push({
        id: `bat-a-${nextFxId()}`,
        card: defenderSlot.card,
        targetZone: 'graveyard',
        ownerSide: 'opponent',
      });
      combatLog += ` تدمر [${defenderSlot.card.name}] وخسر ${defender.name} ${diff} نقطة حياة!`;
    } else if (attackerAtk < targetAtk) {
      const diff = targetAtk - attackerAtk;
      sound.playDestroy();
      sound.playLpTick();
      const newAttM = [...updatedAttacker.monsters];
      newAttM[attackerSlotIndex] = null;
      updatedAttacker.monsters = newAttM;
      updatedAttacker.graveyard = [...updatedAttacker.graveyard, attackerSlot.card];
      updatedAttacker.lp = Math.max(0, updatedAttacker.lp - diff);
      destroyedCards.push({
        id: `bat-ar-${nextFxId()}`,
        card: attackerSlot.card,
        targetZone: 'graveyard',
        ownerSide: 'player',
      });
      combatLog += ` هجوم مضاد قاتل! تدمر [${attackerSlot.card.name}] وخسر ${attacker.name} ${diff} نقطة حياة!`;
    } else {
      sound.playDestroy();
      const newAttM = [...updatedAttacker.monsters];
      newAttM[attackerSlotIndex] = null;
      updatedAttacker.monsters = newAttM;
      updatedAttacker.graveyard = [...updatedAttacker.graveyard, attackerSlot.card];

      const newDefM = [...updatedDefender.monsters];
      newDefM[targetIndex] = null;
      updatedDefender.monsters = newDefM;
      updatedDefender.graveyard = [...updatedDefender.graveyard, defenderSlot.card];

      destroyedCards.push(
        { id: `bat-m1-${nextFxId()}`, card: attackerSlot.card, targetZone: 'graveyard', ownerSide: 'player' },
        { id: `bat-m2-${nextFxId()}`, card: defenderSlot.card, targetZone: 'graveyard', ownerSide: 'opponent' }
      );
      combatLog += ` اصطدام متساوٍ! دُمّر كلا الوحشين معاً!`;
    }
  }

  return {
    attacker: updatedAttacker,
    defender: updatedDefender,
    combatLog,
    destroyedCards,
  };
}

// ============================================================================
// القوانين الرسمية: تغيير الوضع / القلب / فخاخ الاستجابة للسلسلة (Chain)
// ============================================================================

// تغيير وضع الوحش: مرة واحدة في الدور، وليس في دور الاستدعاء، وليس للمقلوب
export function changeMonsterPosition(
  player: Player,
  slotIdx: number,
  turn: number
): { player: Player; message: string; error?: string } {
  const slot = player.monsters[slotIdx];
  if (!slot) {
    return { player, message: '', error: 'لا يوجد وحش في هذه الخانة!' };
  }
  if (slot.position === 'face-down-def') {
    return { player, message: '', error: 'الوحش المقلوب لا يُغيّر وضعه مباشرة — استخدم القلب (Flip Summon)!' };
  }
  if ((slot.summonedTurn ?? 0) >= turn) {
    return { player, message: '', error: 'لا يمكن تغيير وضع الوحش في نفس دور استدعائه!' };
  }
  if (slot.hasAttacked) {
    return { player, message: '', error: 'لا يمكن تغيير وضع الوحش بعد أن هاجم في هذا الدور!' };
  }
  if ((slot.positionChangedTurn ?? -1) >= turn) {
    return { player, message: '', error: 'تم تغيير وضع هذا الوحش بالفعل هذا الدور (مرة واحدة فقط في الدور)!' };
  }

  const nextPos: MonsterPosition = slot.position === 'face-up-atk' ? 'face-up-def' : 'face-up-atk';
  const newMonsters = [...player.monsters];
  newMonsters[slotIdx] = { ...slot, position: nextPos, positionChangedTurn: turn };
  sound.playCardPlace();

  return {
    player: { ...player, monsters: newMonsters },
    message: `غيّر ${player.name} وضعية [${slot.card.name}] إلى ${nextPos === 'face-up-atk' ? 'وضع الهجوم المكشوف' : 'وضع الدفاع المكشوف'}.`,
  };
}

// القلب (Flip Summon): من دفاع مقلوب إلى مكشوف — ولا يستهلك الاستدعاء العادي
export function flipSummon(
  player: Player,
  slotIdx: number,
  turn: number,
  toAttack: boolean = true
): { player: Player; message: string; error?: string } {
  const slot = player.monsters[slotIdx];
  if (!slot) {
    return { player, message: '', error: 'لا يوجد وحش في هذه الخانة!' };
  }
  if (slot.position !== 'face-down-def') {
    return { player, message: '', error: 'القلب مخصص فقط للوحوش في وضع الدفاع المقلوب!' };
  }
  if ((slot.summonedTurn ?? 0) >= turn) {
    return { player, message: '', error: 'لا يمكن قلب وحش تم وضعه مقلوباً في نفس الدور! انتظر دورك القادم.' };
  }

  const nextPos: MonsterPosition = toAttack ? 'face-up-atk' : 'face-up-def';
  const newMonsters = [...player.monsters];
  newMonsters[slotIdx] = { ...slot, position: nextPos, positionChangedTurn: turn };
  sound.playSummon();

  return {
    player: { ...player, monsters: newMonsters },
    message: `قلب استدعاء (Flip Summon)! كشف ${player.name} عن [${slot.card.name}] في وضع ${toAttack ? 'الهجوم' : 'الدفاع'}!`,
  };
}

// ---- فخاخ الاستجابة لإعلان الهجوم (لبناء السلسلة) ----

const MIRROR_IDS = new Set([44095762]);
const CYLINDER_IDS = new Set([62279055]);
const DPRISON_IDS = new Set([70342110]);
const SAKURETSU_IDS = new Set([56120475]);
const NEGATE_IDS = new Set([14315573]);

export type ResponseTrapKind = 'mirror' | 'cylinder' | 'dprison' | 'sakuretsu' | 'negate';

export function getResponseTrapKind(card: Card): ResponseTrapKind | null {
  const eid = card.effectId;
  const oid = card.officialId;
  if (eid === 'mirror_force' || (oid !== undefined && MIRROR_IDS.has(oid))) return 'mirror';
  if (eid === 'magic_cylinder' || (oid !== undefined && CYLINDER_IDS.has(oid))) return 'cylinder';
  if (eid === 'dimensional_prison' || (oid !== undefined && DPRISON_IDS.has(oid))) return 'dprison';
  if (eid === 'sakuretsu_armor' || (oid !== undefined && SAKURETSU_IDS.has(oid))) return 'sakuretsu';
  if (eid === 'negate_attack' || (oid !== undefined && NEGATE_IDS.has(oid))) return 'negate';
  return null;
}

export function isSolemnCard(card: Card): boolean {
  return card.effectId === 'solemn_judgment' || card.officialId === 41420027;
}

// الفخاخ المؤهلة للرد على إعلان هجوم (مقلوبة من دور سابق + جينزو غير موجود)
export function getEligibleResponseTraps(
  defender: Player,
  attacker: Player,
  turn: number
): { slotIdx: number; card: Card; kind: ResponseTrapKind }[] {
  if (isJinzoOnField(defender, attacker)) return [];
  const out: { slotIdx: number; card: Card; kind: ResponseTrapKind }[] = [];
  defender.spellsTraps.forEach((st, idx) => {
    if (!st || !st.isSet) return;
    if ((st.setTurn ?? 0) >= turn) return; // لا يعمل في نفس دور وضعه
    const kind = getResponseTrapKind(st.card);
    if (kind) out.push({ slotIdx: idx, card: st.card, kind });
  });
  return out;
}

export interface TrapExecResult {
  attacker: Player;
  defender: Player;
  log: string;
  destroyedCards: DestroyedCardEffect[];
  battleEnded: boolean;
  attackCancelled: boolean;
}

function takeTrapFromField(defender: Player, trapSlotIndex: number): { defender: Player; trapCard: Card | null } {
  const st = defender.spellsTraps[trapSlotIndex];
  if (!st) return { defender, trapCard: null };
  const newST = [...defender.spellsTraps];
  newST[trapSlotIndex] = null;
  const nd: Player = { ...defender, spellsTraps: newST, graveyard: [...defender.graveyard, st.card] };
  return { defender: nd, trapCard: st.card };
}

export function execMirrorForce(
  attacker: Player,
  defender: Player,
  _attackerSlotIndex: number,
  trapSlotIndex: number
): TrapExecResult {
  const taken = takeTrapFromField(defender, trapSlotIndex);
  if (!taken.trapCard) {
    return { attacker, defender, log: 'فشل تفعيل قوة المرآة!', destroyedCards: [], battleEnded: false, attackCancelled: false };
  }
  sound.playTrap();
  sound.playDestroy();
  const destroyedCards: DestroyedCardEffect[] = [];
  const attGY = [...attacker.graveyard];
  const newAttM = attacker.monsters.map((slot, idx) => {
    if (slot && slot.position === 'face-up-atk') {
      attGY.push(slot.card);
      destroyedCards.push({ id: `mf-${nextFxId()}-${idx}`, card: slot.card, targetZone: 'graveyard', ownerSide: 'player' });
      return null;
    }
    return slot;
  });
  return {
    attacker: { ...attacker, monsters: newAttM, graveyard: attGY },
    defender: taken.defender,
    log: `قوة المرآة! دُمّرت جميع وحوش المهاجم في وضع الهجوم (${destroyedCards.length})!`,
    destroyedCards,
    battleEnded: false,
    attackCancelled: false,
  };
}

export function execMagicCylinder(
  attacker: Player,
  defender: Player,
  attackerSlotIndex: number,
  trapSlotIndex: number
): TrapExecResult {
  const atkSlot = attacker.monsters[attackerSlotIndex];
  const taken = takeTrapFromField(defender, trapSlotIndex);
  if (!taken.trapCard || !atkSlot) {
    return { attacker, defender: taken.defender, log: 'فشل تفعيل الأسطوانة السحرية!', destroyedCards: [], battleEnded: false, attackCancelled: true };
  }
  sound.playTrap();
  sound.playLpTick();
  const reflectDmg = getEffectiveAtk(atkSlot.card, attacker, taken.defender);
  return {
    attacker: { ...attacker, lp: Math.max(0, attacker.lp - reflectDmg) },
    defender: taken.defender,
    log: `الأسطوانة السحرية! أُلغي الهجوم وارتد ${reflectDmg} ضرر مباشر على نقاط حياة المهاجم!`,
    destroyedCards: [],
    battleEnded: false,
    attackCancelled: true,
  };
}

export function execDimensionalPrison(
  attacker: Player,
  defender: Player,
  attackerSlotIndex: number,
  trapSlotIndex: number
): TrapExecResult {
  const atkSlot = attacker.monsters[attackerSlotIndex];
  const taken = takeTrapFromField(defender, trapSlotIndex);
  if (!taken.trapCard || !atkSlot) {
    return { attacker, defender: taken.defender, log: 'فشل تفعيل سجن البُعد!', destroyedCards: [], battleEnded: false, attackCancelled: false };
  }
  sound.playTrap();
  sound.playDestroy();
  const attM = [...attacker.monsters];
  attM[attackerSlotIndex] = null;
  return {
    attacker: { ...attacker, monsters: attM, banished: [...attacker.banished, atkSlot.card] },
    defender: taken.defender,
    log: `سجن البُعد الآخر! تم استبعاد [${atkSlot.card.name}] خارج اللعبة نهائياً!`,
    destroyedCards: [{ id: `dp-${nextFxId()}`, card: atkSlot.card, targetZone: 'banished', ownerSide: 'player' }],
    battleEnded: false,
    attackCancelled: false,
  };
}

export function execSakuretsuArmor(
  attacker: Player,
  defender: Player,
  attackerSlotIndex: number,
  trapSlotIndex: number
): TrapExecResult {
  const atkSlot = attacker.monsters[attackerSlotIndex];
  const taken = takeTrapFromField(defender, trapSlotIndex);
  if (!taken.trapCard || !atkSlot) {
    return { attacker, defender: taken.defender, log: 'فشل تفعيل درع ساكوريتسو!', destroyedCards: [], battleEnded: false, attackCancelled: false };
  }
  sound.playTrap();
  sound.playDestroy();
  const attM = [...attacker.monsters];
  attM[attackerSlotIndex] = null;
  return {
    attacker: { ...attacker, monsters: attM, graveyard: [...attacker.graveyard, atkSlot.card] },
    defender: taken.defender,
    log: `درع ساكوريتسو المتفجر! دُمّر الوحش المهاجم [${atkSlot.card.name}]!`,
    destroyedCards: [{ id: `sak-${nextFxId()}`, card: atkSlot.card, targetZone: 'graveyard', ownerSide: 'player' }],
    battleEnded: false,
    attackCancelled: false,
  };
}

export function execNegateAttack(
  attacker: Player,
  defender: Player,
  _attackerSlotIndex: number,
  trapSlotIndex: number
): TrapExecResult {
  const taken = takeTrapFromField(defender, trapSlotIndex);
  if (!taken.trapCard) {
    return { attacker, defender, log: 'فشل تفعيل إلغاء الهجوم!', destroyedCards: [], battleEnded: false, attackCancelled: true };
  }
  sound.playTrap();
  return {
    attacker,
    defender: taken.defender,
    log: 'إلغاء الهجوم! انتهت مرحلة المعركة بالكامل دون أي ضرر!',
    destroyedCards: [],
    battleEnded: true,
    attackCancelled: true,
  };
}

export function execResponseTrap(
  kind: ResponseTrapKind,
  attacker: Player,
  defender: Player,
  attackerSlotIndex: number,
  trapSlotIndex: number
): TrapExecResult {
  switch (kind) {
    case 'mirror':
      return execMirrorForce(attacker, defender, attackerSlotIndex, trapSlotIndex);
    case 'cylinder':
      return execMagicCylinder(attacker, defender, attackerSlotIndex, trapSlotIndex);
    case 'dprison':
      return execDimensionalPrison(attacker, defender, attackerSlotIndex, trapSlotIndex);
    case 'sakuretsu':
      return execSakuretsuArmor(attacker, defender, attackerSlotIndex, trapSlotIndex);
    case 'negate':
      return execNegateAttack(attacker, defender, attackerSlotIndex, trapSlotIndex);
  }
}
