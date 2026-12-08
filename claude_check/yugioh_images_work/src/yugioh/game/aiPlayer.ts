import { Player, AIDifficulty, DestroyedCardEffect } from '../types/game';
import {
  getFirstEmptyMonsterSlot,
  getFirstEmptySpellSlot,
  summonMonster,
  setSpellTrap,
  activateSpellFromHand,
  executeFusionSummon,
  flipSummon,
  getEffectiveAtk,
  getEffectiveDef,
} from './duelEngine';
import { discardWeakest } from './rulesEngine';

export interface AIBattleOrder {
  atkIdx: number;
  defIdx?: number;
}

export interface AIActionResult {
  aiPlayer: Player;
  humanPlayer: Player;
  logs: string[];
  destroyedCards: DestroyedCardEffect[];
  battleOrders: AIBattleOrder[];
  aiDeckedOut?: boolean;
}

export function runAITurn(
  ai: Player,
  human: Player,
  difficulty: AIDifficulty = 'medium',
  turn: number = 1,
  isFirstTurn: boolean = false
): AIActionResult {
  let aiPlayer = { ...ai };
  let humanPlayer = { ...human };
  const logs: string[] = [];
  const destroyedCards: DestroyedCardEffect[] = [];
  const battleOrders: AIBattleOrder[] = [];

  // 1) تفعيل السحر في المرحلة الرئيسية
  for (let pass = 0; pass < 2; pass++) {
    const playableSpells = aiPlayer.hand
      .map((card, index) => ({ card, index }))
      .filter(item => item.card.type === 'spell');

    let acted = false;
    for (const item of playableSpells) {
      const eff = item.card.effectId;
      const isPoly = eff === 'polymerization' || item.card.officialId === 24094653;

      if (isPoly && aiPlayer.extraDeck.length > 0 && difficulty !== 'easy') {
        const monHand = aiPlayer.hand
          .map((c, i) => ({ c, i }))
          .filter(x => x.c.type === 'monster');
        if (monHand.length >= 2) {
          const fusRes = executeFusionSummon(aiPlayer, humanPlayer, item.index, 0, [monHand[0].i, monHand[1].i], [], turn);
          if (!fusRes.error) {
            aiPlayer = fusRes.player;
            humanPlayer = fusRes.opponent;
            destroyedCards.push(...fusRes.destroyedCards);
            logs.push(`[الكمبيوتر] ${fusRes.message}`);
            acted = true;
            break;
          }
        }
        continue;
      }

      const isHighImpact =
        eff === 'pot_of_greed' ||
        eff === 'graceful_charity' ||
        item.card.subType === 'field' ||
        (eff === 'raigeki' && humanPlayer.monsters.filter(Boolean).length >= 1) ||
        (eff === 'feather_duster' && humanPlayer.spellsTraps.filter(Boolean).length >= 1) ||
        (eff === 'dark_hole' &&
          humanPlayer.monsters.filter(Boolean).length > aiPlayer.monsters.filter(Boolean).length) ||
        eff === 'swords_of_revealing_light' ||
        (eff === 'monster_reborn' &&
          (aiPlayer.graveyard.some(c => c.type === 'monster') ||
            humanPlayer.graveyard.some(c => c.type === 'monster')));

      if (difficulty === 'easy' && Math.random() > 0.5) continue;

      if (isHighImpact || difficulty === 'hard') {
        const spellResult = activateSpellFromHand(aiPlayer, humanPlayer, item.index, turn);
        // نفاد مجموعة الكمبيوتر أثناء السحب = خسارته فوراً
        if (spellResult.deckOut) {
          logs.push('[الكمبيوتر] نفدت أوراق مجموعته أثناء السحب!');
          return {
            aiPlayer: spellResult.player,
            humanPlayer: spellResult.opponent,
            logs,
            destroyedCards: [...destroyedCards, ...spellResult.destroyedCards],
            battleOrders: [],
            aiDeckedOut: true,
          };
        }
        if (!spellResult.error && !spellResult.needsFusionPicker) {
          aiPlayer = spellResult.player;
          humanPlayer = spellResult.opponent;
          destroyedCards.push(...spellResult.destroyedCards);
          logs.push(`[الكمبيوتر] ${spellResult.message}`);
          acted = true;
          break;
        }
      }
    }
    if (!acted) break;
  }

  // 2) وضع الفخاخ مقلوبة
  const playableTraps = aiPlayer.hand
    .map((card, index) => ({ card, index }))
    .filter(item => item.card.type === 'trap');

  if (playableTraps.length > 0) {
    const emptySTSlot = getFirstEmptySpellSlot(aiPlayer);
    if (emptySTSlot !== -1) {
      const setResult = setSpellTrap(aiPlayer, playableTraps[0].index, emptySTSlot, turn);
      if (!setResult.error) {
        aiPlayer = setResult.player;
        logs.push(`[الكمبيوتر] وضع ورقة فخ مقلوبة في منطقة السحر والفخاخ.`);
      }
    }
  }

  // 3) الاستدعاء العادي / بالتضحية
  if (!aiPlayer.normalSummonedThisTurn) {
    const monstersInHand = aiPlayer.hand
      .map((card, index) => ({ card, index }))
      .filter(item => item.card.type === 'monster')
      .sort((a, b) => (b.card.atk || 0) - (a.card.atk || 0));

    const activeMonsters = aiPlayer.monsters
      .map((slot, index) => ({ slot, index }))
      .filter(item => item.slot !== null);

    let summoned = false;

    if (difficulty !== 'easy' && activeMonsters.length >= 2) {
      const lv7Plus = monstersInHand.find(m => (m.card.tributesRequired || 0) === 2);
      if (lv7Plus) {
        const sortedWeak = [...activeMonsters].sort(
          (a, b) => (a.slot!.card.atk || 0) - (b.slot!.card.atk || 0)
        );
        const tributeIndices = [sortedWeak[0].index, sortedWeak[1].index];
        const res = summonMonster(aiPlayer, humanPlayer, lv7Plus.index, tributeIndices[0], 'face-up-atk', tributeIndices, turn);
        if (!res.error) {
          aiPlayer = res.player;
          humanPlayer = res.opponent;
          destroyedCards.push(...res.destroyedCards);
          logs.push(`[الكمبيوتر] ${res.message}`);
          summoned = true;
        }
      }
    }

    if (!summoned && difficulty !== 'easy' && activeMonsters.length >= 1) {
      const lv56 = monstersInHand.find(m => (m.card.tributesRequired || 0) === 1);
      if (lv56) {
        const sortedWeak = [...activeMonsters].sort(
          (a, b) => (a.slot!.card.atk || 0) - (b.slot!.card.atk || 0)
        );
        const tributeIndices = [sortedWeak[0].index];
        const res = summonMonster(aiPlayer, humanPlayer, lv56.index, tributeIndices[0], 'face-up-atk', tributeIndices, turn);
        if (!res.error) {
          aiPlayer = res.player;
          humanPlayer = res.opponent;
          destroyedCards.push(...res.destroyedCards);
          logs.push(`[الكمبيوتر] ${res.message}`);
          summoned = true;
        }
      }
    }

    if (!summoned) {
      const lv14 = monstersInHand.find(m => (m.card.tributesRequired || 0) === 0);
      if (lv14) {
        const emptySlot = getFirstEmptyMonsterSlot(aiPlayer);
        if (emptySlot !== -1) {
          const pos = (lv14.card.atk || 0) >= (lv14.card.def || 0) ? 'face-up-atk' : 'face-down-def';
          const res = summonMonster(aiPlayer, humanPlayer, lv14.index, emptySlot, pos, [], turn);
          if (!res.error) {
            aiPlayer = res.player;
            humanPlayer = res.opponent;
            destroyedCards.push(...res.destroyedCards);
            logs.push(`[الكمبيوتر] ${res.message}`);
            summoned = true;
          }
        }
      }
    }
  }

  // 3ب) قلب الوحوش المقلوبة من الأدوار السابقة (لا يستهلك الاستدعاء العادي)
  for (let i = 0; i < aiPlayer.monsters.length; i++) {
    const mSlot = aiPlayer.monsters[i];
    if (!mSlot || mSlot.position !== 'face-down-def') continue;
    if ((mSlot.summonedTurn ?? 0) >= turn) continue;
    if (difficulty === 'easy' && Math.random() < 0.6) continue;
    const toAtk = (mSlot.card.atk || 0) >= (mSlot.card.def || 0);
    const flipRes = flipSummon(aiPlayer, i, turn, toAtk);
    if (!flipRes.error) {
      aiPlayer = flipRes.player;
      logs.push(`[الكمبيوتر] ${flipRes.message}`);
    }
  }

  // 4) حد اليد الرسمي (6 ورقات في نهاية الدور): تخلص تلقائي من الأضعف
  if (aiPlayer.hand.length > 6) {
    const drop = discardWeakest(aiPlayer, aiPlayer.hand.length - 6);
    aiPlayer = drop.player;
    if (drop.discarded.length > 0) {
      logs.push(`[الكمبيوتر] تخلص من ${drop.discarded.length} ورقة زائدة للمقبرة (حد اليد 6).`);
    }
  }

  // 5) التخطيط للهجوم — اللاعب الذي يبدأ لا يملك Battle Phase في دوره الأول.
  // في TCG الرسمي، الوحش يمكنه الهجوم في نفس الدور الذي استُدعي فيه.
  const canAttack =
    !isFirstTurn && (!aiPlayer.swordsOfRevealingTurns || aiPlayer.swordsOfRevealingTurns <= 0);
  if (canAttack) {
    for (let i = 0; i < aiPlayer.monsters.length; i++) {
      const myMonster = aiPlayer.monsters[i];
      if (!myMonster || myMonster.position !== 'face-up-atk' || myMonster.hasAttacked) continue;
      const humanMonsters = humanPlayer.monsters
        .map((slot, index) => ({ slot, index }))
        .filter(item => item.slot !== null);

      if (humanMonsters.length === 0) {
        battleOrders.push({ atkIdx: i });
      } else {
        const myAtk = getEffectiveAtk(myMonster.card, aiPlayer, humanPlayer);
        let chosen: number | null = null;
        if (difficulty === 'easy') {
          // سهل: يهاجم أول هدف دائماً
          chosen = humanMonsters[0].index;
        } else {
          // يبحث عن أفضل صفقة يفوز بها
          for (const target of humanMonsters) {
            const tDefending = target.slot!.position !== 'face-up-atk';
            const statToBeat = tDefending
              ? getEffectiveDef(target.slot!.card, humanPlayer, aiPlayer)
              : getEffectiveAtk(target.slot!.card, humanPlayer, aiPlayer);
            if (myAtk > statToBeat) {
              chosen = target.index;
              break;
            }
          }
          // صعب: إذا لم يجد صفقة رابحة، يهاجم الأضعف لكسر الدرع وإلحاق الضرر
          if (chosen === null && difficulty === 'hard') {
            chosen = humanMonsters.reduce((best, cur) => {
              const bestStat = best.slot!.position === 'face-up-atk'
                ? getEffectiveAtk(best.slot!.card, humanPlayer, aiPlayer)
                : getEffectiveDef(best.slot!.card, humanPlayer, aiPlayer);
              const curStat = cur.slot!.position === 'face-up-atk'
                ? getEffectiveAtk(cur.slot!.card, humanPlayer, aiPlayer)
                : getEffectiveDef(cur.slot!.card, humanPlayer, aiPlayer);
              return curStat < bestStat ? cur : best;
            }).index;
          }
        }
        if (chosen !== null) battleOrders.push({ atkIdx: i, defIdx: chosen });
      }
    }
  } else if (isFirstTurn) {
    logs.push('[الكمبيوتر] لا يمكن الهجوم في الدور الأول حسب القوانين الرسمية!');
  }

  return { aiPlayer, humanPlayer, logs, destroyedCards, battleOrders };
}
