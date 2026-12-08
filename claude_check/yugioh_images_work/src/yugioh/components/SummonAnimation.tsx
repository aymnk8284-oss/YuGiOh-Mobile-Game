import React, { useEffect } from 'react';
import { Card } from '../types/game';
import { Sparkles, Zap, Flame } from 'lucide-react';
import { getCardImageAsset } from '../utils/cardImages';

interface SummonAnimationProps {
  card: Card;
  onFinish: () => void;
}

export const SummonAnimation: React.FC<SummonAnimationProps> = ({ card, onFinish }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onFinish();
    }, 2800);
    return () => clearTimeout(timer);
  }, [onFinish]);

  const isGod = card.isGod;
  const isExodia = card.isExodia;
  const isFusion = card.isFusion;
  const isHighBoss = isGod || isExodia || isFusion || (card.level && card.level >= 7);

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md overflow-hidden animate-in fade-in duration-300 ${isHighBoss ? 'animate-shake' : ''}`}>
      {/* Dynamic Background Beams & Particles */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={`w-[600px] h-[600px] sm:w-[900px] sm:h-[900px] rounded-full blur-3xl opacity-60 animate-pulse ${
            isGod
              ? 'bg-amber-500'
              : isExodia
              ? 'bg-yellow-600'
              : card.attribute === 'DARK'
              ? 'bg-purple-600'
              : 'bg-cyan-500'
          }`}
        />
        {/* Rotating Radial Rays */}
        <div className="absolute w-[1200px] h-[1200px] bg-[conic-gradient(from_0deg_at_50%_50%,rgba(245,158,11,0.3)_0deg,transparent_60deg,rgba(245,158,11,0.3)_120deg,transparent_180deg,rgba(245,158,11,0.3)_240deg,transparent_300deg,rgba(245,158,11,0.3)_360deg)] animate-[spin_10s_linear_infinite]" />
      </div>

      {/* Main Summon Card & Banner */}
      <div className="relative z-10 flex flex-col items-center max-w-md mx-4 text-center animate-in zoom-in-75 duration-500">
        {/* Header Ribbon */}
        <div className="mb-4 px-6 py-2 rounded-full border-2 border-amber-400 bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 shadow-2xl shadow-amber-400/60 flex items-center gap-2">
          {isGod ? (
            <Sparkles className="w-6 h-6 text-yellow-100 animate-spin" />
          ) : (
            <Zap className="w-6 h-6 text-yellow-100 animate-bounce" />
          )}
          <span className="text-base sm:text-xl font-black text-black tracking-wide">
            {isGod
              ? 'استدعاء إلهي أسطوري مقدس!'
              : isExodia
              ? 'تفعيل قوى أكسوديا المحرمة!'
              : isHighBoss
              ? 'استدعاء تضحية عالي المستوى!'
              : 'استدعاء وحش للميدان!'}
          </span>
          <Flame className="w-6 h-6 text-red-700 animate-pulse" />
        </div>

        {/* Card Frame with Glowing Aura */}
        <div className="relative group p-2 rounded-2xl bg-gradient-to-b from-amber-400 via-amber-600 to-amber-900 shadow-2xl shadow-amber-500/80 animate-bounce duration-1000">
          <div className="w-56 h-80 sm:w-64 sm:h-92 rounded-xl overflow-hidden border-4 border-amber-300 relative bg-black">
            <img
              src={getCardImageAsset(card.officialId, card.image, 'thumbnail')}
              alt={card.name}
              className="w-full h-full object-cover object-center scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
            <div className="absolute bottom-3 inset-x-3 text-center text-amber-100">
              <h3 className="text-lg sm:text-xl font-black text-amber-300 drop-shadow-md">
                {card.name}
              </h3>
              <p className="text-xs text-amber-400/80 font-mono" dir="ltr">
                {card.nameEn}
              </p>
              {card.type === 'monster' && (
                <div className="mt-1 flex justify-center gap-4 text-xs font-mono font-bold">
                  <span className="text-red-400">ATK / {card.atk}</span>
                  <span className="text-emerald-400">DEF / {card.def}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summon Chant Subtitle */}
        <div className="mt-4 px-4 py-2 rounded-xl bg-black/80 border border-amber-500/40 text-amber-200 text-xs sm:text-sm font-semibold max-w-sm">
          {isGod && '«بأمر الفراعنة، ينزل الوحش الإلهي الأسطوري ليحرق الميدان بنوره المقدس!»'}
          {card.officialId === 89631139 && '«التنين الأبيض أزرق العينين! صاعقة التدمير البيضاء الخارقة!»'}
          {card.officialId === 23995346 && '«الاندماج الأعظم! التنين الأبيض الخارق ثلاثي الرؤوس!»'}
          {card.officialId === 46986414 && '«أعظم سحرة الظلام، افتح بوابات السحر الأركاني الأبدي!»'}
          {card.officialId === 38033121 && '«ساحرة الظلام تلميذة السحر الفاتنة! مرحباً بك في ساحة المعركة!»'}
          {card.officialId === 74677422 && '«التنين الأسود ذو الأعين الحمراء المتقدة، لهيب الظلام يحرق الأعداء!»'}
          {!isGod && ![89631139, 23995346, 46986414, 38033121, 74677422].includes(card.officialId || 0) && (
            <span>«اظهر الآن في ساحة المبارزة وسيطر على مجريات اللعبة!»</span>
          )}
        </div>

        {/* Skip button */}
        <button
          onClick={onFinish}
          className="mt-3 text-xs text-stone-400 hover:text-white underline underline-offset-4 cursor-pointer"
        >
          تخطي العرض (إغلاق)
        </button>
      </div>
    </div>
  );
};
