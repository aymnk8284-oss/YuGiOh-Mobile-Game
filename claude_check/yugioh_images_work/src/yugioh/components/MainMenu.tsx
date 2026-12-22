import React, { useEffect, useMemo, useState } from 'react';
import { DeckPreset, AIDifficulty } from '../types/game';
import { ALL_PRESETS } from '../data/characterDecks';
import { TOTAL_OFFICIAL_CARDS, TOTAL_BUNDLED_ARTWORKS } from '../data/cardsDatabase';
import {
  Swords,
  Wifi,
  Users,
  Layers,
  BookOpen,
  Bot,
  Volume2,
  VolumeX,
  Sparkles,
  Zap,
  X,
  ChevronLeft,
  Eye,
  Skull,
  Trophy,
  Crown,
  Flame,
} from 'lucide-react';
import { sound } from '../utils/audio';
import { RulebookModal } from './RulebookModal';
import { BUILD_ID, BUILT_AT, SRC_HASH } from '../generated/buildInfo';

interface MainMenuProps {
  onStartSoloAI: (playerDeck: DeckPreset, opponentDeck: DeckPreset, difficulty: AIDifficulty) => void;
  onOpenMultiplayer: () => void;
  onStartPassAndPlay: (p1Deck: DeckPreset, p2Deck: DeckPreset) => void;
  onOpenDeckBuilder: () => void;
}

/* ————— عين وجت: شعار المبارزين (SVG مرسوم يدوياً) ————— */
const EyeOfWadjet: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden>
    <defs>
      <linearGradient id="wadjetGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe9ad" />
        <stop offset="0.5" stopColor="#e8b64c" />
        <stop offset="1" stopColor="#8a5f0c" />
      </linearGradient>
    </defs>
    <path d="M6 30C14 18 26 12 33 12c8 0 19 6 25 18-6 12-17 18-25 18-7 0-19-6-27-18Z" stroke="url(#wadjetGold)" strokeWidth="2.6" />
    <circle cx="33" cy="30" r="10.5" stroke="url(#wadjetGold)" strokeWidth="2.2" />
    <circle cx="33" cy="30" r="4.6" fill="url(#wadjetGold)" />
    <path d="M20 47c-2.5 4.5-6 6.5-10 7.5M46 45.5c1.5 5 5 8 10 9" stroke="url(#wadjetGold)" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M33 48.5v6.5" stroke="url(#wadjetGold)" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

/* ————— مروحة البطاقات الأسطورية (صور أصلية مدمجة) ————— */
const FAN_CARDS = [
  { id: 38033121, name: 'ساحرة الظلام', img: './cards/38033121.jpg', atk: 2000, def: 1700, level: 6, tag: 'ساحرة شابة بشعر أشقر' },
  { id: 46986414, name: 'ساحر الظلام', img: './cards/46986414.jpg', atk: 2500, def: 2100, level: 7, tag: 'سيد السحر الأعظم' },
  { id: 89631139, name: 'التنين الأبيض أزرق العينين', img: './cards/89631139.jpg', atk: 3000, def: 2500, level: 8, tag: 'رمز قوة كايبا' },
  { id: 74677422, name: 'التنين الأسود أحمر العينين', img: './cards/74677422.jpg', atk: 2400, def: 2000, level: 7, tag: 'تنين الحظ الأسود' },
  { id: 33396948, name: 'أكسوديا المحرّم', img: './cards/33396948.jpg', atk: 1000, def: 1000, level: 3, tag: 'اجمع القطع الخمس تفز فوراً' },
];

const TICKER_ITEMS = [
  'ساحر الظلام', 'التنين الأبيض أزرق العينين', 'أكسوديا المحرّم', 'تنين رع المجنّح', 'أوزوريس إله السماء',
  'أوبليسيك الجبار', 'ساحرة الظلام', 'التنين الأسود أحمر العينين', 'الجمجمة المستدعاة', 'قوة المرآة',
  'جرة الطمع', 'إحياء الوحش', 'الصاعقة المدمّرة', 'الثقب الأسود', 'أسطوانة السحر', 'سيوف النور الكاشفة',
];

const DUST = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 47) % 100,
  bottom: (i * 23) % 55,
  size: 2 + (i % 3),
  delay: (i * 0.7) % 9,
  dur: 7 + (i % 6),
  x: ((i % 5) - 2) * 26,
  o: 0.25 + (i % 4) * 0.12,
}));

