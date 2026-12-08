import React, { useState, useMemo } from 'react';
import { Card, Attribute, DeckPreset } from '../types/game';
import { CardView } from './CardView';
import { CardDetailModal } from './CardDetailModal';
import {
  searchCards,
  CARD_SETS,
  TOTAL_CARDS_IN_GAME,
  TOTAL_OFFICIAL_CARDS,
  TOTAL_BUNDLED_ARTWORKS,
} from '../data/cardsDatabase';
import { validateDeckPreset } from '../game/rulesEngine';
import { ALL_PRESETS } from '../data/characterDecks';
import {
  Search,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';

interface DeckBuilderProps {
  onBack: () => void;
  onSelectDeckForDuel: (deck: DeckPreset) => void;
}

export const DeckBuilder: React.FC<DeckBuilderProps> = ({ onBack, onSelectDeckForDuel }) => {
  // Active Deck Preset being edited
  const [selectedPresetId, setSelectedPresetId] = useState<string>(ALL_PRESETS[0].id);
  const [customDecks, setCustomDecks] = useState<DeckPreset[]>(() => {
    try {
      const arr: DeckPreset[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('ygo_custom_deck_')) {
          const parsed = JSON.parse(localStorage.getItem(k) || 'null');
          if (parsed && Array.isArray(parsed.cards)) arr.push(parsed as DeckPreset);
        }
      }
      return arr;
    } catch {
      return [];
    }
  });
  const [deckName, setDeckName] = useState<string>(ALL_PRESETS[0].name);
  const [currentDeckCards, setCurrentDeckCards] = useState<Card[]>([...ALL_PRESETS[0].cards]);
  const [currentExtraDeckCards, setCurrentExtraDeckCards] = useState<Card[]>([...ALL_PRESETS[0].extraDeck]);
  const [currentSideDeckCards, setCurrentSideDeckCards] = useState<Card[]>([...(ALL_PRESETS[0].sideDeck ?? [])]);
  const [addingToSideDeck, setAddingToSideDeck] = useState(false);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSet, setSelectedSet] = useState('all');
  const [selectedType, setSelectedType] = useState<'all' | 'monster' | 'spell' | 'trap'>('all');
  const [selectedAttribute, setSelectedAttribute] = useState<Attribute | 'all'>('all');
  const [selectedLevel, setSelectedLevel] = useState<number | 'all'>('all');
  const [minAtk, setMinAtk] = useState<string>('');
  const [maxAtk, setMaxAtk] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  // Inspected Card
  const [inspectCard, setInspectCard] = useState<Card | null>(null);

  // Query Cards from 1,000,000 catalog (14,709 real original cards + collector editions)
  const searchResult = useMemo(() => {
    return searchCards({
      query: searchQuery,
      setId: selectedSet,
      type: selectedType,
      attribute: selectedAttribute,
      level: selectedLevel === 'all' ? undefined : selectedLevel,
      minAtk: minAtk ? parseInt(minAtk, 10) : undefined,
      maxAtk: maxAtk ? parseInt(maxAtk, 10) : undefined,
      page,
      pageSize: 24,
    });
  }, [searchQuery, selectedSet, selectedType, selectedAttribute, selectedLevel, minAtk, maxAtk, page]);

  // Deck Stats
  const monstersCount = currentDeckCards.filter(c => c.type === 'monster').length;
  const spellsCount = currentDeckCards.filter(c => c.type === 'spell').length;
  const trapsCount = currentDeckCards.filter(c => c.type === 'trap').length;

  // Add card to current deck
  const handleAddCard = (card: Card) => {
    const cardKey = card.officialId !== undefined ? `off-${card.officialId}` : `nm-${card.nameEn}`;
    const allCopies = [...currentDeckCards, ...currentExtraDeckCards, ...currentSideDeckCards].filter(
      c => (c.officialId !== undefined ? `off-${c.officialId}` : `nm-${c.nameEn}`) === cardKey
    ).length;
    if (allCopies >= 3) {
      alert(`الحد الرسمي 3 نسخ من [${card.name}] في Main + Extra + Side Deck معاً!`);
      return;
    }

    if (addingToSideDeck) {
      if (currentSideDeckCards.length >= 15) {
        alert('الحد الأقصى للـ Side Deck هو 15 ورقة!');
        return;
      }
      setCurrentSideDeckCards([...currentSideDeckCards, card]);
      return;
    }

    if (card.isExtraDeck) {
      if (currentExtraDeckCards.length >= 15) {
        alert('الحد الأقصى للـ Extra Deck هو 15 بطاقة!');
        return;
      }
      setCurrentExtraDeckCards([...currentExtraDeckCards, card]);
      return;
    }

    if (currentDeckCards.length >= 60) {
      alert('الحد الأقصى للمجموعة هو 60 بطاقة!');
      return;
    }
    setCurrentDeckCards([...currentDeckCards, card]);
  };

  // Remove card from current deck
  const handleRemoveCard = (index: number, zone: 'main' | 'extra' | 'side' = 'main') => {
    if (zone === 'extra') {
      const updated = [...currentExtraDeckCards];
      updated.splice(index, 1);
      setCurrentExtraDeckCards(updated);
    } else if (zone === 'side') {
      const updated = [...currentSideDeckCards];
      updated.splice(index, 1);
      setCurrentSideDeckCards(updated);
    } else {
      const updated = [...currentDeckCards];
      updated.splice(index, 1);
      setCurrentDeckCards(updated);
    }
  };

  // Load Preset
  const handleLoadPreset = (preset: DeckPreset) => {
    setSelectedPresetId(preset.id);
    setDeckName(preset.name);
    setCurrentDeckCards([...preset.cards]);
    setCurrentExtraDeckCards([...preset.extraDeck]);
    setCurrentSideDeckCards([...(preset.sideDeck ?? [])]);
  };

  // Save Custom Deck to LocalStorage
  const handleSaveDeck = () => {
    const legality = validateDeckPreset({
      id: 'custom-check',
      name: deckName,
      character: 'مبارز',
      characterTitle: '',
      avatar: './characters/yugi.jpg',
      bannerColor: '',
      description: '',
      cards: currentDeckCards,
      extraDeck: currentExtraDeckCards,
      sideDeck: currentSideDeckCards,
    });
    if (!legality.ok) {
      alert(`لا يمكن حفظ المجموعة لأنها تخالف القوانين الرسمية:\n${legality.errors.join('\n')}`);
      return;
    }

    const customPreset: DeckPreset = {
      id: `custom-${Date.now()}`,
      name: deckName,
      character: 'المبارز المخصص (أنت)',
      characterTitle: 'مجموعة تم بناؤها خصيصاً من موسوعة المليون ورقة.',
      avatar: './characters/yugi.jpg',
      bannerColor: 'from-amber-800 to-indigo-950',
      description: `مجموعة قوية تحتوي على ${currentDeckCards.length} بطاقة منتقاة بعناية.`,
      cards: currentDeckCards,
      extraDeck: currentExtraDeckCards,
      sideDeck: currentSideDeckCards,
    };

    try {
      localStorage.setItem(`ygo_custom_deck_${customPreset.id}`, JSON.stringify(customPreset));
      setCustomDecks(prev => [...prev, customPreset]);
      alert('تم حفظ مجموعتك بنجاح!');
    } catch {
      alert('تعذر الحفظ: مساحة تخزين المتصفح ممتلئة أو غير متاحة.');
    }
  };

  return (
    <div className="min-h-screen w-full bg-stone-950 text-amber-100 flex flex-col p-3 sm:p-5 select-none" dir="rtl">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 bg-stone-900/90 border border-amber-800/40 p-3 sm:p-4 rounded-2xl shadow-xl mb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 transition cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg sm:text-2xl font-black text-amber-300 drop-shadow flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-yellow-400" />
              <span>موسوعة الكروت ({TOTAL_CARDS_IN_GAME.toLocaleString()} ورقة - تشمل {TOTAL_OFFICIAL_CARDS.toLocaleString()} ورقة أصلية)</span>
            </h1>
            <p className="text-xs text-amber-400/70">
              تصفح جميع المجموعات والبطاقات الأصلية والطبعات النادرة، وابنِ مجموعتك الخاصة للمبارزة!
            </p>
            <div className="flex flex-wrap gap-2 mt-1.5 text-[10px] font-bold">
              <span className="px-2 py-0.5 rounded-md bg-amber-950/60 text-amber-300 border border-amber-700/50">
                ورق: {TOTAL_CARDS_IN_GAME.toLocaleString()}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-700/50">
                أصلية: {TOTAL_OFFICIAL_CARDS.toLocaleString()}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-cyan-950/60 text-cyan-300 border border-cyan-700/50">
                مجموعات: {CARD_SETS.length > 2 ? '525' : '—'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-purple-950/60 text-purple-300 border border-purple-700/50">
                صور أصلية مدمجة: {TOTAL_BUNDLED_ARTWORKS.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSaveDeck}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>حفظ المجموعة</span>
          </button>
          <button
            onClick={() => {
              onSelectDeckForDuel({
                id: selectedPresetId,
                name: deckName,
                character: 'مجموعتك المخصصة',
                characterTitle: 'جاهزة للمبارزة الآن',
                avatar: ALL_PRESETS.find(p => p.id === selectedPresetId)?.avatar || './characters/yugi.jpg',
                bannerColor: 'from-amber-900 to-stone-900',
                description: '',
                cards: currentDeckCards,
                extraDeck: currentExtraDeckCards,
              });
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 text-black font-black text-xs sm:text-sm shadow-xl shadow-amber-500/30 flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <span>بدء المبارزة بهذه المجموعة!</span>
          </button>
        </div>
      </header>

      {/* Preset Decks Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3 custom-scrollbar">
        <span className="text-xs font-bold text-amber-400 shrink-0">مجموعات الشخصيات:</span>
        {customDecks.map(preset => (
          <div key={`custom-${preset.id}`} className="relative shrink-0">
            <button
              onClick={() => handleLoadPreset(preset)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                selectedPresetId === preset.id
                  ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30 scale-105'
                  : 'bg-stone-900 hover:bg-stone-800 text-emerald-200 border-emerald-800'
              }`}
            >
              ⭐ {preset.name}
            </button>
            <button
              onClick={e => {
                e.stopPropagation();
                try {
                  localStorage.removeItem(`ygo_custom_deck_${preset.id}`);
                } catch {
                  /* التخزين غير متاح */
                }
                setCustomDecks(prev => prev.filter(d => d.id !== preset.id));
              }}
              className="absolute -top-1.5 -left-1.5 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-black leading-none cursor-pointer"
              title="حذف المجموعة المحفوظة"
            >
              ×
            </button>
          </div>
        ))}
        {ALL_PRESETS.map(preset => (
          <button
            key={preset.id}
            onClick={() => handleLoadPreset(preset)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedPresetId === preset.id
                ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/30 scale-105'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
            }`}
          >
            <img src={preset.avatar} alt={preset.character} className="w-6 h-6 rounded-full object-cover border border-black/40" />
            <span>{preset.character.split('(')[0]}</span>
          </button>
        ))}
      </div>

      {/* Main Grid: Left is Current Deck, Right is 10,000+ Catalog Browser */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
        {/* Current Deck Panel (4 cols) */}
        <section className="lg:col-span-5 flex flex-col bg-stone-900/80 border border-amber-800/40 rounded-2xl p-3 shadow-xl">
          {/* Deck Header & Stats */}
          <div className="border-b border-amber-700/40 pb-2 mb-2">
            <input
              type="text"
              value={deckName}
              onChange={e => setDeckName(e.target.value)}
              className="w-full bg-stone-950 border border-amber-700/50 rounded-lg px-2.5 py-1 text-sm font-bold text-amber-200 focus:outline-none focus:border-amber-400"
            />
            {/* Stats badges */}
            <div className="flex flex-wrap gap-2 mt-2 text-xs font-semibold">
              <span className={`px-2 py-0.5 rounded-md ${currentDeckCards.length >= 40 ? 'bg-emerald-950 text-emerald-300 border border-emerald-600' : 'bg-red-950 text-red-300 border border-red-600'}`}>
                العدد: {currentDeckCards.length}/60 (المطلوب 40+){' '}
              {(() => {
                const leg = validateDeckPreset({
                  id: 'tmp', name: deckName, character: '', characterTitle: '', avatar: '',
                  bannerColor: '', description: '', cards: currentDeckCards, extraDeck: currentExtraDeckCards,
                  sideDeck: currentSideDeckCards,
                });
                return (
                  <span className={`px-2 py-0.5 rounded-md ${leg.ok ? 'bg-emerald-950 text-emerald-300 border border-emerald-600' : 'bg-red-950 text-red-300 border border-red-600'}`}>
                    {leg.ok ? '✅ شرعية رسمية: صالحة للمبارزة' : `⛔ مخالفة: ${leg.errors[0]}`}
                  </span>
                );
              })()}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-950/80 text-amber-300 border border-amber-700/60">
                الوحوش: {monstersCount}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-teal-950/80 text-teal-300 border border-teal-700/60">
                السحر: {spellsCount}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-purple-950/80 text-purple-300 border border-purple-700/60">
                الفخاخ: {trapsCount}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-indigo-950 text-indigo-300 border border-indigo-700">
                Extra: {currentExtraDeckCards.length}/15
              </span>
              <span className="px-2 py-0.5 rounded-md bg-sky-950 text-sky-300 border border-sky-700">
                Side: {currentSideDeckCards.length}/15
              </span>
              <button
                onClick={() => setAddingToSideDeck(v => !v)}
                className={`px-2 py-0.5 rounded-md border font-black cursor-pointer transition ${
                  addingToSideDeck
                    ? 'bg-sky-500 text-black border-sky-400 shadow-lg shadow-sky-500/30'
                    : 'bg-stone-800 text-stone-400 border-stone-700 hover:text-sky-300'
                }`}
                title="بدّل وجهة الإضافة بين الـ Main Deck والـ Side Deck"
              >
                {addingToSideDeck ? 'وضع Side Deck مفعّل — اضغط الإضافة' : 'إضافة للـ Side Deck؟'}
              </button>
            </div>
          </div>

          {/* Current Deck Cards Grid */}
          <div className="flex-1 overflow-y-auto max-h-[550px] p-1 grid grid-cols-4 sm:grid-cols-5 gap-1.5 custom-scrollbar">
            {currentDeckCards.map((card, idx) => (
              <div key={`deck-c-${idx}`} className="relative group flex flex-col items-center">
                <CardView
                  card={card}
                  size="xs"
                  onClick={() => setInspectCard(card)}
                />
                {/* Remove button on hover */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                  handleRemoveCard(idx, 'main');
                  }}
                  className="absolute -top-1 -right-1 p-1 rounded-full bg-red-600 text-white opacity-85 group-hover:opacity-100 hover:scale-110 shadow-md cursor-pointer transition"
                  title="حذف من المجموعة"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Side Deck row */}
          {currentSideDeckCards.length > 0 && (
            <div className="border-t border-sky-900/60 pt-2 mt-2">
              <span className="text-[11px] font-bold text-sky-300 block mb-1">
                Side Deck (جاهز للاستبدال بين الجولات): {currentSideDeckCards.length}/15
              </span>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {currentSideDeckCards.map((c, idx) => (
                  <div key={`side-${idx}`} className="relative group shrink-0">
                    <CardView card={c} size="xs" onClick={() => setInspectCard(c)} />
                    <button
                      onClick={() => handleRemoveCard(idx, 'side')}
                      className="absolute -top-1 -right-1 p-1 rounded-full bg-red-600 text-white shadow-md cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Extra Deck row if any */}
          {currentExtraDeckCards.length > 0 && (
            <div className="border-t border-purple-900/60 pt-2 mt-2">
              <span className="text-[11px] font-bold text-purple-300 block mb-1">
                مجموعة الاندماج الإضافية (Extra Deck): {currentExtraDeckCards.length}/15
              </span>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {currentExtraDeckCards.map((c, idx) => (
                  <div key={`extra-${idx}`} className="relative group shrink-0">
                    <CardView card={c} size="xs" onClick={() => setInspectCard(c)} />
                    <button
                      onClick={() => handleRemoveCard(idx, 'extra')}
                      className="absolute -top-1 -right-1 p-1 rounded-full bg-red-600 text-white shadow-md cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 10,000+ Cards Encyclopedia & Search Browser (7 cols) */}
        <section className="lg:col-span-7 flex flex-col bg-stone-900/80 border border-amber-800/40 rounded-2xl p-3 shadow-xl">
          {/* Search bar & Filter Toggles */}
          <div className="flex flex-col gap-2 border-b border-amber-700/40 pb-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-2.5 w-4 h-4 text-amber-500" />
                <input
                  type="text"
                  placeholder="ابحث بالاسم بالعربية أو الإنجليزية أو الوصف..."
                  value={searchQuery}
                  onChange={e => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-stone-950 border border-amber-700/50 rounded-xl pr-9 pl-3 py-2 text-xs sm:text-sm text-amber-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`p-2 rounded-xl border transition flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
                  showFilters
                    ? 'bg-amber-500 text-black border-amber-400'
                    : 'bg-stone-800 text-amber-300 border-stone-700 hover:bg-stone-700'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>فلاتر متقدمة</span>
              </button>
            </div>

            {/* Quick Type Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              {[
                { id: 'all', label: 'الكل' },
                { id: 'monster', label: 'الوحوش (Monster)' },
                { id: 'spell', label: 'السحر (Spell)' },
                { id: 'trap', label: 'الفخاخ (Trap)' },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => {
                    setSelectedType(t.id as unknown as 'all' | 'monster' | 'spell' | 'trap');
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                    selectedType === t.id
                      ? 'bg-amber-600 text-white shadow'
                      : 'bg-stone-950 hover:bg-stone-800 text-stone-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}

              {/* Set selector dropdown */}
              <select
                value={selectedSet}
                onChange={e => {
                  setSelectedSet(e.target.value);
                  setPage(1);
                }}
                className="mr-auto bg-stone-950 border border-amber-700/50 text-amber-200 text-xs rounded-lg px-2 py-1 max-w-[180px] focus:outline-none"
              >
                {CARD_SETS.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Expanded Advanced Filters */}
            {showFilters && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-stone-800 text-xs animate-in fade-in">
                <div>
                  <label className="block text-stone-400 mb-1">المستوى (Level):</label>
                  <select
                    value={selectedLevel}
                    onChange={e => {
                      setSelectedLevel(e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10));
                      setPage(1);
                    }}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-1 text-amber-200"
                  >
                    <option value="all">كل المستويات</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(l => (
                      <option key={l} value={l}>
                        مستوى {l} ★
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-stone-400 mb-1">السمة (Attribute):</label>
                  <select
                    value={selectedAttribute}
                    onChange={e => {
                      setSelectedAttribute(e.target.value as Attribute | 'all');
                      setPage(1);
                    }}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-1 text-amber-200"
                  >
                    <option value="all">كل العناصر</option>
                    <option value="DARK">ظلام (DARK)</option>
                    <option value="LIGHT">ضوء (LIGHT)</option>
                    <option value="EARTH">أرض (EARTH)</option>
                    <option value="WATER">ماء (WATER)</option>
                    <option value="FIRE">نار (FIRE)</option>
                    <option value="WIND">رياح (WIND)</option>
                    <option value="DIVINE">إلهي (DIVINE)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-stone-400 mb-1">أدنى هجوم (Min ATK):</label>
                  <input
                    type="number"
                    placeholder="مثال 2000"
                    value={minAtk}
                    onChange={e => {
                      setMinAtk(e.target.value);
                      setPage(1);
                    }}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-1 text-amber-200"
                  />
                </div>

                <div>
                  <label className="block text-stone-400 mb-1">أقصى هجوم (Max ATK):</label>
                  <input
                    type="number"
                    placeholder="مثال 3000"
                    value={maxAtk}
                    onChange={e => {
                      setMaxAtk(e.target.value);
                      setPage(1);
                    }}
                    className="w-full bg-stone-950 border border-stone-700 rounded p-1 text-amber-200"
                  />
                </div>

                <div className="flex items-end col-span-2 sm:col-span-1">
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedSet('all');
                      setSelectedType('all');
                      setSelectedAttribute('all');
                      setSelectedLevel('all');
                      setMinAtk('');
                      setMaxAtk('');
                      setPage(1);
                    }}
                    className="w-full py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة الضبط</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Results Summary */}
          <div className="flex justify-between items-center text-xs text-stone-400 mb-2">
            <span>
              مطابق: {searchResult.total.toLocaleString()} ورقة (الموسوعة: {TOTAL_CARDS_IN_GAME.toLocaleString()} ورقة)
            </span>
            <span>
              صفحة {searchResult.page.toLocaleString()} / {searchResult.totalPages.toLocaleString()}
            </span>
          </div>

          {/* Cards Grid */}
          <div className="flex-1 overflow-y-auto max-h-[500px] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-1 custom-scrollbar">
            {searchResult.cards.map((card) => (
              <div key={card.id} className="relative group flex flex-col items-center">
                {card.officialId !== undefined && (
                  <span className="absolute -top-1 -left-1 z-10 px-1.5 py-0.5 rounded-full bg-emerald-500 text-black text-[8px] font-black shadow">
                    أصلي
                  </span>
                )}
                <CardView
                  card={card}
                  size="sm"
                  onClick={() => setInspectCard(card)}
                />
                {/* Add to Deck button */}
                <button
                  onClick={() => handleAddCard(card)}
                  className="mt-1 w-full py-1 rounded bg-amber-600/80 hover:bg-amber-500 text-black font-black text-[10px] flex items-center justify-center gap-0.5 shadow cursor-pointer transition active:scale-95"
                  title="إضافة للمجموعة"
                >
                  <Plus className="w-3 h-3" />
                  <span>إضافة</span>
                </button>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {searchResult.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-3 border-t border-amber-800/40 mt-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 disabled:opacity-40 text-amber-300 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono font-bold text-amber-300">
                {page} / {searchResult.totalPages}
              </span>
              <button
                disabled={page >= searchResult.totalPages}
                onClick={() => setPage(p => Math.min(searchResult.totalPages, p + 1))}
                className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 disabled:opacity-40 text-amber-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Card Detail Modal */}
      {inspectCard && (
        <CardDetailModal
          card={inspectCard}
          onClose={() => setInspectCard(null)}
          canPlay={false}
        />
      )}
    </div>
  );
};
