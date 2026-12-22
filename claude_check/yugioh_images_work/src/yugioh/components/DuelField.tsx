import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Player, Card, TurnPhase, MonsterPosition, MonsterSlot, DestroyedCardEffect } from '../types/game';
import { CardView } from './CardView';
import { CardDetailModal } from './CardDetailModal';
import { MonsterSummonAnimation } from './MonsterSummonAnimation';
import { StandingMonster, AttackFx } from './StandingMonster';
import { ArenaBackdrop, type ArenaQuality } from './ArenaBackdrop';
import { isBigMonster } from '../utils/bigMonster';
import {
  summonMonster,
  setSpellTrap,
  activateSpellFromHand,
  activateSetCardFromField,
  executeAttack,
  executeFusionSummon,
  getFirstEmptyMonsterSlot,
  getFirstEmptySpellSlot,
  drawCard,
  checkExodiaWin,
  getEffectiveAtk,
  getEffectiveDef,
  getEligibleResponseTraps,
  changeMonsterPosition,
  flipSummon,
  isJinzoOnField,
} from '../game/duelEngine';
import {
  resolveChain,
  findSolemnInField,
  getRitualSpells,
  executeRitualSummon,
  aiPickChainCard,
  aiWantsSolemn,
} from '../game/rulesEngine';
import { ChainModal, DiscardModal, RitualModal } from './DuelModals';
import { ChainLink, ResponseTrapKind, AIDifficulty } from '../types/game';
import { mustSkipOpeningDraw, projectHand } from '../game/visibility';
import { sound } from '../utils/audio';
import { useFitScale, ARENA_DESIGN_WIDTH } from '../utils/useFitScale';
import {
  Swords,
  RotateCw,
  Flame,
  Volume2,
  VolumeX,
  History,
  ChevronRight,
  Sparkles,
  Wifi,
  Ban,
  Layers,
} from 'lucide-react';

interface DuelFieldProps {
  player: Player;
  opponent: Player;
  currentPhase: TurnPhase;
  isPlayerTurn: boolean;
  turnNumber: number;
  gameMode: 'ai' | 'pass_and_play' | 'local_p2p';
  noBattleFirstTurn: boolean;
  aiDifficulty?: AIDifficulty;
  externalDestroyed?: DestroyedCardEffect[];
  onUpdateState: (
    newPlayer: Player,
    newOpponent: Player,
    logMsg?: string,
    destroyed?: DestroyedCardEffect[]
  ) => void;
  onPhaseChange: (nextPhase: TurnPhase) => void;
  onEndTurn: () => void;
  onTriggerBossSummon: (card: Card) => void;
  onExodiaVictory: (winnerName: string) => void;
  onDeckOut: (winnerName: string) => void;
  onSurrender: () => void;
  logs: string[];
}

