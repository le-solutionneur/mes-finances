import { useEffect, useRef, useState } from 'react';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Rolls a number to its new value (from 0 on first display). Off when the device asks for less motion.
export function useCountUp(target: number, duration = 700): number {
  const [shown, setShown] = useState(() => (reducedMotion() ? target : 0));
  const current = useRef(shown);
  useEffect(() => {
    const from = current.current;
    if (reducedMotion() || from === target) { current.current = target; setShown(target); return; }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const v = Math.round(from + (target - from) * (1 - (1 - k) ** 3));
      current.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return shown;
}
