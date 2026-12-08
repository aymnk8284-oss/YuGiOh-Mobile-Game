import React, { useEffect, useRef, useState } from 'react';
import { Card, MonsterSlot } from '../types/game';
import { CardView } from './CardView';
import { sound } from '../utils/audio';
import { isBigMonster } from '../utils/bigMonster';
import { getCardImageAsset } from '../utils/cardImages';

export interface AttackFx {
  nonce: number;
  dx: number; // الإزاحة الأفقية نحو الهدف (بكسل التصميم)
  dy: number; // الإزاحة الرأسية نحو الهدف
}

interface StandingMonsterProps {
  slot: MonsterSlot | null;
  attackFx?: AttackFx;
  // كم مللي ثانية ننتظر قبل أن يعود الوحش إلى الكارت (ليكتمل الهجوم أولاً)
  getRetreatDelay: () => number;
}

const EMERGE_MS = 1400;
const RETREAT_MS = 650;
const LUNGE_MS = 1000;

const ATTR_GLOW: Record<string, string> = {
  DARK: '#a855f7',
  LIGHT: '#fde047',
  FIRE: '#ef4444',
  WATER: '#38bdf8',
  WIND: '#2dd4bf',
  EARTH: '#a8a29e',
  DIVINE: '#fbbf24',
};

type Life = 'emerge' | 'stand' | 'retreat';

// يُرسم داخل خانة الوحش (الأب relative). الكارت الصغير يبقى تحته،
// والوحش (صورة مقصوصة من الكارت) يقف فوقه بحجم ضعف الخانة تقريباً.
export const StandingMonster: React.FC<StandingMonsterProps> = ({ slot, attackFx, getRetreatDelay }) => {
  const visibleBig = !!slot && isBigMonster(slot.card) && slot.position !== 'face-down-def';
  const key = visibleBig && slot ? `${slot.card.id}#${slot.summonedTurn}` : null;

  const [shown, setShown] = useState<{ card: Card; key: string } | null>(() =>
    visibleBig && slot && key ? { card: slot.card, key } : null
  );
  const [life, setLife] = useState<Life>('stand');
  const [lunge, setLunge] = useState<AttackFx | null>(null);
  const lastDef = useRef(false);
  if (visibleBig && slot) lastDef.current = slot.position === 'face-up-def';

  // ظهور / اختفاء الوحش القوي
  useEffect(() => {
    const timers: number[] = [];
    if (key && slot) {
      if (shown && shown.key === key) {
        if (life === 'retreat') setLife('stand');
        return;
      }
      setShown({ card: slot.card, key });
      setLife('emerge');
      sound.playBigSummon();
      timers.push(window.setTimeout(() => setLife('stand'), EMERGE_MS));
    } else if (shown) {
      timers.push(
        window.setTimeout(() => {
          setLife('retreat');
          sound.playBigRetreat();
          timers.push(window.setTimeout(() => setShown(null), RETREAT_MS));
        }, getRetreatDelay())
      );
    }
    return () => timers.forEach(t => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // قفزة الهجوم: الوحش نفسه يتحرك نحو الهدف وينط عليه
  useEffect(() => {
    if (!attackFx) return;
    setLunge(attackFx);
    const t1 = window.setTimeout(() => sound.playAttack(), 560);
    const t2 = window.setTimeout(() => setLunge(null), LUNGE_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [attackFx?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!shown) return null;

  const ghost = !slot; // الوحش مات/خرج: الكارت الصغير يبقى مرئياً حتى يدخل الوحش فيه
  const def = lastDef.current;
  const glow = ATTR_GLOW[shown.card.attribute ?? ''] ?? '#fbbf24';
  const width = def ? 170 : 200;
  const mask = 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 58%, transparent 100%)';

  const lifeClass = life === 'emerge' ? 'big-emerge' : life === 'retreat' ? 'big-retreat' : 'big-idle';
  const shadowClass = life === 'emerge' ? 'big-shadow-in' : life === 'retreat' ? 'big-shadow-out' : '';

  return (
    <>
      {ghost && (
        <div className="pointer-events-none absolute inset-0 z-10">
          <CardView
            card={shown.card}
            size="sm"
            position={def ? 'face-up-def' : 'face-up-atk'}
            showHoverEffect={false}
          />
        </div>
      )}

      {/* الكارت ينور ويهتز قبل خروج الوحش */}
      {life === 'emerge' && (
        <>
          <div className="big-flash pointer-events-none absolute left-1/2 top-1/2 z-20 h-24 w-24 rounded-full" />
          <div className="big-charge pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-lg">
            <img src={getCardImageAsset(shown.card.officialId, shown.card.image, 'thumbnail')} alt="" className="h-full w-full object-cover" />
          </div>
        </>
      )}

      <div
        className="pointer-events-none absolute left-1/2 bottom-[28%]"
        style={{ width: `${width}%`, transform: 'translateX(-50%)', zIndex: lunge ? 60 : 30 }}
      >
        <div
          key={lunge ? lunge.nonce : 0}
          className={lunge ? 'big-lunge' : ''}
          style={{ ['--dx']: `${lunge?.dx ?? 0}px`, ['--dy']: `${lunge?.dy ?? 0}px` } as React.CSSProperties}
        >
          {/* ظل على الأرض ليبدو الوحش واقفاً فعلاً */}
          <div
            className={`absolute left-[12%] right-[12%] -bottom-[3%] h-[16%] rounded-[50%] ${shadowClass}`}
            style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.75), rgba(0,0,0,0) 70%)' }}
          />
          <div className={lifeClass} style={{ filter: `drop-shadow(0 0 5px ${glow})` }}>
            <img
              src={getCardImageAsset(shown.card.officialId, shown.card.image, 'thumbnail')}
              alt={shown.card.name}
              draggable={false}
              className="block w-full aspect-square object-cover"
              style={{ WebkitMaskImage: mask, maskImage: mask }}
              onError={e => {
                (e.target as HTMLImageElement).src = './cards/card-back.jpg';
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
};