export const DuelField: React.FC<DuelFieldProps> = ({
  player,
  opponent,
  currentPhase,
  isPlayerTurn,
  turnNumber,
  gameMode,
  noBattleFirstTurn,
  aiDifficulty,
  externalDestroyed,
  onUpdateState,
  onPhaseChange,
  onEndTurn,
  onTriggerBossSummon,
  onExodiaVictory,
  onDeckOut,
  onSurrender,
  logs,
}) => {
  const [inspectCard, setInspectCard] = useState<{
    card: Card;
    isInHand: boolean;
    isOnField: boolean;
    isSetSpellTrap?: boolean;
    handIndex?: number;
    fieldSlot?: number;
    effAtk?: number;
    effDef?: number;
  } | null>(null);

  const [selectedAttackerSlot, setSelectedAttackerSlot] = useState<number | null>(null);

  const [pendingTributeData, setPendingTributeData] = useState<{
    handCardIndex: number;
    card: Card;
    position: MonsterPosition;
    tributesRequired: number;
    selectedSlotIndices: number[];
  } | null>(null);

  // Fusion Summon Picker Modal State
  const [fusionPicker, setFusionPicker] = useState<{
    polyHandIndex: number;
    selectedExtraIdx: number;
    selectedHandMatIndices: number[];
    selectedFieldMatSlots: number[];
  } | null>(null);

  // Pile Viewer Modal (Graveyard / Banished / Extra Deck)
  const [viewingPile, setViewingPile] = useState<{ title: string; cards: Card[] } | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [isMuted, setIsMuted] = useState(sound.getMuted());

  // Destruction Animation & Screen Shake
  const [flyingDestroyed, setFlyingDestroyed] = useState<DestroyedCardEffect[]>([]);
  const [isShaking, setIsShaking] = useState(false);

  // Monster summon emergence animation
  const [summonAnimation, setSummonAnimation] = useState<Card | null>(null);

  // Arena backdrop: default to the 1080p layers (≈650KB) because this is an
  // offline Android app; the 4K layers are opt-in and remembered per device.
  const [arenaQuality, setArenaQuality] = useState<ArenaQuality>(() => {
    try {
      const saved = localStorage.getItem('ygo-arena-quality');
      if (saved === 'uhd' || saved === 'hd') return saved;
    } catch {
      /* storage unavailable (private mode) — fall through to default */
    }
    return 'hd';
  });
  const [arenaEnabled, setArenaEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ygo-arena-off') !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('ygo-arena-quality', arenaQuality);
      localStorage.setItem('ygo-arena-off', arenaEnabled ? '0' : '1');
    } catch {
      /* ignore quota / privacy-mode failures */
    }
  }, [arenaQuality, arenaEnabled]);

  // الوحوش القوية: قفزة الهجوم ورجوع الوحش إلى الكارت قبل أن يطير الكارت للمقبرة
  const attackBusyUntil = useRef(0);
  const getRetreatDelay = () => Math.max(0, attackBusyUntil.current - Date.now());

  const triggerDestructionAnims = (items: DestroyedCardEffect[]) => {
    if (!items || items.length === 0) return;
    // تأجيل بسيط حتى تُحسب حركة الهجوم بعد تحديث الحالة، ثم ننتظر انتهاءها
    setTimeout(() => {
      const retreatExtra = items.some(i => isBigMonster(i.card)) ? 700 : 0;
      const wait = getRetreatDelay() + retreatExtra;
      setTimeout(() => {
        setFlyingDestroyed(items);
        setIsShaking(true);
        setTimeout(() => setIsShaking(false), 500);
        setTimeout(() => setFlyingDestroyed([]), 1000);
      }, wait);
    }, 0);
  };

  useEffect(() => {
    if (externalDestroyed && externalDestroyed.length > 0) {
      triggerDestructionAnims(externalDestroyed);
    }
  }, [externalDestroyed]);

  const toggleSound = () => {
    const next = !isMuted;
    sound.setMuted(next);
    setIsMuted(next);
  };

  const activeMonstersCount = player.monsters.filter(Boolean).length;
  const opponentHandView = projectHand(opponent.hand, {
    conceal: true,
    revealedIds: new Set(opponent.revealedHandIds ?? []),
  });
  const skipOpeningDraw = mustSkipOpeningDraw(turnNumber);

  // توسيط الحلبة: مقياس بصري يضمن عدم قص أي عنصر على الشاشات الصغيرة
  const { outerRef, innerRef, scale, height, innerWidth } = useFitScale(ARENA_DESIGN_WIDTH);

  // كشف هجوم الوحوش القوية (من اللاعب أو الكمبيوتر أو الجهاز الآخر) وحساب قفزتها نحو الهدف
  const prevMonsters = useRef<{ p: (MonsterSlot | null)[]; o: (MonsterSlot | null)[] } | null>(null);
  const lastAttackTarget = useRef<{ atkIdx: number; defIdx?: number } | null>(null);
  const fxNonce = useRef(0);
  const [attackFx, setAttackFx] = useState<Record<string, AttackFx>>({});

  useLayoutEffect(() => {
    const prev = prevMonsters.current;
    prevMonsters.current = { p: player.monsters, o: opponent.monsters };
    if (!prev || currentPhase !== 'battle') return;

    const atkSide: 'p' | 'o' = isPlayerTurn ? 'p' : 'o';
    const defSide: 'p' | 'o' = atkSide === 'p' ? 'o' : 'p';
    const atkNow = atkSide === 'p' ? player.monsters : opponent.monsters;
    const atkPrev = atkSide === 'p' ? prev.p : prev.o;
    const defNow = atkSide === 'p' ? opponent.monsters : player.monsters;
    const defPrev = atkSide === 'p' ? prev.o : prev.p;

    const found: Record<string, AttackFx> = {};
    atkPrev.forEach((pr, idx) => {
      if (!pr || !isBigMonster(pr.card) || pr.position !== 'face-up-atk' || pr.hasAttacked) return;
      const cur = atkNow[idx];
      const attacked = cur ? cur.card.id === pr.card.id && cur.hasAttacked : true;
      if (!attacked) return;

      let defIdx: number | undefined;
      const lt = lastAttackTarget.current;
      if (atkSide === 'p' && lt && lt.atkIdx === idx) {
        defIdx = lt.defIdx;
      } else {
        const changed = defPrev.findIndex((d, i) => {
          const n = defNow[i];
          return !!d && (!n || n.card.id !== d.card.id || n.position !== d.position);
        });
        const first = defPrev.findIndex(Boolean);
        defIdx = changed >= 0 ? changed : first >= 0 ? first : undefined;
      }

      const src = document.querySelector(`[data-mslot="${atkSide}-${idx}"]`);
      const tgt = document.querySelector(`[data-mslot="${defSide}-${defIdx ?? 2}"]`);
      if (!src || !tgt) return;
      const a = src.getBoundingClientRect();
      const b = tgt.getBoundingClientRect();
      const k = scale || 1;
      const dx = defIdx !== undefined ? (b.left + b.width / 2 - (a.left + a.width / 2)) / k : 0;
      const rawDy = (b.top + b.height / 2 - (a.top + a.height / 2)) / k;
      const dy = defIdx !== undefined ? rawDy : rawDy * 0.85;
      found[`${atkSide}-${idx}`] = { nonce: ++fxNonce.current, dx, dy };
    });

    if (Object.keys(found).length > 0) {
      lastAttackTarget.current = null;
      attackBusyUntil.current = Date.now() + 760;
      setAttackFx(old => ({ ...old, ...found }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.monsters, opponent.monsters]);

  // Handle Summon with Tribute logic
  const initiateSummon = (handIndex: number, position: MonsterPosition) => {
    const card = player.hand[handIndex];
    if (!card) return;

    const tributesReq =
      card.tributesRequired ?? (card.level ? (card.level <= 4 ? 0 : card.level <= 6 ? 1 : 2) : 0);

    // Check Kaiser Sea Horse single-tribute shortcut for LIGHT Lv 7+
    const hasKaiserOnField =
      card.attribute === 'LIGHT' &&
      player.monsters.some(m => m && m.card.effectId === 'double_tribute_light');

    const minTributesNeeded = hasKaiserOnField && tributesReq === 2 ? 1 : tributesReq;

    if (tributesReq > 0) {
      if (activeMonstersCount < minTributesNeeded) {
        alert(
          `لا يمكنك استدعاء [${card.name}] لأنك لا تملك ${tributesReq} وحش في الميدان لتقديمهم كقربان!`
        );
        return;
      }
      setPendingTributeData({
        handCardIndex: handIndex,
        card,
        position,
        tributesRequired: tributesReq,
        selectedSlotIndices: [],
      });
      return;
    }

    const emptySlot = getFirstEmptyMonsterSlot(player);
    if (emptySlot === -1) {
      alert('لا توجد منطقة وحوش فارغة في الميدان!');
      return;
    }

    const res = summonMonster(player, opponent, handIndex, emptySlot, position, [], turnNumber);
    if (res.error) {
      alert(res.error);
      return;
    }

    if (res.destroyedCards.length > 0) {
      triggerDestructionAnims(res.destroyedCards);
    }

    onUpdateState(res.player, res.opponent, res.message, res.destroyedCards);

    if (res.destroyedCards.length === 0 && !isBigMonster(card)) {
      // الوحوش الضعيفة: نفس الأنيميشن القديم. الوحوش القوية تخرج من الكارت على الحلبة نفسها.
      setSummonAnimation(card);
    }
  };

  const handleTributeSlotClick = (slotIdx: number) => {
    if (!pendingTributeData) return;
    if (!player.monsters[slotIdx]) return;

    const current = [...pendingTributeData.selectedSlotIndices];
    if (current.includes(slotIdx)) {
      setPendingTributeData({
        ...pendingTributeData,
        selectedSlotIndices: current.filter(i => i !== slotIdx),
      });
      return;
    }

    current.push(slotIdx);

    // Check if single Kaiser Sea Horse suffices for LIGHT Lv 7+
    const chosenCard = player.monsters[slotIdx]?.card;
    const isKaiserShortcut =
      current.length === 1 &&
      pendingTributeData.card.attribute === 'LIGHT' &&
      chosenCard?.effectId === 'double_tribute_light';

    if (current.length === pendingTributeData.tributesRequired || isKaiserShortcut) {
      const card = pendingTributeData.card;
      const targetSlot = current[0];
      const pos = pendingTributeData.position;

      const res = summonMonster(
        player,
        opponent,
        pendingTributeData.handCardIndex,
        targetSlot,
        pos,
        current,
        turnNumber
      );

      setPendingTributeData(null);

      if (res.error) {
        alert(res.error);
        return;
      }

      if (res.destroyedCards.length > 0) {
        triggerDestructionAnims(res.destroyedCards);
      }

      onUpdateState(res.player, res.opponent, res.message, res.destroyedCards);

      if (card.isGod || (card.level && card.level >= 7)) {
        onTriggerBossSummon(card);
      }
      // الوحوش القوية تخرج من الكارت على الحلبة بدل نافذة الاستدعاء
      if (!isBigMonster(card)) setSummonAnimation(card);
    } else {
      setPendingTributeData({
        ...pendingTributeData,
        selectedSlotIndices: current,
      });
    }
  };

  // Handle Spell Activation
  const handleActivateSpell = (handIndex: number) => {
    const res = activateSpellFromHand(player, opponent, handIndex, turnNumber);
    if (res.needsFusionPicker) {
      // ابدأ باختيار أول وحش فيوجن متاح فعلاً (وليس ببطاقة غير قابلة للدمج)
      const firstFusionIdx = player.extraDeck.findIndex(fc => fc.isFusion);
      if (firstFusionIdx === -1) {
        alert('لا توجد وحوش فيوجن (Fusion) في الـ Extra Deck لديك! وحوش Synchro/Xyz/Link لا تُستدعى بالبلمرة.');
        return;
      }
      const firstHandMonster = player.hand.findIndex(c => c.type === 'monster');
      const secondHandMonster = player.hand.findIndex((c, i) => i !== firstHandMonster && c.type === 'monster');
      const autoMats =
        firstHandMonster !== -1 && secondHandMonster !== -1
          ? [firstHandMonster, secondHandMonster]
          : firstHandMonster !== -1
          ? [firstHandMonster]
          : [];
      setFusionPicker({
        polyHandIndex: handIndex,
        selectedExtraIdx: firstFusionIdx,
        selectedHandMatIndices: autoMats,
        selectedFieldMatSlots: [],
      });
      return;
    }

    if (res.error) {
      alert(res.error);
      return;
    }

    if (res.destroyedCards.length > 0) {
      triggerDestructionAnims(res.destroyedCards);
    }

    if (checkExodiaWin(res.player.hand)) {
      onExodiaVictory(player.name);
      return;
    }

    onUpdateState(res.player, res.opponent, res.message, res.destroyedCards);
  };

  const handleConfirmFusion = () => {
    if (!fusionPicker) return;
    const totalMaterials =
      fusionPicker.selectedHandMatIndices.length + fusionPicker.selectedFieldMatSlots.length;
    if (totalMaterials < 2) {
      alert('اختر وحشين على الأقل من يدك أو ملعبك كمواد للانصهار!');
      return;
    }

    const res = executeFusionSummon(
      player,
      opponent,
      fusionPicker.polyHandIndex,
      fusionPicker.selectedExtraIdx,
      fusionPicker.selectedHandMatIndices,
      fusionPicker.selectedFieldMatSlots,
      turnNumber
    );

    if (res.error) {
      alert(res.error);
      return;
    }

    setFusionPicker(null);
    if (res.destroyedCards.length > 0) {
      triggerDestructionAnims(res.destroyedCards);
    }
    onUpdateState(res.player, res.opponent, res.message, res.destroyedCards);

    if (res.fusionMonster) {
      onTriggerBossSummon(res.fusionMonster);
    }
  };

  // Handle Setting Spell / Trap
  const handleSetSpellTrap = (handIndex: number) => {
    const emptySlot = getFirstEmptySpellSlot(player);
    if (emptySlot === -1) {
      alert('لا توجد منطقة سحر/فخاخ فارغة في الميدان!');
      return;
    }

    const res = setSpellTrap(player, handIndex, emptySlot, turnNumber);
    if (res.error) {
      alert(res.error);
      return;
    }

    onUpdateState(res.player, opponent, `وضع ${player.name} بطاقة مقلوبة في منطقة السحر والفخاخ.`);
  };

  const handleActivateSetCard = (slotIndex: number) => {
    const res = activateSetCardFromField(player, opponent, slotIndex, turnNumber);
    if (res.error) {
      alert(res.error);
      return;
    }

    if (res.destroyedCards.length > 0) {
      triggerDestructionAnims(res.destroyedCards);
    }

    if (checkExodiaWin(res.player.hand)) {
      onExodiaVictory(player.name);
      return;
    }

    onUpdateState(res.player, res.opponent, res.message, res.destroyedCards);
  };

  const handleMonsterClick = (slotIdx: number, isOpponent: boolean) => {
    if (pendingTributeData && !isOpponent) {
      handleTributeSlotClick(slotIdx);
      return;
    }

    if (!isPlayerTurn || currentPhase !== 'battle') {
      const mSlot = isOpponent ? opponent.monsters[slotIdx] : player.monsters[slotIdx];
      if (mSlot) {
        if (isOpponent && mSlot.position === 'face-down-def') {
          alert('هذا الوحش مقلوب في وضع الدفاع لا يمكن رؤية تفاصيله قبل الهجوم عليه!');
          return;
        }
        const effAtk = isOpponent
          ? getEffectiveAtk(mSlot.card, opponent, player)
          : getEffectiveAtk(mSlot.card, player, opponent);
        const effDef = isOpponent
          ? getEffectiveDef(mSlot.card, opponent, player)
          : getEffectiveDef(mSlot.card, player, opponent);

        setInspectCard({
          card: mSlot.card,
          isInHand: false,
          isOnField: !isOpponent,
          fieldSlot: slotIdx,
          effAtk,
          effDef,
        });
      }
      return;
    }

    if (!isOpponent) {
      const slot = player.monsters[slotIdx];
      if (!slot) return;
      if (slot.position !== 'face-up-atk') {
        alert('يمكن فقط للوحوش في وضع الهجوم إعلان هجوم!');
        return;
      }
      if (slot.hasAttacked) {
        alert('هذا الوحش قام بالهجوم بالفعل في هذا الدور!');
        return;
      }
      if (noBattleFirstTurn) {
        alert('ممنوع الهجوم في الدور الأول حسب القوانين الرسمية!');
        return;
      }
      if (battleEndedThisTurn) {
        alert('انتهت مرحلة المعركة بتأثير فخ!');
        return;
      }
      if (player.swordsOfRevealingTurns && player.swordsOfRevealingTurns > 0) {
        alert(`سيوف الضوء الكاشف تمنعك من الهجوم لمدة ${player.swordsOfRevealingTurns} دور!`);
        return;
      }
      setSelectedAttackerSlot(slotIdx);
    } else {
      if (selectedAttackerSlot === null) {
        const slot = opponent.monsters[slotIdx];
        if (slot && slot.position !== 'face-down-def') {
          setInspectCard({
            card: slot.card,
            isInHand: false,
            isOnField: false,
            effAtk: getEffectiveAtk(slot.card, opponent, player),
            effDef: getEffectiveDef(slot.card, opponent, player),
          });
        }
        return;
      }

      startChain(selectedAttackerSlot, slotIdx);
    }
  };

  const handleDirectAttack = () => {
    if (selectedAttackerSlot === null) return;
    const oppMonsters = opponent.monsters.filter(Boolean);
    if (oppMonsters.length > 0) {
      alert('لا يمكنك شن هجوم مباشر طالما يملك الخصم وحوشاً في الميدان!');
      return;
    }

    startChain(selectedAttackerSlot, undefined);
  };

  const handleChangeMonsterPosition = (slotIdx: number) => {
    const res = changeMonsterPosition(player, slotIdx, turnNumber);
    if (res.error) {
      alert(res.error);
      return;
    }
    onUpdateState(res.player, opponent, res.message);
  };

  const handleFlipSummon = (slotIdx: number) => {
    const res = flipSummon(player, slotIdx, turnNumber, true);
    if (res.error) {
      alert(res.error);
      return;
    }
    onUpdateState(res.player, opponent, res.message);
  };

  const handleManualDraw = () => {
    if (!isPlayerTurn || currentPhase !== 'draw') return;
    // Official rule: the player who goes first does not draw during the first turn.
    if (mustSkipOpeningDraw(turnNumber)) {
      onUpdateState(player, opponent, 'الدور الأول: اللاعب الأول لا يسحب ورقة.');
      onPhaseChange('standby');
      return;
    }
    const drawRes = drawCard(player, 'normal');
    if (drawRes.alreadyDrawn) {
      alert('لقد سحبت ورقة بداية هذا الدور بالفعل!');
      return;
    }
    if (drawRes.deckOut) {
      onDeckOut(opponent.name);
      return;
    }

    if (checkExodiaWin(drawRes.player.hand)) {
      onExodiaVictory(player.name);
      return;
    }

    onUpdateState(drawRes.player, opponent, `سحب ${player.name} بطاقة جديدة.`);
    onPhaseChange('standby');
  };

  // ================= السلسلة (Chain) + حد اليد + الطقوس =================
  const [chainState, setChainState] = useState<{
    atkIdx: number;
    defIdx?: number;
    chain: ChainLink[];
    priority: 'attacker' | 'defender';
    passes: number;
  } | null>(null);
  const [battleEndedThisTurn, setBattleEndedThisTurn] = useState(false);
  const [discardState, setDiscardState] = useState<{ need: number; selected: number[] } | null>(null);
  const [ritualOpen, setRitualOpen] = useState(false);

  useEffect(() => {
    setBattleEndedThisTurn(false);
    setChainState(null);
    setSelectedAttackerSlot(null);
  }, [turnNumber, isPlayerTurn]);

  const startChain = (atkIdx: number, defIdx?: number) => {
    const atkSlot = player.monsters[atkIdx];
    if (!atkSlot) return;
    lastAttackTarget.current = { atkIdx, defIdx };
    setSelectedAttackerSlot(null);
    // إعلان الهجوم وحده لا يفتح سلسلة إن لم يوجد رد صالح؛ الحكم المهيب لا يرد على الهجوم ذاته.
    const defEl = getEligibleResponseTraps(opponent, player, turnNumber);
    if (defEl.length === 0) {
      const cres = executeAttack(player, opponent, atkIdx, defIdx, turnNumber);
      if (cres.destroyedCards.length > 0) triggerDestructionAnims(cres.destroyedCards);
      onUpdateState(cres.attacker, cres.defender, cres.combatLog, cres.destroyedCards);
      return;
    }
    setChainState({ atkIdx, defIdx, chain: [], priority: 'defender', passes: 0 });
  };

  const chainAddResponse = (slotIdx: number, kind: ResponseTrapKind) => {
    if (!chainState) return;
    if (chainState.chain.some(l => l.ownerSide === chainState.priority && l.trapSlotIndex === slotIdx)) return;
    const ownerField = chainState.priority === 'defender' ? opponent : player;
    const card = ownerField.spellsTraps[slotIdx]?.card;
    if (!card) return;
    const link: ChainLink = {
      id: `chain-${Date.now()}-${slotIdx}`,
      ownerSide: chainState.priority,
      card,
      trapSlotIndex: slotIdx,
      kind,
    };
    sound.playTrap();
    setChainState({
      ...chainState,
      chain: [...chainState.chain, link],
      priority: chainState.priority === 'defender' ? 'attacker' : 'defender',
      passes: 0,
    });
  };

  const chainAddSolemn = (slotIdx: number) => {
    if (!chainState) return;
    if (chainState.chain.some(l => l.ownerSide === chainState.priority && l.trapSlotIndex === slotIdx)) return;
    const ownerField = chainState.priority === 'defender' ? opponent : player;
    const card = ownerField.spellsTraps[slotIdx]?.card;
    if (!card) return;
    const link: ChainLink = {
      id: `chain-sol-${Date.now()}`,
      ownerSide: chainState.priority,
      card,
      trapSlotIndex: slotIdx,
      kind: 'solemn',
    };
    sound.playTrap();
    setChainState({
      ...chainState,
      chain: [...chainState.chain, link],
      priority: chainState.priority === 'defender' ? 'attacker' : 'defender',
      passes: 0,
    });
  };

  const chainPass = () => {
    if (!chainState) return;
    const passes = chainState.passes + 1;
    if (passes >= 2) {
      resolveAndContinue(chainState);
      return;
    }
    setChainState({ ...chainState, priority: chainState.priority === 'defender' ? 'attacker' : 'defender', passes });
  };

  const resolveAndContinue = (st: { atkIdx: number; defIdx?: number; chain: ChainLink[] }) => {
    const res = resolveChain(player, opponent, st.chain, st.atkIdx);
    if (res.destroyedCards.length > 0) triggerDestructionAnims(res.destroyedCards);
    if (res.logs.length > 0) {
      onUpdateState(res.attacker, res.defender, res.logs.join(' | '), res.destroyedCards);
    }
    if (res.battleEnded) {
      // Negating an attack consumes that monster's attack for this turn.
      const atkMonsters = [...res.attacker.monsters];
      if (atkMonsters[st.atkIdx]) atkMonsters[st.atkIdx] = { ...atkMonsters[st.atkIdx]!, hasAttacked: true };
      const endedAttacker = { ...res.attacker, monsters: atkMonsters };
      setBattleEndedThisTurn(true);
      onUpdateState(endedAttacker, res.defender, 'انتهت مرحلة المعركة بتأثير الفخ! انتقل للتجهيز 2 أو أنهِ الدور.', res.destroyedCards);
      setChainState(null);
      return;
    }
    if (res.attackCancelled) {
      // Magic Cylinder negates this attack only; the Battle Phase continues.
      const atkMonsters = [...res.attacker.monsters];
      if (atkMonsters[st.atkIdx]) atkMonsters[st.atkIdx] = { ...atkMonsters[st.atkIdx]!, hasAttacked: true };
      onUpdateState(
        { ...res.attacker, monsters: atkMonsters },
        res.defender,
        'تم إلغاء هذا الهجوم؛ الوحش استهلك هجومه وتستمر مرحلة المعركة.',
        res.destroyedCards
      );
      setChainState(null);
      return;
    }
    const atk = res.attacker.monsters[st.atkIdx];
    if (!atk || atk.position !== 'face-up-atk') {
      onUpdateState(res.attacker, res.defender, 'تبدد الهجوم — الوحش المهاجم لم يعد في وضع الهجوم!', res.destroyedCards);
      setChainState(null);
      return;
    }
    const cres = executeAttack(res.attacker, res.defender, st.atkIdx, st.defIdx, turnNumber);
    if (cres.destroyedCards.length > 0) triggerDestructionAnims(cres.destroyedCards);
    onUpdateState(cres.attacker, cres.defender, cres.combatLog, cres.destroyedCards);
    setChainState(null);
  };

  // رد الكمبيوتر التلقائي داخل السلسلة (عندما تكون الأولوية للمدافع وهو AI)
  useEffect(() => {
    const autoDefendSide = gameMode === 'ai' || gameMode === 'local_p2p';
    if (!chainState || !autoDefendSide || chainState.priority !== 'defender') return;
    const snapshot = chainState;
    const timer = setTimeout(() => {
      const atkSlot = player.monsters[snapshot.atkIdx];
      const atkAtk = atkSlot ? getEffectiveAtk(atkSlot.card, player, opponent) : 0;
      const atkCount = player.monsters.filter(m => m && m.position === 'face-up-atk' && !m.hasAttacked).length;
      const eligible = getEligibleResponseTraps(opponent, player, turnNumber);
      const pick = aiPickChainCard(
        eligible.map(e => ({ slotIdx: e.slotIdx, card: e.card, kind: e.kind as string })),
        {
          attackerAtk: atkAtk,
          attackerCount: Math.max(1, atkCount),
          defenderLP: opponent.lp,
          difficulty: aiDifficulty || 'medium',
        }
      );
      if (pick !== null) {
        const kind = eligible.find(e => e.slotIdx === pick)?.kind;
        if (kind) {
          chainAddResponse(pick, kind);
          return;
        }
      }
      if (snapshot.chain.length > 0) {
        const solemn = findSolemnInField(opponent, turnNumber);
        if (solemn && aiWantsSolemn(opponent.lp, true, atkAtk, aiDifficulty || 'medium')) {
          chainAddSolemn(solemn.slotIdx);
          return;
        }
      }
      chainPass();
    }, 750);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chainState, gameMode, turnNumber]);

  // حد اليد الرسمي (6): تخلص قبل إنهاء الدور
  const handleEndTurnClick = () => {
    if (!isPlayerTurn) return;
    // End Phase is an explicit phase; resolve its effects before the turn handoff.
    if (currentPhase !== 'end') {
      onPhaseChange('end');
      return;
    }
    if (player.hand.length > 6) {
      setDiscardState({ need: player.hand.length - 6, selected: [] });
      return;
    }
    onEndTurn();
  };

  const handleConfirmDiscard = () => {
    if (!discardState || discardState.selected.length !== discardState.need) return;
    const dropSet = new Set(discardState.selected);
    const dropped: Card[] = [];
    const newHand: Card[] = [];
    player.hand.forEach((c, i) => {
      if (dropSet.has(i)) dropped.push(c);
      else newHand.push(c);
    });
    setDiscardState(null);
    onUpdateState(
      { ...player, hand: newHand, graveyard: [...player.graveyard, ...dropped] },
      opponent,
      `تخلص ${player.name} من ${dropped.length} ورقة زائدة إلى المقبرة (حد اليد 6).`
    );
    onEndTurn();
  };

  // تأكيد استدعاء الطقوس
  const handleConfirmRitual = (spellIdx: number, monsterIdx: number, handTribs: number[], fieldTribs: number[]) => {
    const res = executeRitualSummon(player, opponent, spellIdx, monsterIdx, handTribs, fieldTribs, turnNumber);
    if (res.error) {
      alert(res.error);
      return;
    }
    setRitualOpen(false);
    if (res.destroyedCards.length > 0) triggerDestructionAnims(res.destroyedCards);
    onUpdateState(res.player, res.opponent, res.message, res.destroyedCards);
    if (res.ritualMonster && (res.ritualMonster.level || 0) >= 7) {
      onTriggerBossSummon(res.ritualMonster);
    }
  };


  return (
    <div
      className={`relative min-h-screen w-full flex flex-col justify-between bg-radial from-stone-900 via-[#120c0a] to-[#080504] text-amber-100 select-none overflow-x-hidden p-1.5 sm:p-3 ${
        isShaking ? 'animate-shake' : ''
      }`}
    >
      {/* "The Verdant Sanctum" — real 3D parallax stone arena (was a flat dotted placeholder) */}
      <ArenaBackdrop quality={arenaQuality} enabled={arenaEnabled} />

      {/* Fallback texture, kept faint so the arena reads even before layers decode */}
      <div className="pointer-events-none absolute inset-0 z-0 opacity-10 bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:24px_24px]" />

      {/* Flying Destroyed Cards & Shatter Light Burst Overlay */}
      {flyingDestroyed.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div className="relative flex gap-4 items-center justify-center">
            <div className="absolute w-52 h-52 rounded-full border-4 border-amber-400 bg-amber-500/20 animate-shatter-ring" />
            {flyingDestroyed.map(item => (
              <div
                key={item.id}
                className={
                  item.targetZone === 'banished' ? 'animate-fly-banish' : 'animate-fly-gy'
                }
              >
                <CardView card={item.card} size="md" showHoverEffect={false} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Bar: Opponent Profile, Turn Phases, Controls */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 bg-black/80 backdrop-blur-md px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl border border-amber-500/50 shadow-xl shadow-amber-950/40">
        <div className="flex items-center gap-2.5">
          <div className="relative w-9 h-9 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-red-500 shadow-md">
            <img src={opponent.avatar} alt={opponent.name} className="w-full h-full object-cover" />
          </div>
          <div className="text-right" dir="rtl">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs sm:text-sm text-stone-200">{opponent.name}</span>
              {!isPlayerTurn && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 border border-amber-500 text-amber-300 animate-pulse">
                  دوره الآن
                </span>
              )}
              {gameMode === 'local_p2p' && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-950 border border-cyan-500 text-cyan-300 flex items-center gap-1">
                  <Wifi className="w-2.5 h-2.5" /> محلي P2P
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <div className="w-20 sm:w-36 h-2.5 sm:h-3 bg-stone-900 rounded-full overflow-hidden border border-amber-700/60 p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-red-500 to-amber-500 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (opponent.lp / 8000) * 100))}%` }}
                />
              </div>
              <span className={`font-mono text-xs sm:text-base font-black tabular-nums ${opponent.lp <= 2000 ? 'text-red-400 animate-pulse' : 'text-amber-300'}`}>
                {opponent.lp} LP
              </span>
              {(opponent.swordsOfRevealingTurns ?? 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[10px] font-black bg-cyan-950 border border-cyan-500 text-cyan-300 whitespace-nowrap animate-pulse" title="سيوف الضوء الكاشف تمنعه من الهجوم">
                  🗡️ ×{opponent.swordsOfRevealingTurns}
                </span>
              )}
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 whitespace-nowrap" title="عدد أوراق يد الخصم">
                🂠 {opponent.hand.length}
              </span>
            </div>
          </div>
        </div>

        {/* Turn Phases Bar */}
        <div className="flex flex-col items-center">
          <span className="text-[10px] sm:text-xs text-amber-400 font-semibold">
            الدور #{turnNumber} - {isPlayerTurn ? 'دورك أنت' : 'دور الخصم'}
          </span>
          <div className="flex items-center gap-1 mt-1 bg-stone-950/90 px-2 py-1 rounded-xl border border-amber-800/50">
            {(['draw', 'standby', 'main1', 'battle', 'main2', 'end'] as TurnPhase[]).map(phase => {
              const phaseLabels: Record<TurnPhase, string> = {
                draw: 'سحب',
                standby: 'استعداد',
                main1: 'تجهيز 1',
                battle: 'هجوم',
                main2: 'تجهيز 2',
                end: 'إنهاء',
              };
              const isActive = currentPhase === phase;
              return (
                <span
                  key={phase}
                  className={`px-1 sm:px-2.5 py-0.5 rounded text-[8px] sm:text-xs font-bold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-md shadow-amber-500/40 scale-105'
                      : 'text-stone-400'
                  }`}
                >
                  {phaseLabels[phase]}
                </span>
              );
            })}
          </div>
        </div>

        {/* Tools */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleSound}
            className="p-1.5 sm:p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 transition cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => {
              if (!arenaEnabled) {
                setArenaEnabled(true);
              } else {
                setArenaQuality(q => (q === 'hd' ? 'uhd' : 'hd'));
              }
            }}
            onContextMenu={e => {
              e.preventDefault();
              setArenaEnabled(v => !v);
            }}
            title={
              arenaEnabled
                ? `الحلبة ثلاثية الأبعاد مفعّلة — ${arenaQuality === 'hd' ? '1080p (موصى به)' : '4K (أثقل)'} — اضغط للتبديل`
                : 'الحلبة مطفّية — اضغط للتشغيل'
            }
            className="p-1.5 sm:p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 transition cursor-pointer flex items-center gap-1"
          >
            <Layers className={`w-4 h-4 ${arenaEnabled ? '' : 'opacity-40'}`} />
            <span className="text-[10px] hidden sm:inline">{arenaEnabled ? arenaQuality.toUpperCase() : 'حلبة'}</span>
          </button>
          <button
            onClick={() => setShowLogs(!showLogs)}
            className="p-1.5 sm:p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 transition cursor-pointer flex items-center gap-1"
          >
            <History className="w-4 h-4" />
            <span className="text-[10px] hidden sm:inline">السجل</span>
          </button>
          <button
            onClick={() => {
              if (confirm('هل أنت متأكد من الانسحاب؟')) onSurrender();
            }}
            className="px-2.5 py-1 rounded-xl bg-red-950/80 hover:bg-red-900 border border-red-700/60 text-red-200 text-xs font-bold cursor-pointer"
          >
            استسلام
          </button>
        </div>
      </header>

      {/* Main Duel Arena Field */}
      <div
        ref={outerRef}
        className="relative z-10 my-1.5 w-full max-w-6xl mx-auto overflow-hidden"
        style={{ height: height ?? 'auto' }}
      >
        <div
          ref={innerRef}
          className="flex flex-col justify-center items-center"
          style={{ width: innerWidth, maxWidth: 'none', margin: '0 auto', transform: `scale(${scale})`, transformOrigin: 'top center' }}
        >
        {/* Opponent Field Side */}
        <div className="w-full bg-black/45 backdrop-blur-xs rounded-2xl p-2 sm:p-3 border border-red-900/30 mb-1.5">
          {/* Opponent hand: card backs only, unless an effect legally revealed specific cards. */}
          <div
            className="flex items-center justify-center gap-1 mb-2 overflow-x-auto"
            aria-label={`يد الخصم مخفية، ${opponent.hand.length} ورقة`}
          >
            <span className="shrink-0 text-[9px] font-bold text-stone-400 px-1">يد الخصم</span>
            {opponentHandView.length === 0 ? (
              <span className="text-[9px] text-stone-500">فارغة</span>
            ) : (
              opponentHandView.map(slot =>
                slot.kind === 'back' ? (
                  <CardView key={slot.key} size="xs" isFaceDown showHoverEffect={false} />
                ) : (
                  <CardView
                    key={slot.key}
                    size="xs"
                    card={slot.card}
                    showHoverEffect={false}
                    onClick={() =>
                      setInspectCard({ card: slot.card, isInHand: false, isOnField: false })
                    }
                  />
                )
              )
            )}
          </div>
          {/* Opponent Backrow: Field Spell + 5 Spell/Trap + Graveyard + Banished + Deck */}
          <div className="flex justify-center items-center gap-1 sm:gap-2.5 mb-2 flex-nowrap">
            {/* Field Spell Zone */}
            <div className="relative flex flex-col items-center">
              <div
                onClick={() => {
                  if (opponent.fieldSpell) {
                    setInspectCard({ card: opponent.fieldSpell, isInHand: false, isOnField: false });
                  }
                }}
                className="border border-emerald-700/60 rounded-lg p-0.5 bg-emerald-950/20 cursor-pointer"
                title="منطقة ورقة الميدان للخصم"
              >
                <CardView size="xs" card={opponent.fieldSpell} showHoverEffect={false} />
              </div>
              <span className="text-[8px] text-emerald-400/70">الميدان</span>
            </div>

            {opponent.spellsTraps.map((slot, idx) => (
              <div key={`opp-st-${idx}`} className="relative">
                <CardView
                  size="sm"
                  card={slot?.card}
                  isFaceDown={slot?.isSet}
                  onClick={() => {
                    if (slot && !slot.isSet) {
                      setInspectCard({ card: slot.card, isInHand: false, isOnField: false });
                    }
                  }}
                />
              </div>
            ))}

            {/* Right Piles: Graveyard + Banished + Deck */}
            <div className="flex gap-1 items-center">
              {/* Opponent Banished */}
              <div
                onClick={() =>
                  setViewingPile({ title: `الورق المستبعد للخصم (${opponent.banished.length})`, cards: opponent.banished })
                }
                className="cursor-pointer relative rounded-lg border border-cyan-800/60 bg-cyan-950/30 p-0.5 flex flex-col items-center"
                title="منطقة المستبعد للخصم"
              >
                <CardView size="xs" card={opponent.banished[opponent.banished.length - 1] || null} showHoverEffect={false} />
                <span className="absolute -top-1 -right-1 bg-cyan-900 border border-cyan-500 rounded-full px-1 text-[8px] font-bold text-cyan-200 flex items-center gap-0.5">
                  <Ban className="w-2 h-2" /> {opponent.banished.length}
                </span>
              </div>

              {/* Opponent Graveyard */}
              <div
                onClick={() =>
                  setViewingPile({ title: `مقبرة ${opponent.name} (${opponent.graveyard.length})`, cards: opponent.graveyard })
                }
                className="cursor-pointer relative rounded-lg border border-stone-600 bg-stone-900/90 p-0.5"
                title="مقبرة الخصم"
              >
                <CardView size="xs" card={opponent.graveyard[opponent.graveyard.length - 1] || null} showHoverEffect={false} />
                <span className="absolute -top-1 -right-1 bg-stone-800 border border-stone-500 rounded-full px-1 text-[9px] font-bold text-amber-300">
                  {opponent.graveyard.length}
                </span>
              </div>

              {/* Opponent Deck */}
              <div className={`relative rounded-lg border bg-stone-950 p-0.5 ${opponent.deck.length <= 5 ? 'border-red-500 animate-pulse' : 'border-amber-900'}`} title={opponent.deck.length <= 5 ? 'مجموعة الخصم أوشكت على النفاد!' : 'مجموعة الخصم'}>
                <CardView size="xs" isFaceDown={true} showHoverEffect={false} />
                <span className="absolute -top-1 -right-1 bg-amber-900 border border-amber-600 rounded-full px-1 text-[9px] font-bold text-amber-200">
                  {opponent.deck.length}
                </span>
              </div>
            </div>
          </div>

          {/* Opponent Monster Row: Extra Deck + 5 Monster Zones */}
          <div className="flex justify-center items-center gap-1 sm:gap-2.5">
            <div className="border border-purple-800/60 rounded-lg p-0.5 bg-purple-950/20 relative">
              <CardView size="sm" isFaceDown={true} showHoverEffect={false} />
              <span className="absolute -top-1 -right-1 bg-purple-900 text-purple-200 text-[8px] px-1 rounded-full border border-purple-600">
                {opponent.extraDeck.length}
              </span>
            </div>

            {opponent.monsters.map((slot, idx) => (
              <div key={`opp-mon-${idx}`} data-mslot={`o-${idx}`} className="relative">
                <CardView
                  size="sm"
                  card={slot?.card}
                  position={slot?.position}
                  displayAtk={slot ? getEffectiveAtk(slot.card, opponent, player) : undefined}
                  displayDef={slot ? getEffectiveDef(slot.card, opponent, player) : undefined}
                  isTargetable={selectedAttackerSlot !== null && isPlayerTurn && currentPhase === 'battle'}
                  onClick={() => handleMonsterClick(idx, true)}
                />
                <StandingMonster slot={slot} attackFx={attackFx[`o-${idx}`]} getRetreatDelay={getRetreatDelay} />
              </div>
            ))}

            {selectedAttackerSlot !== null &&
              isPlayerTurn &&
              currentPhase === 'battle' &&
              opponent.monsters.filter(Boolean).length === 0 && (
                <button
                  onClick={handleDirectAttack}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 text-white font-black text-xs sm:text-sm shadow-xl shadow-red-500/50 animate-bounce cursor-pointer flex items-center gap-1.5"
                >
                  <Flame className="w-4 h-4 text-yellow-300" />
                  <span>هجوم مباشر!</span>
                </button>
              )}
          </div>
        </div>

        {/* Center Alerts */}
        {pendingTributeData && (
          <div className="w-full bg-purple-950/90 border-2 border-purple-500 p-2 rounded-xl text-center text-xs sm:text-sm text-purple-200 mb-1.5 animate-pulse flex flex-col sm:flex-row items-center justify-between gap-1 px-3 sm:px-4">
            <span>
              اختر {pendingTributeData.tributesRequired} وحش من ملعبك كقربان لاستدعاء [{pendingTributeData.card.name}] (محدد: {pendingTributeData.selectedSlotIndices.length})
            </span>
            <button
              onClick={() => setPendingTributeData(null)}
              className="text-xs bg-black/70 px-2.5 py-1 rounded hover:bg-black text-purple-300 cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        )}

        {selectedAttackerSlot !== null && (
          <div className="w-full bg-red-950/90 border-2 border-red-500 p-2 rounded-xl text-center text-xs sm:text-sm text-red-200 mb-1.5 animate-pulse flex flex-col sm:flex-row items-center justify-between gap-1 px-3 sm:px-4">
            <span className="flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-red-400" />
              [{player.monsters[selectedAttackerSlot]?.card.name}] جاهز للهجوم! انقر على وحش الخصم أو زر الهجوم المباشر.
            </span>
            <button
              onClick={() => setSelectedAttackerSlot(null)}
              className="text-xs bg-black/70 px-2.5 py-1 rounded hover:bg-black text-red-300 cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        )}

        {/* Player Field Side */}
        <div className="w-full bg-black/45 backdrop-blur-xs rounded-2xl p-2 sm:p-3 border border-amber-700/40">
          {/* Player Monster Row: Extra Deck + 5 Monster Zones */}
          <div className="flex justify-center items-center gap-1 sm:gap-2.5 mb-2">
            {/* Extra Deck / Fusion Zone */}
            <div
              onClick={() =>
                setViewingPile({
                  title: `مجموعة الاندماج (Extra Deck / Fusion - ${player.extraDeck.length})`,
                  cards: player.extraDeck,
                })
              }
              className="border-2 border-purple-600/70 rounded-lg p-0.5 bg-purple-950/30 relative cursor-pointer hover:border-purple-400"
              title="Extra Deck / Fusion"
            >
              <CardView
                size="sm"
                card={player.extraDeck[0] || null}
                isFaceDown={player.extraDeck.length === 0}
                showHoverEffect={false}
              />
              <span className="absolute -top-1 -right-1 bg-purple-800 text-purple-100 text-[8px] px-1 rounded-full border border-purple-400 font-bold">
                F:{player.extraDeck.length}
              </span>
            </div>

            {player.monsters.map((slot, idx) => {
              const isTributeSelected = pendingTributeData?.selectedSlotIndices.includes(idx);
              const isAttacker = selectedAttackerSlot === idx;
              return (
                <div key={`pl-mon-${idx}`} data-mslot={`p-${idx}`} className="relative">
                  <CardView
                    size="sm"
                    card={slot?.card}
                    position={slot?.position}
                    displayAtk={slot ? getEffectiveAtk(slot.card, player, opponent) : undefined}
                    displayDef={slot ? getEffectiveDef(slot.card, player, opponent) : undefined}
                    isSelected={isAttacker}
                    isTributeSelected={isTributeSelected}
                    isPlayable={
                      isPlayerTurn &&
                      currentPhase === 'battle' &&
                      slot?.position === 'face-up-atk' &&
                      !slot.hasAttacked
                    }
                    onClick={() => handleMonsterClick(idx, false)}
                  />
                  <StandingMonster slot={slot} attackFx={attackFx[`p-${idx}`]} getRetreatDelay={getRetreatDelay} />
                  {slot && isPlayerTurn && (currentPhase === 'main1' || currentPhase === 'main2') && (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        handleChangeMonsterPosition(idx);
                      }}
                      className="absolute -top-1 -left-1 p-0.5 rounded-full bg-stone-800 text-amber-300 hover:bg-stone-700 shadow border border-amber-600/40 cursor-pointer hidden sm:block"
                      title="تبديل هجوم / دفاع"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Player Backrow: Field Spell + 5 Spell/Trap + Banished + Graveyard + Deck */}
          <div className="flex justify-center items-center gap-1 sm:gap-2.5 flex-nowrap">
            {/* Player Field Spell Zone */}
            <div className="relative flex flex-col items-center">
              <div
                onClick={() => {
                  if (player.fieldSpell) {
                    setInspectCard({ card: player.fieldSpell, isInHand: false, isOnField: false });
                  }
                }}
                className="border-2 border-emerald-700/70 rounded-lg p-0.5 bg-emerald-950/30 cursor-pointer"
                title="منطقة ورقة الميدان"
              >
                <CardView size="xs" card={player.fieldSpell} showHoverEffect={false} />
              </div>
              <span className="text-[8px] text-emerald-400 font-bold">ورقة الميدان</span>
            </div>

            {player.spellsTraps.map((slot, idx) => (
              <div key={`pl-st-${idx}`} className="relative">
                <CardView
                  size="sm"
                  card={slot?.card}
                  isFaceDown={slot?.isSet}
                  isPlayable={isPlayerTurn && !!slot?.isSet && (currentPhase === 'main1' || currentPhase === 'main2')}
                  onClick={() => {
                    if (slot) {
                      setInspectCard({
                        card: slot.card,
                        isInHand: false,
                        isOnField: true,
                        isSetSpellTrap: slot.isSet,
                        fieldSlot: idx,
                      });
                    }
                  }}
                />
              </div>
            ))}

            {/* Right Piles: Banished + Graveyard + Deck */}
            <div className="flex gap-1 items-center">
              {/* Player Banished Zone */}
              <div
                onClick={() =>
                  setViewingPile({ title: `منطقة الورق المستبعد (${player.banished.length})`, cards: player.banished })
                }
                className="cursor-pointer relative rounded-lg border-2 border-cyan-700/70 bg-cyan-950/30 p-0.5 flex flex-col items-center"
                title="الورق المستبعد"
              >
                <CardView size="xs" card={player.banished[player.banished.length - 1] || null} showHoverEffect={false} />
                <span className="absolute -top-1 -right-1 bg-cyan-800 border border-cyan-400 rounded-full px-1 text-[8px] font-bold text-cyan-100 flex items-center gap-0.5">
                  <Ban className="w-2 h-2" /> {player.banished.length}
                </span>
              </div>

              {/* Player Graveyard */}
              <div
                onClick={() =>
                  setViewingPile({ title: `مقبرة ${player.name} (${player.graveyard.length})`, cards: player.graveyard })
                }
                className="cursor-pointer relative rounded-lg border-2 border-stone-600 bg-stone-900/90 p-0.5 hover:border-amber-400"
                title="المقبرة (Graveyard)"
              >
                <CardView size="xs" card={player.graveyard[player.graveyard.length - 1] || null} showHoverEffect={false} />
                <span className="absolute -top-1 -right-1 bg-stone-800 border border-amber-500 rounded-full px-1 text-[9px] font-bold text-amber-300">
                  {player.graveyard.length}
                </span>
              </div>

              {/* Player Deck (Right side!) */}
              <div
                onClick={handleManualDraw}
                className={`relative rounded-lg border-2 bg-stone-950 p-0.5 cursor-pointer transition ${
                  isPlayerTurn && currentPhase === 'draw'
                    ? 'border-yellow-400 ring-2 ring-yellow-400 animate-pulse'
                    : player.deck.length <= 5
                      ? 'border-red-500 animate-pulse'
                      : 'border-amber-700 hover:border-amber-400'
                }`}
                title="المجموعة الرئيسية (Deck) - اضغط للسحب"
              >
                <CardView size="xs" isFaceDown={true} showHoverEffect={false} />
                <span className="absolute -top-1 -right-1 bg-amber-800 border border-amber-400 rounded-full px-1.5 text-[9px] font-black text-amber-100">
                  {player.deck.length}
                </span>
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Bottom Dock: Player LP, Turn Controls, Hand Cards */}
      <footer className="relative z-20 flex flex-col gap-2 bg-black/85 backdrop-blur-md p-2 rounded-2xl border border-amber-800/40 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/40 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="relative w-9 h-9 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-emerald-400 shadow-md">
              <img src={player.avatar} alt={player.name} className="w-full h-full object-cover" />
            </div>
            <div className="text-right" dir="rtl">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xs sm:text-sm text-amber-300">{player.name}</span>
                {isPlayerTurn && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 border border-emerald-500 text-emerald-300 animate-pulse">
                    دورك الحالي
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="w-20 sm:w-36 h-2.5 sm:h-3 bg-stone-900 rounded-full overflow-hidden border border-amber-700/60 p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-emerald-500 via-yellow-400 to-amber-500 transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, (player.lp / 8000) * 100))}%` }}
                  />
                </div>
                <span className={`font-mono text-xs sm:text-base font-black tabular-nums ${player.lp <= 2000 ? 'text-red-400 animate-pulse' : 'text-emerald-400'}`}>
                  {player.lp} LP
                </span>
                {(player.swordsOfRevealingTurns ?? 0) > 0 && (
                  <span className="px-1.5 py-0.5 rounded text-[8px] sm:text-[10px] font-black bg-cyan-950 border border-cyan-500 text-cyan-300 whitespace-nowrap animate-pulse" title="سيوف الضوء الكاشف تمنعك من الهجوم">
                    🗡️ ×{player.swordsOfRevealingTurns}
                  </span>
                )}
              </div>
            </div>
          </div>

          {isPlayerTurn ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {currentPhase === 'draw' && skipOpeningDraw && (
                <button
                  onClick={handleManualDraw}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-stone-700 to-stone-600 hover:from-stone-600 text-amber-100 font-black text-xs sm:text-sm shadow-md cursor-pointer"
                >
                  لا سحب في الدور الأول — متابعة
                </button>
              )}
              {currentPhase === 'draw' && !skipOpeningDraw && (
                <button
                  onClick={handleManualDraw}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 text-black font-black text-xs sm:text-sm shadow-md animate-bounce cursor-pointer"
                >
                  سحب ورقة (Draw)
                </button>
              )}

              {currentPhase === 'standby' && (
                <button
                  onClick={() => onPhaseChange('main1')}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 text-black font-black text-xs sm:text-sm shadow cursor-pointer"
                >
                  متابعة إلى المرحلة الرئيسية (Main 1)
                </button>
              )}

              {currentPhase === 'main1' && !noBattleFirstTurn && (
                <button
                  onClick={() => onPhaseChange('battle')}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 text-white font-bold text-xs sm:text-sm shadow cursor-pointer flex items-center gap-1"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>دخول مرحلة الهجوم</span>
                </button>
              )}
              {currentPhase === 'main1' && noBattleFirstTurn && (
                <div className="px-3 py-1.5 rounded-xl bg-stone-900 border border-amber-700/40 text-amber-300/80 text-xs font-bold">
                  ⛔ لا هجوم في الدور الأول (قانون رسمي)
                </div>
              )}

              {currentPhase === 'battle' && (
                <button
                  onClick={() => onPhaseChange('main2')}
                  className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs sm:text-sm border border-amber-700/50 cursor-pointer"
                >
                  إنهاء الهجوم (تجهيز 2)
                </button>
              )}

              {isPlayerTurn && (currentPhase === 'main1' || currentPhase === 'main2') && getRitualSpells(player.hand).length > 0 && (
                <button
                  onClick={() => setRitualOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 text-white font-bold text-xs sm:text-sm shadow cursor-pointer"
                >
                  🌀 استدعاء طقوس
                </button>
              )}
              {currentPhase !== 'draw' && (
                <button
                  onClick={handleEndTurnClick}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-indigo-700 to-purple-700 hover:from-indigo-600 text-white font-bold text-xs sm:text-sm shadow-lg cursor-pointer flex items-center gap-1"
                >
                  <span>{currentPhase === 'end' ? 'إنهاء الدور' : 'الانتقال إلى End Phase'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="px-4 py-1.5 rounded-xl bg-stone-900 border border-amber-700/40 text-amber-300 text-xs font-bold animate-pulse">
              في انتظار الخصم لإنهاء دوره...
            </div>
          )}
        </div>

        {/* Player Hand */}
        <div className="flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2.5 overflow-x-auto py-1 px-2 custom-scrollbar">
          <span className={`shrink-0 text-[10px] sm:text-xs font-black whitespace-nowrap px-2 py-1 rounded-lg border ${player.hand.length > 6 ? 'text-red-300 border-red-500 bg-red-950/60 animate-pulse' : 'text-stone-400 border-stone-700/60 bg-black/40'}`} title="حد اليد الرسمي 6 ورقات">
            🂠 اليد: {player.hand.length}/6
          </span>
          {player.hand.length === 0 ? (
            <div className="text-xs text-stone-500 py-4">يدك فارغة تماماً!</div>
          ) : (
            player.hand.map((card, idx) => {
              const tributesReq =
                card.tributesRequired ?? (card.level ? (card.level <= 4 ? 0 : card.level <= 6 ? 1 : 2) : 0);
              const isPlayable =
                isPlayerTurn &&
                (currentPhase === 'main1' || currentPhase === 'main2') &&
                ((card.type === 'monster' &&
                  !player.normalSummonedThisTurn &&
                  activeMonstersCount >= tributesReq) ||
                  card.type === 'spell' ||
                  card.type === 'trap');

              return (
                <div key={`hand-${card.id}-${idx}`} className="relative shrink-0">
                  <CardView
                    size="sm"
                    card={card}
                    isPlayable={isPlayable}
                    onClick={() => {
                      setInspectCard({
                        card,
                        isInHand: true,
                        isOnField: false,
                        handIndex: idx,
                        effAtk: card.type === 'monster' ? getEffectiveAtk(card, player, opponent) : undefined,
                        effDef: card.type === 'monster' ? getEffectiveDef(card, player, opponent) : undefined,
                      });
                    }}
                  />
                </div>
              );
            })
          )}
        </div>
      </footer>

      {/* Chain Modal */}
      {chainState &&
        (() => {
          const atkCard = player.monsters[chainState.atkIdx]?.card;
          const atkAtk = atkCard ? getEffectiveAtk(atkCard, player, opponent) : 0;
          const manualDefend = gameMode === 'pass_and_play';
          const usedByDef = (idx: number) => chainState.chain.some(l => l.ownerSide === 'defender' && l.trapSlotIndex === idx);
          const usedByAtk = (idx: number) => chainState.chain.some(l => l.ownerSide === 'attacker' && l.trapSlotIndex === idx);
          const defEligible = getEligibleResponseTraps(opponent, player, turnNumber).filter(e => !usedByDef(e.slotIdx));
          // جينزو على الملعب = كل الفخاخ معطلة بما فيها الحكم المهيب
          const jinzoActive = isJinzoOnField(player, opponent);
          const rawDefSolemn =
            chainState.chain.length > 0 && !jinzoActive ? findSolemnInField(opponent, turnNumber) : null;
          const rawAtkSolemn =
            chainState.chain.length > 0 && !jinzoActive ? findSolemnInField(player, turnNumber) : null;
          const defSolemn = rawDefSolemn && !usedByDef(rawDefSolemn.slotIdx) ? rawDefSolemn : null;
          const atkSolemn = rawAtkSolemn && !usedByAtk(rawAtkSolemn.slotIdx) ? rawAtkSolemn : null;
          const isDef = chainState.priority === 'defender';
          return (
            <ChainModal
              attackerName={player.name}
              defenderName={opponent.name}
              attackerCardName={atkCard?.name || 'وحش'}
              attackerAtk={atkAtk}
              chain={chainState.chain}
              prioritySide={chainState.priority}
              prioritySideName={isDef ? opponent.name : player.name}
              responseOptions={isDef && manualDefend ? defEligible : []}
              autoNote={isDef && !manualDefend ? '⏳ الرد التلقائي للمدافع — تُفعّل الفخاخ الأنسب تلقائياً' : undefined}
              solemnOption={isDef ? defSolemn : atkSolemn}
              solemnCost={Math.ceil((isDef ? opponent.lp : player.lp) / 2)}
              onAddResponse={(slotIdx, kind) => chainAddResponse(slotIdx, kind)}
              onAddSolemn={slotIdx => chainAddSolemn(slotIdx)}
              onPass={chainPass}
            />
          );
        })()}

      {/* Discard Modal (hand limit 6) */}
      {discardState && (
        <DiscardModal
          hand={player.hand}
          need={discardState.need}
          selected={discardState.selected}
          onToggle={idx =>
            setDiscardState(prev => {
              if (!prev) return prev;
              if (prev.selected.includes(idx)) return { ...prev, selected: prev.selected.filter(i => i !== idx) };
              if (prev.selected.length >= prev.need) return prev;
              return { ...prev, selected: [...prev.selected, idx] };
            })
          }
          onConfirm={handleConfirmDiscard}
        />
      )}

      {/* Ritual Modal */}
      {ritualOpen && (
        <RitualModal
          hand={player.hand}
          fieldMonsters={player.monsters}
          onConfirm={handleConfirmRitual}
          onCancel={() => setRitualOpen(false)}
        />
      )}

      {/* Card Detail Modal */}
      {inspectCard && (
        <CardDetailModal
          card={inspectCard.card}
          effectiveAtk={inspectCard.effAtk}
          effectiveDef={inspectCard.effDef}
          onClose={() => setInspectCard(null)}
          canPlay={isPlayerTurn && (inspectCard.isInHand || inspectCard.isSetSpellTrap)}
          isInHand={inspectCard.isInHand}
          isOnField={inspectCard.isOnField}
          isSetSpellTrap={inspectCard.isSetSpellTrap}
          currentPhase={currentPhase}
          hasNormalSummoned={player.normalSummonedThisTurn}
          availableTributesCount={activeMonstersCount}
          onSummonAtk={() => {
            if (inspectCard.handIndex !== undefined) initiateSummon(inspectCard.handIndex, 'face-up-atk');
          }}
          onSummonDef={() => {
            if (inspectCard.handIndex !== undefined) initiateSummon(inspectCard.handIndex, 'face-down-def');
          }}
          onActivateSpell={() => {
            if (inspectCard.handIndex !== undefined) handleActivateSpell(inspectCard.handIndex);
          }}
          onSetSpellTrap={() => {
            if (inspectCard.handIndex !== undefined) handleSetSpellTrap(inspectCard.handIndex);
          }}
          onChangePosition={() => {
            if (inspectCard.fieldSlot !== undefined) handleChangeMonsterPosition(inspectCard.fieldSlot);
          }}
          canFlip={
            !!inspectCard.isOnField &&
            inspectCard.fieldSlot !== undefined &&
            player.monsters[inspectCard.fieldSlot]?.position === 'face-down-def'
          }
          onFlipSummon={() => {
            if (inspectCard.fieldSlot !== undefined) handleFlipSummon(inspectCard.fieldSlot);
          }}
          onActivateSetCard={() => {
            if (inspectCard.fieldSlot !== undefined) handleActivateSetCard(inspectCard.fieldSlot);
          }}
        />
      )}

      {/* Polymerization Fusion Summon Picker Modal */}
      {fusionPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in overflow-y-auto overscroll-contain" dir="rtl">
          <div className="max-w-xl w-full rounded-2xl border-2 border-purple-500 bg-stone-950 p-5 text-amber-100 shadow-2xl shadow-purple-500/30 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar overscroll-contain">
            <h3 className="text-xl font-black text-purple-300 flex items-center gap-2 mb-1">
              <Layers className="w-5 h-5" />
              <span>استدعاء الاندماج من الـ Extra Deck (البلمرة)</span>
            </h3>
            <p className="text-xs text-stone-400 mb-4">
              اختر وحش الاندماج المطلوب، ثم حدد وحشين أو أكثر من يدك وملعبك للتضحية بهم في الدمج:
            </p>

            {/* Step 1: Extra Deck Targets */}
            <div className="mb-4">
              <span className="text-xs font-bold text-amber-300 block mb-2">1. اختر وحش الاندماج:</span>
              {player.extraDeck.some(fc => fc.isFusion) ? (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {player.extraDeck.map((fc, idx) => {
                    if (!fc.isFusion) return null;
                    return (
                      <div key={idx} className="flex flex-col items-center shrink-0">
                        <CardView
                          card={fc}
                          size="sm"
                          isSelected={fusionPicker.selectedExtraIdx === idx}
                          onClick={() => setFusionPicker({ ...fusionPicker, selectedExtraIdx: idx })}
                        />
                        <span className="text-[10px] text-purple-200 mt-1 max-w-[70px] truncate">{fc.name}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg border border-stone-700 bg-stone-900 p-3 text-[11px] text-stone-400">
                  لا توجد وحوش فيوجن (Fusion) في الـ Extra Deck. وحوش Synchro/Xyz/Link لا تُستدعى بالبلمرة —
                  ميكانيكا استدعائها الخاص غير مفعّلة في هذا الإصدار.
                </div>
              )}
            </div>

            {/* Step 2: Select Materials from Hand + Field */}
            <div className="mb-4">
              <span className="text-xs font-bold text-amber-300 block mb-2">
                2. حدد مواد الدمج (وحوش من يدك أو ملعبك - محدد{' '}
                {fusionPicker.selectedHandMatIndices.length + fusionPicker.selectedFieldMatSlots.length}):
              </span>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1 bg-stone-900 rounded-xl border border-stone-800">
                {player.hand.map((c, idx) => {
                  if (c.type !== 'monster') return null;
                  const picked = fusionPicker.selectedHandMatIndices.includes(idx);
                  return (
                    <div key={`fh-${idx}`} className="flex flex-col items-center">
                      <CardView
                        card={c}
                        size="xs"
                        isSelected={picked}
                        onClick={() => {
                          const list = picked
                            ? fusionPicker.selectedHandMatIndices.filter(i => i !== idx)
                            : [...fusionPicker.selectedHandMatIndices, idx];
                          setFusionPicker({ ...fusionPicker, selectedHandMatIndices: list });
                        }}
                      />
                      <span className="text-[8px] text-stone-400">يد</span>
                    </div>
                  );
                })}
                {player.monsters.map((m, idx) => {
                  if (!m) return null;
                  const picked = fusionPicker.selectedFieldMatSlots.includes(idx);
                  return (
                    <div key={`ff-${idx}`} className="flex flex-col items-center">
                      <CardView
                        card={m.card}
                        size="xs"
                        isSelected={picked}
                        onClick={() => {
                          const list = picked
                            ? fusionPicker.selectedFieldMatSlots.filter(i => i !== idx)
                            : [...fusionPicker.selectedFieldMatSlots, idx];
                          setFusionPicker({ ...fusionPicker, selectedFieldMatSlots: list });
                        }}
                      />
                      <span className="text-[8px] text-amber-400">ملعب</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setFusionPicker(null)}
                className="px-4 py-2 rounded-xl bg-stone-800 text-stone-300 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirmFusion}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>تنفيذ الانصهار الآن!</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Graveyard / Banished / Extra Deck Modal Viewer */}
      {viewingPile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in overflow-y-auto overscroll-contain" dir="rtl">
          <div className="max-w-xl w-full max-h-[80vh] my-auto flex flex-col rounded-2xl border-2 border-amber-600 bg-stone-950 p-4 text-amber-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-700/40 pb-2 mb-3">
              <h3 className="font-bold text-base sm:text-lg text-amber-300">{viewingPile.title}</h3>
              <button
                onClick={() => setViewingPile(null)}
                className="text-stone-400 hover:text-white text-xs bg-stone-800 px-2.5 py-1 rounded cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <div className="flex-1 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2 p-1 custom-scrollbar">
              {viewingPile.cards.length === 0 ? (
                <div className="col-span-full text-center text-xs text-stone-500 py-8">
                  هذا المكان فارغ حالياً.
                </div>
              ) : (
                viewingPile.cards.map((c, i) => (
                  <div key={i} className="flex flex-col items-center">
                    <CardView
                      card={c}
                      size="xs"
                      onClick={() => setInspectCard({ card: c, isInHand: false, isOnField: false })}
                    />
                    <span className="text-[9px] text-stone-300 mt-1 truncate max-w-[80px]">{c.name}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Monster Summon Animation */}
      {summonAnimation && (
        <MonsterSummonAnimation
          card={summonAnimation}
          onFinish={() => setSummonAnimation(null)}
        />
      )}

      {/* Logs Drawer */}
      {showLogs && (
        <div
          className="fixed inset-y-0 left-0 z-40 w-72 sm:w-80 bg-stone-950/95 border-r border-amber-700/40 p-3 shadow-2xl flex flex-col text-right animate-in slide-in-from-left duration-200"
          dir="rtl"
        >
          <div className="flex items-center justify-between border-b border-amber-800/40 pb-2 mb-2">
            <h3 className="font-bold text-sm text-amber-300 flex items-center gap-1.5">
              <History className="w-4 h-4" />
              <span>سجل أحداث المبارزة</span>
            </h3>
            <button onClick={() => setShowLogs(false)} className="text-stone-400 hover:text-white text-xs">
              إغلاق
            </button>
          </div>
          <div className="flex-1 overflow-y-auto text-xs space-y-1.5 custom-scrollbar pl-1">
            {logs
              .slice()
              .reverse()
              .map((entry, idx) => (
                <div
                  key={idx}
                  className="p-1.5 rounded bg-stone-900/80 border border-stone-800 text-stone-200 leading-relaxed"
                >
                  {entry}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
