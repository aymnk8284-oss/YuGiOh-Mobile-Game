import { useEffect, useRef, useState } from 'react';

// العرض التصميمي للحلبة بالبكسل: تُقاس عليه كل المناطق، ثم تُصغَّر بصرياً
// لتناسب أي شاشة بدون قص أو تداخل (مع الحفاظ على التناسب الكامل)
export const ARENA_DESIGN_WIDTH = 580;

interface FitScale {
  outerRef: React.RefObject<HTMLDivElement | null>;
  innerRef: React.RefObject<HTMLDivElement | null>;
  scale: number;
  height: number | undefined;
  innerWidth: number | string;
}

export function useFitScale(designWidth: number = ARENA_DESIGN_WIDTH): FitScale {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>(undefined);
  const [innerWidth, setInnerWidth] = useState<number | string>('100%');

  useEffect(() => {
    const measure = () => {
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!outer || !inner) return;
      const avail = outer.clientWidth;
      if (avail <= 0) return;
      if (avail >= designWidth) {
        setScale(prev => (prev === 1 ? prev : 1));
        setInnerWidth(prev => (prev === '100%' ? prev : '100%'));
        setHeight(prev => (prev === undefined ? prev : undefined));
      } else {
        const s = avail / designWidth;
        setScale(s);
        setInnerWidth(designWidth);
        setHeight(inner.offsetHeight * s);
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    if (outerRef.current) ro.observe(outerRef.current);
    if (innerRef.current) ro.observe(innerRef.current);
    window.addEventListener('orientationchange', measure);
    window.addEventListener('resize', measure);
    // إعادة القياس بعد تحميل الخطوط (قد يتغير ارتفاع المحتوى)
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => measure()).catch(() => {});
    }
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', measure);
      window.removeEventListener('resize', measure);
    };
  }, [designWidth]);

  return { outerRef, innerRef, scale, height, innerWidth };
}
