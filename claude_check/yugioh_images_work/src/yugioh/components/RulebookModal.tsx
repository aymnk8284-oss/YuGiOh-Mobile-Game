import React, { useMemo, useState } from 'react';
import { BookOpen, X, Search, ExternalLink, ShieldCheck, Swords, Layers, Zap, Trophy, Eye } from 'lucide-react';

interface RulebookModalProps {
  onClose: () => void;
}

type RuleSection = { id: string; title: string; keywords: string; body: React.ReactNode };

const sections: RuleSection[] = [
  {
    id: 'start', title: '1. هدف المبارزة وتجهيزها', keywords: '8000 نقاط الحياة الفوز الخسارة exodia deck out البداية',
    body: <>
      <p>المبارزة بين لاعبين. يبدأ كل لاعب بـ <b>8000 LP</b>، ويبدأ كل لاعب بخمس بطاقات في يده بعد خلط مجموعته.</p>
      <ul><li>تفوز إذا وصلت نقاط حياة الخصم إلى 0.</li><li>يخسر اللاعب إذا كان مطلوبًا منه سحب بطاقة من الـ Main Deck ولا توجد بطاقة ليسحبها.</li><li>تفوز بتأثير بطاقة يعلن الفوز، مثل جمع أجزاء Exodia الخمسة المختلفة في اليد.</li><li>إذا انتهت المبارزة بشرطين متزامنين يحددان التعادل، تطبق قواعد التعادل الرسمية.</li><li>يمكن للاعب الاستسلام؛ والاستسلام ليس هو نفسه الوصول إلى 0 LP.</li></ul>
      <p>يُحدد اللاعب الأول قبل البداية. اللاعب الأول لا يسحب في أول Draw Phase ولا يدخل Battle Phase في أول دور له.</p>
    </>,
  },
  {
    id: 'decks', title: '2. بناء المجموعة وقائمة الحظر', keywords: 'main deck extra deck side deck 40 60 15 forbidden limited semi limited نسخ',
    body: <>
      <ul><li><b>Main Deck:</b> من 40 إلى 60 بطاقة.</li><li><b>Extra Deck:</b> من 0 إلى 15 بطاقة.</li><li><b>Side Deck:</b> من 0 إلى 15 بطاقة في مباريات Match، ويُستخدم للتبديل بين المبارزات.</li><li>القاعدة العامة 3 نسخ من البطاقة الواحدة، إلا إذا حدّدت قائمة الصيغة خلاف ذلك.</li></ul>
      <p>تُحسب النسخ في Main وExtra وSide Deck معًا: Forbidden = صفر، Limited = نسخة واحدة، Semi-Limited = نسختان. يجب اختيار قائمة TCG الصحيحة وتاريخ سريانها؛ قوائم OCG أو صيغ اللعب الأخرى ليست بديلًا تلقائيًا.</p>
      <p>قانونية المجموعة لا تعتمد على العدد فقط؛ فقد تفرض بطاقة شروطًا إضافية أو تمنع وجود بطاقة أخرى.</p>
    </>,
  },
  {
    id: 'cards', title: '3. أنواع البطاقات وقراءة البطاقة', keywords: 'monster spell trap normal effect fusion ritual synchro xyz pendulum link quick play counter equip field',
    body: <>
      <p><b>Monster:</b> اقرأ النوع الفرعي والسمة والنوع والمستوى أو الرتبة أو Link Rating وATK/DEF ونص التأثير. وحوش Link لا تملك DEF ولا تدخل وضع الدفاع. وحوش Xyz تستخدم Rank وليس Level.</p>
      <p><b>Spell:</b> Normal وContinuous وEquip وField وQuick-Play وRitual. لكل نوع توقيت ومكان تفعيل خاص؛ وQuick-Play Spell يمكن تفعيلها من اليد في دورك، أما إذا وُضعت Set فلا تُفعّل في نفس الدور.</p>
      <p><b>Trap:</b> Normal وContinuous وCounter. تُوضع عادةً Set أولًا، ولا يمكن تفعيلها في نفس الدور الذي وُضعت فيه. Counter Trap لها Spell Speed 3.</p>
      <p>نص البطاقة وشروطها وقيودها جزء من القواعد. لا تفترض أن بطاقتين متشابهتين في النوع لهما التأثير نفسه.</p>
    </>,
  },
  {
    id: 'field', title: '4. مناطق اللعب والحلبة الحديثة', keywords: 'monster zones spell trap field graveyard banished extra monster pendulum link arrows',
    body: <>
      <ul><li>لكل لاعب 5 Main Monster Zones و5 Spell & Trap Zones ومنطقة Field Zone.</li><li>هناك منطقتان مشتركتان Extra Monster Zones.</li><li>توجد Main Deck وExtra Deck وGraveyard وBanished Zone لكل لاعب.</li><li>منطقتا Pendulum هما منطقتا Spell & Trap الخارجيتان عند استخدامهما كمقاييس.</li></ul>
      <p>وفق تحديث قواعد 2020 (المعروف شائعًا باسم Master Rule 5)، يمكن استدعاء Fusion وSynchro وXyz من Extra Deck إلى Main Monster Zone فارغة؛ أما Link Monsters وPendulum Monsters المستدعاة من Extra Deck فتخضع لقواعد Extra Monster Zones ومناطق Main التي تشير إليها Link Arrows.</p>
      <p>لا يمكن وضع بطاقتين في منطقة واحدة. انتقال البطاقة أو مغادرتها يجب أن يحدّث المنطقة والمواد والعدادات والحالات المرتبطة بها.</p>
    </>,
  },
  {
    id: 'turn', title: '5. مراحل الدور الست', keywords: 'draw standby main phase 1 battle main phase 2 end phase',
    body: <>
      <ol><li><b>Draw Phase:</b> اسحب بطاقة واحدة في بداية دورك، عدا اللاعب الأول في أول دور. يمكن تفعيل التأثيرات القانونية المناسبة.</li><li><b>Standby Phase:</b> نفّذ تأثيرات وتكاليف البطاقات التي تنص على هذه المرحلة.</li><li><b>Main Phase 1:</b> Normal Summon/Set، Special Summon، تفعيل أو Set السحر والفخاخ، تغيير أوضاع الوحوش، وتنفيذ الإجراءات القانونية.</li><li><b>Battle Phase:</b> Start Step ثم Battle Step وDamage Step المتكررتان ثم End Step. ليست إلزامية، ولا تدخلها في أول دور للاعب الأول.</li><li><b>Main Phase 2:</b> إجراءات Main Phase مع مراعاة ما استُخدم أو قُيّد خلال الدور.</li><li><b>End Phase:</b> نفّذ تأثيرات نهاية الدور والتكاليف والقيود، ثم طبّق حد اليد إذا لم يغيّره تأثير.</li></ol>
      <p>لا يلزم دخول Battle Phase. لا يجوز تخطي توقيت استجابة أو تأثير إجباري لمجرد الضغط على زر الانتقال.</p>
    </>,
  },
  {
    id: 'summons', title: '6. الاستدعاء وأنواعه', keywords: 'normal summon tribute set flip special fusion synchro xyz pendulum link ritual',
    body: <>
      <ul><li><b>Normal Summon:</b> عادةً مرة واحدة في الدور، لوحش من اليد مكشوف في وضع الهجوم. Level 5–6 يحتاج Tribute واحدًا، وLevel 7 أو أعلى يحتاج Tribute اثنين، إلا إذا غيّر نص بطاقة القاعدة.</li><li><b>Normal Set:</b> وضع وحش من اليد مقلوبًا في وضع الدفاع، ويستهلك Normal Summon/Set للدور ويحتاج القرابين نفسها حسب المستوى.</li><li><b>Tribute Summon:</b> Normal Summon يتطلب تقديم القرابين المطلوبة؛ لا تخلط Tribute مع Destroy.</li><li><b>Flip Summon:</b> قلب وحش Set إلى مكشوف في Main Phase وفق القيود؛ لا يستهلك Normal Summon.</li><li><b>Special Summon:</b> لا يستهلك Normal Summon عادةً، لكن يجب استيفاء شروط البطاقة وقيود الاستدعاء والمنطقة.</li><li><b>Fusion:</b> استخدام المواد والوسيلة التي تطلبها البطاقة/التأثير.</li><li><b>Synchro:</b> استخدام Tuner ومواد أخرى بحيث يساوي مجموع Levels المطلوب تمامًا، مع مراعاة شروط المواد.</li><li><b>Xyz:</b> استخدام مواد بالمستويات المطلوبة ووضعها تحت الوحش كـ Xyz Materials؛ ليست في المقبرة.</li><li><b>Pendulum:</b> استدعاء وحوش بمستويات تقع بين المقياسين، مع مراعاة عدد المناطق ومصدر الوحش وقواعد Extra Deck.</li><li><b>Link:</b> استخدام المواد وشروطها، واحتساب Link Rating وفق قواعد Link؛ لا DEF ولا وضع دفاع.</li><li><b>Ritual:</b> استخدام Ritual Spell أو وسيلة قانونية أخرى مع الوحش والمواد المطلوبة.</li></ul>
      <p>الاستدعاء الذي يبدأ سلسلة يختلف عن الاستدعاء الذي لا يبدأ سلسلة؛ وهذا الفرق مهم عند محاولة إبطال الاستدعاء أو الاستجابة له.</p>
    </>,
  },
  {
    id: 'positions', title: '7. أوضاع الوحوش وتغيير الوضع', keywords: 'attack defense face up face down position change',
    body: <>
      <p>الأوضاع الأساسية: Face-up Attack وFace-up Defense وFace-down Defense. لا يوجد Face-down Attack في القواعد الأساسية.</p>
      <ul><li>Normal Summon يكون عادةً Face-up Attack؛ وNormal Set يكون Face-down Defense.</li><li>لا تغيّر وضع وحش في الدور الذي استُدعي أو وُضع فيه، إلا إذا سمح تأثير بذلك.</li><li>لا تغيّر وضع وحش يدويًا إذا هاجم في هذا الدور، أو إذا غيّر وضعه بالفعل في هذا الدور، مع مراعاة نصوص البطاقات.</li><li>Flip Summon له شروطه وتوقيته، وليس مجرد تغيير وضع يدوي.</li></ul>
    </>,
  },
  {
    id: 'battle', title: '8. القتال وDamage Step', keywords: 'battle phase attack damage step atk def piercing destroy damage calculation',
    body: <>
      <p>في Battle Step اختر وحشًا مكشوفًا في وضع الهجوم لم يهاجم بعد، ثم اختر هدفًا قانونيًا أو هجومًا مباشرًا إذا لم يكن لدى الخصم وحوش، مع مراعاة التأثيرات.</p>
      <ul><li><b>ATK مقابل ATK:</b> الأعلى يدمّر الأقل، ومالك الوحش الأقل يخسر فرق ATK عادةً. عند التعادل يُدمّر الوحشان عادةً ولا يوجد ضرر معركة.</li><li><b>ATK مقابل DEF:</b> إذا كان ATK أعلى يُدمّر المدافع عادةً دون ضرر. إذا كان ATK أقل، يخسر المهاجم الفرق عادةً ولا يُدمّر وحشه. عند التعادل لا يحدث ضرر ولا تدمير عادةً.</li><li><b>Direct Attack:</b> ضرره يساوي ATK عادةً، ما لم يغيّر تأثير ذلك.</li><li><b>Piercing:</b> قد يسمح بإحداث ضرر معركة عند مهاجمة وحش في وضع الدفاع.</li></ul>
      <p>Damage Step لها توقيتات فرعية: بداية Damage Step، قبل حساب الضرر، حساب الضرر، بعد حساب الضرر، ونهاية Damage Step. تُكشف الوحوش المقلوبة المستهدفة في التوقيت الصحيح. بعض التأثيرات فقط يمكن تفعيلها في هذه المرحلة؛ لا تختزلها إلى نافذة استجابة عامة.</p>
    </>,
  },
  {
    id: 'chain', title: '9. Chain وSpell Speed والتوقيت', keywords: 'chain link speed 1 2 3 quick effect trigger cost target negate resolution segoc',
    body: <>
      <p>عند تفعيل بطاقة أو تأثير، يُنشأ Chain Link بعد استيفاء شروط التفعيل ودفع التكلفة واختيار الأهداف المطلوبة. يمكن للاعب الآخر الاستجابة إذا كان يملك تأثيرًا قانونيًا مناسبًا.</p>
      <ul><li><b>Spell Speed 1:</b> معظم تأثيرات Ignition وTrigger والبطاقات العادية؛ لا تُستخدم عادةً للرد على Chain قائم.</li><li><b>Spell Speed 2:</b> Quick Effects وQuick-Play Spells وNormal/Continuous/Equip Traps وغيرها من التأثيرات السريعة.</li><li><b>Spell Speed 3:</b> Counter Traps؛ يمكنها الرد على Spell Speed 1 أو 2 أو 3.</li></ul>
      <p>بعد انتهاء بناء السلسلة، تُحل الروابط بالعكس: آخر رابط أولًا. دفع التكلفة لا يعني نجاح التأثير، والتكلفة المدفوعة لا تُسترد لمجرد إبطال التأثير. إبطال التفعيل يختلف عن إبطال التأثير. وقد يصبح الهدف غير صالح قبل الحل.</p>
      <p>تأثيرات Trigger المتزامنة تتطلب ترتيب SEGOC، كما أن بعض التأثيرات تفقد توقيت التفعيل وفق نصها وقواعد التوقيت. لا يجوز للمحرك فتح الاستجابة أو إغلاق السلسلة عشوائيًا.</p>
    </>,
  },
  {
    id: 'zones', title: '10. انتقال البطاقات والمناطق المخفية', keywords: 'hand deck graveyard banish discard destroy send tribute owner controller hidden information',
    body: <>
      <p>يجب التمييز بين Destroy وSend to GY وDiscard وTribute وBanish؛ فكل عملية لها معنى وقواعد مختلفة. كما يجب حفظ مالك البطاقة ومتحكمها وموقعها وحالتها والمواد والعدادات والتأثيرات المؤقتة.</p>
      <p>اليد والبطاقات المقلوبة ومحتويات Deck معلومات مخفية. لا تكشفها للخصم أو في سجل المبارزة إلا إذا سمحت قاعدة أو بطاقة بذلك. البطاقات المكشوفة ونقاط الحياة والمعلومات العامة تكون متاحة للطرفين.</p>
      <p>إذا غادرت بطاقة منطقة ثم عادت، لا تفترض استمرار كل الحالات أو التأثيرات السابقة؛ طبّق قواعد انتقال المناطق ونص البطاقة.</p>
    </>,
  },
  {
    id: 'end', title: '11. نهاية الدور والمبارزة', keywords: 'end phase hand limit six surrender win loss draw',
    body: <>
      <p>في End Phase تُحل تأثيرات هذه المرحلة وتُدفع التكاليف المطلوبة. الحد المعتاد لليد هو 6 بطاقات في نهاية الدور؛ إذا زادت، يختار اللاعب ويرسل العدد الزائد إلى المقبرة، ما لم يغيّر تأثير هذا الحد.</p>
      <p>يجب تقييم الفوز والخسارة بعد العمليات التي قد تغيّر LP أو تسحب من Deck أو تحقق شرط فوز خاص. لا تمنح الفوز لمجرد خلو ملعب الخصم من الوحوش. يجب دعم الاستسلام والتعادل وحالات انتهاء المبارزة وفق القواعد.</p>
    </>,
  },
  {
    id: 'engine', title: '12. كيف يجب أن يتصرف محرك اللعبة', keywords: 'validator engine state event log rules tests official card text',
    body: <>
      <p>كل حركة تمر على Rule Validator قبل التنفيذ. المحرك هو المرجع النهائي لحالة اللعب؛ الواجهة تعرض الحالة ولا تنشئ نتيجة قانونية بنفسها.</p>
      <ul><li>Game State موحّدة لكل لاعب ولكل بطاقة.</li><li>Turn/Phase Manager يمنع الانتقال غير القانوني ويمنح فرص الاستجابة.</li><li>Summon Validator يتحقق من المواد والمستويات والرتب والأسهم والمناطق.</li><li>Chain Manager يدير الأولوية والسرعات والتكاليف والأهداف والحل.</li><li>Battle Engine يدير خطوات Damage Step وحساب الضرر.</li><li>Deck Validator يطبق قائمة الصيغة الصحيحة.</li><li>Event Log يسجل الأفعال العامة دون تسريب اليد أو معلومات Deck السرية.</li></ul>
      <p><b>مهم:</b> القواعد العامة لا تكفي لتنفيذ آلاف تأثيرات البطاقات. كل بطاقة مدعومة تحتاج تعريف تأثير واختبارات تفاعل، وأي بطاقة غير مدعومة يجب إظهار ذلك بدل اختراع نتيجة.</p>
    </>,
  },
];

