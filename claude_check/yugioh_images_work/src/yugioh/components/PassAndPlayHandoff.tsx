import React from 'react';
import { UserCheck, ShieldAlert, ArrowRight } from 'lucide-react';

interface PassAndPlayHandoffProps {
  nextPlayerName: string;
  nextPlayerAvatar: string;
  turnNumber: number;
  onContinue: () => void;
}

export const PassAndPlayHandoff: React.FC<PassAndPlayHandoffProps> = ({
  nextPlayerName,
  nextPlayerAvatar,
  turnNumber,
  onContinue,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-xl p-4 text-amber-100 select-none animate-in fade-in overflow-y-auto overscroll-contain" dir="rtl">
      <div className="max-w-md w-full my-auto max-h-[92vh] overflow-y-auto custom-scrollbar overscroll-contain bg-gradient-to-b from-stone-900 via-stone-950 to-black border-2 border-amber-500/70 rounded-3xl p-6 sm:p-8 text-center shadow-2xl shadow-amber-500/20 flex flex-col items-center">
        {/* Lock / Security Icon */}
        <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center mb-4 text-amber-400">
          <ShieldAlert className="w-8 h-8 animate-pulse" />
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-amber-300 mb-1">
          سلم الجهاز للاعب التالي!
        </h2>
        <p className="text-xs sm:text-sm text-stone-400 mb-6">
          انتهى الدور السابق، تم إخفاء الأوراق لضمان سرية اللعب.
        </p>

        {/* Next Player Badge */}
        <div className="flex flex-col items-center p-4 rounded-2xl bg-stone-900 border border-amber-700/50 w-full mb-6">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-amber-400 shadow-lg mb-2">
            <img src={nextPlayerAvatar} alt={nextPlayerName} className="w-full h-full object-cover" />
          </div>
          <span className="text-lg font-bold text-amber-200">{nextPlayerName}</span>
          <span className="text-xs font-mono text-amber-400/80">الدور رقم #{turnNumber}</span>
        </div>

        {/* Ready Button */}
        <button
          onClick={onContinue}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 hover:from-amber-500 hover:to-yellow-400 text-black font-black text-base sm:text-lg shadow-xl shadow-amber-500/40 flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-all"
        >
          <UserCheck className="w-6 h-6" />
          <span>أنا جاهز، ابدأ دوري الآن!</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
