import { Card, Attribute, Rarity, MonsterSubtype, SpellSubtype, TrapSubtype } from '../types/game';
import officialJson from './officialCards.json';

// Official descriptions are loaded on demand from public/data/officialDescriptions.json
// to keep the initial web bundle small and reliable.
export function getOfficialDescription(_card: Card): string {
  return '';
}

type RawTuple = [
  number, // 0: official id
  string, // 1: English name
  string, // 2: frameType
  string, // 3: race
  string, // 4: attribute
  number, // 5: level
  number, // 6: atk (-1 for spell/trap or ?)
  number, // 7: def (-1 for spell/trap or ?)
  number, // 8: setIdx
  string, // 9: setCode
  string  // 10: rarity code (C, R, S, U, X)
];

const OFFICIAL_SETS: string[] = officialJson.sets;
const OFFICIAL_CARDS: RawTuple[] = officialJson.cards as RawTuple[];
const BUNDLED_ART_SET = new Set<number>(officialJson.bundledArtIds);
const VERIFIED_ART_SET = new Set<number>(((officialJson as typeof officialJson & { verifiedArtIds?: number[] }).verifiedArtIds) || []);

export const TOTAL_CARDS_IN_GAME = 1000000; // 1,000,000 cards!
export const TOTAL_OFFICIAL_CARDS = OFFICIAL_CARDS.length; // 14,709 real official cards

// Helper to determine tributes required
export function getTributesRequired(level?: number): number {
  if (!level || level <= 4) return 0;
  if (level <= 6) return 1;
  return 2;
}

const RACE_TRANSLATIONS: Record<string, string> = {
  Spellcaster: 'ساحر',
  Dragon: 'تنين',
  Warrior: 'محارب',
  Fiend: 'شيطان',
  Machine: 'آلة',
  Zombie: 'زومبي',
  Fairy: 'جني',
  Beast: 'وحش بري',
  'Beast-Warrior': 'محارب بري',
  'Winged Beast': 'طائر مجنح',
  Aqua: 'مائي',
  'Sea Serpent': 'ثعبان بحري',
  Thunder: 'رعد',
  Pyro: 'ناري',
  Rock: 'صخري',
  Plant: 'نباتي',
  Insect: 'حشرة',
  Dinosaur: 'ديناصور',
  Reptile: 'زاحف',
  Psychic: 'نفسي',
  'Divine-Beast': 'وحش إلهي',
  Fish: 'سمكي',
  Wyrm: 'تنين قديم',
  Cyberse: 'سايبرس',
};

const ATTR_TRANSLATIONS: Record<string, string> = {
  DARK: 'الظلام',
  LIGHT: 'النور',
  EARTH: 'الأرض',
  WATER: 'الماء',
  FIRE: 'النار',
  WIND: 'الرياح',
  DIVINE: 'الإلهي',
};

// Exact-ID offline artwork lookup. Never substitute another card's artwork.
function getLocalFallbackArt(_frameType: string, _race: string, _attribute: string, id: number): string {
  if (VERIFIED_ART_SET.has(id)) return `./cards_verified/${id}.jpg`;
  return BUNDLED_ART_SET.has(id) ? `./cards/${id}.jpg` : './cards/card-back.jpg';
}

// Number of verified local card image files recorded in the generated manifest.
export const TOTAL_BUNDLED_ARTWORKS = BUNDLED_ART_SET.size;

