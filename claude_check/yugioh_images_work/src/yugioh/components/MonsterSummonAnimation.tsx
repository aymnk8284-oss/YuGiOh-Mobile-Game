import React, { useEffect, useState } from 'react';
import { Card } from '../types/game';
import { getCardImageAsset } from '../utils/cardImages';

interface MonsterSummonAnimationProps {
  card: Card;
  onFinish: () => void;
}

export const MonsterSummonAnimation: React.FC<MonsterSummonAnimationProps> = ({ card, onFinish }) => {
  const [phase, setPhase] = useState<'approach' | 'emerge' | 'settle'>('approach');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('emerge'), 400);
    const t2 = setTimeout(() => setPhase('settle'), 1200);
    const t3 = setTimeout(() => onFinish(), 2000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onFinish]);

  const getSummonColor = () => {
    if (card.isGod) return 'from-amber-400 via-yellow-300 to-amber-500';
    if (card.isFusion) return 'from-purple-500 via-fuchsia-400 to-purple-600';
    if (card.isExodia) return 'from-amber-400 via-orange-400 to-amber-500';
    return 'from-emerald-400 via-teal-300 to-emerald-500';
  };

  const getSummonType = () => {
    if (card.isGod) return 'استدعاء إلهي';
    if (card.isFusion) return 'اندماج';
    if (card.isExodia) return 'إكسوديا';
    if (card.subType === 'ritual') return 'طقوس';
    if (card.subType === 'synchro') return 'سينكرو';
    if (card.subType === 'xyz') return 'إكسيز';
    if (card.subType === 'link') return 'لينك';
    return 'استدعاء';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
      {/* Background glow effect */}
      <div className={`absolute inset-0 bg-gradient-radial ${getSummonColor()} opacity-30 animate-pulse`} />
      
      {/* Main summon container */}
      <div className="relative flex flex-col items-center justify-center">
        {/* Card container with emergence effect */}
        <div className="relative">
          {/* The card itself */}
          <div className={`relative w-48 h-72 sm:w-64 sm:h-96 rounded-xl overflow-hidden border-4 ${
            phase === 'approach' ? 'border-amber-500' : 
            phase === 'emerge' ? 'border-amber-400' : 
            'border-amber-600'
          } shadow-2xl shadow-amber-500/50 transition-all duration-500 ${
            phase === 'approach' ? 'scale-90' : 
            phase === 'emerge' ? 'scale-100' : 
            'scale-95'
          }`}>
            {/* Card background */}
            <div className="absolute inset-0 bg-gradient-to-b from-amber-950 to-black" />
            
            {/* Card image */}
            <img
              src={getCardImageAsset(card.officialId, card.image, 'thumbnail')}
              alt={card.name}
              className={`w-full h-full object-cover transition-all duration-700 ${
                phase === 'approach' ? 'opacity-0 scale-75' :
                phase === 'emerge' ? 'opacity-100 scale-100' :
                'opacity-100 scale-100'
              }`}
              onError={(e) => {
                (e.target as HTMLImageElement).src = './cards/card-back.jpg';
              }}
            />
            
            {/* Emergence glow effect */}
            <div className={`absolute inset-0 bg-gradient-to-t ${getSummonColor()} transition-opacity duration-700 ${
              phase === 'approach' ? 'opacity-0' :
              phase === 'emerge' ? 'opacity-60' :
              'opacity-0'
            }`} />
            
            {/* Monster emergence overlay */}
            <div className={`absolute inset-0 flex items-center justify-center transition-all duration-500 ${
              phase === 'emerge' ? 'scale-110' : 'scale-100'
            }`}>
              <div className={`text-4xl sm:text-6xl transition-all duration-500 ${
                phase === 'approach' ? 'opacity-0 scale-50' :
                phase === 'emerge' ? 'opacity-100 scale-100' :
                'opacity-100 scale-100'
              }`}>
                {card.isGod ? '⚡' : card.isFusion ? '🔮' : card.isExodia ? '👁️' : '🐉'}
              </div>
            </div>
          </div>

          {/* Summon text */}
          <div className={`absolute -bottom-8 left-1/2 -translate-x-1/2 text-center transition-all duration-500 ${
            phase === 'approach' ? 'opacity-0 translate-y-4' :
            phase === 'emerge' ? 'opacity-100 translate-y-0' :
            'opacity-100 translate-y-0'
          }`}>
            <div className="text-sm sm:text-base font-black text-amber-300 whitespace-nowrap">
              {getSummonType()}
            </div>
            <div className="text-xs sm:text-sm text-amber-200/80">
              {card.name}
            </div>
          </div>
        </div>

        {/* Monster stats display */}
        <div className={`mt-12 flex gap-4 transition-all duration-500 ${
          phase === 'settle' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}>
          {card.type === 'monster' && (
            <>
              <div className="bg-black/70 rounded-lg px-3 py-1 border border-amber-500/50">
                <div className="text-[10px] text-amber-400 font-bold">ATK</div>
                <div className="text-lg font-black text-red-400">{card.atk}</div>
              </div>
              <div className="bg-black/70 rounded-lg px-3 py-1 border border-amber-500/50">
                <div className="text-[10px] text-emerald-400 font-bold">DEF</div>
                <div className="text-lg font-black text-emerald-400">{card.def}</div>
              </div>
              <div className="bg-black/70 rounded-lg px-3 py-1 border border-amber-500/50">
                <div className="text-[10px] text-amber-400 font-bold">المستوى</div>
                <div className="text-lg font-black text-amber-300">{card.level}★</div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Skip button */}
      <button
        onClick={onFinish}
        className="absolute top-4 right-4 px-4 py-2 rounded-lg bg-black/70 hover:bg-black/90 text-amber-200 text-xs font-bold border border-amber-500/50 transition-colors"
      >
        تخطي
      </button>
    </div>
  );
};
