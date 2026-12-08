import { Card, Player, ChainLink, DeckPreset, DestroyedCardEffect, AIDifficulty, ResponseTrapKind } from '../types/game';
import { execResponseTrap, isSolemnCard, nextFxId } from './duelEngine';
import { validateBanlist } from './banlist';
import { sound } from '../utils/audio';

// ============================================================================
// 1) شرعية المجموعة: 40-60 ورقة، 3 نسخ كحد أقصى، Extra حتى 15 + قائمة الحظر
// ============================================================================

export interface DeckLegality {
  ok: boolean;
  errors: string[];
}

export function validateDeckPreset(deck: DeckPreset): DeckLegality {
  const errors: string[] = [];

  if (deck.cards.length < 40) {
    errors.push(`المجموعة ناقصة: ${deck.cards.length} ورقة (الحد الأدنى الرسمي 40 ورقة)!`);
  }
  if (deck.cards.length > 60) {
    errors.push(`المجموعة زائدة: ${deck.cards.length} ورقة (الحد الأقصى الرسمي 60 ورقة)!`);
  }
  if (deck.extraDeck.length > 15) {
    errors.push(`الـ Extra Deck زائد: ${deck.extraDeck.length} ورقة (الحد الأقصى 15 ورقة)!`);
  }
  const sideDeck = deck.sideDeck ?? [];
  if (sideDeck.length > 15) {
    errors.push(`الـ Side Deck زائد: ${sideDeck.length} ورقة (الحد الأقصى 15 ورقة)!`);
  }

  const counts = new Map<string, { name: string; n: number }>();
  // Official 3-copy limit applies to the combined Main/Extra/Side Deck.
  for (const c of [...deck.cards, ...deck.extraDeck, ...sideDeck]) {
    const key = c.officialId !== undefined ? `off-${c.officialId}` : `nm-${c.nameEn}`;
    const prev = counts.get(key);
    if (prev) prev.n += 1;
    else counts.set(key, { name: c.name, n: 1 });
  }
  for (const { name, n } of counts.values()) {
    if (n > 3) {
      errors.push(`ممنوع أكثر من 3 نسخ من نفس الورقة: [${name}] موجودة ${n} مرات!`);
    }
  }

  // Official TCG banlist (data-driven; loaded from src/data/banlist.json).
  const banlistViolations = validateBanlist(deck.cards, deck.extraDeck, sideDeck);
  for (const v of banlistViolations) {
    errors.push(`مخالفة لقائمة الحظر: [${v.cardName}] — ${v.reason}`);
  }

  return { ok: errors.length === 0, errors };
}

// ============================================================================
// 2) حل السلسلة (Chain): التكلفة تُدفع أولاً، وآخر ورقة تُفعّل تُحل أولاً (LIFO)
// ============================================================================

export interface ChainResolution {
  attacker: Player;
  defender: Player;
  logs: string[];
  destroyedCards: DestroyedCardEffect[];
  battleEnded: boolean;
  attackCancelled: boolean;
}

export function resolveChain(
  attacker: Player,
  defender: Player,
  chain: ChainLink[],
  attackerSlotIndex: number
): ChainResolution {
  let att = { ...attacker };
  let def = { ...defender };
  const logs: string[] = [];
  const destroyedCards: DestroyedCardEffect[] = [];
  let battleEnded = false;
  let attackCancelled = false;

  if (chain.length === 0) {
    return { attacker: att, defender: def, logs, destroyedCards, battleEnded, attackCancelled };
  }

  // الخطوة 1: دفع التكاليف مقدماً (الحكم المهيب يدفع نصف نقاط الحياة) + تحديد الإلغاء
  const links = chain.map(l => ({ ...l }));
  links.forEach((link, i) => {
    if (link.kind !== 'solemn' || link.negated) return;
    const ownerIsAttacker = link.ownerSide === 'attacker';
    const payer = ownerIsAttacker ? att : def;
    const cost = Math.ceil(payer.lp / 2);
    if (ownerIsAttacker) att = { ...att, lp: Math.max(0, att.lp - cost) };
    else def = { ...def, lp: Math.max(0, def.lp - cost) };
    logs.push(
      `دفع ${ownerIsAttacker ? att.name : def.name} التكلفة مقدماً (${cost} نقطة حياة) لتفعيل [${link.card.name}]!`
    );
    // الحكم المهيب يلغي أحدث رابط سابق للخصم لم يُلغَ بعد
    for (let j = i - 1; j >= 0; j--) {
      if (!links[j].negated && links[j].ownerSide !== link.ownerSide) {
        links[j].negated = true;
        logs.push(`ألغى [${link.card.name}] تفعيل [${links[j].card.name}]!`);
        break;
      }
    }
  });

  sound.playTrap();

  // الخطوة 2: الحل بترتيب عكسي (LIFO) — آخر ورقة تُفعّل تُحل أولاً
  for (let i = links.length - 1; i >= 0; i--) {
    const link = links[i];
    if (link.negated) {
      logs.push(`تم تجاهل [${link.card.name}] لأنه أُلغي بالسلسلة!`);
      continue;
    }
    if (link.kind === 'solemn') {
      logs.push(`حُسم [${link.card.name}] بنجاح بعد دفع تكلفته مقدماً!`);
      continue;
    }

    // روابط الاستجابة مملوكة دائماً للمدافع (صاحب الفخ يُزال من ملعبه)
    const res = execResponseTrap(link.kind as ResponseTrapKind, att, def, attackerSlotIndex, link.trapSlotIndex);
    att = res.attacker;
    def = res.defender;
    logs.push(res.log);
    destroyedCards.push(...res.destroyedCards);
    if (res.battleEnded) battleEnded = true;
    if (res.attackCancelled) attackCancelled = true;
  }

  // قانون رسمي: كل ورقة تم تفعيلها في السلسلة تذهب للمقبرة بعد الحل —
  // بما فيها الورقة المُلغاة (إلغاء التفعيل يرسلها للمقبرة) وورقة الحكم المهيب نفسها
  for (const link of links) {
    const ownerIsDef = link.ownerSide === 'defender';
    const owner = ownerIsDef ? def : att;
    const st = owner.spellsTraps[link.trapSlotIndex];
    if (st && st.card.id === link.card.id) {
      const newST = [...owner.spellsTraps];
      newST[link.trapSlotIndex] = null;
      const moved: Player = { ...owner, spellsTraps: newST, graveyard: [...owner.graveyard, st.card] };
      if (ownerIsDef) def = moved;
      else att = moved;
    }
  }

  return { attacker: att, defender: def, logs, destroyedCards, battleEnded, attackCancelled };
}

