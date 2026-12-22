import React, { useEffect, useRef, useState } from 'react';

/**
 * ArenaBackdrop — "The Verdant Sanctum" 3D parallax duel arena.
 *
 * Two pre-rendered 4K layers composited with CSS perspective:
 *   forest.*.webp  = the stone courtyard + forest background (opaque)
 *   stones.*.webp  = the octagonal duel tiles, with alpha (floats above)
 *
 * Tilting is deliberately NON-INTRUSIVE: a gesture only steers the arena when
 * it begins on empty floor (data-arena-bg). Touches that start on a card,
 * button, or any UI element are ignored completely, so gameplay is never
 * blocked. (The source prototype used setPointerCapture on its root, which
 * would have swallowed every tap in the duel — that behaviour is not copied.)
 */

export type ArenaQuality = 'hd' | 'uhd';

interface ArenaBackdropProps {
  /** 'hd' = 1920×1080 layers (~650KB), 'uhd' = 3840×2160 layers (~3.5MB). */
  quality?: ArenaQuality;
  /** Master switch — turns the whole backdrop off (perf / low-end devices). */
  enabled?: boolean;
  className?: string;
}

const LAYER_BASE = './arena';
const MAX_TILT_DEG = 11;
/** Ignore the first few px so a tap never reads as a drag. */
const DRAG_SLOP_PX = 7;

const prefersReducedMotion = (): boolean => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

export const ArenaBackdrop: React.FC<ArenaBackdropProps> = ({
  quality = 'hd',
  enabled = true,
  className = '',
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const root = rootRef.current;
    if (!root) return;
    if (prefersReducedMotion()) {
      setReady(true);
      return;
    }

    let raf = 0;
    let pointerY = 0;
    let pointerX = 0;
    let dragging = false;
    let dragStart: { x: number; y: number; id: number } | null = null;
    let moved = false;

    const apply = () => {
      raf = 0;
      if (!root) return;
      // Normalise to -1..1 using the viewport, then scale to MAX_TILT_DEG.
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = Math.max(-1, Math.min(1, (pointerX / vw) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (pointerY / vh) * 2 - 1));
      root.style.setProperty('--arena-ry', `${(nx * MAX_TILT_DEG).toFixed(2)}deg`);
      root.style.setProperty('--arena-rx', `${(-ny * MAX_TILT_DEG).toFixed(2)}deg`);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    /** True when the gesture started on real UI (cards, buttons, panels). */
    const startsOnUi = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el || typeof el.closest !== 'function') return false;
      if (el.hasAttribute?.('data-arena-bg')) return false;
      return !el.closest('[data-arena-bg]');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) {
        // Mouse hover steers the arena gently — no button required.
        if (e.pointerType === 'touch') return;
        pointerX = e.clientX;
        pointerY = e.clientY;
        schedule();
        return;
      }
      if (dragStart && e.pointerId !== dragStart.id) return;
      if (dragStart) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (!moved && Math.hypot(dx, dy) < DRAG_SLOP_PX) return;
        moved = true;
      }
      pointerX = e.clientX;
      pointerY = e.clientY;
      schedule();
      root.classList.add('arena-tilting');
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      if (startsOnUi(e.target)) return; // never hijack a card/button press
      dragging = true;
      moved = false;
      dragStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
      pointerX = e.clientX;
      pointerY = e.clientY;
      schedule();
    };

    const endDrag = () => {
      dragging = false;
      dragStart = null;
      moved = false;
      root.classList.remove('arena-tilting');
    };

    root.addEventListener('pointermove', onPointerMove, { passive: true });
    root.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });

    // Reveal once the first layer has decoded so there is no flash of void.
    const img = new Image();
    img.onload = () => setReady(true);
    img.onerror = () => setReady(true);
    img.src = `${LAYER_BASE}/forest.${quality}.webp`;
    const alive = setTimeout(() => setReady(true), 1500);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(alive);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [enabled, quality]);

  if (!enabled) return null;

  return (
    <div
      ref={rootRef}
      data-arena-bg
      aria-hidden="true"
      className={`arena-root pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-700 ${
        ready ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    >
      {/* Deep vignette so UI panels always stay readable on top of the art */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_38%,rgba(8,5,4,0)_38%,rgba(6,4,3,0.72)_100%)]" />

      <div className="arena-stage absolute inset-0">
        <img
          className="arena-layer arena-layer-far"
          src={`${LAYER_BASE}/forest.${quality}.webp`}
          alt=""
          draggable={false}
          decoding="async"
        />
        <img
          className="arena-layer arena-layer-near"
          src={`${LAYER_BASE}/stones.${quality}.webp`}
          alt=""
          draggable={false}
          decoding="async"
        />
      </div>

      {/* Floor darkening under the play area keeps card contrast WCAG-friendly */}
      <div className="absolute inset-0 bg-black/25" />

      <style>{`
        .arena-root { perspective: 130vw; }
        .arena-stage { transform-style: preserve-3d; transition: transform .55s ease-out; will-change: transform; }
        .arena-layer { position: absolute; inset: -6%; width: 112%; height: 112%; object-fit: cover; pointer-events: none; user-select: none; -webkit-user-drag: none; transition: transform .55s ease-out; }
        .arena-layer-near { transform: translateZ(14px); }
        .arena-root.arena-tilting .arena-stage { transform: rotateX(var(--arena-rx, 0deg)) rotateY(var(--arena-ry, 0deg)); transition-duration: .12s; }
        .arena-root.arena-tilting .arena-layer-near { transform: translateZ(46px) scale(1.03); transition-duration: .12s; }
        @media (prefers-reduced-motion: reduce) { .arena-stage, .arena-layer { transition: none; transform: none; } }
      `}</style>
    </div>
  );
};

export default ArenaBackdrop;