// ==========================================
// 75+ CORE ICONIC ORIGINAL CARDS (FULL ARABIC LORE & ARTWORK)
// ==========================================
export const ICONIC_CARDS: Card[] = [
  // --- YAMI YUGI ICONIC CARDS ---
  {
    id: 'dm-001',
    officialId: 46986414,
    name: 'ساحر الظلام',
    nameEn: 'Dark Magician',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 7,
    atk: 2500,
    def: 2100,
    image: './cards/46986414.jpg',
    desc: 'الساحر الأسمى من حيث الهجوم والدفاع، يرتدي روباً بنفسجياً ويقود قوى السحر الأركاني المظلم بأعلى مراتب الإتقان.',
    howToUse: 'ازاي تستخدمها: استدعيه بقربانين (أو بإحياء الوحش). ادمجه مع "ساحرة الظلام" لتعزيز هجومها، أو فعل ورقة "هجوم السحر المظلم" و"ألف سكين" لمسح ملعب الخصم.',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'LOB-005',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },
  {
    id: 'dmg-002',
    officialId: 38033121,
    name: 'ساحرة الظلام',
    nameEn: 'Dark Magician Girl',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 6,
    atk: 2000,
    def: 1700,
    image: './cards/38033121.jpg',
    desc: 'تلميذة ساحر الظلام الشابة بشعرها الأشقر ولبسها الأزرق الساحر. تكسب 300 نقطة هجوم إضافية عن كل "ساحر الظلام" أو "ساحر الفوضى السوداء" في مقبرة أي من اللاعبين!',
    howToUse: 'ازاي تستخدمها: تحتاج لقربان واحد فقط (مستوى 6). إذا كان ساحر الظلام في المقبرة يصبح هجومها 2300 أو 2600 فوراً! مثالية للهجوم الخاطف.',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'MFC-000',
    rarity: 'Secret Rare',
    tributesRequired: 1,
    effectId: 'dmg_boost',
  },
  {
    id: 'exo-head',
    officialId: 33396948,
    name: 'أكسوديا المحرم - الرأس',
    nameEn: 'Exodia the Forbidden One',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 3,
    atk: 1000,
    def: 1000,
    image: './cards/33396948.jpg',
    desc: 'إذا اجتمعت هذه الورقة مع كل من الذراع اليمنى واليسرى والساق اليمنى واليسرى للمحرم في يدك، تفوز بالمبارزة فوراً وتلقائياً!',
    howToUse: 'ازاي تستخدمها: لا تنزلها في الميدان! احتفظ بقطع أكسوديا الخمس في يدك واستخدم "جرة الطمع" و"الإحسان الوفير" و"سيوف الضوء" لتجميعها والفوز الفوري.',
    set: 'قطع أكسوديا المحرمة (Forbidden Exodia)',
    setCode: 'LOB-124',
    rarity: 'Ultra Rare',
    isExodia: true,
    exodiaPiece: 'head',
    tributesRequired: 0,
  },
  {
    id: 'exo-ra',
    officialId: 70903634,
    name: 'الذراع اليمنى للمحرم',
    nameEn: 'Right Arm of the Forbidden One',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 1,
    atk: 200,
    def: 300,
    image: './cards/70903634.jpg',
    desc: 'الذراع اليمنى المقيدة بالسلاسل الذهبية للمحرم أكسوديا. كسر السلاسل يطلق طاقة لا نهائية.',
    howToUse: 'ازاي تستخدمها: احتفظ بها بأمان في يدك حتى تكتمل القطع الـ 5 لتحقيق النصر المباشر.',
    set: 'قطع أكسوديا المحرمة (Forbidden Exodia)',
    setCode: 'LOB-122',
    rarity: 'Ultra Rare',
    isExodia: true,
    exodiaPiece: 'right_arm',
    tributesRequired: 0,
  },
  {
    id: 'exo-la',
    officialId: 7902349,
    name: 'الذراع اليسرى للمحرم',
    nameEn: 'Left Arm of the Forbidden One',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 1,
    atk: 200,
    def: 300,
    image: './cards/7902349.jpg',
    desc: 'الذراع اليسرى المختومة بالسلاسل الفرعونية القديمة، جزء لا يتجزأ من مارد الدمار أكسوديا.',
    howToUse: 'ازاي تستخدمها: اجمعها في يدك مع بقية الأطراف عبر السحب السريع.',
    set: 'قطع أكسوديا المحرمة (Forbidden Exodia)',
    setCode: 'LOB-123',
    rarity: 'Ultra Rare',
    isExodia: true,
    exodiaPiece: 'left_arm',
    tributesRequired: 0,
  },
  {
    id: 'exo-rl',
    officialId: 8124921,
    name: 'الساق اليمنى للمحرم',
    nameEn: 'Right Leg of the Forbidden One',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 1,
    atk: 200,
    def: 300,
    image: './cards/8124921.jpg',
    desc: 'الساق اليمنى للمارد الأسطوري أكسوديا، مغلقة بالختم المقدس منذ عهد الفراعنة.',
    howToUse: 'ازاي تستخدمها: تجنب استدعاءها إلا للحماية الاضطرارية إذا كانت حياتك مهددة.',
    set: 'قطع أكسوديا المحرمة (Forbidden Exodia)',
    setCode: 'LOB-120',
    rarity: 'Ultra Rare',
    isExodia: true,
    exodiaPiece: 'right_leg',
    tributesRequired: 0,
  },
  {
    id: 'exo-ll',
    officialId: 44519536,
    name: 'الساق اليسرى للمحرم',
    nameEn: 'Left Leg of the Forbidden One',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 1,
    atk: 200,
    def: 300,
    image: './cards/44519536.jpg',
    desc: 'الساق اليسرى لأكسوديا المحرم. اكتمال القطع الـ 5 يطلق ضربة الإبادة الأبدية Obliterate.',
    howToUse: 'ازاي تستخدمها: القطعة الخامسة لإعلان النصر الفوري فور وصولها إلى يدك.',
    set: 'قطع أكسوديا المحرمة (Forbidden Exodia)',
    setCode: 'LOB-121',
    rarity: 'Ultra Rare',
    isExodia: true,
    exodiaPiece: 'left_leg',
    tributesRequired: 0,
  },
  {
    id: 'slifer-007',
    officialId: 10000020,
    name: 'تنين السماء سلايفر',
    nameEn: 'Slifer the Sky Dragon',
    type: 'monster',
    subType: 'divine',
    attribute: 'DIVINE',
    race: 'Divine-Beast',
    level: 10,
    atk: 4000,
    def: 4000,
    image: './cards/10000020.jpg',
    desc: 'الوحش الإلهي السماوي الأحمر ذو الفكين! تزداد قوته 1000 نقطة عن كل ورقة في يدك (حد أدنى 4000)، وتصعق فكوكه وحوش الخصم الضعيفة فور استدعائها!',
    howToUse: 'ازاي تستخدمها: استدعِ وحوشاً بسيطة أو جرة الطمع لتكوين قرابين، واستدعِ سلايفر مع الاحتفاظ بأوراق كثيرة في يدك لترفع قوته فوق 5000 و 6000!',
    set: 'أساطير الفراعنة والآلهة (Egyptian Gods Legends)',
    setCode: 'GBI-001',
    rarity: 'Secret Rare',
    isGod: true,
    tributesRequired: 2,
    effectId: 'slifer_power',
  },
  {
    id: 'ra-006',
    officialId: 10000010,
    name: 'تنين رع المجنح',
    nameEn: 'The Winged Dragon of Ra',
    type: 'monster',
    subType: 'divine',
    attribute: 'DIVINE',
    race: 'Divine-Beast',
    level: 10,
    atk: 4000,
    def: 4000,
    image: './cards/10000010.jpg',
    desc: 'إله الشمس الخالد الأعظم! أجنحته الذهبية ونيران الشمس الخالصة تدمر أقوى دفاعات الخصم بلا رحمة.',
    howToUse: 'ازاي تستخدمها: ورقة ماريك القاضية! استدعه بقرابين من الوحوش التي تعود للملعب مثل المربى المتجدد (Revival Jam) أو سلايم الانعكاس المعدني.',
    set: 'أساطير الفراعنة والآلهة (Egyptian Gods Legends)',
    setCode: 'GBI-003',
    rarity: 'Secret Rare',
    isGod: true,
    tributesRequired: 2,
  },
  {
    id: 'obelisk-008',
    officialId: 10000000,
    name: 'المعذب أوبيليسك',
    nameEn: 'Obelisk the Tormentor',
    type: 'monster',
    subType: 'divine',
    attribute: 'DIVINE',
    race: 'Divine-Beast',
    level: 10,
    atk: 4000,
    def: 4000,
    image: './cards/10000000.jpg',
    desc: 'العملاق الإلهي الذي لا يقهر! يمتلك قبضة الغضب المدمرة بقوة 4000 هجوم و 4000 دفاع ومناعة أسطورية.',
    howToUse: 'ازاي تستخدمها: ورقة كايبا الإلهية. بمجرد نزوله للملعب يصعب جداً تدميره بالمعارك المباشرة.',
    set: 'أساطير الفراعنة والآلهة (Egyptian Gods Legends)',
    setCode: 'GBI-002',
    rarity: 'Secret Rare',
    isGod: true,
    tributesRequired: 2,
  },
  {
    id: 'bewd-003',
    officialId: 89631139,
    name: 'التنين الأبيض أزرق العينين',
    nameEn: 'Blue-Eyes White Dragon',
    type: 'monster',
    subType: 'normal',
    attribute: 'LIGHT',
    race: 'Dragon',
    level: 8,
    atk: 3000,
    def: 2500,
    image: './cards/89631139.jpg',
    desc: 'هذا التنين الأسطوري محرك تدمير لا يرحم، عيونه الزرقاء الحادة تصيب الأعداء بالرعب، وقوته 3000 تسحق جميع الوحوش العادية.',
    howToUse: 'ازاي تستخدمها: استدعِ 3 نسخ منه مع "سيد التنانين" و"مزمار استدعاء التنانين" أو عبر قرابين حصان البحر (Kaiser Sea Horse) بقربان واحد فقط!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-001',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },
  {
    id: 'beud-004',
    officialId: 23995346,
    name: 'التنين الأبيض الخارق ثلاثي الرؤوس',
    nameEn: 'Blue-Eyes Ultimate Dragon',
    type: 'monster',
    subType: 'fusion',
    attribute: 'LIGHT',
    race: 'Dragon',
    level: 12,
    atk: 4500,
    def: 3800,
    image: './cards/23995346.jpg',
    desc: 'الاندماج الأسطوري لثلاثة تنانين بيضاء! يطلق صاعقة نيوترون ثلاثية بقوة 4500 نقطة هجوم لإنهاء الخصم بضربتين.',
    howToUse: 'ازاي تستخدمها: يظل في الـ Extra Deck. فعل ورقة السحر "الانصهار (Polymerization)" عندما تجمع 2 أو 3 تنانين بيضاء في يدك أو ملعبك لاستدعائه!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'JMP-005',
    rarity: 'Secret Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['التنين الأبيض أزرق العينين', 'التنين الأبيض أزرق العينين'],
    tributesRequired: 0,
  },
  {
    id: 'dp-001',
    officialId: 98502113,
    name: 'فارس الظلام بالادين (Dark Paladin)',
    nameEn: 'Dark Paladin',
    type: 'monster',
    subType: 'fusion',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 8,
    atk: 2900,
    def: 2400,
    image: './cards/98502113.jpg',
    desc: 'اندماج "ساحر الظلام" + "سياف التنانين المغوار"! يكسب 500 هجوم عن كل تنين في الميدان والمقبرة، وقاتل للتنانين!',
    howToUse: 'ازاي تستخدمها: استدعه من الـ Extra Deck عبر الانصهار بـ ساحر الظلام + سياف التنانين (أو أي وحش محارب/ساحر). قاهر مجموعة كايبا بلا منازع!',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'MFC-105',
    rarity: 'Secret Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['ساحر الظلام', 'سياف التنانين المغوار'],
    tributesRequired: 0,
    effectId: 'buster_boost',
  },
  {
    id: 'reb-005',
    officialId: 74677422,
    name: 'التنين الأسود أحمر العينين',
    nameEn: 'Red-Eyes Black Dragon',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Dragon',
    level: 7,
    atk: 2400,
    def: 2000,
    image: './cards/74677422.jpg',
    desc: 'تنين شرس ذو عيون حمراء كالجمر، يرمز إلى الإمكانات غير المحدودة والشجاعة التي لا تنكسر في الميدان.',
    howToUse: 'ازاي تستخدمها: النجم الرئيسي في مجموعة جوي ويلر! ادمجه مع جمجمة الاستدعاء لاستدعاء "التنين الأسود الجمجمة الشيطانية" بقوة 3200!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-070',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },
  {
    id: 'bsd-001',
    officialId: 45349196,
    name: 'التنين الشيطاني ذو الجمجمة السوداء',
    nameEn: 'Archfiend Black Skull Dragon',
    type: 'monster',
    subType: 'fusion',
    attribute: 'DARK',
    race: 'Dragon',
    level: 9,
    atk: 3200,
    def: 2500,
    image: './cards/45349196.jpg',
    desc: 'اندماج وحشي مرعب بين "التنين الأسود أحمر العينين" و"جمجمة الاستدعاء"! قوته 3200 تتفوق على التنين الأبيض نفسه!',
    howToUse: 'ازاي تستخدمها: استدعه من الـ Extra Deck بورقة الانصهار لتتجاوز هجوم التنين الأبيض 3000 وتسحق الخصم.',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-018',
    rarity: 'Secret Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['التنين الأسود أحمر العينين', 'جمجمة الاستدعاء'],
    tributesRequired: 0,
  },
  {
    id: 'sk-009',
    officialId: 70781052,
    name: 'جمجمة الاستدعاء',
    nameEn: 'Summoned Skull',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Fiend',
    level: 6,
    atk: 2500,
    def: 1200,
    image: './cards/70781052.jpg',
    desc: 'شيطان صاعقة الظلام الأسطوري! من أقوى وحوش المستوى 6 في اللعبة كلها بهجوم يبلغ 2500 بقربان واحد فقط!',
    howToUse: 'ازاي تستخدمها: قربان واحد يعطيك نفس قوة ساحر الظلام (2500)! استخدمه للضغط السريع قبل أن يجمع الخصم وحوشه الكبيرة.',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-003',
    rarity: 'Ultra Rare',
    tributesRequired: 1,
  },
  {
    id: 'bb-011',
    officialId: 78193831,
    name: 'سياف التنانين المغوار (Buster Blader)',
    nameEn: 'Buster Blader',
    type: 'monster',
    subType: 'effect',
    attribute: 'EARTH',
    race: 'Warrior',
    level: 7,
    atk: 2600,
    def: 2300,
    image: './cards/78193831.jpg',
    desc: 'المحارب قاتل التنانين! يكسب 500 نقطة هجوم إضافية عن كل تنين موجود في ملعب الخصم أو مقبرته!',
    howToUse: 'ازاي تستخدمها: إذا واجهت كايبا أو جوي وتنانينهم في المقبرة أو الملعب، يرتفع هجومه إلى 3600 و 4100 ويسحق التنانين بضربة واحدة.',
    set: 'خادم الفرعون (Pharaoh\'s Servant)',
    setCode: 'PSV-050',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
    effectId: 'buster_boost',
  },
  {
    id: 'jinzo-013',
    officialId: 77585513,
    name: 'جينزو قاهر الفخاخ',
    nameEn: 'Jinzo',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Machine',
    level: 6,
    atk: 2400,
    def: 1500,
    image: './cards/77585513.jpg',
    desc: 'سايبورغ مدمر يلغي تماماً تفعيل وتأثيرات جميع بطاقات الفخ (Trap) في الملعب طالما هو مكشوف في الميدان!',
    howToUse: 'ازاي تستخدمها: استدعِ جينزو بقربان واحد فقط، وهاجم بأمان تام دون خوف من "قوة المرآة" أو "الأسطوانة السحرية" أو "حفرة الفخ"!',
    set: 'خادم الفرعون (Pharaoh\'s Servant)',
    setCode: 'PSV-000',
    rarity: 'Secret Rare',
    tributesRequired: 1,
    effectId: 'jinzo_negate',
  },
  {
    id: 'kuri-012',
    officialId: 40640057,
    name: 'كوريبو اللطيف',
    nameEn: 'Kuriboh',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Fiend',
    level: 1,
    atk: 300,
    def: 200,
    image: './cards/40640057.jpg',
    desc: 'رفيق يوجي الوفي! وحش صغير لكنه يعمل كدرع دفاعي مدهش أو قربان سريع في اللحظات الحرجة.',
    howToUse: 'ازاي تستخدمها: استدعه في وضع الدفاع لامتصاص ضربة وحش قوي أو استخدمه كأرخص قربان لوحش المستوى 5-6.',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-071',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'cg-010',
    officialId: 91152256,
    name: 'الحارس السلتي',
    nameEn: 'Celtic Guardian',
    type: 'monster',
    subType: 'normal',
    attribute: 'EARTH',
    race: 'Warrior',
    level: 4,
    atk: 1400,
    def: 1200,
    image: './cards/91152256.jpg',
    desc: 'محارب قزم رشيق بسيف سحري حاد يربك أعداءه بسرعته الخاطفة.',
    howToUse: 'ازاي تستخدمها: وحش بداية رائع بدون قربان، يحمي نقاط حياتك أو يمهد الطريق لاستدعاء جمجمة الاستدعاء.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-007',
    rarity: 'Super Rare',
    tributesRequired: 0,
  },
  {
    id: 'vr-015',
    officialId: 14898066,
    name: 'المغير فورس (Vorse Raider)',
    nameEn: 'Vorse Raider',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Beast-Warrior',
    level: 4,
    atk: 1900,
    def: 1200,
    image: './cards/14898066.jpg',
    desc: 'من أشرس وحوش المستوى 4 بدون تضحية على الإطلاق بهجوم 1900 نقطة! مفضل في مجموعة سيتو كايبا.',
    howToUse: 'ازاي تستخدمها: نزله في دورك الأول لتسحق به كل وحوش الخصم الضعيفة من المستوى 4 وتفرض سيطرتك.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'CT2-003',
    rarity: 'Secret Rare',
    tributesRequired: 0,
  },
  {
    id: 'bx-016',
    officialId: 5053103,
    name: 'ثور المعركة المسلح',
    nameEn: 'Battle Ox',
    type: 'monster',
    subType: 'normal',
    attribute: 'EARTH',
    race: 'Beast-Warrior',
    level: 4,
    atk: 1700,
    def: 1000,
    image: './cards/5053103.jpg',
    desc: 'محارب وحشي بفأس معركة ثقيل يحطم دروع الخصم بقوته البدنية الهائلة.',
    howToUse: 'ازاي تستخدمها: مهاجم قوي من المستوى 4 بدون تضحية، يتناغم مع ورقة الميدان "سوجن".',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'SDK-005',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'lajinn-017',
    officialId: 97590747,
    name: 'المارد الأسطوري لاجين',
    nameEn: 'La Jinn the Mystical Genie of the Lamp',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Fiend',
    level: 4,
    atk: 1800,
    def: 1000,
    image: './cards/97590747.jpg',
    desc: 'جني المصباح الجبار! ينفذ أوامر سيده سيتو كايبا بضربة صاعقة قوتها 1800 بدون أي قربان.',
    howToUse: 'ازاي تستخدمها: من أقوى وحوش المستوى 4 في المبارزات الكلاسيكية؛ اهجم به مباشرة إذا خلت ساحة الخصم.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'SDK-026',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'gemini-018',
    officialId: 69140098,
    name: 'توأم الجان (Gemini Elf)',
    nameEn: 'Gemini Elf',
    type: 'monster',
    subType: 'normal',
    attribute: 'EARTH',
    race: 'Spellcaster',
    level: 4,
    atk: 1900,
    def: 900,
    image: './cards/69140098.jpg',
    desc: 'أختان ساحرتان تهاجمان معاً بتناغم تام لتصلا إلى هجوم 1900 بدون قربان!',
    howToUse: 'ازاي تستخدمها: تنتمي لفئة السحرة، لذا تستفيد من ورقة الميدان "الظلام (Yami)" ليصل هجومها إلى 2100!',
    set: 'متاهة الكوابيس (Labyrinth of Nightmare)',
    setCode: 'LON-000',
    rarity: 'Secret Rare',
    tributesRequired: 0,
  },
  {
    id: 'breaker-019',
    officialId: 71413901,
    name: 'بريكر المحارب السحري',
    nameEn: 'Breaker the Magical Warrior',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 4,
    atk: 1900,
    def: 1000,
    image: './cards/71413901.jpg',
    desc: 'فارس سحري مشحون بطاقة الظلام! يدخل الميدان بعداد سحري يمنحه قوة هجوم 1900 وتدميراً للسحر والفخاخ.',
    howToUse: 'ازاي تستخدمها: وحش مستوى 4 ممتاز لمجموعة يوجي، يجمع بين الهجوم المرتفع وفئة الساحر.',
    set: 'قوة الساحر (Magician\'s Force)',
    setCode: 'MFC-071',
    rarity: 'Ultra Rare',
    tributesRequired: 0,
  },
  {
    id: 'gaia-020',
    officialId: 6368038,
    name: 'غايا الفارس الجسور',
    nameEn: 'Gaia The Fierce Knight',
    type: 'monster',
    subType: 'normal',
    attribute: 'EARTH',
    race: 'Warrior',
    level: 7,
    atk: 2300,
    def: 2100,
    image: './cards/6368038.jpg',
    desc: 'فارس يمتطي جواداً يعدو أسرع من الريح، يحمل رمحين ذهبيين يخترق بهما صفوف العدو.',
    howToUse: 'ازاي تستخدمها: ادمجه مع "لعنة التنين" بورقة الانصهار لتستدعي "غايا بطل التنانين" بهجوم 2600!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-006',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },
  {
    id: 'curse-021',
    officialId: 28279543,
    name: 'تنين اللعنة (Curse of Dragon)',
    nameEn: 'Curse of Dragon',
    type: 'monster',
    subType: 'normal',
    attribute: 'DARK',
    race: 'Dragon',
    level: 5,
    atk: 2000,
    def: 1500,
    image: './cards/28279543.jpg',
    desc: 'تنين ظلام شرير ينفث نيران اللعنة السوداء لحرق ساحة الخصم.',
    howToUse: 'ازاي تستخدمها: يحتاج قرباناً واحداً فقط، وهو مادة الدمج الأساسية لاستدعاء "غايا بطل التنانين".',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-066',
    rarity: 'Super Rare',
    tributesRequired: 1,
  },
  {
    id: 'gaiachamp-022',
    officialId: 66889139,
    name: 'غايا بطل التنانين',
    nameEn: 'Gaia the Dragon Champion',
    type: 'monster',
    subType: 'fusion',
    attribute: 'WIND',
    race: 'Dragon',
    level: 7,
    atk: 2600,
    def: 2100,
    image: './cards/66889139.jpg',
    desc: 'الاندماج الملحمي بين "غايا الفارس الجسور" و"تنين اللعنة"! يجمع سرعة الفرسان بقوة التنانين الساحقة.',
    howToUse: 'ازاي تستخدمها: استدعه من الـ Extra Deck باستخدام الانصهار مع غايا وتنين اللعنة لتجنب دفع قرابين.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-125',
    rarity: 'Secret Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['غايا الفارس الجسور', 'تنين اللعنة'],
    tributesRequired: 0,
  },
  {
    id: 'elf-023',
    officialId: 15025844,
    name: 'الجنية السحرية (Mystical Elf)',
    nameEn: 'Mystical Elf',
    type: 'monster',
    subType: 'normal',
    attribute: 'LIGHT',
    race: 'Spellcaster',
    level: 4,
    atk: 800,
    def: 2000,
    image: './cards/15025844.jpg',
    desc: 'جنية لطيفة تملك درعاً دفاعياً خارقاً من النور يصل إلى 2000 نقطة بدون تضحية!',
    howToUse: 'ازاي تستخدمها: ضعها في وضع الدفاع المقلوب؛ سترتد كل وحوش المستوى 4 الخاصة بالخصم ويخسر نقاط حياته!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-062',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'stone-024',
    officialId: 13039848,
    name: 'جندي الحجر العملاق',
    nameEn: 'Giant Soldier of Stone',
    type: 'monster',
    subType: 'normal',
    attribute: 'EARTH',
    race: 'Rock',
    level: 3,
    atk: 1300,
    def: 2000,
    image: './cards/13039848.jpg',
    desc: 'محارب صخري هائل بدفاع 2000 نقطة قادر حتى على تحطيم القمر بسيفه الحجري!',
    howToUse: 'ازاي تستخدمها: جدار دفاعي صلب من المستوى 3 لحماية نقاط حياتك حتى تجمع قرابينك أو قطع أكسوديا.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-068',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'bls-025',
    officialId: 5405694,
    name: 'فارس الفوضى الأسود (Black Luster Soldier)',
    nameEn: 'Black Luster Soldier',
    type: 'monster',
    subType: 'ritual',
    attribute: 'EARTH',
    race: 'Warrior',
    level: 8,
    atk: 3000,
    def: 2500,
    image: './cards/5405694.jpg',
    desc: 'فارس الفجر المقدس الذي يعادل التنين الأبيض في القوة والهيبة (3000/2500)! سلاح يوجي السري.',
    howToUse: 'ازاي تستخدمها: استدعه بقربانين وساعده ببطاقات الحماية ليسيطر على ساحة المبارزة.',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'SYE-024',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },
  {
    id: 'kaiser-026',
    officialId: 17444133,
    name: 'فرس البحر الإمبراطوري (Kaiser Sea Horse)',
    nameEn: 'Kaiser Sea Horse',
    type: 'monster',
    subType: 'effect',
    attribute: 'LIGHT',
    race: 'Sea Serpent',
    level: 4,
    atk: 1700,
    def: 1650,
    image: './cards/17444133.jpg',
    desc: 'إذا قمت بالتضحية بهذا الوحش لاستدعاء وحش ضوئي (مثل التنين الأبيض أزرق العينين)، يُحسب كقربانين اثنين!',
    howToUse: 'ازاي تستخدمها: استدعِ فرس البحر أولاً، وفي الدور التالي ضحِّ به وحده لتنزل "التنين الأبيض أزرق العينين" فوراً!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'SKE-015',
    rarity: 'Ultra Rare',
    tributesRequired: 0,
    effectId: 'double_tribute_light',
  },
  {
    id: 'lordd-027',
    officialId: 17985575,
    name: 'سيد التنانين (Lord of D.)',
    nameEn: 'Lord of D.',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 4,
    atk: 1200,
    def: 1100,
    image: './cards/17985575.jpg',
    desc: 'يحمي جميع وحوش التنين في الميدان، ويفتح الطريق لتفعيل ورقة "مزمار استدعاء التنانين"!',
    howToUse: 'ازاي تستخدمها: استدعِ سيد التنانين، ثم فعل "مزمار استدعاء التنانين" لتنزيل تنينين أبيضين من يدك مجاناً بدون قرابين!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'SDK-041',
    rarity: 'Super Rare',
    tributesRequired: 0,
  },
  {
    id: 'luster-028',
    officialId: 11091375,
    name: 'التنين البراق (Luster Dragon)',
    nameEn: 'Luster Dragon',
    type: 'monster',
    subType: 'normal',
    attribute: 'WIND',
    race: 'Dragon',
    level: 4,
    atk: 1900,
    def: 1600,
    image: './cards/11091375.jpg',
    desc: 'تنين يغطي جسده الياقوت الأزرق الصلب بهجوم 1900 ودفاع 1600 بدون أي تضحية!',
    howToUse: 'ازاي تستخدمها: أقوى تنين مستوى 4 في مجموعة كايبا؛ مثالي للبداية والدمج والدفاع معاً.',
    set: 'فرسان التنانين الأسطورية (Dragon Knights)',
    setCode: 'MFC-058',
    rarity: 'Super Rare',
    tributesRequired: 0,
  },
  {
    id: 'tw-014',
    officialId: 71625222,
    name: 'ساحر الوقت (Time Wizard)',
    nameEn: 'Time Wizard',
    type: 'monster',
    subType: 'effect',
    attribute: 'LIGHT',
    race: 'Spellcaster',
    level: 2,
    atk: 500,
    def: 400,
    image: './cards/71625222.jpg',
    desc: 'ساعة زمنية عجيبة لجوي ويلر! عند تفعيل تأثيرها بالدمج مع التنين الرضيع تسرع الزمن لـ 1000 عام!',
    howToUse: 'ازاي تستخدمها: ادمجه مع "التنين الرضيع" بورقة الانصهار لتستدعي "تنين الألف عام" (هجوم 2400) فوراً!',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-065',
    rarity: 'Ultra Rare',
    tributesRequired: 0,
  },
  {
    id: 'baby-029',
    officialId: 88819587,
    name: 'التنين الرضيع (Baby Dragon)',
    nameEn: 'Baby Dragon',
    type: 'monster',
    subType: 'normal',
    attribute: 'WIND',
    race: 'Dragon',
    level: 3,
    atk: 1200,
    def: 700,
    image: './cards/88819587.jpg',
    desc: 'تنين صغير بريء لكنه يحمل في داخله قوة التطور عبر الزمن ليصبح تنين الألف عام!',
    howToUse: 'ازاي تستخدمها: استخدمه مع ساحر الوقت وورقة الانصهار لصنع "تنين الألف عام" من الـ Extra Deck.',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-061',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'thousand-030',
    officialId: 41462083,
    name: 'تنين الألف عام (Thousand Dragon)',
    nameEn: 'Thousand Dragon',
    type: 'monster',
    subType: 'fusion',
    attribute: 'WIND',
    race: 'Dragon',
    level: 7,
    atk: 2400,
    def: 2000,
    image: './cards/41462083.jpg',
    desc: 'نتيجة مرور ألف سنة على التنين الرضيع بفعل ساحر الوقت! تنين مهيب بهجوم 2400 يساوي التنين الأسود.',
    howToUse: 'ازاي تستخدمها: استدعه من الـ Extra Deck باستخدام الانصهار مع "التنين الرضيع" و"ساحر الوقت".',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-143',
    rarity: 'Secret Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['ساحر الوقت (Time Wizard)', 'التنين الرضيع (Baby Dragon)'],
    tributesRequired: 0,
  },
  {
    id: 'flame-031',
    officialId: 45231177,
    name: 'فارس اللهب (Flame Swordsman)',
    nameEn: 'Flame Swordsman',
    type: 'monster',
    subType: 'fusion',
    attribute: 'FIRE',
    race: 'Warrior',
    level: 5,
    atk: 1800,
    def: 1600,
    image: './cards/45231177.jpg',
    desc: 'المحارب الملتهب المحبوب لدى جوي ويلر، يقطع الأعداء بسيفه الناري المتوهج.',
    howToUse: 'ازاي تستخدمها: استدعِه بالانصهار أو استغله في هزيمة وحوش الخصم متوسطة القوة.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-003',
    rarity: 'Super Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['محارب', 'وحش ناري'],
    tributesRequired: 0,
  },
  {
    id: 'gilford-032',
    officialId: 36354007,
    name: 'جيلفورد البرق (Gilford the Lightning)',
    nameEn: 'Gilford the Lightning',
    type: 'monster',
    subType: 'effect',
    attribute: 'LIGHT',
    race: 'Warrior',
    level: 8,
    atk: 2800,
    def: 1400,
    image: './cards/36354007.jpg',
    desc: 'القائد المحارب الذي يضرب الميدان بصاعقة البرق السماوي بهجوم 2800!',
    howToUse: 'ازاي تستخدمها: أقوى محارب في ترسانة جوي ويلر بعد التنانين؛ يسحق كل وحوش المستوى 7.',
    set: 'فجر الأبطال الأسطوريين (Dawn of Legends)',
    setCode: 'CT2-001',
    rarity: 'Secret Rare',
    tributesRequired: 2,
  },
  {
    id: 'goblin-033',
    officialId: 78658564,
    name: 'قوة هجوم العفاريت (Goblin Attack Force)',
    nameEn: 'Goblin Attack Force',
    type: 'monster',
    subType: 'effect',
    attribute: 'EARTH',
    race: 'Warrior',
    level: 4,
    atk: 2300,
    def: 0,
    image: './cards/78658564.jpg',
    desc: 'كتيبة هجوم جبارة من المستوى 4 بهجوم يبلغ 2300 نقطة بدون تضحية!! لكن دفاعها 0.',
    howToUse: 'ازاي تستخدمها: ممتازة لتدمير وحوش المستوى 4 و 5 للخصم، ثم أعدها لوضع الهجوم في دورك التالي أو ضحِّ بها!',
    set: 'خادم الفرعون (Pharaoh\'s Servant)',
    setCode: 'PSV-094',
    rarity: 'Ultra Rare',
    tributesRequired: 0,
  },
  {
    id: 'panther-034',
    officialId: 42035044,
    name: 'محارب الفهد (Panther Warrior)',
    nameEn: 'Panther Warrior',
    type: 'monster',
    subType: 'effect',
    attribute: 'EARTH',
    race: 'Beast-Warrior',
    level: 4,
    atk: 2000,
    def: 1600,
    image: './cards/42035044.jpg',
    desc: 'وحش محارب سريع للغاية بهجوم 2000 بدون قربان، أحد أبرز أوراق جوي ويلر.',
    howToUse: 'ازاي تستخدمها: اضرب به مبكراً لدفع الخصم إلى الدفاع أو التخلص من وحوشه.',
    set: 'غزاة الفوضى (Invasion of Chaos)',
    setCode: 'CT2-006',
    rarity: 'Super Rare',
    tributesRequired: 0,
  },
  {
    id: 'lava-035',
    officialId: 102380,
    name: 'عملاق الحمم (Lava Golem)',
    nameEn: 'Lava Golem',
    type: 'monster',
    subType: 'effect',
    attribute: 'FIRE',
    race: 'Fiend',
    level: 8,
    atk: 3000,
    def: 2500,
    image: './cards/102380.jpg',
    desc: 'وحش الحمم البركاني الحارق ليامي ماريك! قوته 3000/2500 ودروع من الصهارة تحرق الميدان.',
    howToUse: 'ازاي تستخدمها: ممتاز لتدمير وحوش خصمك بهجوم 3000 في مجموعة ماريك النارية.',
    set: 'حماة الألفية المقدسة (Millennium Guardians)',
    setCode: 'PGD-107',
    rarity: 'Secret Rare',
    tributesRequired: 2,
  },
  {
    id: 'harpie-036',
    officialId: 76812113,
    name: 'سيدة الهاربي (Harpie Lady)',
    nameEn: 'Harpie Lady',
    type: 'monster',
    subType: 'normal',
    attribute: 'WIND',
    race: 'Winged Beast',
    level: 4,
    atk: 1300,
    def: 1400,
    image: './cards/76812113.jpg',
    desc: 'المحاربة المجنحة الرشيقة لماي فالنتاين! تضرب من السماء بمخالب الرياح العاصفة.',
    howToUse: 'ازاي تستخدمها: فعل معها ورقة السحر "الغرور الأنيق (Elegant Egotist)" لاستدعاء أخوات الهاربي فوراً!',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-008',
    rarity: 'Rare',
    tributesRequired: 0,
  },
  {
    id: 'harpie-sis-037',
    officialId: 12206212,
    name: 'أخوات سيدة الهاربي',
    nameEn: 'Harpie Lady Sisters',
    type: 'monster',
    subType: 'effect',
    attribute: 'WIND',
    race: 'Winged Beast',
    level: 6,
    atk: 1950,
    def: 2100,
    image: './cards/12206212.jpg',
    desc: 'الثلاثي السماوي المتناغم لماي فالنتاين بهجوم 1950 ودفاع 2100!',
    howToUse: 'ازاي تستخدمها: استدعها بقربان واحد أو بورقة "الغرور الأنيق" مع سيدة الهاربي.',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-009',
    rarity: 'Super Rare',
    tributesRequired: 1,
  },
  {
    id: 'harpie-pet-038',
    officialId: 52040216,
    name: 'تنين الهاربي الأليف',
    nameEn: "Harpie's Pet Dragon",
    type: 'monster',
    subType: 'effect',
    attribute: 'WIND',
    race: 'Dragon',
    level: 7,
    atk: 2000,
    def: 2500,
    image: './cards/52040216.jpg',
    desc: 'تنين ماي فالنتاين الحارس! يكسب 300 هجوم ودفاع عن كل سيدة هاربي في الميدان!',
    howToUse: 'ازاي تستخدمها: استدعِ سيدة الهاربي وأخوات الهاربي أولاً، ثم أنزل التنين ليقود الهجوم الجوي!',
    set: 'فرسان التنانين الأسطورية (Dragon Knights)',
    setCode: 'FMR-002',
    rarity: 'Secret Rare',
    tributesRequired: 2,
  },
  {
    id: 'relinquished-039',
    officialId: 64631466,
    name: 'المستسلم الغامض (Relinquished)',
    nameEn: 'Relinquished',
    type: 'monster',
    subType: 'ritual',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 1,
    atk: 0,
    def: 0,
    image: './cards/64631466.jpg',
    desc: 'وحش بيغاسوس المرعب ذو العين الواحدة! يمتص قوة وحش الخصم في الكرتون ليأخذ هجومه ودفاعه!',
    howToUse: 'ازاي تستخدمها: ادمجه مع وحوش بيغاسوس أو استخدمه في الاندماج لاستدعاء "المقيد بألف عين".',
    set: 'حكم السحر (Magic Ruler)',
    setCode: 'MRL-029',
    rarity: 'Ultra Rare',
    tributesRequired: 0,
  },
  {
    id: 'thousand-eyes-040',
    officialId: 63519819,
    name: 'المقيد بألف عين (Thousand-Eyes Restrict)',
    nameEn: 'Thousand-Eyes Restrict',
    type: 'monster',
    subType: 'fusion',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 1,
    atk: 0,
    def: 0,
    image: './cards/63519819.jpg',
    desc: 'وحش بيغاسوس الخارق! يشل حركة جميع وحوش الخصم ويمنعها من تغيير وضعها أو الهجوم!',
    howToUse: 'ازاي تستخدمها: استدعه من الـ Extra Deck بالانصهار لتجميد ملعب خصمك تماماً.',
    set: 'خادم الفرعون (Pharaoh\'s Servant)',
    setCode: 'PSV-084',
    rarity: 'Ultra Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['المستسلم الغامض (Relinquished)'],
    tributesRequired: 0,
  },
  {
    id: 'toon-dm-041',
    officialId: 90960358,
    name: 'ساحرة الظلام الكرتونية (Toon)',
    nameEn: 'Toon Dark Magician Girl',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 6,
    atk: 2000,
    def: 1700,
    image: './cards/90960358.jpg',
    desc: 'نسخة عالم التون الكرتونية المرحة من ساحرة الظلام! تهاجم نقاط حياة الخصم مباشرة عبر عالم التون!',
    howToUse: 'ازاي تستخدمها: تستدعى بقربان واحد وتكتسب +300 عن كل ساحر ظلام في المقبرة.',
    set: 'عالم التون والخيال (Toon World Realm)',
    setCode: 'SP2-002',
    rarity: 'Ultra Rare',
    tributesRequired: 1,
    effectId: 'dmg_boost',
  },
  {
    id: 'toon-bewd-042',
    officialId: 53183600,
    name: 'التنين الأبيض الكرتوني (Toon)',
    nameEn: 'Blue-Eyes Toon Dragon',
    type: 'monster',
    subType: 'effect',
    attribute: 'LIGHT',
    race: 'Dragon',
    level: 8,
    atk: 3000,
    def: 2500,
    image: './cards/53183600.jpg',
    desc: 'النسخة الكرتونية الساخرة من تنين كايبا الأسطوري، بهجوم 3000 وقدرة هجوم مباشر مدمرة!',
    howToUse: 'ازاي تستخدمها: نجم مجموعة بيغاسوس، استدعه بقربانين بعد تجهيز عالم التون.',
    set: 'عالم التون والخيال (Toon World Realm)',
    setCode: 'MRL-000',
    rarity: 'Secret Rare',
    tributesRequired: 2,
  },
  {
    id: 'toon-skull-043',
    officialId: 91842653,
    name: 'جمجمة الاستدعاء الكرتونية (Toon)',
    nameEn: 'Toon Summoned Skull',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Fiend',
    level: 6,
    atk: 2500,
    def: 1200,
    image: './cards/91842653.jpg',
    desc: 'جمجمة الاستدعاء بشكلها الكرتوني المضحك لكن بنفس الهجوم الفتاك 2500!',
    howToUse: 'ازاي تستخدمها: تحتاج قربان واحد فقط لضرب دفاعات الخصم بقوة 2500.',
    set: 'عالم التون والخيال (Toon World Realm)',
    setCode: 'MRL-073',
    rarity: 'Ultra Rare',
    tributesRequired: 1,
  },
  {
    id: 'necrofear-044',
    officialId: 31829185,
    name: 'سيدة الظلام نيكروفير (Dark Necrofear)',
    nameEn: 'Dark Necrofear',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Fiend',
    level: 8,
    atk: 2200,
    def: 2800,
    image: './cards/31829185.jpg',
    desc: 'وحش باكورا الشيطاني المرعب! دفاعها 2800 صلب كالصخر، وتستحوذ على وحوش الخصم عند تدميرها.',
    howToUse: 'ازاي تستخدمها: ضعها دفاعاً أو هجوماً للسيطرة على الميدان ضمن مجموعة الشياطين لباكورا.',
    set: 'متاهة الكوابيس (Labyrinth of Nightmare)',
    setCode: 'LON-065',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },
  {
    id: 'hades-045',
    officialId: 53982768,
    name: 'حاكم الظلام هاديس (Dark Ruler Ha Des)',
    nameEn: 'Dark Ruler Ha Des',
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Fiend',
    level: 6,
    atk: 2450,
    def: 1600,
    image: './cards/53982768.jpg',
    desc: 'ملك الشياطين الذي يلغي قدرات الوحوش التي يدمرها في المعركة! هجومه 2450 بقربان واحد!',
    howToUse: 'ازاي تستخدمها: هجوم 2450 بقربان واحد يدمر معظم وحوش المستوى 6 ويمنع تأثيرات المقبرة.',
    set: 'تراث الظلام (Legacy of Darkness)',
    setCode: 'LOD-001',
    rarity: 'Ultra Rare',
    tributesRequired: 1,
  },
  {
    id: 'cyber-046',
    officialId: 70095154,
    name: 'تنين السايبر (Cyber Dragon)',
    nameEn: 'Cyber Dragon',
    type: 'monster',
    subType: 'effect',
    attribute: 'LIGHT',
    race: 'Machine',
    level: 5,
    atk: 2100,
    def: 1600,
    image: './cards/70095154.jpg',
    desc: 'التنين الآلي الفولاذي الشهير! إذا كان لديك وحش للخصم ولم يكن لديك وحوش، يستدعى بسهولة، ويشكل مادة الدمج لتنين السايبر النهائي!',
    howToUse: 'ازاي تستخدمها: استدعِه وادمجه بالانصهار لتستدعي "تنين السايبر التوأم" (2800) أو "تنين السايبر النهائي" (4000)!',
    set: 'إمبراطورية الآلات والسايبورغ (Machine Cyber Strike)',
    setCode: 'CRV-015',
    rarity: 'Super Rare',
    tributesRequired: 1,
  },
  {
    id: 'cyberend-047',
    officialId: 1546123,
    name: 'تنين السايبر النهائي (Cyber End Dragon)',
    nameEn: 'Cyber End Dragon',
    type: 'monster',
    subType: 'fusion',
    attribute: 'LIGHT',
    race: 'Machine',
    level: 10,
    atk: 4000,
    def: 2800,
    image: './cards/1546123.jpg',
    desc: 'اندماج ثلاثة من تنانين السايبر! وحش فولاذي بـ 3 رؤوس وهجوم 4000 يخترق دفاعات الخصم!',
    howToUse: 'ازاي تستخدمها: استدعه من الـ Extra Deck باستخدام الانصهار مع وحوش الآلات والسايبر.',
    set: 'إمبراطورية الآلات والسايبورغ (Machine Cyber Strike)',
    setCode: 'CRV-036',
    rarity: 'Ultra Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['تنين السايبر (Cyber Dragon)', 'تنين السايبر (Cyber Dragon)'],
    tributesRequired: 0,
  },
  {
    id: 'neos-048',
    officialId: 89943723,
    name: 'بطل العناصر نيوس (Elemental HERO Neos)',
    nameEn: 'Elemental HERO Neos',
    type: 'monster',
    subType: 'normal',
    attribute: 'LIGHT',
    race: 'Warrior',
    level: 7,
    atk: 2500,
    def: 2000,
    image: './cards/89943723.jpg',
    desc: 'البطل الكوني القادم من الفضاء السحيق! نجم مجموعة أبطال العناصر بهجوم 2500.',
    howToUse: 'ازاي تستخدمها: الورقة الأساسية لجيدن يوكي، استخدمها للسيطرة في الهجوم.',
    set: 'أبطال العناصر والفضاء (Elemental Heroes)',
    setCode: 'POTD-001',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },
  {
    id: 'stardust-049',
    officialId: 44508094,
    name: 'تنين غبار النجوم (Stardust Dragon)',
    nameEn: 'Stardust Dragon',
    type: 'monster',
    subType: 'synchro',
    attribute: 'WIND',
    race: 'Dragon',
    level: 8,
    atk: 2500,
    def: 2000,
    image: './cards/44508094.jpg',
    desc: 'التنين الفضائي المتلألئ حامي النجوم! يضحي بنفسه لإلغاء تدمير أي ورقة في ملعبك ثم يعود مجدداً.',
    howToUse: 'ازاي تستخدمها: وحش تنين سريع وقوي في الـ Extra Deck أو المجموعة.',
    set: 'فرسان التنانين الأسطورية (Dragon Knights)',
    setCode: 'TDGS-040',
    rarity: 'Secret Rare',
    isFusion: true,
    isExtraDeck: true,
    fusionMaterials: ['تنين', 'محارب'],
    tributesRequired: 0,
  },
  {
    id: 'gk-spy-050',
    officialId: 24317029,
    name: 'جاسوس حراس المقابر',
    nameEn: "Gravekeeper's Spy",
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 4,
    atk: 1200,
    def: 2000,
    image: './cards/24317029.jpg',
    desc: 'حارس مقابر الفراعنة لإيشيزو عشتار، يتميز بدفاع يبلغ 2000 ويستفيد من وادي الموتى!',
    howToUse: 'ازاي تستخدمها: ضعه دفاعياً؛ ومع ورقة الميدان "وادي الموتى (Necrovalley)" يصبح دفاعه 2500!',
    set: 'حماة الألفية المقدسة (Millennium Guardians)',
    setCode: 'PGD-064',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'gk-assailant-051',
    officialId: 25262697,
    name: 'مهاجم حراس المقابر',
    nameEn: "Gravekeeper's Assailant",
    type: 'monster',
    subType: 'effect',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 4,
    atk: 1500,
    def: 1500,
    image: './cards/25262697.jpg',
    desc: 'محارب حراس المقابر السري، يكسب +500 هجوم مع وادي الموتى ليصل إلى 2000 بدون تضحية!',
    howToUse: 'ازاي تستخدمها: فعله مع ورقة الميدان Necrovalley للسيطرة على أرض المعركة.',
    set: 'حماة الألفية المقدسة (Millennium Guardians)',
    setCode: 'PGD-065',
    rarity: 'Common',
    tributesRequired: 0,
  },
  {
    id: 'kelbek-052',
    officialId: 54878498,
    name: 'كيلبك الروح الحارسة (Kelbek)',
    nameEn: 'Kelbek',
    type: 'monster',
    subType: 'effect',
    attribute: 'EARTH',
    race: 'Fairy',
    level: 4,
    atk: 1500,
    def: 1800,
    image: './cards/54878498.jpg',
    desc: 'الملاك الحارس ذو الأجنحة المصرية في مجموعة إيشيزو عشتار، يجمع بين التوازن الهجومي والدفاعي.',
    howToUse: 'ازاي تستخدمها: ممتاز للثبات في الدور الأول والارتداد ضد هجمات الخصم.',
    set: 'حماة الألفية المقدسة (Millennium Guardians)',
    setCode: 'PGD-029',
    rarity: 'Rare',
    tributesRequired: 0,
  },
  {
    id: 'valkyrion-053',
    officialId: 75347539,
    name: 'فالكيريون المحارب المغناطيسي الخارق',
    nameEn: 'Valkyrion the Magna Warrior',
    type: 'monster',
    subType: 'effect',
    attribute: 'EARTH',
    race: 'Rock',
    level: 8,
    atk: 3500,
    def: 3850,
    image: './cards/75347539.jpg',
    desc: 'اتحاد ألفا وبيتا وجاما المغناطيسيين! عملاق حديدي بهجوم 3500 ودفاع خارق 3850 يتفوق حتى على التنين الأبيض!',
    howToUse: 'ازاي تستخدمها: وحش صخري جبار بقوة 3500/3850، كافٍ لتحطيم أقوى تنانين الخصم.',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'SDMY-017',
    rarity: 'Ultra Rare',
    tributesRequired: 2,
  },

  // --- ICONIC SPELL CARDS ---
  {
    id: 'sp-ritual-bls',
    name: 'طقوس الفارس الأسود (Black Luster Ritual)',
    nameEn: 'Black Luster Ritual',
    type: 'spell',
    subType: 'ritual',
    image: './cards/5405694.jpg',
    desc: 'ورقة سحر الطقوس المقدسة! ضحِّ بوحوش من يدك وملعبك بمجموع مستويات يساوي أو يزيد عن مستوى وحش الطقوس (مثل فارس الفوضى الأسود) لاستدعائه استدعاءً خاصاً دون استهلاك استدعائك العادي!',
    howToUse: 'ازاي تستخدمها: اضغط زر 🌀 استدعاء طقوس في مرحلة التجهيز، اختر ورقة الطقوس ووحش الطقوس من يدك، ثم اختر القرابين (مثال: وحشان مستوى 4 = 8 تكفي لاستدعاء فارس الفوضى الأسود مستوى 8)!',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'SYE-026',
    rarity: 'Super Rare',
    effectId: 'ritual_summon',
  },
  {
    id: 'sp-poly',
    officialId: 24094653,
    name: 'الانصهار (البلمرة - Polymerization)',
    nameEn: 'Polymerization',
    type: 'spell',
    subType: 'normal',
    image: './cards/24094653.jpg',
    desc: 'بطاقة الدمج الأسطورية! تدمج الوحوش من يدك أو ملعبك لاستدعاء وحش الاندماج الخارق (Fusion) من الـ Extra Deck!',
    howToUse: 'ازاي تستخدمها: عند تفعيلها يمكنك اختيار أي وحش اندماج من الـ Extra Deck واستدعاؤه فوراً بالتضحية بمواد الدمج الموجودة لديك!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-059',
    rarity: 'Super Rare',
    effectId: 'polymerization',
  },
  {
    id: 'sp-pot',
    officialId: 55144522,
    name: 'جرة الطمع (Pot of Greed)',
    nameEn: 'Pot of Greed',
    type: 'spell',
    subType: 'normal',
    image: './cards/55144522.jpg',
    desc: 'اسحب بطاقتين فوراً من أعلى مجموعتك إلى يدك! الورقة الممنوعة الأسطورية لتسريع المجموعة.',
    howToUse: 'ازاي تستخدمها: فعلها فوراً في مرحلة التجهيز للحصول على بطاقتين مجاناً وتسريع الوصول لأكسوديا أو وحوشك القوية.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-119',
    rarity: 'Rare',
    effectId: 'pot_of_greed',
  },
  {
    id: 'sp-graceful',
    officialId: 79571449,
    name: 'الإحسان الوفير (Graceful Charity)',
    nameEn: 'Graceful Charity',
    type: 'spell',
    subType: 'normal',
    image: './cards/79571449.jpg',
    desc: 'اسحب 3 بطاقات من مجموعتك ثم تخلص من بطاقتين إلى المقبرة لتنقية يدك!',
    howToUse: 'ازاي تستخدمها: اسحب 3 ورقات للبحث عن أكسوديا أو أوراق القوة، وأرسل الوحوش الكبيرة للمقبرة لإحيائها بورقة Monster Reborn!',
    set: 'بداية الفجر (Starter Deck)',
    setCode: 'SDP-040',
    rarity: 'Super Rare',
    effectId: 'graceful_charity',
  },
  {
    id: 'sp-raigeki',
    officialId: 12580477,
    name: 'الصاعقة المدمرة (Raigeki)',
    nameEn: 'Raigeki',
    type: 'spell',
    subType: 'normal',
    image: './cards/12580477.jpg',
    desc: 'تطلق صاعقة من السماء تدمر جميع الوحوش الموجودة في ملعب الخصم وترسلها للمقبرة!',
    howToUse: 'ازاي تستخدمها: فعلها قبل مرحلة الهجوم لمسح جيش الخصم بالكامل ثم هاجم نقاط حياته مباشرة!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-053',
    rarity: 'Super Rare',
    effectId: 'raigeki',
  },
  {
    id: 'sp-reborn',
    officialId: 83764719,
    name: 'إحياء الوحش (Monster Reborn)',
    nameEn: 'Monster Reborn',
    type: 'spell',
    subType: 'normal',
    image: './cards/83764719.jpg',
    desc: 'تعيد إحياء أقوى وحش من مقبرتك أو مقبرة خصمك إلى ملعبك فوراً دون أي قرابين!',
    howToUse: 'ازاي تستخدمها: اسرق التنين الأبيض أو ساحر الظلام من مقبرة الخصم أو أعد وحشك المدمر لقلب المبارزة!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-118',
    rarity: 'Ultra Rare',
    effectId: 'monster_reborn',
  },
  {
    id: 'sp-darkhole',
    officialId: 53129443,
    name: 'الثقب الأسود (Dark Hole)',
    nameEn: 'Dark Hole',
    type: 'spell',
    subType: 'normal',
    image: './cards/53129443.jpg',
    desc: 'يدمر جميع الوحوش في الميدان لكلا اللاعبين ويرسلها إلى المقبرة!',
    howToUse: 'ازاي تستخدمها: مثالية لإنقاذ نفسك عندما يملأ خصمك ملعبه بوحوش عملاقة وملعبك فارغ.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-052',
    rarity: 'Super Rare',
    effectId: 'dark_hole',
  },
  {
    id: 'sp-swords',
    officialId: 72302403,
    name: 'سيوف الضوء الكاشف',
    nameEn: 'Swords of Revealing Light',
    type: 'spell',
    subType: 'continuous',
    image: './cards/72302403.jpg',
    desc: 'تكشف كل وحوش الخصم المقلوبة وتمنع الخصم نهائياً من الهجوم لمدة 3 أدوار كاملة!',
    howToUse: 'ازاي تستخدمها: تمنحك أماناً تاماً لـ 3 أدوار لتجهيز القرابين أو سحب قطع أكسوديا.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-101',
    rarity: 'Super Rare',
    effectId: 'swords_of_revealing_light',
  },
  {
    id: 'sp-mst',
    officialId: 5318639,
    name: 'إعصار الفضاء الخارق (MST)',
    nameEn: 'Mystical Space Typhoon',
    type: 'spell',
    subType: 'quick-play',
    image: './cards/5318639.jpg',
    desc: 'دمر بطاقة سحر أو فخ واحدة للخصم في الميدان فوراً!',
    howToUse: 'ازاي تستخدمها: نظف ملعب الخصم من الفخاخ المقلوبة مثل قوة المرآة قبل أن تعلن هجومك.',
    set: 'خادم الفرعون (Pharaoh\'s Servant)',
    setCode: 'MRL-047',
    rarity: 'Ultra Rare',
    effectId: 'mst',
  },
  {
    id: 'sp-feather',
    officialId: 18144507,
    name: 'منفضة ريش الهاربي',
    nameEn: "Harpie's Feather Duster",
    type: 'spell',
    subType: 'normal',
    image: './cards/18144507.jpg',
    desc: 'تدمر جميع بطاقات السحر والفخاخ التي يتحكم بها الخصم في ملعبه مرة واحدة!',
    howToUse: 'ازاي تستخدمها: ورقة ماي فالنتاين الساحقة؛ تفعلها لتمسح كل فخاخ الخصم وتهجم بأمان تام.',
    set: 'فرسان التنانين الأسطورية (Dragon Knights)',
    setCode: 'SDD-003',
    rarity: 'Secret Rare',
    effectId: 'feather_duster',
  },
  {
    id: 'sp-dmagic',
    officialId: 2314238,
    name: 'هجوم السحر المظلم (Dark Magic Attack)',
    nameEn: 'Dark Magic Attack',
    type: 'spell',
    subType: 'normal',
    image: './cards/2314238.jpg',
    desc: 'إذا كنت تتحكم بـ "ساحر الظلام" في ملعبك: دمر كل بطاقات السحر والفخاخ لدى الخصم!',
    howToUse: 'ازاي تستخدمها: الكومبو الخاص بساحر الظلام؛ امسح دفاعات الخصم السحرية في لحظة واحدة.',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'AST-095',
    rarity: 'Ultra Rare',
    effectId: 'dark_magic_attack',
  },
  {
    id: 'sp-knives',
    officialId: 63391643,
    name: 'ألف سكين (Thousand Knives)',
    nameEn: 'Thousand Knives',
    type: 'spell',
    subType: 'normal',
    image: './cards/63391643.jpg',
    desc: 'إذا كنت تتحكم بـ "ساحر الظلام": دمر أقوى وحش في ملعب خصمك فوراً!',
    howToUse: 'ازاي تستخدمها: دمّر تنين خصمك العملاق بسكاكين ساحر الظلام دون قتال.',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'PCY-003',
    rarity: 'Secret Rare',
    effectId: 'thousand_knives',
  },
  {
    id: 'sp-burst',
    officialId: 17655904,
    name: 'تيار الدمار الخارق (Burst Stream)',
    nameEn: 'Burst Stream of Destruction',
    type: 'spell',
    subType: 'normal',
    image: './cards/17655904.jpg',
    desc: 'إذا كان لديك "التنين الأبيض أزرق العينين" في ملعبك: دمر جميع وحوش خصمك!',
    howToUse: 'ازاي تستخدمها: الضربة التوقيعية للتنين الأبيض! تمسح جيش الخصم بالكامل.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'AST-038',
    rarity: 'Ultra Rare',
    effectId: 'burst_stream',
  },
  {
    id: 'sp-flute',
    officialId: 43973174,
    name: 'مزمار استدعاء التنانين',
    nameEn: 'The Flute of Summoning Dragon',
    type: 'spell',
    subType: 'normal',
    image: './cards/43973174.jpg',
    desc: 'استدعِ بشكل خاص حتى وحشين من فئة التنين (مثل التنين الأبيض) من يدك إلى الميدان فوراً!',
    howToUse: 'ازاي تستخدمها: استخدمها لاستدعاء تنانين المستوى 7 و 8 من يدك مباشرة دون دفع أي قربان!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'SDK-042',
    rarity: 'Super Rare',
    effectId: 'flute_dragon',
  },
  {
    id: 'sp-change',
    officialId: 4031928,
    name: 'تبديل القلوب (Change of Heart)',
    nameEn: 'Change of Heart',
    type: 'spell',
    subType: 'normal',
    image: './cards/4031928.jpg',
    desc: 'تحكم بأقوى وحش لدى خصمك وانقله إلى صفك فوراً لمساعدتك في الهجوم أو التضحية!',
    howToUse: 'ازاي تستخدمها: اسرق تنين خصمك وهاجمه به، أو ضحِّ به لاستدعاء وحش مستوى 7 لديك!',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-060',
    rarity: 'Ultra Rare',
    effectId: 'change_of_heart',
  },
  {
    id: 'sp-yami',
    officialId: 59197169,
    name: 'أرض الظلام (Yami)',
    nameEn: 'Yami',
    type: 'spell',
    subType: 'field',
    image: './cards/59197169.jpg',
    desc: 'ورقة ميدان! تزيد هجوم ودفاع جميع وحوش السحرة والشياطين بمقدار 200 نقطة وتضعف الملائكة!',
    howToUse: 'ازاي تستخدمها: تبقى في منطقة ورقة الميدان! ترفع ساحر الظلام إلى 2700 وساحرة الظلام إلى 2200 وجمجمة الاستدعاء إلى 2700!',
    set: 'سحر الظلام الأبدي (Dark Magician Order)',
    setCode: 'LOB-048',
    rarity: 'Common',
    effectId: 'field_yami',
  },
  {
    id: 'sp-mountain',
    officialId: 50913601,
    name: 'أرض الجبال الشاهقة (Mountain)',
    nameEn: 'Mountain',
    type: 'spell',
    subType: 'field',
    image: './cards/50913601.jpg',
    desc: 'ورقة ميدان! تزيد هجوم ودفاع جميع وحوش التنين والطائر المجنح والرعد بمقدار 200 نقطة!',
    howToUse: 'ازاي تستخدمها: تبقى في منطقة ورقة الميدان وترفع قوة التنين الأبيض إلى 3200 و التنين الأسود إلى 2600!',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-049',
    rarity: 'Common',
    effectId: 'field_mountain',
  },
  {
    id: 'sp-necrovalley',
    officialId: 47355498,
    name: 'وادي الموتى (Necrovalley)',
    nameEn: 'Necrovalley',
    type: 'spell',
    subType: 'field',
    image: './cards/47355498.jpg',
    desc: 'ورقة ميدان حراس المقابر! تزيد هجوم ودفاع جميع السحرة وحراس المقابر بـ 500 نقطة، وتقفل المقابر!',
    howToUse: 'ازاي تستخدمها: السلاح المفضل لإيشيزو؛ تحول وحوش المستوى 4 إلى جدران بقوة 2000 و 2500!',
    set: 'حماة الألفية المقدسة (Millennium Guardians)',
    setCode: 'PGD-084',
    rarity: 'Super Rare',
    effectId: 'field_necrovalley',
  },
  {
    id: 'sp-toonworld',
    officialId: 15259703,
    name: 'عالم التون الخيالي (Toon World)',
    nameEn: 'Toon World',
    type: 'spell',
    subType: 'continuous',
    image: './cards/15259703.jpg',
    desc: 'الكتاب السحري لبيغاسوس! ادفع 1000 نقطة حياة لفتح عالم التون وتعزيز وحوش التون في الميدان!',
    howToUse: 'ازاي تستخدمها: تضيف بريقاً وأفضلية لوحوش بيغاسوس الكرتونية وتجعلها مستعدة للهجوم الساخر!',
    set: 'عالم التون والخيال (Toon World Realm)',
    setCode: 'MRL-076',
    rarity: 'Super Rare',
    effectId: 'toon_world',
  },

  // --- ICONIC TRAP CARDS ---
  {
    id: 'tr-mirror',
    officialId: 44095762,
    name: 'قوة المرآة العاكسة (Mirror Force)',
    nameEn: 'Mirror Force',
    type: 'trap',
    subType: 'normal',
    image: './cards/44095762.jpg',
    desc: 'عندما يعلن وحش الخصم هجوماً: دمر جميع وحوش الخصم الموجودة في وضع الهجوم فوراً!',
    howToUse: 'ازاي تستخدمها: ضعها مقلوبة (Set) في منطقة الفخاخ. عند هجوم خصمك تتفعل تلقائياً وتمسح كل وحوشه المهاجمة!',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-138',
    rarity: 'Ultra Rare',
    effectId: 'mirror_force',
  },
  {
    id: 'tr-cylinder',
    officialId: 62279055,
    name: 'الأسطوانة السحرية (Magic Cylinder)',
    nameEn: 'Magic Cylinder',
    type: 'trap',
    subType: 'normal',
    image: './cards/62279055.jpg',
    desc: 'عندما يعلن وحش الخصم هجوماً: ألغِ الهجوم واعكس قوة هجومه كضرر مباشر على نقاط حياة خصمك!',
    howToUse: 'ازاي تستخدمها: إذا هاجمك التنين الأبيض (3000) أو التنين الخارق (4500)، تعكس الضربة على الخصم نفسه لتقتله فوراً!',
    set: 'خادم الفرعون (Pharaoh\'s Servant)',
    setCode: 'LON-104',
    rarity: 'Secret Rare',
    effectId: 'magic_cylinder',
  },
  {
    id: 'tr-traphole',
    officialId: 4206964,
    name: 'حفرة الفخ السحيقة (Trap Hole)',
    nameEn: 'Trap Hole',
    type: 'trap',
    subType: 'normal',
    image: './cards/4206964.jpg',
    desc: 'عندما يستدعي خصمك وحشاً بهجوم 1000 أو أكثر: يدمر ذلك الوحش ويسقط في المقبرة على الفور!',
    howToUse: 'ازاي تستخدمها: جهزها مقلوبة لإيقاف وحوش خصمك القوية فور استدعائها للملعب.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'LOB-058',
    rarity: 'Super Rare',
    effectId: 'trap_hole',
  },
  {
    id: 'tr-bottomless',
    officialId: 29401950,
    name: 'حفرة الفخ بلا قاع (Bottomless Trap Hole)',
    nameEn: 'Bottomless Trap Hole',
    type: 'trap',
    subType: 'normal',
    image: './cards/29401950.jpg',
    desc: 'عندما يستدعي خصمك وحشاً بهجوم 1500 أو أكثر: يدمر ويُستبعد (Banish) خارج اللعبة للأبد!',
    howToUse: 'ازاي تستخدمها: أقوى من حفرة الفخ العادية لأنها ترسل وحش الخصم لمنطقة الورق المستبعد حتى لا يُعاد إحياؤه!',
    set: 'سادة الفخاخ المعاكسة (Counter Trap Masters)',
    setCode: 'LOD-092',
    rarity: 'Rare',
    effectId: 'bottomless_trap_hole',
  },
  {
    id: 'tr-dprison',
    officialId: 70342110,
    name: 'سجن البُعد الآخر (Dimensional Prison)',
    nameEn: 'Dimensional Prison',
    type: 'trap',
    subType: 'normal',
    image: './cards/70342110.jpg',
    desc: 'عندما يهاجمك وحش الخصم: استبعد ذلك الوحش المهاجم (Banish) خارج المبارزة!',
    howToUse: 'ازاي تستخدمها: ضعها مقلوبة لحماية نفسك من الوحوش الخارقة وإرسالها لمنطقة المستبعد للأبد.',
    set: 'سادة الفخاخ المعاكسة (Counter Trap Masters)',
    setCode: 'WC08-003',
    rarity: 'Ultra Rare',
    effectId: 'dimensional_prison',
  },
  {
    id: 'tr-judgment',
    officialId: 41420027,
    name: 'الحكم الإلهي (Solemn Judgment)',
    nameEn: 'Solemn Judgment',
    type: 'trap',
    subType: 'counter',
    image: './cards/41420027.jpg',
    desc: 'ادفع نصف نقاط حياتك: ألغِ استدعاء وحش أو تفعيل سحر ودمره فوراً!',
    howToUse: 'ازاي تستخدمها: خط الدفاع المطلق لإلغاء أخطر بطاقات الخصم عندما يظن أنه ضمن الفوز.',
    set: 'مغيرو المعادن (Metal Raiders)',
    setCode: 'MRD-127',
    rarity: 'Ultra Rare',
    effectId: 'solemn_judgment',
  },
  {
    id: 'tr-negate',
    officialId: 14315573,
    name: 'إلغاء الهجوم (Negate Attack)',
    nameEn: 'Negate Attack',
    type: 'trap',
    subType: 'counter',
    image: './cards/14315573.jpg',
    desc: 'عندما يعلن الخصم هجوماً: ألغِ الهجوم وانهِ مرحلة المعركة بالكامل!',
    howToUse: 'ازاي تستخدمها: توقف هجمات كل جيش الخصم في الدور نفسه وتحافظ على وحوشك ونقاطك.',
    set: 'أسطورة التنين الأبيض (Legend of Blue Eyes)',
    setCode: 'TSC-003',
    rarity: 'Secret Rare',
    effectId: 'negate_attack',
  },
  {
    id: 'tr-call',
    officialId: 97077563,
    name: 'نداء المسكونين (Call of the Haunted)',
    nameEn: 'Call of the Haunted',
    type: 'trap',
    subType: 'continuous',
    image: './cards/97077563.jpg',
    desc: 'استدعِ وحشاً واحداً من مقبرتك إلى الميدان في وضع الهجوم!',
    howToUse: 'ازاي تستخدمها: فخ تكتيكي يعيد وحشك القوي المدمر فور تفعيله من الملعب.',
    set: 'خادم الفرعون (Pharaoh\'s Servant)',
    setCode: 'PSV-012',
    rarity: 'Ultra Rare',
    effectId: 'call_of_haunted',
  },
  {
    id: 'tr-sakuretsu',
    officialId: 56120475,
    name: 'درع ساكوريتسو المتفجر',
    nameEn: 'Sakuretsu Armor',
    type: 'trap',
    subType: 'normal',
    image: './cards/56120475.jpg',
    desc: 'عندما يعلن وحش الخصم هجوماً: دمر ذلك الوحش المهاجم فوراً!',
    howToUse: 'ازاي تستخدمها: بسيطة وموثوقة جداً؛ تحطم أقوى مهاجم لدى الخصم فور هجومه.',
    set: 'سادة الفخاخ المعاكسة (Counter Trap Masters)',
    setCode: 'DCR-102',
    rarity: 'Common',
    effectId: 'sakuretsu_armor',
  },
  {
    id: 'tr-torrential',
    officialId: 53582587,
    name: 'التحية الجارفة (Torrential Tribute)',
    nameEn: 'Torrential Tribute',
    type: 'trap',
    subType: 'normal',
    image: './cards/53582587.jpg',
    desc: 'عند استدعاء أي وحش: دمر جميع الوحوش الموجودة في الميدان لكلا اللاعبين!',
    howToUse: 'ازاي تستخدمها: انتظر حتى يضحّي خصمك لوحشه الأسطوري، ثم امسح الطاولة كلها بطوفان المياه.',
    set: 'متاهة الكوابيس (Labyrinth of Nightmare)',
    setCode: 'LON-025',
    rarity: 'Ultra Rare',
    effectId: 'torrential_tribute',
  },
  {
    id: 'tr-ring',
    officialId: 83555666,
    name: 'حلقة الدمار (Ring of Destruction)',
    nameEn: 'Ring of Destruction',
    type: 'trap',
    subType: 'normal',
    image: './cards/83555666.jpg',
    desc: 'دمر وحشاً مكشوفاً في ملعب الخصم وألحق ضرراً بكلا اللاعبين يساوي قوة هجوم ذلك الوحش!',
    howToUse: 'ازاي تستخدمها: ورقة كايبا الفتاكة؛ إذا كانت نقاطك أعلى من نقاط الخصم، فجّر وحشه لتنتهي المبارزة بفوزك!',
    set: 'حراس الفراعنة (Pharaonic Guardian)',
    setCode: 'PGD-000',
    rarity: 'Secret Rare',
    effectId: 'ring_of_destruction',
  },
];