const OFFICIAL_REFS: { label: string; url: string }[] = [
  { label: 'كتاب القواعد الرسمي', url: 'https://www.yugioh-card.com/en/rulebook/' },
  { label: 'Fast Effect Timing', url: 'https://www.yugioh-card.com/eu/play/fast-effect-timing/' },
  { label: 'Damage Step', url: 'https://www.yugioh-card.com/eu/play/damage-step-rules/' },
  { label: 'Forbidden & Limited List', url: 'https://www.yugioh-card.com/eu/play/forbidden-and-limited-list/' },
];

/**
 * This app is designed to run with NO internet permission (offline Android APK),
 * so a plain <a target="_blank"> to a remote site is a dead control there.
 * We show the real URL as selectable text and only make it clickable when the
 * document actually has network access.
 */
const OfficialReferences: React.FC = () => {
  const [online, setOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? false : navigator.onLine !== false,
  );

  React.useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {OFFICIAL_REFS.map(ref =>
        online ? (
          <a
            key={ref.url}
            className="inline-flex items-center gap-1 text-cyan-300 underline"
            href={ref.url}
            target="_blank"
            rel="noreferrer"
          >
            {ref.label} <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span
            key={ref.url}
            title="التطبيق يعمل بدون إنترنت — افتح الرابط يدويًا من جهاز متصل"
            className="inline-flex items-center gap-1 text-stone-500"
          >
            {ref.label}
            <span className="rounded bg-stone-800 px-1 py-0.5 text-[9px] font-bold text-stone-400">
              يحتاج اتصال
            </span>
            <code className="select-all text-[9px] text-stone-600" dir="ltr">
              {ref.url.replace('https://', '')}
            </code>
          </span>
        ),
      )}
    </div>
  );
};

