import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Player,
  Card,
  TurnPhase,
  GameMode,
  AIDifficulty,
  DeckPreset,
  DestroyedCardEffect,
  P2PSyncPayload,
  ResponseTrapKind,
} from './types/game';
import {
  createPlayer,
  drawCard,
  checkExodiaWin,
  executeAttack,
  getEffectiveAtk,
  getEligibleResponseTraps,
  execResponseTrap,
} from './game/duelEngine';
import { runAITurn, AIBattleOrder } from './game/aiPlayer';
import { validateDeckPreset } from './game/rulesEngine';
import { canAdvancePhase } from './game/tcgCoreRules';
import { assignFromBottomView, endOfTurnHandoff, selectDuelView } from './game/visibility';
import { ResponsePromptModal } from './components/DuelModals';
import { sound } from './utils/audio';
import { localP2P } from './utils/localP2P';
import { ALL_PRESETS } from './data/characterDecks';
import { MainMenu } from './components/MainMenu';
import { DuelField } from './components/DuelField';
import { DeckBuilder } from './components/DeckBuilder';
import { SummonAnimation } from './components/SummonAnimation';
import { isBigMonster } from './utils/bigMonster';
import { ExodiaVictoryModal } from './components/ExodiaVictoryModal';
import { PassAndPlayHandoff } from './components/PassAndPlayHandoff';
import { LocalMultiplayerModal } from './components/LocalMultiplayerModal';
import { ApkDownloadModal } from './components/ApkDownloadModal';
import { Trophy, Skull, RotateCcw, Home } from 'lucide-react';

/* سجل المبارزات المحفوظ محلياً (يظهر في القائمة الرئيسية) */
function recordDuelResult(won: boolean) {
  try {
    const raw = localStorage.getItem('ygo-records');
    const rec = raw ? JSON.parse(raw) : { wins: 0, losses: 0 };
    if (won) rec.wins = (rec.wins || 0) + 1;
    else rec.losses = (rec.losses || 0) + 1;
    localStorage.setItem('ygo-records', JSON.stringify(rec));
  } catch {
    /* التخزين غير متاح */
  }
}