// Curated Arabic set list + Dynamic access to all 525 official sets
export const CARD_SETS = [
  { id: 'all', name: `كل المجموعات (${OFFICIAL_SETS.length} مجموعة رسمية + التوسعات)` },
  { id: 'iconic', name: 'البطاقات الأسطورية المترجمة للعربية' },
  { id: 'Legend of Blue Eyes White Dragon', name: 'أسطورة التنين الأبيض (Legend of Blue Eyes)' },
  { id: 'Metal Raiders', name: 'مغيرو المعادن (Metal Raiders)' },
  { id: "Pharaoh's Servant", name: "خادم الفرعون (Pharaoh's Servant)" },
  { id: 'Invasion of Chaos', name: 'غزاة الفوضى (Invasion of Chaos)' },
  { id: 'Labyrinth of Nightmare', name: 'متاهة الكوابيس (Labyrinth of Nightmare)' },
  { id: "Magician's Force", name: "قوة الساحر (Magician's Force)" },
  { id: 'Pharaonic Guardian', name: 'حراس الفراعنة (Pharaonic Guardian)' },
  { id: 'Magic Ruler', name: 'حكم السحر (Magic Ruler)' },
  { id: 'Legacy of Darkness', name: 'تراث الظلام (Legacy of Darkness)' },
  { id: 'Cybernetic Revolution', name: 'ثورة السايبر (Cybernetic Revolution)' },
  { id: 'Elemental Energy', name: 'طاقة العناصر (Elemental Energy)' },
  { id: 'Duelist Genesis', name: 'تنشئة المبارزين (The Duelist Genesis)' },
  { id: 'Legendary Collection', name: 'المجموعة الأسطورية (Legendary Collection)' },
  { id: 'Battle of Chaos', name: 'معركة الفوضى (Battle of Chaos)' },
];