// ============================================================================
// 3) استدعاء الطقوس: ورقة طقوس + وحش طقوس + قرابين بمجموع مستويات كافٍ
// ============================================================================

export function getRitualSpells(hand: Card[]): { index: number; card: Card }[] {
  return hand
    .map((card, index) => ({ card, index }))
    .filter(x => x.card.type === 'spell' && (x.card.subType === 'ritual' || x.card.effectId === 'ritual_summon'));
}

export function getRitualMonsters(hand: Card[]): { index: number; card: Card }[] {
  return hand
    .map((card, index) => ({ card, index }))
    .filter(x => x.card.type === 'monster' && x.card.subType === 'ritual');
}

export function executeRitualSummon(
  player: Player,
  opponent: Player,
  spellHandIndex: number,
  monsterHandIndex: number,
  tributeHandIndices: number[],
  tributeFieldSlots: number[],
  turn: number = 1
): {
  player: Player;
  opponent: Player;
  ritualMonster?: Card;
  message: string;
  destroyedCards: DestroyedCardEffect[];
  error?: string;
} {
  const spell = player.hand[spellHandIndex];
  const ritualMonster = player.hand[monsterHandIndex];

  if (!spell || spell.type !== 'spell' || !(spell.subType === 'ritual' || spell.effectId === 'ritual_summon')) {
    return { player, opponent, message: '', destroyedCards: [], error: 'اختر ورقة سحر طقوس صالحة من يدك!' };
  }
  if (!ritualMonster || ritualMonster.type !== 'monster' || ritualMonster.subType !== 'ritual') {
    return { player, opponent, message: '', destroyedCards: [], error: 'اختر وحش طقوس من يدك لاستدعائه!' };
  }

  if (new Set(tributeHandIndices).size !== tributeHandIndices.length || new Set(tributeFieldSlots).size !== tributeFieldSlots.length) {
    return { player, opponent, message: '', destroyedCards: [], error: 'لا يمكن استخدام نفس الورقة كقربان مرتين!' };
  }

  const needed = ritualMonster.level || 8;
  let totalLevels = 0;
  for (const hi of tributeHandIndices) {
    const c = player.hand[hi];
    if (!c || c.type !== 'monster' || hi === spellHandIndex || hi === monsterHandIndex) {
      return { player, opponent, message: '', destroyedCards: [], error: 'أحد قرابين اليد غير صالح!' };
    }
    totalLevels += c.level || 0;
  }
  for (const fs of tributeFieldSlots) {
    const m = player.monsters[fs];
    if (!m) {
      return { player, opponent, message: '', destroyedCards: [], error: 'أحد وحوش القربان في الملعب غير موجود!' };
    }
    totalLevels += m.card.level || 0;
  }

  if (totalLevels < needed) {
    return {
      player,
      opponent,
      message: '',
      destroyedCards: [],
      error: `مستويات القرابين (${totalLevels}) أقل من مستوى وحش الطقوس (${needed})!`,
    };
  }

  const newMonsters = [...player.monsters];
  const newGY = [...player.graveyard, spell];
  const destroyedCards: DestroyedCardEffect[] = [];

  for (const fs of tributeFieldSlots) {
    const m = newMonsters[fs];
    if (m) {
      newGY.push(m.card);
      destroyedCards.push({ id: `rit-${nextFxId()}-${fs}`, card: m.card, targetZone: 'graveyard', ownerSide: 'player' });
      newMonsters[fs] = null;
    }
  }

  const consumed = new Set([spellHandIndex, monsterHandIndex, ...tributeHandIndices]);
  const newHand: Card[] = [];
  player.hand.forEach((c, idx) => {
    if (consumed.has(idx)) {
      if (idx !== spellHandIndex && idx !== monsterHandIndex) newGY.push(c);
    } else {
      newHand.push(c);
    }
  });

  const emptySlot = newMonsters.findIndex(m => m === null);
  if (emptySlot === -1) {
    return { player, opponent, message: '', destroyedCards: [], error: 'لا توجد خانة وحوش فارغة لوحش الطقوس!' };
  }

  newMonsters[emptySlot] = {
    card: ritualMonster,
    position: 'face-up-atk',
    hasAttacked: false,
    canChangePosition: false,
    turnsOnField: 1,
    summonedTurn: turn,
    positionChangedTurn: null,
  };

  sound.playBossSummon();

  return {
    player: { ...player, hand: newHand, monsters: newMonsters, graveyard: newGY },
    opponent,
    ritualMonster,
    destroyedCards,
    message: `استدعاء طقوس مقدس! ضحى ${player.name} بقرابين مجموع مستوياتها ${totalLevels} لاستدعاء [${ritualMonster.name}]!`,
  };
}

