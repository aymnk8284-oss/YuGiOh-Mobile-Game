import React, { useEffect, useState } from 'react';
import {
  Download,
  Smartphone,
  CheckCircle,
  Shield,
  X,
  WifiOff,
  ExternalLink,
  Share2,
  Copy,
  Check,
} from 'lucide-react';
import {
  APK_FILENAME,
  ApkAvailability,
  checkApkAvailability,
  getApkDownloadUrl,
  shareApkNatively,
  triggerDirectApkDownload,
} from '../utils/apkDownloader';
import { TOTAL_BUNDLED_ARTWORKS, TOTAL_OFFICIAL_CARDS } from '../data/cardsDatabase';
import { BUILD_ID, BUILT_AT } from '../generated/buildInfo';
import { sound } from '../utils/audio';

interface ApkDownloadModalProps {
  onClose: () => void;
  autoStart?: boolean;
}

export const ApkDownloadModal: React.FC<ApkDownloadModalProps> = ({ onClose, autoStart = false }) => {
  const [availability, setAvailability] = useState<ApkAvailability | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    checkApkAvailability().then(result => {
      if (active) setAvailability(result);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (autoStart) {
      const timer = setTimeout(() => {
        triggerDirectApkDownload();
        setStatusMsg('بدأ تنزيل ملف APK. لو لم يظهر الإشعار، استخدم زر الفتح في Chrome بالأسفل.');
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [autoStart]);

  const directUrl = getApkDownloadUrl();
  const sizeMB = availability?.sizeBytes
    ? (availability.sizeBytes / (1024 * 1024)).toFixed(1)
    : '18.2';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(directUrl, window.location.href).href);
      setCopied(true);
      setStatusMsg('تم نسخ رابط ملف APK المباشر.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMsg('انسخ الرابط الظاهر في شريط العنوان بعد فتحه في Chrome.');
    }
  };

  const handleShare = async () => {
    const result = await shareApkNatively();
    if (result === 'shared') {
      setStatusMsg('تم فتح مشاركة Android. اختر «حفظ في الملفات» أو أي تطبيق تريده.');
    } else if (result === 'unsupported') {
      triggerDirectApkDownload();
      setStatusMsg('تم بدء التنزيل المباشر بدلاً من المشاركة.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 backdrop-blur-md p-3 sm:p-4 animate-rise-in overflow-y-auto"
      dir="rtl"
    >
      <div className="relative max-w-lg w-full my-auto rounded-2xl border-2 border-emerald-500/70 bg-gradient-to-b from-[#13221d] via-stone-950 to-black text-amber-100 p-4 sm:p-6 shadow-2xl shadow-emerald-500/25">
        <button
          onClick={onClose}
          className="absolute top-3.5 left-3.5 p-1.5 rounded-full bg-stone-800/90 hover:bg-stone-700 text-stone-300 hover:text-white transition cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-emerald-800/40 pb-3 mb-3.5 pl-8">
          <div className="p-2.5 rounded-2xl bg-emerald-950 border border-emerald-500 text-emerald-400 shadow-lg shadow-emerald-500/20 shrink-0">
            <Smartphone className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div>
            <h2 className="text-lg sm:text-2xl font-black text-emerald-300">
              تثبيت اللعبة بصيغة APK للأندرويد
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-300 font-semibold">
              ملف APK حقيقي مُوقّع v1/v2/v3 — يعمل أوفلاين بالكامل
            </p>
          </div>
        </div>

        <div className="bg-stone-900/90 rounded-2xl p-3.5 border border-emerald-600/30 mb-3.5 flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">اسم الملف:</span>
            <span className="font-mono font-bold text-amber-300 truncate" dir="ltr">{APK_FILENAME}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">الحالة:</span>
            <span className="font-bold text-emerald-400 flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" />
            {availability === null
              ? 'جاري التحقق من الملف...'
              : availability.available
              ? `الملف موجود وجاهز (${sizeMB} MB)`
              : 'ملف APK غير متوفر في هذه النسخة بعد — سيُبنى ويُنشر عبر قناة التحديثات'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">Build ID:</span>
            <span className="font-mono text-[10px] text-cyan-300" dir="ltr" title={BUILT_AT}>
              {BUILD_ID}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">التوافق:</span>
            <span className="text-stone-200 font-semibold">Android 5.0 ← Android 15</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">المحتوى:</span>
            <span className="text-amber-200 font-bold">
              {TOTAL_OFFICIAL_CARDS.toLocaleString('en-US')} كارت رسمي + {TOTAL_BUNDLED_ARTWORKS.toLocaleString('en-US')} صورة رسم مدمجة
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">الإنترنت:</span>
            <span className="text-emerald-300 font-bold flex items-center gap-1">
              <WifiOff className="w-3.5 h-3.5" />
              أوفلاين بالكامل
            </span>
          </div>
        </div>

        {availability && !availability.available ? (
          <button
            type="button"
            disabled
            className="w-full py-3.5 px-4 rounded-xl bg-stone-700 text-stone-400 font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-not-allowed mb-2.5"
          >
            <Download className="w-5 h-5" />
            <span>ملف APK غير جاهز للتنزيل بعد</span>
          </button>
        ) : (
          <a
            href={directUrl}
            download={APK_FILENAME}
            onClick={() => {
              sound.playCardPlace();
              setStatusMsg('تم إرسال ملف APK للتنزيل. افتحه من الإشعارات أو تطبيق الملفات ثم اضغط تثبيت.');
            }}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500 hover:brightness-110 text-black font-black text-sm sm:text-base shadow-2xl shadow-emerald-500/40 flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-all mb-2.5 no-underline"
          >
            <Download className="w-5 h-5" />
            <span>تنزيل ملف .APK الآن ({sizeMB} MB)</span>
          </a>
        )}

        {statusMsg && (
          <div className="mb-2.5 rounded-xl border border-amber-400/40 bg-amber-950/50 px-3 py-2 text-[11px] font-bold text-amber-200 leading-relaxed">
            {statusMsg}
          </div>
        )}

        <div className="rounded-xl border border-amber-500/30 bg-black/50 p-3 mb-3">
          <p className="text-[11px] font-black text-amber-300 mb-2">
            لو التنزيل لم يبدأ بسبب نافذة المعاينة، استخدم أحد الحلين:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2.5">
            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 font-extrabold text-xs flex items-center justify-center gap-1.5 no-underline"
            >
              <ExternalLink className="w-4 h-4 text-amber-300 shrink-0" />
              <span>فتح في Chrome وتنزيل مباشر</span>
            </a>
            <button
              type="button"
              onClick={handleShare}
              className="py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all"
            >
              <Share2 className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>مشاركة / حفظ في ملفات الهاتف</span>
            </button>
          </div>
          <div className="flex gap-2">
            <input
              readOnly
              value={directUrl}
              onFocus={e => e.target.select()}
              className="flex-1 min-w-0 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-2 font-mono text-[10px] text-amber-200"
              dir="ltr"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-lg bg-stone-700 hover:bg-stone-600 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'اتنسخ!' : 'نسخ'}</span>
            </button>
          </div>
        </div>

        <div className="bg-stone-950/80 rounded-xl p-3 border border-stone-800 text-[11px] sm:text-xs space-y-1.5">
          <h4 className="font-bold text-amber-300 flex items-center gap-1.5 mb-1">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>خطوات التثبيت:</span>
          </h4>
          {[
            'نزّل الملف من أي زر أعلاه.',
            'افتحه من الإشعارات أو تطبيق «الملفات / التنزيلات».',
            'فعّل «السماح من هذا المصدر» ثم اضغط «تثبيت».',
          ].map(line => (
            <div key={line} className="flex items-start gap-2 text-stone-300">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>{line}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