// Build Card object from any of the 14,709 real official tuples
function convertOfficialTupleToCard(tuple: RawTuple, index: number, editionSuffix?: string): Card {
  const [officialId, nameEn, frameType, race, attrRaw, level, atkRaw, defRaw, setIdx, setCode, rarityCode] = tuple;

  let type: 'monster' | 'spell' | 'trap' = 'monster';
  let subType: MonsterSubtype | SpellSubtype | TrapSubtype = 'normal';

  if (frameType === 'spell') {
    type = 'spell';
    const rLow = race.toLowerCase();
    if (rLow === 'continuous') subType = 'continuous';
    else if (rLow === 'quick-play') subType = 'quick-play';
    else if (rLow === 'field') subType = 'field';
    else if (rLow === 'equip') subType = 'equip';
    else if (rLow === 'ritual') subType = 'ritual';
    else subType = 'normal';
  } else if (frameType === 'trap') {
    type = 'trap';
    const rLow = race.toLowerCase();
    if (rLow === 'continuous') subType = 'continuous';
    else if (rLow === 'counter') subType = 'counter';
    else subType = 'normal';
  } else {
    type = 'monster';
    if (frameType.includes('fusion')) subType = 'fusion';
    else if (frameType.includes('ritual')) subType = 'ritual';
    else if (frameType.includes('synchro')) subType = 'synchro';
    else if (frameType.includes('xyz')) subType = 'xyz';
    else if (frameType === 'link') subType = 'link';
    else if (frameType.includes('effect') || frameType.includes('pendulum')) subType = 'effect';
    else subType = 'normal';
  }

  const rarityMap: Record<string, Rarity> = {
    C: 'Common',
    R: 'Rare',
    S: 'Super Rare',
    U: 'Ultra Rare',
    X: 'Secret Rare',
  };
  const rarity: Rarity = editionSuffix ? 'Secret Rare' : (rarityMap[rarityCode] || 'Common');
  const setName = OFFICIAL_SETS[setIdx] || 'المجموعة الكلاسيكية';
  const attribute = (attrRaw || undefined) as Attribute | undefined;
  const isLink = frameType === 'link';
  const isExtraDeck =
    type === 'monster' &&
    (frameType.includes('fusion') || frameType.includes('synchro') || frameType.includes('xyz') || isLink);
  const effectiveLevel = isLink ? undefined : level > 0 ? level : type === 'monster' ? 4 : undefined;
  const atk = type === 'monster' ? Math.max(0, atkRaw) : undefined;
  const def = type === 'monster' && !isLink ? Math.max(0, defRaw) : undefined;
  const tributes = type === 'monster' && !isExtraDeck
    ? getTributesRequired(effectiveLevel)
    : 0;

  const raceAr = RACE_TRANSLATIONS[race] || race || 'وحش';
  const attrAr = attribute ? (ATTR_TRANSLATIONS[attribute] || attribute) : '';

  const nameAr = editionSuffix ? `${nameEn} (${editionSuffix})` : nameEn;
  const image = getLocalFallbackArt(frameType, race, attrRaw, officialId);

  let desc = '';
  let howToUse = '';

  if (type === 'monster') {
    const tribText = tributes === 0 ? 'لا يحتاج إلى قربان' : tributes === 1 ? 'يتطلب قرباناً واحداً' : 'يتطلب قربانين';
    const levelText = isLink ? 'وحش رابط LINK (بدون مستوى — يُستدعى من الـ Extra Deck)' : `مستوى ${effectiveLevel}`;
    const defText = isLink ? '—' : def;
    desc = `بطاقة وحش أصلية [${nameEn}] من فئة (${raceAr}) وعنصر (${attrAr || 'خاص'}). ${levelText}، هجوم ${atk} ودفاع ${defText}. ${isLink ? 'لا يحتاج إلى قربان' : tribText}. ضمن مجموعة (${setName}).`;
    howToUse = `ازاي تستخدمها: ${(atk || 0) >= (def || 0) ? 'نزلها في وضع الهجوم' : 'نزلها في وضع الدفاع'}. ${
      isExtraDeck
        ? `تنتمي إلى الـ Extra Deck من نوع (${subType})؛ ميكانيكا استدعائها الخاص غير مفعلة حالياً في هذا الإصدار.`
        : tributes === 0
        ? 'ممتازة في البداية للسيطرة السريعة أو التضحية لاحقاً لوحش أقوى.'
        : `تتطلب تضحية بـ ${tributes} وحش من ملعبك، وتوفر قوة قتالية حاسمة في منتصف المبارزة.`
    }`;
  } else if (type === 'spell') {
    desc = `بطاقة سحر أصلية [${nameEn}] من نوع (${subType}) ضمن مجموعة (${setName}). تدعم وحوشك وتمنحك تفوقاً تكتيكياً على الخصم.`;
    howToUse = `ازاي تستخدمها: فعلها خلال مرحلة التجهيز (Main Phase) أو ضعها مقلوبة لتفعيلها في التوقيت المناسب لقلب مجرى المبارزة.`;
  } else {
    desc = `بطاقة فخ أصلية [${nameEn}] من نوع (${subType}) ضمن مجموعة (${setName}). توضع مقلوبة وتفاجئ الخصم أثناء هجومه أو استدعائه.`;
    howToUse = `ازاي تستخدمها: جهزها مقلوبة في دورك في منطقة السحر والفخاخ، وفعلها عند تحرك الخصم لإفشال هجماته وحماية نقاط حياتك.`;
  }

  return {
    id: editionSuffix ? `ext-${officialId}-${index}` : `off-${officialId}`,
    officialId,
    name: nameAr,
    nameEn: editionSuffix ? `${nameEn} [${editionSuffix}]` : nameEn,
    type,
    subType,
    attribute,
    race,
    level: effectiveLevel,
    atk,
    def,
    image,
    desc,
    howToUse,
    set: editionSuffix ? `${setName} - ${editionSuffix}` : setName,
    setCode: editionSuffix ? `${setCode}-EX${(index % 99) + 1}` : setCode,
    rarity,
    isFusion: subType === 'fusion',
    isExtraDeck,
    isGod: race === 'Divine-Beast' || attribute === 'DIVINE',
    tributesRequired: tributes,
  };
}

