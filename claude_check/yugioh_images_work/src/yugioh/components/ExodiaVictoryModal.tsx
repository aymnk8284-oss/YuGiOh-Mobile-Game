import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { CardView } from './CardView';
import { ICONIC_CARDS } from '../data/cardsDatabase';
import { Trophy, RotateCcw } from 'lucide-react';

interface ExodiaVictoryModalProps {
  winnerName: string;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const ExodiaVictoryModal: React.FC<ExodiaVictoryModalProps> = ({
  winnerName,
  onRestart,
  onMainMenu,
}) => {
  const exodiaCards = ICONIC_CARDS.filter(c => c.isExodia);

  useEffect(() => {
    // Launch fireworks confetti
    const duration = 4000;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 7,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#f59e0b', '#fbbf24', '#d97706', '#ffffff'],
      });
      confetti({
        particleCount: 7,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#f59e0b', '#fbbf24', '#d97706', '#ffffff'],
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-lg p-4 animate-in fade-in duration-500 overflow-y-auto">
      <div className="relative max-w-2xl w-full text-center flex flex-col items-center">
        {/* Divine Golden Glow */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[500px] h-[500px] rounded-full bg-amber-500 blur-3xl opacity-40 animate-pulse" />
        </div>

        {/* Victory Trophy Icon */}
        <div className="relative z-10 w-20 h-20 rounded-full border-4 border-amber-400 bg-gradient-to-tr from-amber-600 via-yellow-500 to-amber-700 flex items-center justify-center shadow-2xl shadow-amber-400/80 mb-4 animate-bounce">
          <Trophy className="w-10 h-10 text-white" />
        </div>

        {/* Title */}
        <h1 className="relative z-10 text-3xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 drop-shadow-lg mb-2">
          غضب أكسوديا المحرم!
        </h1>
        <p className="relative z-10 text-lg sm:text-2xl font-bold text-amber-200 mb-6">
          انفجار الدمار الأبدي (OBLITERATE)! فوز فوري للاعب: <span className="text-yellow-400 underline">{winnerName}</span>
        </p>

        {/* The 5 Exodia Pieces Display */}
        <div className="relative z-10 grid grid-cols-5 gap-2 sm:gap-3 p-3 sm:p-4 rounded-2xl bg-amber-950/40 border-2 border-amber-500/50 shadow-2xl backdrop-blur-sm max-w-full">
          {exodiaCards.map(c => (
            <div key={c.id} className="flex flex-col items-center">
              <CardView card={c} size="xs" showHoverEffect={false} className="shadow-lg shadow-amber-500/40" />
              <span className="text-[9px] sm:text-[11px] font-bold text-amber-300 mt-1 truncate max-w-[70px]">
                {c.name.split('-')[1] || c.name}
              </span>
            </div>
          ))}
        </div>

        <p className="relative z-10 text-xs sm:text-sm text-stone-300 max-w-md mt-4 leading-relaxed">
          وفقاً لقوانين المبارزة القديمة، من ينجح في جمع أطراف المحرم الخمسة في يده يطلق قوة لا نهائية تحطم حلبة المبارزة وتمنحه النصر الأبدي المطلق!
        </p>

        {/* Action Buttons */}
        <div className="relative z-10 flex flex-wrap gap-4 mt-6 justify-center">
          <button
            onClick={onRestart}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 hover:from-amber-500 hover:to-yellow-400 text-black font-black text-sm sm:text-base shadow-xl shadow-amber-500/40 flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
          >
            <RotateCcw className="w-5 h-5" />
            <span>مبارزة جديدة</span>
          </button>
          <button
            onClick={onMainMenu}
            className="px-6 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-sm sm:text-base border border-amber-500/40 shadow cursor-pointer active:scale-95 transition-transform"
          >
            القائمة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
};
