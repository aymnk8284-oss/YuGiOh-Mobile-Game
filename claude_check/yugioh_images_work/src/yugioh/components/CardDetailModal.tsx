import React, { useEffect, useState } from 'react';
import { Card, TurnPhase } from '../types/game';
import { CardView } from './CardView';
import { X, Sparkles, Swords, Shield, Zap, Lightbulb, PlayCircle, EyeOff, BookOpen } from 'lucide-react';

let officialDescriptionsCache: Record<string, string> | null = null;
let officialDescriptionsPromise: Promise<Record<string, string>> | null = null;

function loadOfficialDescriptions(): Promise<Record<string, string>> {
  if (officialDescriptionsCache) return Promise.resolve(officialDescriptionsCache);
  if (!officialDescriptionsPromise) {
    officialDescriptionsPromise = fetch('./data/officialDescriptions.json', { cache: 'force-cache' })
      .then(res => {
        if (!res.ok) throw new Error('description file missing');
        return res.json();
      })
      .then((data: Record<string, string>) => {
        officialDescriptionsCache = data;
        return data;
      })
      .catch(() => ({}));
  }
  return officialDescriptionsPromise;
}

interface CardDetailModalProps {
  card: Card | null;
  onClose: () => void;
  effectiveAtk?: number;
  effectiveDef?: number;
  canPlay?: boolean;
  isInHand?: boolean;
  isOnField?: boolean;
  isSetSpellTrap?: boolean;
  currentPhase?: TurnPhase;
  hasNormalSummoned?: boolean;
  availableTributesCount?: number;
  onSummonAtk?: () => void;
  onSummonDef?: () => void;
  onActivateSpell?: () => void;
  onSetSpellTrap?: () => void;
  onChangePosition?: () => void;
  onActivateSetCard?: () => void;
  canFlip?: boolean;
  onFlipSummon?: () => void;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  onClose,
  effectiveAtk,
  effectiveDef,
  canPlay = false,
  isInHand = false,
  isOnField = false,
  isSetSpellTrap = false,
  currentPhase = 'main1',
  hasNormalSummoned = false,
  availableTributesCount = 0,
  onSummonAtk,
  onSummonDef,
  onActivateSpell,
  onSetSpellTrap,
  onChangePosition,
  onActivateSetCard,
  canFlip = false,
  onFlipSummon,
}) => {
  const [officialText, setOfficialText] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (card?.officialId !== undefined) {
      loadOfficialDescriptions().then(data => {
        if (active) setOfficialText(data[String(card.officialId)] || '');
      });
    } else {
      setOfficialText('');
    }
    return () => {
      active = false;
    };
  }, [card?.officialId]);

  if (!card) return null;

  const tributesReq = card.tributesRequired ?? (card.level ? (card.level <= 4 ? 0 : card.level <= 6 ? 1 : 2) : 0);
  const canSummon =
    canPlay &&
    isInHand &&
    card.type === 'monster' &&
    !hasNormalSummoned &&
    (currentPhase === 'main1' || currentPhase === 'main2') &&
    availableTributesCount >= tributesReq;

  const canPlaySpell =
    canPlay &&
    isInHand &&
    card.type === 'spell' &&
    (currentPhase === 'main1' || currentPhase === 'main2');

  const canSet =
    canPlay &&
    isInHand &&
    (card.type === 'trap' || card.type === 'spell') &&
    (currentPhase === 'main1' || currentPhase === 'main2');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto overscroll-contain">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto my-auto rounded-2xl border-2 border-amber-500/60 bg-gradient-to-b from-stone-900 via-stone-950 to-black text-amber-100 shadow-2xl shadow-amber-500/20 p-4 sm:p-6 custom-scrollbar">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 left-3 sm:top-4 sm:left-4 p-1.5 rounded-full bg-stone-800/80 hover:bg-stone-700 text-amber-300 hover:text-white transition-colors"
        >
          <X className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start mt-2">
          {/* Card Visual Left */}
          <div className="md:col-span-5 flex flex-col items-center">
            <CardView
              card={card}
              displayAtk={effectiveAtk}
              displayDef={effectiveDef}
              size="xl"
              showHoverEffect={false}
              className="shadow-2xl shadow-amber-500/30"
            />
            {/* Quick badges under image */}
            <div className="mt-3 flex flex-wrap gap-1.5 justify-center">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-950/80 border border-amber-600/50 text-amber-300">
                {card.set}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-stone-800 border border-stone-600 text-stone-300">
                {card.setCode}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-950/80 border border-purple-500/40 text-purple-200">
                {card.rarity}
              </span>
            </div>
          </div>

          {/* Card Info Right (RTL) */}
          <div className="md:col-span-7 flex flex-col gap-3 text-right" dir="rtl">
            {/* Header: Name and Type */}
            <div className="border-b border-amber-700/40 pb-2">
              <h2 className="text-xl sm:text-2xl font-black text-amber-300 drop-shadow flex items-center justify-between">
                <span>{card.name}</span>
                {card.isGod && <Sparkles className="w-6 h-6 text-amber-400 animate-spin" />}
              </h2>
              <p className="text-xs sm:text-sm font-mono text-amber-400/70" dir="ltr">
                {card.nameEn}
              </p>
            </div>

            {/* Stats row if Monster */}
            {card.type === 'monster' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-stone-900/90 rounded-xl p-2.5 border border-amber-600/30 text-xs sm:text-sm">
                <div className="flex flex-col items-center justify-center p-1 bg-black/40 rounded-lg">
                  <span className="text-stone-400 text-[10px]">المستوى (Level)</span>
                  <span className="text-amber-400 font-bold flex items-center gap-0.5">
                    {card.level} ★
                  </span>
                </div>
                <div className="flex flex-col items-center justify-center p-1 bg-black/40 rounded-lg">
                  <span className="text-stone-400 text-[10px]">السمة (Attribute)</span>
                  <span className="text-cyan-300 font-bold">{card.attribute || 'DARK'}</span>
                </div>
                <div className="flex flex-col items-center justify-center p-1 bg-black/40 rounded-lg">
                  <span className="text-stone-400 text-[10px]">الهجوم (ATK)</span>
                  <span className="text-red-400 font-black flex items-center gap-1 font-mono">
                    <Swords className="w-3.5 h-3.5" /> {effectiveAtk ?? card.atk}
                  </span>
                </div>
                <div className="flex flex-col items-center justify-center p-1 bg-black/40 rounded-lg">
                  <span className="text-stone-400 text-[10px]">الدفاع (DEF)</span>
                  <span className="text-emerald-400 font-black flex items-center gap-1 font-mono">
                    <Shield className="w-3.5 h-3.5" /> {effectiveDef ?? card.def}
                  </span>
                </div>
              </div>
            )}

            {/* Subtype & Tribute Requirement Box */}
            <div className="flex flex-wrap items-center gap-2 bg-amber-950/30 p-2 rounded-lg border border-amber-900/40 text-xs">
              <span className="text-amber-400 font-bold">النوع:</span>
              <span className="text-stone-200">
                {card.type === 'monster'
                  ? `[${card.race || 'وحش'} / ${card.subType === 'effect' ? 'تأثير' : card.subType === 'fusion' ? 'اندماج' : card.subType === 'divine' ? 'إلهي' : 'عادي'}]`
                  : card.type === 'spell'
                  ? `[بطاقة سحر / ${card.subType}]`
                  : `[بطاقة فخ / ${card.subType}]`}
              </span>

              {card.type === 'monster' && (
                <div className="mr-auto flex items-center gap-1">
                  <span className="text-amber-400 font-bold">القرابين المطلوبة:</span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold ${
                      tributesReq === 0
                        ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-600/40'
                        : tributesReq === 1
                        ? 'bg-amber-900/60 text-amber-300 border border-amber-600/40'
                        : 'bg-red-900/60 text-red-300 border border-red-600/40'
                    }`}
                  >
                    {tributesReq === 0
                      ? 'بدون قربان (مستوى 1-4)'
                      : tributesReq === 1
                      ? 'قربان واحد (مستوى 5-6)'
                      : 'قربانين (مستوى 7+)'}
                  </span>
                </div>
              )}
            </div>

            {/* Official English Description (real in-card text) */}
            <div className="bg-stone-900/60 p-3 rounded-xl border border-stone-800 text-xs sm:text-sm leading-relaxed text-stone-200" dir="ltr">
              <div className="flex items-center gap-1.5 font-bold text-cyan-300 mb-1" dir="rtl">
                <BookOpen className="w-4 h-4 text-cyan-400" />
                <span>Official Card Text (English):</span>
              </div>
              <p className="text-left" dir="ltr">{officialText || 'جاري تحميل النص الرسمي...'}</p>
            </div>

            {/* Arabic Description — only shown when the card has no real official text (generated editions) */}
            {!officialText && (
              <div className="bg-stone-900/60 p-3 rounded-xl border border-stone-800 text-xs sm:text-sm leading-relaxed text-stone-200" dir="rtl">
              <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-1">
                <Zap className="w-4 h-4 text-amber-400" />
                <span>الوصف والتأثير:</span>
              </div>
              <p>{card.desc}</p>
              </div>
            )}

            {/* Special Section: "ازاي تستخدمها - الكومبو والحل" */}
            <div className="bg-gradient-to-r from-amber-950/70 via-stone-900/70 to-amber-950/50 p-3.5 rounded-xl border-2 border-amber-500/40 text-xs sm:text-sm leading-relaxed shadow-inner">
              <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-1.5">
                <Lightbulb className="w-4 h-4 text-yellow-400 animate-pulse" />
                <span className="text-yellow-300 font-black">ازاي تستخدمها - الكومبو واستراتيجية اللعب:</span>
              </div>
              <p className="text-amber-100/90 font-medium">
                {card.howToUse}
              </p>
            </div>

            {/* Interactive Duel Action Buttons */}
            {canPlay && (
              <div className="mt-2 pt-3 border-t border-amber-700/40 flex flex-wrap gap-2 justify-end">
                {canSummon && (
                  <>
                    <button
                      onClick={() => {
                        onSummonAtk?.();
                        onClose();
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-600/40 flex items-center gap-1.5 active:scale-95 transition-transform"
                    >
                      <Swords className="w-4 h-4" />
                      <span>استدعاء هجوم</span>
                      {tributesReq > 0 && <span className="text-[10px] bg-black/40 px-1.5 rounded">قربان {tributesReq}</span>}
                    </button>
                    <button
                      onClick={() => {
                        onSummonDef?.();
                        onClose();
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-700 to-cyan-700 hover:from-blue-600 hover:to-cyan-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/40 flex items-center gap-1.5 active:scale-95 transition-transform"
                    >
                      <Shield className="w-4 h-4" />
                      <span>تجهيز دفاع مقلوب</span>
                    </button>
                  </>
                )}

                {canPlaySpell && (
                  <button
                    onClick={() => {
                      onActivateSpell?.();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/40 flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>تفعيل بطاقة السحر الآن</span>
                  </button>
                )}

                {canSet && (
                  <button
                    onClick={() => {
                      onSetSpellTrap?.();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-700 hover:from-purple-600 hover:to-fuchsia-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-purple-600/40 flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <EyeOff className="w-4 h-4" />
                    <span>وضع مقلوب (Set)</span>
                  </button>
                )}

                {canFlip && onFlipSummon && (
                  <button
                    onClick={() => {
                      onFlipSummon();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-500 hover:to-sky-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-cyan-600/40 flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Zap className="w-4 h-4" />
                    <span>🔄 قلب استدعاء (Flip Summon) — كشف الوحش للهجوم!</span>
                  </button>
                )}

                {isOnField && !isSetSpellTrap && onChangePosition && (
                  <button
                    onClick={() => {
                      onChangePosition();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-stone-700 hover:bg-stone-600 text-amber-200 font-bold text-xs sm:text-sm shadow flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <span>تغيير وضعية القتال (هجوم / دفاع)</span>
                  </button>
                )}

                {isSetSpellTrap && onActivateSetCard && (
                  <button
                    onClick={() => {
                      onActivateSetCard();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-fuchsia-600/40 flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>تفعيل البطاقة المقلوبة الآن!</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
