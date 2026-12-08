/**
 * Strict, metadata-driven validators for advanced Extra Deck / Ritual summons.
 * These validators deliberately reject cards whose material requirements are
 * not represented as structured metadata; they never guess requirements from
 * display text. They are a validation layer, not yet the state-mutating duel flow.
 */
export type AdvancedSummonKind = 'fusion' | 'synchro' | 'xyz' | 'pendulum' | 'link' | 'ritual';

export interface SummonCard {
  id: string;
  name: string;
  kind: 'monster' | 'spell' | 'trap';
  subtype?: string;
  level?: number;
  rank?: number;
  linkRating?: number;
  isTuner?: boolean;
  isPendulum?: boolean;
  pendulumScale?: number;
  materialTags?: string[];
  summonRequirement?: {
    kind: AdvancedSummonKind;
    minMaterials?: number;
    maxMaterials?: number;
    requiredNames?: string[];
    requiredTags?: string[];
    requiredTuner?: boolean;
    exactLevelTotal?: number;
    allowedLevel?: number;
    allowedRank?: number;
    minLevel?: number;
    maxLevel?: number;
    linkRating?: number;
    ritualLevelRule?: 'equal' | 'at-least' | 'exact';
  };
}

export interface MaterialSelection {
  card: SummonCard;
  source: 'hand' | 'field' | 'graveyard' | 'banished' | 'extra';
  faceUp?: boolean;
  canBeMaterial?: boolean;
}

export interface SummonValidation {
  ok: boolean;
  reason?: string;
  materialCount?: number;
  levelTotal?: number;
  linkTotal?: number;
}

const fail = (reason: string): SummonValidation => ({ ok: false, reason });
const isMonster = (m: MaterialSelection) => m.card.kind === 'monster' && m.canBeMaterial !== false;
const unique = (materials: MaterialSelection[]) => new Set(materials.map(m => `${m.source}:${m.card.id}`)).size === materials.length;

function checkBase(target: SummonCard, kind: AdvancedSummonKind, materials: MaterialSelection[]): SummonValidation | null {
  if (target.kind !== 'monster') return fail('الهدف ليس وحشًا.');
  if (!target.summonRequirement || target.summonRequirement.kind !== kind) return fail('بيانات شروط الاستدعاء المنظمة غير متوفرة؛ لن يتم تخمين المواد من نص البطاقة.');
  if (!materials.length || !unique(materials)) return fail('اختر مواد مختلفة وصالحة.');
  if (materials.some(m => !isMonster(m))) return fail('كل المواد يجب أن تكون وحوشًا مسموحًا باستخدامها.');
  const req = target.summonRequirement;
  if (req.minMaterials !== undefined && materials.length < req.minMaterials) return fail(`عدد المواد أقل من الحد الأدنى (${req.minMaterials}).`);
  if (req.maxMaterials !== undefined && materials.length > req.maxMaterials) return fail(`عدد المواد أكبر من الحد الأقصى (${req.maxMaterials}).`);
  if (req.requiredNames?.some(name => !materials.some(m => m.card.name === name))) return fail('المواد لا تتضمن كل الأسماء المطلوبة.');
  if (req.requiredTags?.some(tag => !materials.some(m => m.card.materialTags?.includes(tag)))) return fail('المواد لا تحقق كل صفات المواد المطلوبة.');
  return null;
}

export function validateFusionSummon(target: SummonCard, materials: MaterialSelection[]): SummonValidation {
  const base = checkBase(target, 'fusion', materials); if (base) return base;
  if (materials.some(m => m.source === 'graveyard' || m.source === 'banished' || m.source === 'extra')) return fail('المادة المختارة من منطقة غير مسموح بها في هذا مسار التحقق؛ يجب تعريف تأثير/وسيلة الاستدعاء التي تسمح بها.');
  return { ok: true, materialCount: materials.length };
}

export function validateSynchroSummon(target: SummonCard, materials: MaterialSelection[]): SummonValidation {
  const base = checkBase(target, 'synchro', materials); if (base) return base;
  const req = target.summonRequirement!;
  if (req.requiredTuner !== false && !materials.some(m => m.card.isTuner)) return fail('يجب تضمين Tuner ضمن المواد.');
  if (materials.some(m => !Number.isInteger(m.card.level) || (m.card.level ?? 0) <= 0)) return fail('كل مادة Synchro يجب أن تمتلك Level صالحًا.');
  const total = materials.reduce((n, m) => n + (m.card.level ?? 0), 0);
  const needed = req.exactLevelTotal ?? target.level;
  if (!needed || total !== needed) return { ...fail(`مجموع المستويات (${total}) لا يساوي المستوى المطلوب (${needed ?? 'غير محدد'}).`), levelTotal: total };
  return { ok: true, materialCount: materials.length, levelTotal: total };
}

