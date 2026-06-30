import { useEffect, useRef } from 'react';
import { useGameStore } from '../game/context';
const WELCOME =
  'Welcome to Microopolis! You are the Mayor. Lay roads, zone land (R/C/I), and power it with a coal plant … Zones only grow with road access AND electricity …';
export function Ticker() {
  const store = useGameStore();
  const textRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = textRef.current;
    const wrap = wrapRef.current;
    if (!el || !wrap) return;
    el.textContent = WELCOME;
    let x = wrap.offsetWidth;
    let raf = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = () => {
      x -= 1.2;
      if (x < -el.offsetWidth) { x = wrap.offsetWidth; el.textContent = store.news.next(); }
      el.style.transform = `translateX(${x}px)`;
      raf = requestAnimationFrame(step);
    };
    if (reduced) {
      const id = setInterval(() => { el.textContent = store.news.next(); }, 8000);
      return () => clearInterval(id);
    }
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [store]);
  return (
    <div id="tickerbar" className="bevel">
      <div id="tickerlabel">CITY NEWS</div>
      <div id="tickerwrap" ref={wrapRef}><div id="ticker" ref={textRef} /></div>
    </div>
  );
}
