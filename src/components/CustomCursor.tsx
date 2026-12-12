import { useEffect, useRef, useState } from 'react';

export default function CustomCursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [hoveringInteractive, setHoveringInteractive] = useState(false);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);
    document.body.classList.add('custom-cursor-active');

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let curX = targetX;
    let curY = targetY;
    let ringX = targetX;
    let ringY = targetY;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      const el = e.target as HTMLElement | null;
      const isClickable = Boolean(
        el?.closest('button, a, [role="button"], input, select'),
      );
      setHoveringInteractive(isClickable);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);

    const loop = () => {
      curX += (targetX - curX) * 0.45;
      curY += (targetY - curY) * 0.45;
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${curX}px, ${curY}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
      aria-hidden="true"
    >
      <div
        ref={ringRef}
        className="fixed top-0 left-0 rounded-full transition-[width,height,border-color,background-color] duration-200"
        style={{
          width: hoveringInteractive ? 42 : pressed ? 24 : 32,
          height: hoveringInteractive ? 42 : pressed ? 24 : 32,
          border: '1.5px solid rgba(226, 126, 166, 0.55)',
          background: hoveringInteractive
            ? 'radial-gradient(circle, rgba(248,200,220,0.28) 0%, rgba(220,198,245,0.08) 70%)'
            : 'radial-gradient(circle, rgba(255,249,245,0.18) 0%, transparent 70%)',
          boxShadow: '0 0 18px rgba(244, 166, 193, 0.32)',
        }}
      />
      <div
        ref={dotRef}
        className="fixed top-0 left-0 rounded-full transition-transform duration-100"
        style={{
          width: pressed ? 6 : 8,
          height: pressed ? 6 : 8,
          background: 'linear-gradient(135deg, #F4A6C1, #DCC6F5)',
          boxShadow: '0 0 10px rgba(244, 166, 193, 0.85)',
        }}
      />
    </div>
  );
}