// ============================================================================
// 4) ذكاء اصطناعي لردود السلسلة + التخلص من الورق الزائد
// ============================================================================

export interface ChainAIContext {
  attackerAtk: number;
  attackerCount: number;
  defenderLP: number;
  difficulty: AIDifficulty;
}

// يختار الكمبيوتر أفضل فخ للرد (أو null للتمرير)
export function aiPickChainCard(
  eligible: { slotIdx: number; card: Card; kind: string }[],
  ctx: ChainAIContext
): number | null {
  if (eligible.length === 0) return null;
  const { attackerAtk, attackerCount, defenderLP, difficulty } = ctx;

  if (difficulty === 'easy') {
    if (Math.random() < 0.35 && attackerAtk >= 1500) {
      return eligible[Math.floor(Math.random() * eligible.length)].slotIdx;
    }
    return null;
  }

  const byKind = (k: string) => eligible.find(e => e.kind === k)?.slotIdx ?? null;
  const passThreshold = difficulty === 'hard' ? 1200 : 1600;
  if (attackerAtk < passThreshold && attackerCount < 2) return null;

  // الأولوية: المرآة ضد الهجوم الجماعي/القوي، الأسطوانة للضرر المرتد القاتل
  if (attackerCount >= 2 || attackerAtk >= 2600) {
    const m = byKind('mirror');
    if (m !== null) return m;
  }
  if (attackerAtk >= 1800 && attackerAtk >= defenderLP) {
    const c = byKind('cylinder');
    if (c !== null) return c; // ارتداد قاتل ينهي المبارزة!
  }
  const order = ['mirror', 'cylinder', 'dprison', 'sakuretsu', 'negate'];
  for (const k of order) {
    const s = byKind(k);
    if (s !== null) return s;
  }
  return null;
}

// هل يربط الكمبيوتر بالحكم المهيب ضد رابط الخصم؟
export function aiWantsSolemn(
  aiLP: number,
  chainHasOpponentLink: boolean,
  threatenedDamage: number,
  difficulty: AIDifficulty
): boolean {
  if (!chainHasOpponentLink) return false;
  if (aiLP <= 1500) return false; // التكلفة غالية جداً
  if (difficulty === 'hard') return threatenedDamage >= 1500;
  if (difficulty === 'medium') return threatenedDamage >= 3000 && Math.random() < 0.5;
  return false;
}

// التخلص التلقائي من أضعف الورق عند تجاوز حد اليد (6)
export function discardWeakest(player: Player, count: number): { player: Player; discarded: Card[] } {
  const scored = player.hand.map((c, i) => ({
    i,
    score: c.isExodia ? 100000 : (c.atk ?? 0) + (c.def ?? 0) + (c.type === 'monster' ? 0 : 2500),
  }));
  scored.sort((a, b) => a.score - b.score);
  const dropIdx = new Set(scored.slice(0, count).map(s => s.i));
  const discarded: Card[] = [];
  const newHand: Card[] = [];
  player.hand.forEach((c, i) => {
    if (dropIdx.has(i)) discarded.push(c);
    else newHand.push(c);
  });
  return {
    player: { ...player, hand: newHand, graveyard: [...player.graveyard, ...discarded] },
    discarded,
  };
}

// هل هذه الورقة حكم مهيب صالح للربط؟
export function findSolemnInField(player: Player, turn: number): { slotIdx: number; card: Card } | null {
  for (let i = 0; i < player.spellsTraps.length; i++) {
    const st = player.spellsTraps[i];
    if (st && !st.isSet && isSolemnCard(st.card)) return { slotIdx: i, card: st.card };
    if (st && st.isSet && isSolemnCard(st.card) && (st.setTurn ?? 0) < turn) {
      return { slotIdx: i, card: st.card };
    }
  }
  return null;
}