export const MainMenu: React.FC<MainMenuProps> = ({
  onStartSoloAI,
  onOpenMultiplayer,
  onStartPassAndPlay,
  onOpenDeckBuilder,
}) => {
  // داخل APK المثبت تكون واجهة AndroidNet موجودة؛ لا نعرض دعوات تنزيل التطبيق لنفسه.
  const [showSoloConfig, setShowSoloConfig] = useState(false);
  const [selectedP1Deck, setSelectedP1Deck] = useState<DeckPreset>(ALL_PRESETS[0]);
  const [selectedAIDeck, setSelectedAIDeck] = useState<DeckPreset>(ALL_PRESETS[1]);
  const [difficulty, setDifficulty] = useState<AIDifficulty>('medium');

  const [showPassConfig, setShowPassConfig] = useState(false);
  const [selectedPassP1, setSelectedPassP1] = useState<DeckPreset>(ALL_PRESETS[0]);
  const [selectedPassP2, setSelectedPassP2] = useState<DeckPreset>(ALL_PRESETS[1]);

  const [showRules, setShowRules] = useState(false);
  const [isMuted, setIsMuted] = useState(sound.getMuted());
  const [hoverCard, setHoverCard] = useState<number>(2);
  const [records, setRecords] = useState<{ wins: number; losses: number }>({ wins: 0, losses: 0 });

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ygo-records');
      if (raw) setRecords(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleSound = () => {
    const next = !isMuted;
    sound.setMuted(next);
    setIsMuted(next);
  };

  const quickDuel = () => {
    sound.playBossSummon();
    onStartSoloAI(ALL_PRESETS[0], ALL_PRESETS[1], difficulty);
  };

  const totalDuelCount = records.wins + records.losses;
  const winRate = totalDuelCount > 0 ? Math.round((records.wins / totalDuelCount) * 100) : 0;

  const modeRows = useMemo(
    () => [
      {
        key: 'p2p',
        icon: <Wifi className="w-5 h-5" />,
        color: 'text-cyan-300',
        edge: 'border-cyan-400/60',
        glow: 'hover:shadow-cyan-500/20',
        title: 'مبارزة بموبايلين — Hotspot / واي فاي محلي',
        desc: 'اتصال مباشر بين جهازين بدون سيرفر وبدون إنترنت: واحد يعمل غرفة والتاني يدخل عليها.',
        action: 'إنشاء أو دخول غرفة',
        onClick: onOpenMultiplayer,
      },
      {
        key: 'pass',
        icon: <Users className="w-5 h-5" />,
        color: 'text-fuchsia-300',
        edge: 'border-fuchsia-400/60',
        glow: 'hover:shadow-fuchsia-500/20',
        title: 'لاعبان على نفس الموبايل',
        desc: 'وضع التسليم: كل واحد يلعب دوره، وشاشة حماية تخفي يد اللاعب الآخر عند التبديل.',
        action: 'بدء مباراة التسليم',
        onClick: () => setShowPassConfig(true),
      },
      {
        key: 'library',
        icon: <Layers className="w-5 h-5" />,
        color: 'text-emerald-300',
        edge: 'border-emerald-400/60',
        glow: 'hover:shadow-emerald-500/20',
        title: `موسوعة ${TOTAL_OFFICIAL_CARDS.toLocaleString('en-US')} كارت + بناء المجموعات`,
        desc: 'ابحث وفلتر بالاسم والمجموعة والنوع والمستوى والهجوم، وركّب مجموعتك الخاصة للمبارزة.',
        action: 'فتح الموسوعة',
        onClick: onOpenDeckBuilder,
      },
    ],
    [onOpenMultiplayer, onOpenDeckBuilder]
  );

  return (
    <div className="relative min-h-screen w-full bg-duel-arena text-amber-50 font-body select-none overflow-x-hidden" dir="rtl">
      {/* ====== خلفية حية متعددة الطبقات ====== */}
      <div className="pointer-events-none absolute inset-0 hieroglyph-grid opacity-70" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(3,2,10,0.75)_100%)]" />

      {/* عين وجت العملاقة الدوارة في الخلفية */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[880px] h-[880px] opacity-[0.07]">
        <div className="animate-eye-spin w-full h-full">
          <EyeOfWadjet className="w-full h-full" />
        </div>
      </div>

      {/* غبار سحري متصاعد */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {DUST.map((d, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-amber-300 animate-dust"
            style={{
              left: `${d.left}%`,
              bottom: `${d.bottom}%`,
              width: d.size,
              height: d.size,
              animationDelay: `${d.delay}s`,
              boxShadow: '0 0 8px 2px rgba(232,182,76,0.5)',
              ['--dust-d' as string]: `${d.dur}s`,
              ['--dust-x' as string]: `${d.x}px`,
              ['--dust-o' as string]: d.o,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 flex flex-col min-h-screen px-3 sm:px-6 py-3 sm:py-5 max-w-7xl mx-auto">
        {/* ====== الشريط العلوي ====== */}
        <header className="animate-rise-in flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-amber-400/30 blur-md animate-glow-breathe" />
              <div className="relative w-12 h-12 chamfer-sm bg-gradient-to-b from-[#2a1d4d] to-[#120b26] border border-amber-400/50 flex items-center justify-center">
                <EyeOfWadjet className="w-8 h-8" />
              </div>
            </div>
            <div className="min-w-0">
              <h2
                dir="ltr"
                className="font-display text-base sm:text-xl font-black tracking-[0.14em] text-glow-gold leading-none whitespace-nowrap text-right"
              >
                YU-GI-OH!
              </h2>
              <span className="block text-[10px] sm:text-xs font-bold text-amber-200/80 mt-1 truncate">
                مبارزة الأساطير — النسخة الكاملة
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* سجل المبارزات المحفوظ */}
            <div className="hidden md:flex items-center gap-3 chamfer-sm bg-black/45 border border-amber-500/25 px-3 py-1.5">
              <span className="flex items-center gap-1 text-[11px] font-black text-amber-300">
                <Trophy className="w-3.5 h-3.5" /> {records.wins}
              </span>
              <span className="w-px h-4 bg-amber-500/25" />
              <span className="flex items-center gap-1 text-[11px] font-black text-red-300">
                <Skull className="w-3.5 h-3.5" /> {records.losses}
              </span>
              <span className="w-px h-4 bg-amber-500/25" />
              <span className="text-[10px] text-stone-400 font-bold">
                {totalDuelCount === 0 ? 'أول مبارزة تنتظرك' : `نسبة فوزك ${winRate}%`}
              </span>
            </div>

            <button
              onClick={() => setShowRules(true)}
              className="chamfer-sm px-3 py-2 bg-black/45 border border-amber-500/25 hover:border-amber-300/60 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">القوانين</span>
            </button>


            <button
              onClick={toggleSound}
              className="chamfer-sm p-2 bg-black/45 border border-amber-500/25 hover:border-amber-300/60 text-amber-200 transition cursor-pointer"
              title={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* ====== القسم الرئيسي: عنوان + مروحة البطاقات ====== */}
        <main className="flex-1 grid lg:grid-cols-[1.05fr_0.95fr] gap-5 lg:gap-10 items-center py-3 sm:py-6 lg:py-4 min-w-0">
          {/* ---- كتلة العنوان والإجراءات ---- */}
          <section className="animate-rise-in order-2 lg:order-1 text-center lg:text-right min-w-0">
            <div className="inline-flex items-center gap-2 chamfer-pill bg-amber-400/10 border border-amber-400/40 px-4 py-1.5 mb-5">
              <Flame className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-[11px] sm:text-xs font-black text-amber-200 tracking-wide">
                {TOTAL_OFFICIAL_CARDS.toLocaleString('en-US')} كارت رسمي · 525 مجموعة · {TOTAL_BUNDLED_ARTWORKS.toLocaleString('en-US')} صورة مدمجة
              </span>
            </div>

            <h1 className="text-[42px] leading-[1.08] sm:text-6xl lg:text-[68px] font-black text-glow-gold">
              حانَ وقتُ
              <br />
              <span className="relative inline-block">
                المبارزة!
                <svg viewBox="0 0 220 12" className="absolute -bottom-2 right-0 w-full h-3 text-amber-500/70" preserveAspectRatio="none">
                  <path d="M2 8 Q 60 2 110 7 T 218 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </h1>

            <p className="mt-6 max-w-xl mx-auto lg:mx-0 text-sm sm:text-base leading-8 text-amber-100/70 font-semibold">
              استدعِ <b className="text-amber-200">ساحر الظلام</b> و<b className="text-amber-200">التنين الأبيض</b> و<b className="text-amber-200">آلهة مصر</b>،
              وابدأ مبارزة حقيقية بقوانين كاملة: 8000 نقطة حياة، تضحيات، فيوجن، فخاخ — وفوز أسطوري بقطع أكسوديا الخمس.
            </p>

            {/* شريط الإحصائيات المشطوف */}
            <div className="mt-6 chamfer bg-gradient-to-l from-black/60 via-[#1b1233]/80 to-black/60 border border-amber-500/25 grid grid-cols-4 divide-x divide-x-reverse divide-amber-500/15">
              {[
                { v: '1M+', l: 'ورقة في الفهرس', icon: <Layers className="w-3.5 h-3.5" /> },
                { v: '525', l: 'مجموعة أصلية', icon: <Sparkles className="w-3.5 h-3.5" /> },
                { v: '8', l: 'مبارزون أسطوريون', icon: <Crown className="w-3.5 h-3.5" /> },
                { v: '3', l: 'أوضاع لعب', icon: <Swords className="w-3.5 h-3.5" /> },
              ].map((s, i) => (
                <div key={i} className="px-2 py-3 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-amber-300">{s.icon}<span className="font-display text-base sm:text-xl font-black text-glow-gold" dir="ltr">{s.v}</span></div>
                  <div className="text-[9px] sm:text-[10px] text-stone-400 font-bold mt-1">{s.l}</div>
                </div>
              ))}
            </div>

            {/* منطقة الانطلاق: صعوبة + زر رئيسي + لعب سريع */}
            <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 justify-center lg:justify-start">
              <div className="chamfer bg-black/50 border border-amber-500/30 p-1 flex">
                {([
                  { id: 'easy', l: 'سهل' },
                  { id: 'medium', l: 'متوسط' },
                  { id: 'hard', l: 'صعب' },
                ] as const).map(d => (
                  <button
                    key={d.id}
                    onClick={() => setDifficulty(d.id)}
                    className={`px-4 py-2 chamfer-sm text-xs font-black transition cursor-pointer ${
                      difficulty === d.id
                        ? 'bg-amber-400 text-black shadow-lg shadow-amber-500/40'
                        : 'text-stone-400 hover:text-amber-200'
                    }`}
                  >
                    {d.l}
                  </button>
                ))}
              </div>

              <button
                onClick={() => { sound.playSummon(); setShowSoloConfig(true); }}
                className="group relative chamfer overflow-hidden bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 px-8 py-3.5 text-black font-black text-base shadow-[0_10px_40px_-8px_rgba(232,182,76,0.65)] hover:brightness-110 active:scale-[0.97] transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span className="absolute inset-0 card-shine" />
                <Swords className="w-5 h-5" />
                ابدأ المبارزة ضد الكمبيوتر
              </button>
            </div>

            <button
              onClick={quickDuel}
              className="mt-3 mx-auto lg:mx-0 flex items-center gap-1.5 text-[11px] font-bold text-amber-300/70 hover:text-amber-200 transition cursor-pointer group"
            >
              <Zap className="w-3.5 h-3.5 group-hover:scale-125 transition-transform" />
              لعب سريع: يامي يوجي ضد سيتو كايبا — اضغط وادخل المعركة فوراً
            </button>

            {/* أوضاع اللعب الثانوية: صفوف قائمة وليس بطاقات متساوية */}
            <div className="mt-7 space-y-2.5 max-w-xl mx-auto lg:mx-0">
              {modeRows.map(row => (
                <button
                  key={row.key}
                  onClick={() => { sound.playCardPlace(); row.onClick(); }}
                  className={`group w-full chamfer-sm text-right bg-black/45 border ${row.edge} bg-opacity-60 hover:bg-white/[0.06] hover:shadow-xl ${row.glow} transition-all px-4 py-3 flex items-center gap-3.5 cursor-pointer`}
                >
                  <span className={`${row.color} shrink-0 w-10 h-10 chamfer-sm bg-white/[0.04] border border-white/10 flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    {row.icon}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-black text-amber-50">{row.title}</span>
                    <span className="block text-[10.5px] text-stone-400 font-semibold mt-0.5 truncate">{row.desc}</span>
                  </span>
                  <span className={`hidden sm:flex items-center gap-1 text-[10px] font-black ${row.color} opacity-70 group-hover:opacity-100 shrink-0`}>
                    {row.action}
                    <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* ---- مروحة البطاقات الحية ---- */}
          <section className="animate-rise-in order-1 lg:order-2 relative min-w-0 w-full max-w-full" style={{ animationDelay: '120ms' }}>
            <div className="relative h-[205px] sm:h-[340px] lg:h-[395px] flex items-end justify-center overflow-x-clip">
              {/* توهج خلفي يتنفس */}
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[280px] sm:w-[420px] h-[180px] sm:h-[260px] rounded-full bg-amber-500/15 blur-[65px] animate-glow-breathe pointer-events-none" />
              <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-[220px] sm:w-[300px] h-[140px] sm:h-[180px] rounded-full bg-cyan-400/10 blur-[55px] animate-glow-breathe pointer-events-none" style={{ animationDelay: '1.2s' }} />

              {FAN_CARDS.map((c, i) => {
                const center = 2;
                const off = i - center;
                const isCenter = i === center;
                const isHover = hoverCard === i;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseEnter={() => setHoverCard(i)}
                    onFocus={() => setHoverCard(i)}
                    onClick={() => setHoverCard(i)}
                    className={`absolute bottom-2 origin-bottom transition-all duration-500 cursor-pointer group ${isCenter ? 'z-30' : Math.abs(off) === 1 ? 'z-20' : 'z-10'}`}
                    style={{
                      transform: `translateX(${off * (isHover ? 50 : 44)}%) rotate(${off * (isHover ? 7 : 8.5)}deg) translateY(${isHover ? -20 : Math.abs(off) * 11}px) scale(${isCenter ? 1.1 : 0.92})`,
                      ['--fan-r' as string]: `${off * 8.5}deg`,
                    }}
                  >
                    <div
                      className={`relative w-[88px] sm:w-[132px] aspect-[590/860] rounded-lg overflow-hidden border-2 bg-[#1a1130] shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)] ${
                        isHover ? 'border-amber-300 shadow-[0_0_34px_rgba(232,182,76,0.45)]' : 'border-amber-500/50'
                      } ${isCenter ? 'animate-card-bob' : ''}`}
                    >
                      <img src={c.img} alt={c.name} className="absolute inset-0 w-full h-full object-cover" loading="eager" />
                      {/* وهج هولوجرافي */}
                      <div className="holo-scan absolute inset-0 opacity-60" />
                      <div className="card-shine absolute inset-0" />
                      {/* شريط الاسم */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent px-1.5 pt-6 pb-1.5">
                        <div className="text-[9px] sm:text-[10px] font-black text-amber-100 leading-tight text-center">{c.name}</div>
                      </div>
                      {isCenter && (
                        <div className="absolute top-1.5 left-1.5 chamfer-pill bg-black/70 border border-amber-400/60 px-2 py-0.5 text-[8px] font-black text-amber-300 flex items-center gap-1">
                          <Crown className="w-2.5 h-2.5" /> أسطورة
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* لوحة معلومات البطاقة المعلقة */}
            <div className="relative z-30 mx-auto max-w-sm chamfer bg-black/65 border border-amber-400/35 px-4 py-3 -mt-2 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span className="text-[13px] font-black text-amber-100 truncate">{FAN_CARDS[hoverCard].name}</span>
                  </div>
                  <div className="text-[10px] text-stone-400 font-bold mt-0.5 truncate">{FAN_CARDS[hoverCard].tag}</div>
                </div>
                <div className="text-left shrink-0" dir="ltr">
                  <div className="flex items-center gap-2 text-[11px] font-black">
                    <span className="text-red-300">ATK {FAN_CARDS[hoverCard].atk}</span>
                    <span className="text-cyan-300">DEF {FAN_CARDS[hoverCard].def}</span>
                  </div>
                  <div className="text-[9px] text-amber-400/80 font-bold flex items-center gap-0.5 justify-end mt-0.5">
                    {Array.from({ length: FAN_CARDS[hoverCard].level }).map((_, s) => (
                      <span key={s} className="inline-block w-2 h-2 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border border-amber-200/50" />
                    ))}
                    <span className="mr-1">Lv {FAN_CARDS[hoverCard].level}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* أفاتارات المبارزين الثمانية */}
            <div className="relative z-30 mt-5 flex items-center justify-center lg:justify-end gap-2">
              <div className="flex -space-x-2.5 space-x-reverse">
                {ALL_PRESETS.map(p => (
                  <img
                    key={p.id}
                    src={p.avatar}
                    alt={p.character}
                    title={p.character.split('(')[0]}
                    className="w-9 h-9 rounded-full object-cover border-2 border-[#241740] hover:border-amber-400 hover:scale-110 transition cursor-pointer"
                  />
                ))}
              </div>
              <span className="text-[10px] font-bold text-stone-400">8 مبارزين بمجموعاتهم الأصلية</span>
            </div>
          </section>
        </main>

        {/* ====== الشريط السفلي المتحرك ====== */}
        <footer className="animate-rise-in relative chamfer bg-black/55 border border-amber-500/20 overflow-hidden" style={{ animationDelay: '200ms' }}>
          <div className="flex items-center">
            <div className="shrink-0 z-10 flex items-center gap-1.5 bg-gradient-to-l from-amber-500 to-amber-600 text-black text-[10px] font-black px-3 sm:px-4 py-2.5 chamfer-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-900 animate-pulse" />
              أوفلاين 100%
            </div>
            <div className="relative flex-1 overflow-hidden py-2.5" dir="ltr">
              <div className="animate-ticker flex w-max gap-8 whitespace-nowrap">
                {[...TICKER_ITEMS, ...TICKER_ITEMS].map((t, i) => (
                  <span key={i} className="flex items-center gap-2 text-[11px] font-bold text-amber-200/60">
                    <span className="text-amber-500/60">✦</span>
                    <span dir="rtl">{t}</span>
                  </span>
                ))}
              </div>
            </div>
            <span
              className="shrink-0 z-10 text-[9px] font-mono text-stone-500 px-2 whitespace-nowrap"
              dir="ltr"
              title={`Build ${BUILD_ID} • built ${BUILT_AT} • src ${SRC_HASH}`}
            >
              build {BUILD_ID}
            </span>
          </div>
        </footer>
      </div>

      {/* ====== نافذة إعدادات السولو ====== */}
      {showSoloConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-rise-in overflow-y-auto overscroll-contain" dir="rtl">
          <div className="relative max-w-lg w-full chamfer bg-gradient-to-b from-[#201540] to-[#0c0718] border border-amber-500/60 p-5 sm:p-6 text-amber-50 shadow-2xl shadow-amber-900/40 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar overscroll-contain">
            <button
              onClick={() => setShowSoloConfig(false)}
              className="absolute top-4 left-4 p-1.5 chamfer-sm bg-black/50 border border-white/10 hover:border-amber-400/60 text-stone-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 mb-1">
              <Bot className="w-6 h-6 text-amber-300" />
              <h3 className="text-xl font-black text-glow-gold">المبارزة الفردية ضد الكمبيوتر</h3>
            </div>
            <p className="text-xs text-stone-400 mb-5 font-semibold">اختر شخصيتك وخصمك ومستوى الذكاء الاصطناعي.</p>

            <label className="block text-xs font-black text-amber-300 mb-2">مستوى ذكاء الكمبيوتر:</label>
            <div className="grid grid-cols-3 gap-2 mb-5">
              {([
                { id: 'easy', label: 'سهل', desc: 'هجمات بسيطة وقرارات عشوائية' },
                { id: 'medium', label: 'متوسط', desc: 'تضحيات وفخاخ وحسابات هجوم' },
                { id: 'hard', label: 'صعب', desc: 'كومبوهات وردود ذكية على كل حركة' },
              ] as const).map(d => (
                <button
                  key={d.id}
                  onClick={() => setDifficulty(d.id)}
                  className={`chamfer-sm p-2.5 border text-center transition cursor-pointer ${
                    difficulty === d.id
                      ? 'border-amber-400 bg-amber-400/15 text-amber-100 shadow-lg shadow-amber-500/25'
                      : 'border-white/10 bg-black/40 text-stone-400 hover:border-amber-400/40'
                  }`}
                >
                  <span className="block text-xs font-black">{d.label}</span>
                  <span className="text-[9px] text-stone-400 block mt-1 leading-4">{d.desc}</span>
                </button>
              ))}
            </div>

            <DeckPicker label="شخصيتك ومجموعتك:" accent="amber" decks={ALL_PRESETS} selectedId={selectedP1Deck.id} onSelect={setSelectedP1Deck} />
            <DeckPicker label="خصمك (الكمبيوتر):" accent="red" decks={ALL_PRESETS} selectedId={selectedAIDeck.id} onSelect={setSelectedAIDeck} />

            <button
              onClick={() => {
                setShowSoloConfig(false);
                sound.playBossSummon();
                onStartSoloAI(selectedP1Deck, selectedAIDeck, difficulty);
              }}
              className="w-full py-3.5 chamfer bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 text-black font-black text-base shadow-[0_10px_40px_-8px_rgba(232,182,76,0.7)] hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
            >
              ⚔ حان وقت المبارزة!
            </button>
          </div>
        </div>
      )}

      {/* ====== نافذة إعدادات التسليم ====== */}
      {showPassConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-rise-in overflow-y-auto overscroll-contain" dir="rtl">
          <div className="relative max-w-lg w-full chamfer bg-gradient-to-b from-[#2b1240] to-[#0e0618] border border-fuchsia-400/60 p-5 sm:p-6 text-amber-50 shadow-2xl my-auto max-h-[92vh] overflow-y-auto custom-scrollbar overscroll-contain">
            <button
              onClick={() => setShowPassConfig(false)}
              className="absolute top-4 left-4 p-1.5 chamfer-sm bg-black/50 border border-white/10 hover:border-fuchsia-400/60 text-stone-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 mb-1">
              <Users className="w-6 h-6 text-fuchsia-300" />
              <h3 className="text-xl font-black text-fuchsia-200">مبارزة لاعبين على نفس الموبايل</h3>
            </div>
            <p className="text-xs text-stone-400 mb-5 font-semibold">
              اختر مجموعة كل لاعب — عند كل تبديل دور تظهر شاشة حماية تخفي الأوراق.
            </p>

            <DeckPicker label="اللاعب الأول:" accent="amber" decks={ALL_PRESETS} selectedId={selectedPassP1.id} onSelect={setSelectedPassP1} />
            <DeckPicker label="اللاعب الثاني:" accent="purple" decks={ALL_PRESETS} selectedId={selectedPassP2.id} onSelect={setSelectedPassP2} />

            <button
              onClick={() => {
                setShowPassConfig(false);
                sound.playSummon();
                onStartPassAndPlay(selectedPassP1, selectedPassP2);
              }}
              className="w-full py-3.5 chamfer bg-gradient-to-b from-fuchsia-400 via-fuchsia-600 to-fuchsia-800 text-white font-black text-base shadow-[0_10px_40px_-8px_rgba(217,70,239,0.6)] hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
            >
              بدء مباراة التسليم (Pass & Play)
            </button>
          </div>
        </div>
      )}

      {showRules && <RulebookModal onClose={() => setShowRules(false)} />}

    </div>
  );
};

/* ————— منتقي الشخصيات (مستخدم في النوافذ) ————— */
const DeckPicker: React.FC<{
  label: string;
  accent: 'amber' | 'red' | 'purple';
  decks: DeckPreset[];
  selectedId: string;
  onSelect: (d: DeckPreset) => void;
}> = ({ label, accent, decks, selectedId, onSelect }) => {
  const accents = {
    amber: 'border-amber-400 bg-amber-400/15 text-amber-100',
    red: 'border-red-500 bg-red-500/15 text-red-100',
    purple: 'border-fuchsia-400 bg-fuchsia-400/15 text-fuchsia-100',
  };
  const borders = {
    amber: 'border-amber-500/50',
    red: 'border-red-500/50',
    purple: 'border-fuchsia-500/50',
  };
  return (
    <div className="mb-5">
      <label className="block text-xs font-black text-amber-300 mb-2">{label}</label>
      <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto custom-scrollbar pl-1">
        {decks.map(p => (
          <button
            key={p.id}
            onClick={() => onSelect(p)}
            className={`chamfer-sm p-1.5 border text-right transition cursor-pointer flex items-center gap-2 ${
              selectedId === p.id ? accents[accent] : 'border-white/10 bg-black/40 text-stone-400 hover:border-white/30'
            }`}
          >
            <img src={p.avatar} alt={p.character} className={`w-8 h-8 rounded-full object-cover shrink-0 border ${borders[accent]}`} />
            <span className="text-[11px] font-bold truncate">{p.character.split('(')[0]}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