export function App() {
  const [screen, setScreen] = useState<'menu' | 'duel' | 'deck_builder'>('menu');
  const [gameMode, setGameMode] = useState<GameMode>('ai');
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('medium');
  const [localSeat, setLocalSeat] = useState<1 | 2>(1);

  const [player1, setPlayer1] = useState<Player>(() =>
    createPlayer('p1', ALL_PRESETS[0].character, ALL_PRESETS[0].avatar, ALL_PRESETS[0].cards, ALL_PRESETS[0].extraDeck)
  );
  const [player2, setPlayer2] = useState<Player>(() =>
    createPlayer('p2', ALL_PRESETS[1].character, ALL_PRESETS[1].avatar, ALL_PRESETS[1].cards, ALL_PRESETS[1].extraDeck)
  );

  const [activePlayerIndex, setActivePlayerIndex] = useState<1 | 2>(1);
  const [currentPhase, setCurrentPhase] = useState<TurnPhase>('draw');
  const [turnNumber, setTurnNumber] = useState<number>(1);
  const [logs, setLogs] = useState<string[]>([]);
  const [externalDestroyed, setExternalDestroyed] = useState<DestroyedCardEffect[]>([]);

  const [activeBossSummonCard, setActiveBossSummonCard] = useState<Card | null>(null);
  const [exodiaWinner, setExodiaWinner] = useState<string | null>(null);
  const [normalWinner, setNormalWinner] = useState<{ name: string; isVictory: boolean; isDraw?: boolean } | null>(null);
  const [showPassHandoff, setShowPassHandoff] = useState<boolean>(false);
  const [showMultiplayerModal, setShowMultiplayerModal] = useState<boolean>(false);
  const [showApkModal, setShowApkModal] = useState<boolean>(false);

  // طابور هجمات الكمبيوتر + نافذة رد المدافع البشري بالفخاخ
  const [aiQueue, setAiQueue] = useState<{ orders: AIBattleOrder[]; ai: Player; human: Player } | null>(null);
  const [aiAtkPrompt, setAiAtkPrompt] = useState<{
    atkIdx: number;
    defIdx?: number;
    atkCard: Card;
    atk: number;
  } | null>(null);
  const [autoApkDownload, setAutoApkDownload] = useState<boolean>(false);

  useEffect(() => {
    const checkAutoApk = () => {
      if (window.location.hash === '#auto-apk' && !localP2P.hasNativeAndroidNet()) {
        setAutoApkDownload(true);
        setShowApkModal(true);
      }
    };
    checkAutoApk();
    window.addEventListener('hashchange', checkAutoApk);
    return () => window.removeEventListener('hashchange', checkAutoApk);
  }, []);

  const [currentP1Deck, setCurrentP1Deck] = useState<DeckPreset>(ALL_PRESETS[0]);
  const [currentP2Deck, setCurrentP2Deck] = useState<DeckPreset>(ALL_PRESETS[1]);

  const addLog = useCallback((text: string) => {
    setLogs(prev => [...prev.slice(-45), text]);
  }, []);

  // Listen to Local P2P Messages in real-time
  useEffect(() => {
    if (gameMode !== 'local_p2p' || screen !== 'duel') return;

    localP2P.onMessage((payload: P2PSyncPayload) => {
      if (payload.type === 'STATE_SYNC' || payload.type === 'TURN_END') {
        if (payload.player1) setPlayer1(payload.player1);
        if (payload.player2) setPlayer2(payload.player2);
        if (payload.activePlayerIndex) setActivePlayerIndex(payload.activePlayerIndex);
        if (payload.currentPhase) setCurrentPhase(payload.currentPhase);
        if (payload.turnNumber) setTurnNumber(payload.turnNumber);
        if (payload.logMsg) addLog(payload.logMsg);
        if (payload.bossSummonCard && !isBigMonster(payload.bossSummonCard)) setActiveBossSummonCard(payload.bossSummonCard);
        if (payload.destroyedCards && payload.destroyedCards.length > 0) {
          setExternalDestroyed(payload.destroyedCards);
        }
      } else if (payload.type === 'EXODIA_WIN' && payload.winnerName) {
        sound.playExodia();
        setExodiaWinner(payload.winnerName);
      } else if (payload.type === 'SURRENDER' && payload.winnerName) {
        setNormalWinner({ name: payload.winnerName, isVictory: true });
      }
    });
  }, [gameMode, screen, addLog]);

  // Check LP Victory Condition
  useEffect(() => {
    if (screen !== 'duel') return;

    // قانون رسمي: إذا انخفضت نقاط اللاعبين معاً إلى صفر في نفس اللحظة = تعادل
    if (player1.lp <= 0 && player2.lp <= 0 && !normalWinner && !exodiaWinner) {
      sound.playDestroy();
      setNormalWinner({ name: 'تعادل', isVictory: false, isDraw: true });
    } else if (player1.lp <= 0 && !normalWinner && !exodiaWinner) {
      sound.playDestroy();
      if (gameMode === 'ai') recordDuelResult(false);
      setNormalWinner({
        name: player2.name,
        isVictory: gameMode === 'pass_and_play' ? true : gameMode === 'local_p2p' && localSeat === 2,
      });
    } else if (player2.lp <= 0 && !normalWinner && !exodiaWinner) {
      sound.playVictory();
      if (gameMode === 'ai') recordDuelResult(true);
      setNormalWinner({
        name: player1.name,
        isVictory: gameMode === 'local_p2p' ? localSeat === 1 : true,
      });
    }
  }, [player1.lp, player2.lp, screen, normalWinner, exodiaWinner, player1.name, player2.name, gameMode, localSeat]);

  // سجل فوز أكسوديا (مرة واحدة لكل مبارزة، وضع الكمبيوتر فقط)
  const exodiaRecordedRef = useRef(false);
  useEffect(() => {
    if (!exodiaWinner) {
      exodiaRecordedRef.current = false;
      return;
    }
    if (gameMode === 'ai' && screen === 'duel' && !exodiaRecordedRef.current) {
      exodiaRecordedRef.current = true;
      recordDuelResult(exodiaWinner === player1.name);
    }
  }, [exodiaWinner, gameMode, screen, player1.name]);

  const startNewDuel = (
    p1Deck: DeckPreset,
    p2Deck: DeckPreset,
    mode: GameMode,
    difficulty: AIDifficulty = 'medium',
    seat: 1 | 2 = 1
  ) => {
    // بوابة القوانين الرسمية: 40-60 ورقة، 3 نسخ كحد أقصى، Extra حتى 15
    const leg1 = validateDeckPreset(p1Deck);
    const leg2 = validateDeckPreset(p2Deck);
    const violations = [...leg1.errors, ...leg2.errors];
    if (violations.length > 0) {
      alert('⛔ المجموعة مخالفة للقوانين الرسمية:\n' + violations.join('\n'));
      return;
    }

    const p1 = createPlayer('p1', p1Deck.character, p1Deck.avatar, p1Deck.cards, p1Deck.extraDeck);
    const p2 = createPlayer('p2', p2Deck.character, p2Deck.avatar, p2Deck.cards, p2Deck.extraDeck);

    setCurrentP1Deck(p1Deck);
    setCurrentP2Deck(p2Deck);
    setPlayer1(p1);
    setPlayer2(p2);
    setGameMode(mode);
    setAiDifficulty(difficulty);
    setLocalSeat(seat);
    setActivePlayerIndex(1);
    setCurrentPhase('draw');
    setTurnNumber(1);
    setExodiaWinner(null);
    setNormalWinner(null);
    setShowPassHandoff(false);
    setExternalDestroyed([]);
    setAiQueue(null);
    setAiAtkPrompt(null);
    setLogs([
      `بدأت المبارزة الرسمية! نقاط حياة كلا اللاعبين 8000 LP.`,
      `اللاعب الأول: ${p1.name} ضد اللاعب الثاني: ${p2.name}.`,
    ]);

    if (mode === 'local_p2p' && seat === 1) {
      localP2P.send({
        type: 'STATE_SYNC',
        player1: p1,
        player2: p2,
        activePlayerIndex: 1,
        currentPhase: 'draw',
        turnNumber: 1,
        logMsg: `تمت مزامنة المجموعات بنجاح! الدور الأول لـ ${p1.name}.`,
      });
    }

    if (checkExodiaWin(p1.hand)) {
      setExodiaWinner(p1.name);
      sound.playExodia();
      if (mode === 'local_p2p') localP2P.send({ type: 'EXODIA_WIN', winnerName: p1.name });
      setScreen('duel');
      return;
    }
    if (checkExodiaWin(p2.hand)) {
      setExodiaWinner(p2.name);
      sound.playExodia();
      if (mode === 'local_p2p') localP2P.send({ type: 'EXODIA_WIN', winnerName: p2.name });
      setScreen('duel');
      return;
    }

    setScreen('duel');
  };

  const handlePhaseChange = (nextPhase: TurnPhase) => {
    if (!canAdvancePhase(currentPhase, nextPhase, { turnNumber, isFirstPlayerTurn: activePlayerIndex === 1 })) {
      addLog('تم رفض الانتقال: المرحلة التالية غير قانونية أو غير متاحة في هذا الدور.');
      return;
    }
    setCurrentPhase(nextPhase);
    const phaseAr: Record<TurnPhase, string> = {
      draw: 'السحب',
      standby: 'الاستعداد',
      main1: 'التجهيز 1',
      battle: 'الهجوم',
      main2: 'التجهيز 2',
      end: 'الإنهاء',
    };
    const msg = `انتقل الدور إلى مرحلة [${phaseAr[nextPhase]}].`;
    addLog(msg);

    if (gameMode === 'local_p2p') {
      localP2P.send({ type: 'STATE_SYNC', currentPhase: nextPhase, logMsg: msg });
    }
  };

  const handleEndTurn = () => {
    const endingName = activePlayerIndex === 1 ? player1.name : player2.name;
    addLog(`أنهى ${endingName} دوره.`);

    const handed =
      activePlayerIndex === 1 ? endOfTurnHandoff(player1, player2) : endOfTurnHandoff(player2, player1);
    const p1 = activePlayerIndex === 1 ? handed.ending : handed.waiting;
    const p2 = activePlayerIndex === 1 ? handed.waiting : handed.ending;

    if (gameMode === 'ai') {
      // The camera stays on the human. Only the turn flag changes, so the AI hand
      // never becomes the face-up hand row.
      setPlayer1(p1);
      setPlayer2(p2);
      setActivePlayerIndex(2);
      setCurrentPhase('main1');
      const aiTurnNumber = turnNumber + 1;
      setTurnNumber(aiTurnNumber);

      setTimeout(() => {
        const drawRes = drawCard(p2, 'normal');
        let currentAI = drawRes.player;
        // قانون السيوف: اللاعب البشري أنهى دوره للتو → ينقص عداده هو (3 أدوار منع كاملة)
        const humanEnded: Player = {
          ...p1,
          swordsOfRevealingTurns: Math.max(0, (p1.swordsOfRevealingTurns ?? 0) - 1),
        };
        if (drawRes.deckOut) {
          setNormalWinner({ name: p1.name, isVictory: true });
          return;
        }
        addLog(`سحب ${currentAI.name} ورقة.`);

        if (checkExodiaWin(currentAI.hand)) {
          setExodiaWinner(currentAI.name);
          sound.playExodia();
          return;
        }

        // In AI mode the human starts; the computer is always the second player and may battle on turn 2.
        const aiResult = runAITurn(currentAI, humanEnded, aiDifficulty, aiTurnNumber, false);
        if (aiResult.aiDeckedOut) {
          setPlayer1(aiResult.humanPlayer);
          setPlayer2(aiResult.aiPlayer);
          aiResult.logs.forEach(l => addLog(l));
          addLog('نفدت أوراق مجموعة الكمبيوتر! فوز مستحق بالـ Deck Out!');
          sound.playVictory();
          setNormalWinner({ name: p1.name, isVictory: true });
          return;
        }
        currentAI = aiResult.aiPlayer;
        let updatedPlayer1 = aiResult.humanPlayer;

        currentAI.monsters = currentAI.monsters.map(m => (m ? { ...m, hasAttacked: false } : null));
        currentAI.normalSummonedThisTurn = false;
        currentAI.hasDrawnThisTurn = false;
        if (currentAI.swordsOfRevealingTurns && currentAI.swordsOfRevealingTurns > 0) {
          currentAI.swordsOfRevealingTurns -= 1;
        }

        updatedPlayer1.monsters = updatedPlayer1.monsters.map(m =>
          m ? { ...m, hasAttacked: false } : null
        );
        updatedPlayer1.normalSummonedThisTurn = false;
        updatedPlayer1.hasDrawnThisTurn = false;

        if (aiResult.destroyedCards.length > 0) {
          setExternalDestroyed(aiResult.destroyedCards);
        }

        aiResult.logs.forEach(l => addLog(l));

        if (updatedPlayer1.lp <= 0) {
          setPlayer1(updatedPlayer1);
          setPlayer2(currentAI);
          setNormalWinner({ name: currentAI.name, isVictory: false });
          return;
        }

        if (aiResult.battleOrders.length > 0) {
          // هجمات الكمبيوتر تُنفذ بالتتابع مع منحك حق الرد بالفخاخ (قانون رسمي)
          setPlayer1(updatedPlayer1);
          setPlayer2(currentAI);
          addLog(`يعلن الكمبيوتر مرحلة المعركة: ${aiResult.battleOrders.length} هجوم معلن!`);
          setAiQueue({ orders: aiResult.battleOrders, ai: currentAI, human: updatedPlayer1 });
        } else {
          const closed = endOfTurnHandoff(currentAI, updatedPlayer1);
          setPlayer2(closed.ending);
          setPlayer1(closed.waiting);
          addLog(`أنهى الكمبيوتر دوره. عاد الدور لك!`);
          setActivePlayerIndex(1);
          setCurrentPhase('draw');
          setTurnNumber(t => t + 1);
        }
      }, 900);
    } else if (gameMode === 'pass_and_play') {
      setPlayer1(p1);
      setPlayer2(p2);
      setShowPassHandoff(true);
      // Turn number counts individual player turns, not full round trips.
      setTurnNumber(t => t + 1);
    } else {
      // Real Local P2P Turn Switch
      const nextIndex: 1 | 2 = activePlayerIndex === 1 ? 2 : 1;
      const nextTurn = turnNumber + 1;

      const resetP1: Player = {
        ...p1,
        normalSummonedThisTurn: false,
        hasDrawnThisTurn: false,
        monsters: p1.monsters.map(m => (m ? { ...m, hasAttacked: false } : null)),
        swordsOfRevealingTurns:
          activePlayerIndex === 1 && p1.swordsOfRevealingTurns
            ? Math.max(0, p1.swordsOfRevealingTurns - 1)
            : p1.swordsOfRevealingTurns,
      };
      const resetP2: Player = {
        ...p2,
        normalSummonedThisTurn: false,
        hasDrawnThisTurn: false,
        monsters: p2.monsters.map(m => (m ? { ...m, hasAttacked: false } : null)),
        swordsOfRevealingTurns:
          activePlayerIndex === 2 && p2.swordsOfRevealingTurns
            ? Math.max(0, p2.swordsOfRevealingTurns - 1)
            : p2.swordsOfRevealingTurns,
      };

      setPlayer1(resetP1);
      setPlayer2(resetP2);
      setActivePlayerIndex(nextIndex);
      setCurrentPhase('draw');
      setTurnNumber(nextTurn);

      localP2P.send({
        type: 'TURN_END',
        player1: resetP1,
        player2: resetP2,
        activePlayerIndex: nextIndex,
        currentPhase: 'draw',
        turnNumber: nextTurn,
        logMsg: `أنهى ${endingName} دوره، الآن دور اللاعب الآخر!`,
      });
    }
  };

  // تنفيذ طابور هجمات الكمبيوتر هجوماً هجوماً (مع نافذة رد للمدافع البشري)
  useEffect(() => {
    // توقف فوراً عند انتهاء المبارزة حتى لا تستمر المعالجة خلف نافذة الفوز
    if (normalWinner || exodiaWinner) return;
    if (gameMode !== 'ai' || screen !== 'duel' || !aiQueue) return;
    if (aiAtkPrompt) return;
    if (aiQueue.orders.length === 0) {
      const closed = endOfTurnHandoff(aiQueue.ai, aiQueue.human);
      setPlayer2(closed.ending);
      setPlayer1(closed.waiting);
      setAiQueue(null);
      addLog('أنهى الكمبيوتر مرحلة المعركة. عاد الدور لك!');
      setActivePlayerIndex(1);
      setCurrentPhase('draw');
      setTurnNumber(t => t + 1);
      return;
    }
    const timer = setTimeout(() => {
      const q = aiQueue;
      const [order, ...rest] = q.orders;
      const atkSlot = q.ai.monsters[order.atkIdx];
      if (!atkSlot || atkSlot.position !== 'face-up-atk' || atkSlot.hasAttacked) {
        setAiQueue({ ...q, orders: rest });
        return;
      }
      const eligible = getEligibleResponseTraps(q.human, q.ai, turnNumber);
      if (eligible.length === 0) {
        const r = executeAttack(q.ai, q.human, order.atkIdx, order.defIdx, turnNumber);
        if (r.destroyedCards.length > 0) setExternalDestroyed(r.destroyedCards);
        addLog(`[الكمبيوتر] ${r.combatLog}`);
        setPlayer1(r.defender);
        setPlayer2(r.attacker);
        if (r.defender.lp <= 0) {
          setNormalWinner({ name: q.ai.name, isVictory: false });
          setAiQueue(null);
          return;
        }
        setAiQueue({ ai: r.attacker, human: r.defender, orders: rest });
        return;
      }
      setAiAtkPrompt({
        atkIdx: order.atkIdx,
        defIdx: order.defIdx,
        atkCard: atkSlot.card,
        atk: getEffectiveAtk(atkSlot.card, q.ai, q.human),
      });
      setAiQueue({ ...q, orders: rest });
    }, 850);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiQueue, aiAtkPrompt, gameMode, screen, turnNumber, addLog, normalWinner, exodiaWinner]);

  // رد المدافع البشري على هجوم الكمبيوتر (فخ واحد ثم يُستكمل الهجوم)
  const handleAiTrapPick = (slotIdx: number | null, kind?: ResponseTrapKind) => {
    if (!aiQueue || !aiAtkPrompt) return;
    let ai = aiQueue.ai;
    let human = aiQueue.human;
    const { atkIdx, defIdx } = aiAtkPrompt;
    let battleEnded = false;
    let attackCancelled = false;

    if (slotIdx !== null && kind) {
      const res = execResponseTrap(kind, ai, human, atkIdx, slotIdx);
      ai = res.attacker;
      human = res.defender;
      if (res.destroyedCards.length > 0) setExternalDestroyed(res.destroyedCards);
      addLog(`[أنت] ${res.log}`);
      battleEnded = res.battleEnded;
      attackCancelled = res.attackCancelled;
      if (res.attackCancelled && !res.battleEnded && ai.monsters[atkIdx]) {
        const aiMonsters = [...ai.monsters];
        aiMonsters[atkIdx] = { ...aiMonsters[atkIdx]!, hasAttacked: true };
        ai = { ...ai, monsters: aiMonsters };
      }
    }

    if (!battleEnded && !attackCancelled) {
      const atkSlot = ai.monsters[atkIdx];
      if (atkSlot && atkSlot.position === 'face-up-atk' && !atkSlot.hasAttacked) {
        const r = executeAttack(ai, human, atkIdx, defIdx, turnNumber);
        ai = r.attacker;
        human = r.defender;
        if (r.destroyedCards.length > 0) setExternalDestroyed(r.destroyedCards);
        addLog(`[الكمبيوتر] ${r.combatLog}`);
      } else {
        addLog('تبدد هجوم الكمبيوتر — المهاجم لم يعد في الميدان!');
      }
    } else if (!battleEnded && attackCancelled) {
      addLog('تم إلغاء الهجوم بالفخ؛ يستمر الكمبيوتر إلى هجومه التالي إن وجد.');
    } else {
      setAiQueue({ ai, human, orders: [] });
      setPlayer1(human);
      setPlayer2(ai);
      setAiAtkPrompt(null);
      return;
    }

    setPlayer1(human);
    setPlayer2(ai);
    if (human.lp <= 0) {
      setNormalWinner({ name: ai.name, isVictory: false });
      setAiQueue(null);
      setAiAtkPrompt(null);
      return;
    }
    setAiQueue({ ai, human, orders: aiQueue.orders });
    setAiAtkPrompt(null);
  };

  const handlePassHandoffContinue = () => {
    setShowPassHandoff(false);
    const nextIdx: 1 | 2 = activePlayerIndex === 1 ? 2 : 1;
    setActivePlayerIndex(nextIdx);

    if (nextIdx === 2) {
      setPlayer2(prev => ({
        ...prev,
        normalSummonedThisTurn: false,
        hasDrawnThisTurn: false,
        monsters: prev.monsters.map(m => (m ? { ...m, hasAttacked: false } : null)),
      }));
      // المنتهي دوره هو اللاعب 1 → عداده هو الذي ينقص
      setPlayer1(prev => ({
        ...prev,
        swordsOfRevealingTurns: prev.swordsOfRevealingTurns ? Math.max(0, prev.swordsOfRevealingTurns - 1) : 0,
      }));
    } else {
      setPlayer1(prev => ({
        ...prev,
        normalSummonedThisTurn: false,
        hasDrawnThisTurn: false,
        monsters: prev.monsters.map(m => (m ? { ...m, hasAttacked: false } : null)),
      }));
      // المنتهي دوره هو اللاعب 2 → عداده هو الذي ينقص
      setPlayer2(prev => ({
        ...prev,
        swordsOfRevealingTurns: prev.swordsOfRevealingTurns ? Math.max(0, prev.swordsOfRevealingTurns - 1) : 0,
      }));
    }

    setCurrentPhase('draw');
  };

  const handleUpdateDuelState = (
    newActivePlayer: Player,
    newWaitingOpponent: Player,
    logMsg?: string,
    destroyed?: DestroyedCardEffect[]
  ) => {
    const seats = assignFromBottomView({
      mode: gameMode,
      activePlayerIndex,
      localSeat,
      bottom: newActivePlayer,
      top: newWaitingOpponent,
    });
    const nextP1 = seats.player1;
    const nextP2 = seats.player2;

    setPlayer1(nextP1);
    setPlayer2(nextP2);
    if (logMsg) addLog(logMsg);

    if (gameMode === 'local_p2p') {
      localP2P.send({
        type: 'STATE_SYNC',
        player1: nextP1,
        player2: nextP2,
        logMsg,
        destroyedCards: destroyed,
      });
    }
  };

  const duelView = selectDuelView({
    mode: gameMode,
    player1,
    player2,
    activePlayerIndex,
    localSeat,
  });

  const canBottomPlayerAct = duelView.bottomCanAct;

  return (
    <div className="min-h-screen w-full bg-black text-amber-100 flex flex-col font-sans select-none overflow-x-hidden">
      {screen === 'menu' && (
        <MainMenu
          onStartSoloAI={(p1, p2, diff) => startNewDuel(p1, p2, 'ai', diff, 1)}
          onOpenMultiplayer={() => setShowMultiplayerModal(true)}
          onStartPassAndPlay={(p1, p2) => startNewDuel(p1, p2, 'pass_and_play', 'medium', 1)}
          onOpenDeckBuilder={() => setScreen('deck_builder')}
        />
      )}

      {screen === 'deck_builder' && (
        <DeckBuilder
          onBack={() => setScreen('menu')}
          onSelectDeckForDuel={deck => {
            startNewDuel(deck, ALL_PRESETS[1], 'ai', 'medium', 1);
          }}
        />
      )}

      {screen === 'duel' && !showPassHandoff && (
        <DuelField
          player={duelView.bottom}
          opponent={duelView.top}
          currentPhase={currentPhase}
          isPlayerTurn={canBottomPlayerAct}
          turnNumber={turnNumber}
          gameMode={gameMode}
          noBattleFirstTurn={turnNumber === 1 && activePlayerIndex === 1}
          aiDifficulty={gameMode === 'ai' ? aiDifficulty : undefined}
          externalDestroyed={externalDestroyed}
          onUpdateState={handleUpdateDuelState}
          onPhaseChange={handlePhaseChange}
          onEndTurn={handleEndTurn}
          onTriggerBossSummon={card => {
            // الوحوش القوية تخرج من الكارت على الحلبة نفسها (بدون نافذة الاستدعاء الكاملة)
            if (isBigMonster(card)) return;
            setActiveBossSummonCard(card);
            if (gameMode === 'local_p2p') {
              localP2P.send({ type: 'STATE_SYNC', bossSummonCard: card });
            }
          }}
          onExodiaVictory={name => {
            sound.playExodia();
            setExodiaWinner(name);
            if (gameMode === 'local_p2p') {
              localP2P.send({ type: 'EXODIA_WIN', winnerName: name });
            }
          }}
          onDeckOut={winnerName => {
            setNormalWinner({ name: winnerName, isVictory: true });
            if (gameMode === 'local_p2p') {
              localP2P.send({ type: 'SURRENDER', winnerName });
            }
          }}
          onSurrender={() => {
            const winner = duelView.top.name;
            setNormalWinner({ name: winner, isVictory: false });
            if (gameMode === 'local_p2p') {
              localP2P.send({ type: 'SURRENDER', winnerName: winner });
            }
          }}
          logs={logs}
        />
      )}

      {activeBossSummonCard && (
        <SummonAnimation
          card={activeBossSummonCard}
          onFinish={() => setActiveBossSummonCard(null)}
        />
      )}

      {exodiaWinner && (
        <ExodiaVictoryModal
          winnerName={exodiaWinner}
          onRestart={() => startNewDuel(currentP1Deck, currentP2Deck, gameMode, aiDifficulty, localSeat)}
          onMainMenu={() => {
            localP2P.disconnect();
            setScreen('menu');
          }}
        />
      )}

      {normalWinner && !exodiaWinner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in"
          dir="rtl"
        >
          <div className="max-w-md w-full rounded-3xl border-2 border-amber-500 bg-stone-950 p-6 text-center text-amber-100 shadow-2xl shadow-amber-500/30 flex flex-col items-center">
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 border-4 shadow-xl ${
                normalWinner.isVictory
                  ? 'bg-amber-500/20 border-amber-400 text-amber-400'
                  : 'bg-red-500/20 border-red-500 text-red-500'
              }`}
            >
              {normalWinner.isVictory ? <Trophy className="w-10 h-10" /> : <Skull className="w-10 h-10" />}
            </div>

            <h2 className="text-3xl font-black text-amber-300 mb-1">
              {normalWinner.isDraw ? '🤝 تعادل!' : normalWinner.isVictory ? 'نصر ساحق مبارك!' : 'انتهت المبارزة!'}
            </h2>
            <p className="text-sm text-stone-300 mb-6">
              {normalWinner.isDraw ? (
                'انخفضت نقاط حياة اللاعبين معاً إلى صفر في نفس اللحظة — لم يفز أحد.'
              ) : (
                <>
                  الفائز بالمبارزة هو:{' '}
                  <span className="text-amber-400 font-bold underline">{normalWinner.name}</span>
                </>
              )}
            </p>

            <div className="flex flex-wrap gap-3 justify-center w-full">
              <button
                onClick={() => startNewDuel(currentP1Deck, currentP2Deck, gameMode, aiDifficulty, localSeat)}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 text-black font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>مبارزة جديدة</span>
              </button>
              <button
                onClick={() => {
                  localP2P.disconnect();
                  setScreen('menu');
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-sm border border-stone-700 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
              >
                <Home className="w-4 h-4" />
                <span>القائمة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showPassHandoff && (
        <PassAndPlayHandoff
          nextPlayerName={activePlayerIndex === 1 ? player2.name : player1.name}
          nextPlayerAvatar={activePlayerIndex === 1 ? player2.avatar : player1.avatar}
          turnNumber={turnNumber}
          onContinue={handlePassHandoffContinue}
        />
      )}

      {aiAtkPrompt && gameMode === 'ai' && (
        <ResponsePromptModal
          attackerName={player2.name}
          attackerCardName={aiAtkPrompt.atkCard.name}
          attackerAtk={aiAtkPrompt.atk}
          options={getEligibleResponseTraps(player1, player2, turnNumber)}
          onPick={(slotIdx, kind) => handleAiTrapPick(slotIdx, kind)}
        />
      )}

      {showMultiplayerModal && (
        <LocalMultiplayerModal
          onClose={() => { localP2P.disconnect(); setShowMultiplayerModal(false); }}
          onStartDuel={(myDeck, oppDeck, isHost) => {
            setShowMultiplayerModal(false);
            if (isHost) {
              startNewDuel(myDeck, oppDeck, 'local_p2p', 'medium', 1);
            } else {
              startNewDuel(oppDeck, myDeck, 'local_p2p', 'medium', 2);
            }
          }}
        />
      )}

      {showApkModal && (
        <ApkDownloadModal
          autoStart={autoApkDownload}
          onClose={() => {
            setShowApkModal(false);
            setAutoApkDownload(false);
            if (window.location.hash === '#auto-apk' && !localP2P.hasNativeAndroidNet()) {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
          }}
        />
      )}
    </div>
  );
}

export default App;
