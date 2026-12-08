import React, { useState, useEffect } from 'react';
import {
  Wifi,
  Copy,
  Check,
  Users,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Play,
} from 'lucide-react';
import { DeckPreset } from '../types/game';
import { ALL_PRESETS } from '../data/characterDecks';
import { localP2P } from '../utils/localP2P';

interface LocalMultiplayerModalProps {
  onClose: () => void;
  onStartDuel: (p1Deck: DeckPreset, p2Deck: DeckPreset, isHost: boolean, isP2PLive: boolean) => void;
}

export const LocalMultiplayerModal: React.FC<LocalMultiplayerModalProps> = ({
  onClose,
  onStartDuel,
}) => {
  const [role, setRole] = useState<'select' | 'host' | 'join'>('select');
  const [roomCode] = useState<string>(() => Array.from({ length: 3 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join(''));
  const [enteredRoomCode, setEnteredRoomCode] = useState('');
  const [copied, setCopied] = useState(false);

  const [selectedHostDeck, setSelectedHostDeck] = useState<DeckPreset>(ALL_PRESETS[0]);
  const [selectedGuestDeck, setSelectedGuestDeck] = useState<DeckPreset>(ALL_PRESETS[1]);

  // Native Android Hotspot / Wi-Fi discovery state
  const isNativeApk = localP2P.hasNativeAndroidNet();

  // Browser WebRTC / Broadcast state
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [guestConnectedDeck, setGuestConnectedDeck] = useState<DeckPreset | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    return () => {
      // Do not disconnect if starting duel; handled by App
    };
  }, []);

  const handleCopyText = (txt: string) => {
    navigator.clipboard?.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Start Host Mode (Native APK Socket OR Serverless WebRTC + BroadcastChannel)
  const handleInitHost = async () => {
    setRole('host');
    setIsBusy(true);
    setStatusMsg('جاري تجهيز الغرفة المحلية...');

    localP2P.onConnected(info => {
      const oppDeck = info?.deck || ALL_PRESETS[1];
      setGuestConnectedDeck(oppDeck);
      setStatusMsg(`تم اتصال اللاعب الثاني (${oppDeck.character}) بنجاح! جاري بدء المبارزة...`);
      setTimeout(() => {
        onStartDuel(selectedHostDeck, oppDeck, true, true);
      }, 600);
    });

    if (isNativeApk) {
      localP2P.startAndroidHost(roomCode, selectedHostDeck);
      setStatusMsg(`الغرفة ${roomCode} مفتوحة، في انتظار دخول صاحبك على نفس الشبكة...`);
      setIsBusy(false);
    } else {
      setStatusMsg('إنشاء الغرف برمز من 3 حروف يتطلب تشغيل نسخة APK على أندرويد.');
      setIsBusy(false);
    }
  };


  // Guest joins Native Android Host
  const handleJoinAndroid = (ip: string) => {
    setIsBusy(true);
    localP2P.onConnected(info => {
      const hostDeck = info?.deck || ALL_PRESETS[0];
      onStartDuel(selectedGuestDeck, hostDeck, false, true);
    });
    const res = localP2P.joinAndroidHost(ip, selectedGuestDeck);
    if (!res.ok) {
      alert(`تعذر الاتصال بالخادم المحلي على ${ip}. تأكد أن الموبايلين على نفس نقطة الاتصال Hotspot أو الواي فاي.`);
      setIsBusy(false);
    }
  };


  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 animate-in fade-in overflow-y-auto"
      dir="rtl"
    >
      <div className="relative max-w-xl w-full rounded-2xl border-2 border-cyan-500/70 bg-gradient-to-b from-stone-900 via-stone-950 to-black text-amber-100 p-4 sm:p-6 shadow-2xl shadow-cyan-500/20 max-h-[92vh] overflow-y-auto custom-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cyan-800/40 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-950 border border-cyan-500/50 text-cyan-400">
              <Wifi className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black text-cyan-300">
                مبارزة بموبايلين (نقطة اتصال Hotspot / شبكة محلية)
              </h2>
              <p className="text-[11px] text-stone-400">
                {isNativeApk
                  ? '● اتصال محلي مباشر عبر Hotspot / Wi-Fi بدون إنترنت'
                  : '● شغّل نسخة APK على أندرويد لإنشاء الغرف والانضمام بالكود القصير'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              localP2P.disconnect();
              onClose();
            }}
            className="text-stone-400 hover:text-white text-xs bg-stone-800 px-2.5 py-1.5 rounded-lg cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        {/* Step 1: Select Host or Join */}
        {role === 'select' && (
          <div className="flex flex-col gap-4">
            <div className="bg-stone-900/70 p-3 rounded-xl border border-stone-800 text-xs text-stone-300 leading-relaxed">
              <p className="font-bold text-amber-300 mb-1 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                خطوات اللعب بموبايلين بدون إنترنت:
              </p>
              <ul className="list-disc list-inside space-y-1 text-stone-300">
                <li>اللاعب الأول يفتح نقطة اتصال (Hotspot) واللاعب الثاني يتصل بها (أو كلاهما على نفس الواي فاي).</li>
                <li>اللاعب الأول يختار مجموعته ثم يضغط <b>"إنشاء غرفة"</b>.</li>
                <li>اللاعب الثاني يختار مجموعته ويضغط <b>"انضمام لغرفة"</b> للاتصال مباشرة!</li>
              </ul>
            </div>

            {/* Deck Selection before creating/joining */}
            <div>
              <label className="block text-xs font-bold text-amber-300 mb-1.5">
                اختر شخصيتك ومجموعتك أولاً:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {ALL_PRESETS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedHostDeck(p);
                      setSelectedGuestDeck(p);
                    }}
                    className={`p-1.5 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                      selectedHostDeck.id === p.id
                        ? 'border-cyan-400 bg-cyan-950/70 text-cyan-200 font-bold'
                        : 'border-stone-800 bg-stone-900 text-stone-400'
                    }`}
                  >
                    <img src={p.avatar} alt={p.character} className="w-8 h-8 rounded-full object-cover" />
                    <span className="text-[10px] truncate w-full">{p.character.split('(')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
              <button
                onClick={handleInitHost}
                className="p-4 rounded-xl border-2 border-cyan-500/60 bg-gradient-to-br from-cyan-950/60 to-stone-900 hover:from-cyan-900/70 flex flex-col items-center gap-2 text-center cursor-pointer transition active:scale-95 shadow-lg shadow-cyan-500/20"
              >
                <Sparkles className="w-8 h-8 text-cyan-400" />
                <span className="font-black text-sm sm:text-base text-cyan-200">
                  1. إنشاء غرفة مبارزة (Host)
                </span>
                <span className="text-[11px] text-stone-400">
                  أنشئ الغرفة وانتظر دخول صاحبك
                </span>
              </button>

              <button
                onClick={() => {
                  setRole('join');

                }}
                className="p-4 rounded-xl border-2 border-amber-500/60 bg-gradient-to-br from-amber-950/60 to-stone-900 hover:from-amber-900/70 flex flex-col items-center gap-2 text-center cursor-pointer transition active:scale-95 shadow-lg shadow-amber-500/20"
              >
                <Users className="w-8 h-8 text-amber-400" />
                <span className="font-black text-sm sm:text-base text-amber-200">
                  2. الانضمام لغرفة (Join)
                </span>
                <span className="text-[11px] text-stone-400">
                  ابحث عن غرفة صاحبك أو أدخل الكود
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Step 2A: Host View */}
        {role === 'host' && (
          <div className="flex flex-col gap-3 animate-in fade-in">
            <button
              onClick={() => {
                localP2P.disconnect();
                setRole('select');
              }}
              className="self-start text-xs text-stone-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>رجوع</span>
            </button>

            <div className="bg-stone-950 p-4 rounded-2xl border-2 border-cyan-500 text-center flex flex-col items-center">
              <span className="text-xs text-stone-400 mb-1">رمز الغرفة (3 حروف) على الشبكة المحلية:</span>
              <div className="flex items-center gap-3">
                <span className="font-mono text-2xl sm:text-3xl font-black text-cyan-300 tracking-wider">
                  {roomCode}
                </span>
                <button
                  onClick={() => handleCopyText(roomCode)}
                  className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-cyan-300 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              {statusMsg && (
                <p className="text-[11px] text-amber-300 mt-2 animate-pulse">{statusMsg}</p>
              )}
            </div>


            {/* Quick Local Launch / Manual Start */}
            <button
              onClick={() =>
                onStartDuel(
                  selectedHostDeck,
                  guestConnectedDeck || ALL_PRESETS[1],
                  true,
                  !!guestConnectedDeck
                )
              }
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 via-teal-500 to-cyan-600 text-black font-black text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{guestConnectedDeck ? 'بدء المبارزة المتزامنة الآن!' : 'فتح طاولة المبارزة والانتظار'}</span>
            </button>
          </div>
        )}

        {/* Step 2B: Join View */}
        {role === 'join' && (
          <div className="flex flex-col gap-3 animate-in fade-in">
            <button
              onClick={() => {
                localP2P.disconnect();
                setRole('select');
              }}
              className="self-start text-xs text-stone-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>رجوع</span>
            </button>

            <div className="space-y-3">
              <div className="rounded-xl border border-cyan-700/50 bg-cyan-950/30 p-3">
                <label className="block text-xs font-bold text-cyan-200 mb-2">ادخل كود الغرفة (3 حروف إنجليزية):</label>
                <div className="flex gap-2">
                  <input
                    value={enteredRoomCode}
                    onChange={e => setEnteredRoomCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))}
                    maxLength={3}
                    placeholder="XMK"
                    className="w-24 bg-black border border-cyan-700 rounded-lg px-3 py-2 text-center font-mono text-xl font-black tracking-widest text-cyan-200"
                    dir="ltr"
                  />
                  <button
                    onClick={() => {
                      if (!/^[A-Z]{3}$/.test(enteredRoomCode)) {
                        setStatusMsg('اكتب 3 حروف إنجليزية بالضبط.');
                        return;
                      }
                      if (!isNativeApk) {
                        setStatusMsg('اتصال الغرف بالكود القصير متاح في APK على أندرويد فقط.');
                        return;
                      }
                      setIsBusy(true);
                      setStatusMsg('جاري البحث عن الغرفة على الشبكة المحلية...');
                      const found = localP2P.discoverAndroidRooms();
                      const match = found.find(r => r.roomCode.toUpperCase() === enteredRoomCode);
                      if (match) handleJoinAndroid(match.ip);
                      else {
                        setIsBusy(false);
                        setStatusMsg('لم يتم العثور على الغرفة. تأكد أن الهاتفين على نفس نقطة الاتصال وأن المضيف فتح الغرفة، ثم حاول مرة أخرى.');
                      }
                    }}
                    disabled={isBusy || enteredRoomCode.length !== 3}
                    className="flex-1 rounded-lg bg-cyan-500 px-3 py-2 font-black text-black disabled:opacity-40"
                  >اتصال!</button>
                </div>
              </div>
              {statusMsg && <p className="text-[11px] text-cyan-300 animate-pulse">{statusMsg}</p>}
              {!isNativeApk && <p className="text-xs text-amber-300">يجب تشغيل اللعبة من APK المثبت على الهاتف لاستخدام الاتصال المحلي.</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