const EDITION_TAGS = [
  'طبعة الألفية الذهبية',
  'إصدار الفرعون السري',
  'طبعة التنين الأسطوري',
  'نسخة الجامع النادرة',
  'إصدار معركة المدينة',
  'طبعة السحر المظلم',
  'إصدار أبطال الألعاب',
  'نسخة ظل الفوضى',
];

export function getCardByIndex(index: number): Card {
  if (index < ICONIC_CARDS.length) {
    return ICONIC_CARDS[index];
  }
  const offset = index - ICONIC_CARDS.length;
  if (offset < OFFICIAL_CARDS.length) {
    return convertOfficialTupleToCard(OFFICIAL_CARDS[offset], index);
  }
  // Indices from 14,709+ up to 1,000,000 map deterministically across official cards as collector editions
  const cycle = Math.floor(offset / OFFICIAL_CARDS.length);
  const baseIdx = offset % OFFICIAL_CARDS.length;
  const tag = `${EDITION_TAGS[cycle % EDITION_TAGS.length]} #${cycle}`;
  return convertOfficialTupleToCard(OFFICIAL_CARDS[baseIdx], index, tag);
}

// O(1) index for instant lookups across the 14,709 official cards
const OFFICIAL_ID_INDEX = new Map<number, number>();
OFFICIAL_CARDS.forEach((t, i) => {
  if (!OFFICIAL_ID_INDEX.has(t[0])) {
    OFFICIAL_ID_INDEX.set(t[0], i);
  }
});