export function validateXyzSummon(target: SummonCard, materials: MaterialSelection[]): SummonValidation {
  const base = checkBase(target, 'xyz', materials); if (base) return base;
  const req = target.summonRequirement!;
  const rank = req.allowedRank ?? target.rank;
  if (!rank) return fail('رتبة وحش Xyz غير محددة.');
  if (materials.some(m => !Number.isInteger(m.card.level) || m.card.level !== rank)) return fail(`كل المواد يجب أن تكون Level ${rank} وفق البيانات المحددة.`);
  if (materials.some(m => m.source !== 'field' || m.faceUp === false)) return fail('مواد Xyz يجب أن تكون وحوشًا مكشوفة على الملعب في هذا المسار.');
  return { ok: true, materialCount: materials.length };
}

export function validateLinkSummon(target: SummonCard, materials: MaterialSelection[]): SummonValidation {
  const base = checkBase(target, 'link', materials); if (base) return base;
  const req = target.summonRequirement!;
  const rating = req.linkRating ?? target.linkRating;
  if (!rating || rating < 1) return fail('Link Rating غير محدد.');
  if (materials.some(m => m.source !== 'field' || m.faceUp === false)) return fail('مواد Link يجب أن تكون وحوشًا مكشوفة على الملعب.');
  const total = materials.reduce((n, m) => n + (m.card.subtype === 'link' ? (m.card.linkRating ?? 1) : 1), 0);
  if (total !== rating) return { ...fail(`قيمة المواد المحسوبة (${total}) لا تساوي Link Rating المطلوب (${rating}).`), linkTotal: total };
  return { ok: true, materialCount: materials.length, linkTotal: total };
}

export function validatePendulumSummon(args: {
  scales: [number | null, number | null];
  candidates: MaterialSelection[];
  availableMonsterZones: number;
  extraDeckFaceUpCount?: number;
  availableExtraDeckZones?: number;
}): SummonValidation {
  const [left, right] = args.scales;
  if (left === null || right === null || left === right) return fail('مقياسا Pendulum غير صالحين أو متساويان.');
  if (args.availableMonsterZones < 0 || args.availableExtraDeckZones !== undefined && args.availableExtraDeckZones < 0) return fail('عدد المناطق المتاحة غير صالح.');
  if (!args.candidates.length || args.candidates.some(m => !isMonster(m) || !Number.isInteger(m.card.level))) return fail('اختر وحوشًا ذات Levels صالحة.');
  const low = Math.min(left, right), high = Math.max(left, right);
  if (args.candidates.some(m => (m.card.level ?? 0) <= low || (m.card.level ?? 0) >= high)) return fail('مستوى أحد الوحوش ليس بين مقياسي Pendulum.');
  const fromExtra = args.candidates.filter(m => m.source === 'extra').length;
  if (fromExtra > (args.availableExtraDeckZones ?? 0)) return fail('عدد مناطق الاستدعاء القانونية من Extra Deck غير كافٍ.');
  if (args.candidates.length > args.availableMonsterZones + (args.availableExtraDeckZones ?? 0)) return fail('عدد مناطق الوحوش المتاحة غير كافٍ.');
  return { ok: true, materialCount: args.candidates.length };
}

export function validateRitualSummon(target: SummonCard, materials: MaterialSelection[]): SummonValidation {
  const base = checkBase(target, 'ritual', materials); if (base) return base;
  if (materials.some(m => !Number.isInteger(m.card.level) || (m.card.level ?? 0) <= 0)) return fail('كل قرابين Ritual يجب أن تمتلك Level صالحًا.');
  const total = materials.reduce((n, m) => n + (m.card.level ?? 0), 0);
  const required = target.level;
  if (!required) return fail('Level وحش Ritual غير محدد.');
  const rule = target.summonRequirement!.ritualLevelRule ?? 'at-least';
  const valid = rule === 'equal' || rule === 'exact' ? total === required : total >= required;
  if (!valid) return { ...fail(`مجموع مستويات القرابين (${total}) لا يحقق شرط المستوى (${required}).`), levelTotal: total };
  return { ok: true, materialCount: materials.length, levelTotal: total };
}
