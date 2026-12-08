import React, { useState } from 'react';
import { Card, ChainLink, MonsterSlot, ResponseTrapKind } from '../types/game';
import { CardView } from './CardView';
import { getRitualSpells, getRitualMonsters } from '../game/rulesEngine';
import { Swords, ShieldAlert, Layers, Sparkles, X, Hand } from 'lucide-react';

// ============================================================================
// نافذة السلسلة (Chain): تناوب الأولوية + الحل بترتيب عكسي LIFO
// ============================================================================

interface ChainModalProps {
  attackerName: string;
  defenderName: string;
  attackerCardName: string;
  attackerAtk: number;
  chain: ChainLink[];
  prioritySide: 'attacker' | 'defender';
  prioritySideName: string;
  responseOptions: { slotIdx: number; card: Card; kind: ResponseTrapKind }[];
  solemnOption: { slotIdx: number; card: Card } | null;
  solemnCost: number;
  autoNote?: string;
  onAddResponse: (slotIdx: number, kind: ResponseTrapKind) => void;
  onAddSolemn: (slotIdx: number) => void;
  onPass: () => void;
}

const KIND_LABELS: Record<ResponseTrapKind | 'solemn', string> = {
  mirror: 'تدمير كل وحوش الهجوم',
  cylinder: 'عكس ضرر الهجوم',
  dprison: 'استبعاد المهاجم',
  sakuretsu: 'تدمير المهاجم',
  negate: 'إنهاء مرحلة المعركة',
  solemn: 'إلغاء آخر تفعيل (بتكلفة نصف الحياة)',
};