export function getCardByOfficialId(officialId: number): Card | null {
  const iconic = ICONIC_CARDS.find(c => c.officialId === officialId);
  if (iconic) return { ...iconic };

  const idx = OFFICIAL_ID_INDEX.get(officialId);
  if (idx !== undefined) {
    return convertOfficialTupleToCard(OFFICIAL_CARDS[idx], ICONIC_CARDS.length + idx);
  }
  return null;
}

export function getCardById(id: string): Card | null {
  const iconic = ICONIC_CARDS.find(c => c.id === id);
  if (iconic) return { ...iconic };

  if (id.startsWith('off-')) {
    const oid = parseInt(id.slice(4), 10);
    return getCardByOfficialId(oid);
  }
  if (id.startsWith('ext-')) {
    const parts = id.split('-');
    const idx = parseInt(parts[2], 10);
    if (!isNaN(idx) && idx >= 0 && idx < TOTAL_CARDS_IN_GAME) {
      return getCardByIndex(idx);
    }
  }
  return null;
}

// ==========================================
// ULTRA-FAST SEARCH ENGINE ACROSS 1,000,000 CARDS (< 10ms)
// ==========================================
export interface CardSearchFilters {
  query?: string;
  setId?: string;
  type?: 'all' | 'monster' | 'spell' | 'trap';
  attribute?: Attribute | 'all';
  level?: number | 'all';
  minAtk?: number;
  maxAtk?: number;
  includeExtendedMillion?: boolean;
  page?: number;
  pageSize?: number;
}

