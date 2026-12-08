import React from 'react';
import { Card, MonsterPosition } from '../types/game';
import { getCardImageAsset, hasVerifiedFullCardImage } from '../utils/cardImages';

interface CardViewProps {
  card?: Card | null;
  isFaceDown?: boolean;
  position?: MonsterPosition;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  displayAtk?: number;
  displayDef?: number;
  onClick?: () => void;
  isPlayable?: boolean;
  isSelected?: boolean;
  isTributeSelected?: boolean;
  isTargetable?: boolean;
  showHoverEffect?: boolean;
  className?: string;
}

const sizeClasses = {
  xs: 'w-11 h-16 text-[8px]',
  sm: 'w-16 h-24 text-[9px]',
  md: 'w-20 h-30 text-[10px] sm:w-24 sm:h-36 sm:text-xs',
  lg: 'w-48 h-72 text-xs sm:w-64 sm:h-96 sm:text-sm',
  xl: 'w-72 h-[500px] text-sm sm:w-80 sm:h-[560px] sm:text-base',
};

export const CardView: React.FC<CardViewProps> = ({
  card,
  isFaceDown = false,
  position = 'face-up-atk',
  size = 'md',
  displayAtk,
  displayDef,
  onClick,
  isPlayable = false,
  isSelected = false,
  isTributeSelected = false,
  isTargetable = false,
  showHoverEffect = true,
  className = '',
}) => {
  if (!card && !isFaceDown) {
    return (
      <div
        onClick={onClick}
        className={`relative flex items-center justify-center rounded-lg border-2 border-dashed border-amber-900/40 bg-black/40 backdrop-blur-xs transition-all ${
          sizeClasses[size]
        } ${isTargetable ? 'border-amber-400 bg-amber-500/20 shadow-lg shadow-amber-500/30 ring-2 ring-amber-400' : ''} ${className}`}
      >
        <span className="text-[10px] sm:text-xs font-semibold text-amber-500/40 select-none">
          فارغ
        </span>
      </div>
    );
  }

  const isDefense = position === 'face-up-def' || position === 'face-down-def';

  const getCardBorderColor = () => {
    if (!card) return 'border-amber-700 bg-gradient-to-b from-amber-950 to-stone-950';
    if (card.type === 'monster') {
      if (card.isGod) return 'border-amber-400 bg-gradient-to-b from-amber-500 via-amber-800 to-amber-950 shadow-amber-500/60';
      if (card.isFusion) return 'border-purple-400 bg-gradient-to-b from-purple-700 via-purple-900 to-indigo-950 shadow-purple-500/50';
      if (card.subType === 'ritual') return 'border-sky-400 bg-gradient-to-b from-sky-700 via-blue-900 to-indigo-950 shadow-sky-500/40';
      if (card.subType === 'synchro') return 'border-slate-200 bg-gradient-to-b from-slate-300 via-slate-600 to-slate-900 shadow-white/30';
      if (card.subType === 'effect' || card.isExodia) {
        return 'border-orange-500 bg-gradient-to-b from-orange-700 via-amber-900 to-stone-900 shadow-orange-500/30';
      }
      return 'border-amber-500 bg-gradient-to-b from-amber-600 via-amber-800 to-stone-900 shadow-amber-600/30';
    }
    if (card.type === 'spell') {
      return 'border-emerald-500 bg-gradient-to-b from-emerald-600 via-teal-900 to-emerald-950 shadow-emerald-500/30';
    }
    if (card.type === 'trap') {
      return 'border-fuchsia-500 bg-gradient-to-b from-fuchsia-700 via-pink-900 to-purple-950 shadow-fuchsia-500/30';
    }
    return 'border-amber-700 bg-stone-900';
  };

  const getAttributeBadge = () => {
    if (!card?.attribute) return null;
    const colors: Record<string, string> = {
      DARK: 'bg-purple-950 text-purple-200 border-purple-500',
      LIGHT: 'bg-yellow-950 text-yellow-200 border-yellow-400',
      EARTH: 'bg-stone-900 text-stone-200 border-stone-500',
      WATER: 'bg-blue-950 text-blue-200 border-blue-400',
      FIRE: 'bg-red-950 text-red-200 border-red-500',
      WIND: 'bg-teal-950 text-teal-200 border-teal-400',
      DIVINE: 'bg-amber-900 text-amber-200 border-amber-300',
    };
    const labelsAr: Record<string, string> = {
      DARK: 'ظلام',
      LIGHT: 'ضوء',
      EARTH: 'أرض',
      WATER: 'ماء',
      FIRE: 'نار',
      WIND: 'رياح',
      DIVINE: 'إلهي',
    };
    return (
      <span className={`px-1 py-0.2 rounded border text-[7px] sm:text-[9px] font-bold shrink-0 ${colors[card.attribute] || 'bg-black text-white'}`}>
        {labelsAr[card.attribute] || card.attribute}
      </span>
    );
  };

  if (isFaceDown || position === 'face-down-def') {
    return (
      <div
        onClick={onClick}
        className={`relative cursor-pointer rounded-lg border-2 border-amber-900/80 bg-gradient-to-br from-amber-950 via-amber-900 to-stone-950 p-1 shadow-lg transition-transform duration-200 select-none ${
          sizeClasses[size]
        } ${isDefense ? 'rotate-90' : ''} ${
          isPlayable ? 'ring-2 ring-emerald-400 shadow-emerald-500/40 animate-pulse' : ''
        } ${isSelected ? 'ring-3 ring-cyan-400 scale-105' : ''} ${
          isTargetable ? 'ring-3 ring-red-500 shadow-red-500/60 scale-105' : ''
        } ${showHoverEffect ? 'hover:scale-105' : ''} ${className}`}
      >
        <div className="w-full h-full rounded border border-amber-700/50 bg-[#3d1f0f] flex flex-col items-center justify-center p-1 relative overflow-hidden">
          <img
            src="./cards/card-back.jpg"
            alt="Card Back"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-amber-400/80 bg-black/50 flex items-center justify-center z-10">
            <span className="text-amber-300 text-xs sm:text-base font-black">𓂀</span>
          </div>
        </div>
      </div>
    );
  }

  const finalAtk = displayAtk !== undefined ? displayAtk : card?.atk;
  const finalDef = displayDef !== undefined ? displayDef : card?.def;
  const isAtkBoosted = displayAtk !== undefined && card?.atk !== undefined && displayAtk > card.atk;
  const cardImage = getCardImageAsset(card?.officialId, card?.image, size === 'xl' ? 'full' : 'thumbnail');

  // A licensed, provenance-recorded full card face replaces the composed mock card
  // only in the detail-size view. Until then the existing UI/artwork remains usable.
  if (size === 'xl' && hasVerifiedFullCardImage(card?.officialId)) {
    return (
      <div
        onClick={onClick}
        className={`relative overflow-hidden rounded-lg border-2 border-amber-500/70 bg-black shadow-2xl ${sizeClasses[size]} ${isDefense ? 'rotate-90' : ''} ${className}`}
      >
        <img
          src={cardImage}
          alt={`${card?.nameEn || card?.name} — full card image`}
          className="h-full w-full object-contain"
          loading="lazy"
          decoding="async"
          onError={(event) => {
            (event.currentTarget as HTMLImageElement).src = './cards/card-back.jpg';
          }}
        />
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`animate-pop-in relative cursor-pointer rounded-md sm:rounded-lg border-2 p-0.5 sm:p-1 shadow-md transition-all duration-200 select-none overflow-hidden flex flex-col justify-between ${
        sizeClasses[size]
      } ${getCardBorderColor()} ${isDefense ? 'rotate-90' : ''} ${
        isPlayable ? 'ring-2 ring-emerald-400 shadow-lg shadow-emerald-500/50 -translate-y-1' : ''
      } ${isSelected ? 'ring-3 ring-cyan-400 shadow-lg shadow-cyan-500/50 scale-105 z-20' : ''} ${
        isTributeSelected ? 'ring-3 ring-purple-500 shadow-lg shadow-purple-500/60 animate-bounce' : ''
      } ${isTargetable ? 'ring-3 ring-red-500 shadow-lg shadow-red-500/70 scale-105' : ''} ${
        showHoverEffect ? 'hover:scale-105 hover:z-20' : ''
      } ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-white/0 via-white/10 to-transparent opacity-60" />

      {/* Card Header */}
      <div className="flex items-center justify-between gap-0.5 bg-black/65 px-1 py-0.5 rounded text-[7px] sm:text-[9px] font-bold text-amber-100 z-10 relative">
        <span className="truncate max-w-[75%] font-semibold text-right" dir="rtl">
          {card?.name}
        </span>
        {getAttributeBadge()}
      </div>

      {/* Stars */}
      {card?.type === 'monster' && card?.level && (
        <div className="flex items-center justify-end gap-[1px] px-0.5 z-10 relative leading-none">
          {Array.from({ length: Math.min(12, card.level) }).map((_, i) => (
            <span key={i} className="text-amber-400 text-[5px] sm:text-[8px] drop-shadow">
              ★
            </span>
          ))}
        </div>
      )}

      {/* Card Artwork Frame */}
      <div className="relative w-full aspect-square rounded border border-amber-900/80 bg-black overflow-hidden my-0.5 shrink-0">
        <img
          src={cardImage}
          alt={card?.name}
          className="w-full h-full object-cover object-center"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).src = './cards/card-back.jpg';
          }}
        />
        <span className="absolute bottom-0 right-0 bg-black/85 px-0.5 text-[5px] sm:text-[6px] text-amber-300 font-mono">
          {card?.setCode}
        </span>
        {/* Monster emergence effect overlay */}
        {isPlayable && card?.type === 'monster' && (
          <div className="absolute inset-0 bg-gradient-to-t from-amber-500/40 via-transparent to-transparent animate-pulse" />
        )}
      </div>

      {/* Stats Footer */}
      {card?.type === 'monster' ? (
        <div className="bg-black/85 rounded px-1 py-0.5 text-[6px] sm:text-[8px] font-mono font-bold flex justify-between items-center text-amber-200 z-10 relative">
          <span className="text-emerald-400">D/{finalDef}</span>
          <span className={isAtkBoosted ? 'text-yellow-300 animate-pulse' : 'text-red-400'}>
            A/{finalAtk}
          </span>
        </div>
      ) : (
        <div className="bg-black/85 rounded px-1 py-0.5 text-[6px] sm:text-[8px] font-bold text-center z-10 relative truncate">
          <span className={card?.type === 'spell' ? 'text-emerald-300' : 'text-fuchsia-300'}>
            {card?.type === 'spell' ? 'سحر' : 'فخ'} [{card?.subType}]
          </span>
        </div>
      )}
    </div>
  );
};