export const RulebookModal: React.FC<RulebookModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string>('start');
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return sections;
    return sections.filter(s => `${s.title} ${s.keywords}`.toLocaleLowerCase().includes(q));
  }, [query]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4" dir="rtl" role="dialog" aria-modal="true" aria-label="دليل وقوانين المبارزة">
      <div className="relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden chamfer border border-amber-500/60 bg-gradient-to-b from-[#1c1236] to-[#090611] text-amber-50 shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-amber-500/20 p-4 sm:p-5">
          <div className="flex items-center gap-3"><BookOpen className="h-7 w-7 text-amber-300"/><div><h2 className="text-lg font-black text-amber-200 sm:text-xl">دليل المبارزة الكامل</h2><p className="text-[11px] text-stone-400">Yu-Gi-Oh! TCG الحديثة — Master Rule 5</p></div></div>
          <button onClick={onClose} aria-label="إغلاق" className="rounded-lg border border-white/10 bg-black/40 p-2 text-stone-300 hover:border-amber-400"><X className="h-5 w-5"/></button>
        </header>
        <div className="shrink-0 border-b border-white/10 p-3"><label className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/35 px-3"><Search className="h-4 w-4 text-amber-300"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث عن قاعدة: استدعاء، سلسلة، قتال..." className="w-full bg-transparent py-2 text-sm text-white outline-none placeholder:text-stone-500"/></label><div className="mt-2 flex flex-wrap gap-2 text-[10px] text-stone-400"><span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3"/> القواعد العامة</span><span className="flex items-center gap-1"><Swords className="h-3 w-3"/> القتال</span><span className="flex items-center gap-1"><Zap className="h-3 w-3"/> التوقيت والسلاسل</span><span className="flex items-center gap-1"><Layers className="h-3 w-3"/> المناطق والاستدعاء</span><span className="flex items-center gap-1"><Eye className="h-3 w-3"/> المعلومات المخفية</span><span className="flex items-center gap-1"><Trophy className="h-3 w-3"/> الفوز</span></div></div>
        <main className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 sm:p-4 custom-scrollbar">
          {filtered.length === 0 ? <p className="p-6 text-center text-sm text-stone-400">لا توجد نتيجة مطابقة. جرّب كلمة أخرى.</p> : filtered.map(section => {
            const isOpen = expanded === section.id || query.trim().length > 0;
            return <section key={section.id} className="overflow-hidden rounded-xl border border-amber-500/20 bg-black/30">
              <button onClick={() => setExpanded(isOpen && !query.trim() ? '' : section.id)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right hover:bg-amber-400/5"><span className="font-black text-amber-200">{section.title}</span><span className="text-lg text-amber-400">{isOpen ? '−' : '+'}</span></button>
              {isOpen && <div className="space-y-3 border-t border-white/10 px-4 py-4 text-[13px] leading-7 text-stone-200 sm:text-sm">{section.body}</div>}
            </section>;
          })}
        </main>
        <footer className="shrink-0 border-t border-white/10 p-3 text-[10px] leading-5 text-stone-400">
          <p className="mb-1 font-bold text-amber-300">مراجع رسمية للرجوع إليها:</p>
          <OfficialReferences />
          <p className="mt-1">هذه موسوعة تعليمية داخل اللعبة. نص البطاقة والقواعد الرسمية الخاصة بها قد يضيفان استثناءات لا يمكن تلخيصها في دليل عام.</p>
        </footer>
      </div>
    </div>
  );
};