export const ChainModal: React.FC<ChainModalProps> = ({
  attackerName,
  defenderName,
  attackerCardName,
  attackerAtk,
  chain,
  prioritySide,
  prioritySideName,
  responseOptions,
  solemnOption,
  solemnCost,
  autoNote,
  onAddResponse,
  onAddSolemn,
  onPass,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md animate-in fade-in overflow-y-auto overscroll-contain" dir="rtl">
      <div className="max-w-xl w-full rounded-2xl border-2 border-cyan-400 bg-gradient-to-b from-[#0d1b26] via-stone-950 to-black p-4 sm:p-5 text-amber-100 shadow-2xl shadow-cyan-500/25 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar overscroll-contain">
        <div className="flex items-center gap-2 border-b border-cyan-800/50 pb-2.5 mb-3">
          <Layers className="w-5 h-5 text-cyan-300" />
          <div>
            <h3 className="text-base sm:text-lg font-black text-cyan-200">
              ⛓️ سلسلة الاستجابة (Chain) — آخر ورقة تُحل أولاً!
            </h3>
            <p className="text-[11px] text-stone-400 font-semibold">
              [{attackerCardName}] ({attackerAtk}) من {attackerName} يهاجم {defenderName}
            </p>
          </div>
        </div>

        {/* روابط السلسلة الحالية */}
        <div className="mb-3">
          <span className="text-xs font-black text-amber-300 block mb-1.5">
            روابط السلسلة ({chain.length}):
          </span>
          {chain.length === 0 ? (
            <div className="text-[11px] text-stone-500 bg-black/40 rounded-lg p-2.5 text-center">
              لا توجد روابط بعد — المدافع له أولوية الرد الأولى.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {chain.map((link, i) => (
                <div
                  key={link.id}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-bold ${
                    link.negated
                      ? 'border-red-600 bg-red-950/50 text-red-300 line-through'
                      : link.ownerSide === 'defender'
                      ? 'border-cyan-500 bg-cyan-950/60 text-cyan-200'
                      : 'border-amber-500 bg-amber-950/60 text-amber-200'
                  }`}
                >
                  <span className="font-mono bg-black/50 rounded px-1">#{i + 1}</span>
                  <span>{link.card.name}</span>
                  <span className="opacity-70">({link.ownerSide === 'defender' ? defenderName : attackerName})</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* دور الأولوية الحالي */}
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3">
          <p className="text-xs font-black text-amber-200 mb-2">
            🎯 الأولوية الآن لـ <span className="underline">{prioritySideName}</span>
            {prioritySide === 'defender' ? ' (المدافع يرد أولاً)' : ' (المهاجم قد يربط بالحكم المهيب)'}:
          </p>

          {prioritySide === 'defender' && responseOptions.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-2">
              {responseOptions.map(opt => (
                <button
                  key={opt.slotIdx}
                  onClick={() => onAddResponse(opt.slotIdx, opt.kind)}
                  className="flex flex-col items-center p-1.5 rounded-lg border border-cyan-500/60 bg-cyan-950/50 hover:bg-cyan-900/60 cursor-pointer transition active:scale-95"
                >
                  <CardView card={opt.card} size="xs" showHoverEffect={false} />
                  <span className="text-[9px] font-bold text-cyan-200 mt-1">{KIND_LABELS[opt.kind]}</span>
                </button>
              ))}
            </div>
          )}

          {solemnOption && (
            <button
              onClick={() => onAddSolemn(solemnOption.slotIdx)}
              className="w-full mb-2 p-2 rounded-lg border-2 border-purple-500 bg-purple-950/60 hover:bg-purple-900/70 cursor-pointer transition active:scale-95 flex items-center justify-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 text-purple-300" />
              <span className="text-[11px] font-black text-purple-200">
                الربط بالحكم المهيب [{solemnOption.card.name}] — التكلفة تُدفع مقدماً ({solemnCost} LP)
              </span>
            </button>
          )}

          {autoNote && (
            <div className="mb-2 p-2 rounded-lg bg-cyan-950/50 border border-cyan-500/40 text-[11px] font-bold text-cyan-200 text-center animate-pulse">
              {autoNote}
            </div>
          )}

          {responseOptions.length === 0 && !solemnOption && !autoNote && (
            <p className="text-[11px] text-stone-400 mb-2">لا توجد أوراق صالحة للربط لدى {prioritySideName}.</p>
          )}

          <button
            onClick={onPass}
            className="w-full py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs cursor-pointer transition"
          >
            تمرير الأولوية (Pass) — تمريرتان متتاليتان = حل السلسلة فوراً
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// نافذة رد المدافع البشري على هجوم الكمبيوتر (رابط واحد ثم حل فوري)
// ============================================================================

interface ResponsePromptModalProps {
  attackerName: string;
  attackerCardName: string;
  attackerAtk: number;
  options: { slotIdx: number; card: Card; kind: ResponseTrapKind }[];
  onPick: (slotIdx: number | null, kind?: ResponseTrapKind) => void;
}

export const ResponsePromptModal: React.FC<ResponsePromptModalProps> = ({
  attackerName,
  attackerCardName,
  attackerAtk,
  options,
  onPick,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md animate-in fade-in overflow-y-auto overscroll-contain" dir="rtl">
      <div className="max-w-md w-full rounded-2xl border-2 border-red-500 bg-gradient-to-b from-[#2a0f14] via-stone-950 to-black p-4 sm:p-5 text-amber-100 shadow-2xl shadow-red-500/25 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar overscroll-contain">
        <h3 className="text-base sm:text-lg font-black text-red-300 flex items-center gap-2 mb-1">
          <Swords className="w-5 h-5" />
          {attackerName} يعلن الهجوم!
        </h3>
        <p className="text-xs text-stone-300 mb-3 font-semibold">
          [{attackerCardName}] (هجوم {attackerAtk}) يهاجمك — هل تفعّل فخاً من ملعبك؟ (الفخ لا يعمل في نفس دور وضعه)
        </p>
        {options.length === 0 ? (
          <p className="text-xs text-stone-500 mb-3">لا توجد فخاخ صالحة — سيستمر الهجوم.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
            {options.map(opt => (
              <button
                key={opt.slotIdx}
                onClick={() => onPick(opt.slotIdx, opt.kind)}
                className="flex flex-col items-center p-1.5 rounded-lg border border-red-500/60 bg-red-950/50 hover:bg-red-900/60 cursor-pointer transition active:scale-95"
              >
                <CardView card={opt.card} size="xs" showHoverEffect={false} />
                <span className="text-[9px] font-bold text-red-200 mt-1">{KIND_LABELS[opt.kind]}</span>
              </button>
            ))}
          </div>
        )}
        <button
          onClick={() => onPick(null)}
          className="w-full py-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-sm cursor-pointer transition"
        >
          لا أريد التفعيل — استمرار الهجوم
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// نافذة حد اليد (6 ورقات): اختر الزائد للتخلص منه للمقبرة
// ============================================================================

interface DiscardModalProps {
  hand: Card[];
  need: number;
  selected: number[];
  onToggle: (idx: number) => void;
  onConfirm: () => void;
}

export const DiscardModal: React.FC<DiscardModalProps> = ({ hand, need, selected, onToggle, onConfirm }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md animate-in fade-in overflow-y-auto overscroll-contain" dir="rtl">
      <div className="max-w-lg w-full rounded-2xl border-2 border-amber-500 bg-stone-950 p-4 sm:p-5 text-amber-100 shadow-2xl my-auto max-h-[92vh] overflow-y-auto custom-scrollbar overscroll-contain">
        <h3 className="text-base sm:text-lg font-black text-amber-300 flex items-center gap-2 mb-1">
          <Hand className="w-5 h-5" />
          حد اليد الرسمي: 6 ورقات!
        </h3>
        <p className="text-xs text-stone-300 mb-3 font-semibold">
          يدك فيها {hand.length} ورقة — اختر {need} ورقة للتخلص منها إلى المقبرة قبل إنهاء الدور (محدد: {selected.length}/{need}).
        </p>
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-64 overflow-y-auto custom-scrollbar p-1 mb-3">
          {hand.map((c, i) => (
            <div key={`${c.id}-${i}`} className="flex flex-col items-center">
              <CardView
                card={c}
                size="xs"
                isSelected={selected.includes(i)}
                onClick={() => onToggle(i)}
              />
            </div>
          ))}
        </div>
        <button
          onClick={onConfirm}
          disabled={selected.length !== need}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-600 text-black font-black text-sm disabled:opacity-40 cursor-pointer active:scale-95 transition"
        >
          تأكيد التخلص وإنهاء الدور
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// نافذة استدعاء الطقوس (Ritual Summon)
// ============================================================================

interface RitualModalProps {
  hand: Card[];
  fieldMonsters: (MonsterSlot | null)[];
  onConfirm: (spellIdx: number, monsterIdx: number, handTribs: number[], fieldTribs: number[]) => void;
  onCancel: () => void;
}

export const RitualModal: React.FC<RitualModalProps> = ({ hand, fieldMonsters, onConfirm, onCancel }) => {
  const spells = getRitualSpells(hand);
  const monsters = getRitualMonsters(hand);
  const [spellIdx, setSpellIdx] = useState<number>(spells[0]?.index ?? -1);
  const [monsterIdx, setMonsterIdx] = useState<number>(monsters[0]?.index ?? -1);
  const [handTribs, setHandTribs] = useState<number[]>([]);
  const [fieldTribs, setFieldTribs] = useState<number[]>([]);

  const targetLevel =
    monsterIdx >= 0 ? hand[monsterIdx]?.level || 8 : 8;
  let tribLevels = 0;
  handTribs.forEach(i => {
    tribLevels += hand[i]?.level || 0;
  });
  fieldTribs.forEach(i => {
    tribLevels += fieldMonsters[i]?.card.level || 0;
  });
  const ready = spellIdx >= 0 && monsterIdx >= 0 && tribLevels >= targetLevel;

  const toggle = (list: number[], set: (v: number[]) => void, v: number, forbidden: number[]) => {
    if (forbidden.includes(v)) return;
    set(list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
  };

  if (spells.length === 0 || monsters.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto overscroll-contain" dir="rtl">
        <div className="max-w-sm w-full rounded-2xl border-2 border-amber-600 bg-stone-950 p-5 text-center my-auto text-amber-100">
          <X className="w-8 h-8 mx-auto text-stone-500 mb-2" />
          <p className="text-sm font-bold">تحتاج ورقة سحر طقوس + وحش طقوس في يدك معاً!</p>
          <button onClick={onCancel} className="mt-3 px-5 py-2 rounded-lg bg-stone-800 text-stone-200 text-xs font-bold cursor-pointer">
            إغلاق
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md animate-in fade-in overflow-y-auto overscroll-contain" dir="rtl">
      <div className="max-w-xl w-full max-h-[88vh] overflow-y-auto custom-scrollbar rounded-2xl border-2 border-sky-400 bg-gradient-to-b from-[#0c1a2b] via-stone-950 to-black p-4 sm:p-5 text-amber-100 shadow-2xl shadow-sky-500/25">
        <h3 className="text-base sm:text-lg font-black text-sky-300 flex items-center gap-2 mb-1">
          <Sparkles className="w-5 h-5" />
          استدعاء الطقوس (Ritual Summon)
        </h3>
        <p className="text-[11px] text-stone-400 mb-3 font-semibold">
          ضحِّ بوحوش من يدك وملعبك بمجموع مستويات ≥ مستوى وحش الطقوس ({targetLevel}) — المجموع الحالي: {tribLevels}
        </p>

        <span className="text-xs font-black text-amber-300 block mb-1.5">1) ورقة الطقوس:</span>
        <div className="flex gap-2 overflow-x-auto pb-1 mb-3">
          {spells.map(s => (
            <div key={s.index} className="shrink-0">
              <CardView card={s.card} size="xs" isSelected={spellIdx === s.index} onClick={() => setSpellIdx(s.index)} />
            </div>
          ))}
        </div>

        <span className="text-xs font-black text-amber-300 block mb-1.5">2) وحش الطقوس من يدك:</span>
        <div className="flex gap-2 overflow-x-auto pb-1 mb-3">
          {monsters.map(m => (
            <div key={m.index} className="shrink-0 flex flex-col items-center">
              <CardView card={m.card} size="xs" isSelected={monsterIdx === m.index} onClick={() => setMonsterIdx(m.index)} />
              <span className="text-[9px] text-sky-300 font-bold mt-0.5">مستوى {m.card.level}</span>
            </div>
          ))}
        </div>

        <span className="text-xs font-black text-amber-300 block mb-1.5">3) قرابين الطقوس (يد + ملعب):</span>
        <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto custom-scrollbar bg-black/40 rounded-xl p-2 border border-stone-800 mb-4">
          {hand.map((c, i) => {
            if (c.type !== 'monster' || i === spellIdx || i === monsterIdx) return null;
            return (
              <div key={`h-${i}`} className="flex flex-col items-center">
                <CardView
                  card={c}
                  size="xs"
                  isSelected={handTribs.includes(i)}
                  onClick={() => toggle(handTribs, setHandTribs, i, [spellIdx, monsterIdx])}
                />
                <span className="text-[8px] text-stone-400">يد • مس {c.level}</span>
              </div>
            );
          })}
          {fieldMonsters.map((m, i) => {
            if (!m) return null;
            return (
              <div key={`f-${i}`} className="flex flex-col items-center">
                <CardView
                  card={m.card}
                  size="xs"
                  isSelected={fieldTribs.includes(i)}
                  onClick={() => toggle(fieldTribs, setFieldTribs, i, [])}
                />
                <span className="text-[8px] text-amber-400">ملعب • مس {m.card.level}</span>
              </div>
            );
          })}
        </div>

        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} className="px-4 py-2 rounded-xl bg-stone-800 text-stone-300 text-xs font-bold cursor-pointer">
            إلغاء
          </button>
          <button
            onClick={() => ready && onConfirm(spellIdx, monsterIdx, handTribs, fieldTribs)}
            disabled={!ready}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 text-black text-xs sm:text-sm font-black shadow-lg disabled:opacity-40 cursor-pointer active:scale-95"
          >
            تنفيذ الطقوس المقدسة!
          </button>
        </div>
      </div>
    </div>
  );
};