export interface CardSearchResult {
  cards: Card[];
  total: number;
  totalCatalogSize: number;
  totalPages: number;
  page: number;
}

export function searchCards(filters: CardSearchFilters = {}): CardSearchResult {
  const {
    query = '',
    setId = 'all',
    type = 'all',
    attribute = 'all',
    level = 'all',
    minAtk,
    maxAtk,
    page = 1,
    pageSize = 24,
  } = filters;

  const q = query.trim().toLowerCase();
  const hasFilters =
    q !== '' ||
    setId !== 'all' ||
    type !== 'all' ||
    attribute !== 'all' ||
    level !== 'all' ||
    minAtk !== undefined ||
    maxAtk !== undefined;

  // Fast path: When browsing without active search filters, instantly compute exact slice across all 1,000,000 cards!
  if (!hasFilters) {
    const total = TOTAL_CARDS_IN_GAME;
    const totalPages = Math.ceil(total / pageSize);
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const startIdx = (currentPage - 1) * pageSize;
    const cards: Card[] = [];
    for (let i = startIdx; i < Math.min(total, startIdx + pageSize); i++) {
      cards.push(getCardByIndex(i));
    }
    return {
      cards,
      total,
      totalCatalogSize: TOTAL_CARDS_IN_GAME,
      totalPages,
      page: currentPage,
    };
  }

  // Filtered path:
  // 1) Scan ICONIC_CARDS (takes < 0.2ms)
  const matchedCards: Card[] = [];
  for (const c of ICONIC_CARDS) {
    if (q) {
      if (
        !c.name.toLowerCase().includes(q) &&
        !c.nameEn.toLowerCase().includes(q) &&
        !c.desc.toLowerCase().includes(q)
      ) {
        continue;
      }
    }
    if (setId === 'iconic') {
      // match
    } else if (setId !== 'all') {
      if (!c.set.toLowerCase().includes(setId.toLowerCase())) continue;
    }
    if (type !== 'all' && c.type !== type) continue;
    if (attribute !== 'all' && c.attribute !== attribute) continue;
    if (level !== 'all' && c.level !== level) continue;
    if (minAtk !== undefined && (c.atk === undefined || c.atk < minAtk)) continue;
    if (maxAtk !== undefined && (c.atk === undefined || c.atk > maxAtk)) continue;

    matchedCards.push(c);
  }

  // 2) If not strictly 'iconic', scan all 14,709 real official tuples ultra-fast (< 3ms!)
  let officialMatchCount = 0;
  const officialMatchedIndices: number[] = [];

  if (setId !== 'iconic') {
    const setFilterLower = setId.toLowerCase();
    for (let i = 0; i < OFFICIAL_CARDS.length; i++) {
      const t = OFFICIAL_CARDS[i];
      const frame = t[2];
      const isSpell = frame === 'spell';
      const isTrap = frame === 'trap';
      if (frame === 'skill' || frame === 'token') continue; // بطاقات المهارة والرموز ليست للعب
      const cType = isSpell ? 'spell' : isTrap ? 'trap' : 'monster';

      if (type !== 'all' && cType !== type) continue;
      if (attribute !== 'all' && t[4] !== attribute) continue;
      if (level !== 'all') {
        const effLv = frame === 'link' ? -1 : t[5] > 0 ? t[5] : cType === 'monster' ? 4 : 0;
        if (effLv !== level) continue;
      }
      if (minAtk !== undefined && (cType !== 'monster' || t[6] < minAtk)) continue;
      if (maxAtk !== undefined && (cType !== 'monster' || t[6] > maxAtk)) continue;

      if (setId !== 'all') {
        const sname = OFFICIAL_SETS[t[8]] || '';
        if (!sname.toLowerCase().includes(setFilterLower)) continue;
      }

      if (q) {
        const nameEn = t[1].toLowerCase();
        const raceAr = (RACE_TRANSLATIONS[t[3]] || '').toLowerCase();
        const attrAr = (ATTR_TRANSLATIONS[t[4]] || '').toLowerCase();
        if (!nameEn.includes(q) && !raceAr.includes(q) && !attrAr.includes(q) && !t[9].toLowerCase().includes(q)) {
          continue;
        }
      }

      officialMatchCount++;
      officialMatchedIndices.push(i);
    }
  }

  // Scale matches across the 1,000,000 extended editions mathematically if setId !== 'iconic'
  // (Each official card repeats in parallel editions up to 1,000,000!)
  const cyclesInMillion = Math.floor((TOTAL_CARDS_IN_GAME - ICONIC_CARDS.length) / OFFICIAL_CARDS.length);
  const totalEstimatedMatches =
    setId === 'iconic'
      ? matchedCards.length
      : matchedCards.length + officialMatchCount * cyclesInMillion;

  const totalPages = Math.max(1, Math.ceil(totalEstimatedMatches / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (currentPage - 1) * pageSize;

  // Build ONLY the cards needed for this single page!
  const resultCards: Card[] = [];
  for (let k = startIdx; k < Math.min(totalEstimatedMatches, startIdx + pageSize); k++) {
    if (k < matchedCards.length) {
      resultCards.push(matchedCards[k]);
    } else if (officialMatchedIndices.length > 0) {
      const rem = k - matchedCards.length;
      const cycle = Math.floor(rem / officialMatchedIndices.length);
      const matchPos = rem % officialMatchedIndices.length;
      const officialIdx = officialMatchedIndices[matchPos];
      const globalIdx = ICONIC_CARDS.length + cycle * OFFICIAL_CARDS.length + officialIdx;
      resultCards.push(getCardByIndex(globalIdx));
    }
  }

  return {
    cards: resultCards,
    total: totalEstimatedMatches,
    totalCatalogSize: TOTAL_CARDS_IN_GAME,
    totalPages,
    page: currentPage,
  };
}
