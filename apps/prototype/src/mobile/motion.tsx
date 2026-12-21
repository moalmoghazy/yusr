import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';

/**
 * Motion helpers for the app's dynamic design (2026-12-21): the screen's scroll position as a CSS variable
 * (parallax, collapsing headers), the urgent carousel's depth, a progress ring and a counting number. All of
 * it stops under «تقليل الحركة» (prefers-reduced-motion): the CSS reads the same variables without animating.
 */

/** Writes the scroll offset of `ref` to its `--scroll` CSS variable (unitless px), without re-rendering. */
export function useScrollVar(ref: RefObject<HTMLElement | null>, screen: string) {
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const write = () => {
      frame = 0;
      node.style.setProperty('--scroll', String(Math.round(node.scrollTop)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(write);
    };
    write();
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      node.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref, screen]);
}

/**
 * Gives each card of a horizontal carousel its distance from the centre (`--d`, -1…1), so the card in focus
 * stands forward and its neighbours tilt and dim, like a deck being leafed through.
 */
export function useCarouselDepth(ref: RefObject<HTMLElement | null>, count: number) {
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = node.getBoundingClientRect();
      const centre = box.left + box.width / 2;
      for (const child of Array.from(node.children) as HTMLElement[]) {
        const rect = child.getBoundingClientRect();
        const d = Math.max(-1, Math.min(1, (rect.left + rect.width / 2 - centre) / rect.width));
        child.style.setProperty('--d', d.toFixed(3));
        child.style.setProperty('--ad', Math.abs(d).toFixed(3));
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    node.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      node.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref, count]);
}

/** A number that counts up from zero when it first appears (and to each new value after). */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(reduced ? value : 0);
  const from = useRef(reduced ? value : 0);
  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const step = (time: number) => {
      const p = Math.min(1, (time - start) / 1100);
      const eased = 1 - Math.pow(1 - p, 4);
      const next = origin + (value - origin) * eased;
      from.current = next;
      setShown(next);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <>{format(Math.round(shown))}</>;
}

/** A ring that fills to `percent` with the brand's turquoise→sand stroke; the fill animates in on mount. */
export function ProgressRing({ percent, size = 92, stroke = 9, children }: { percent: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const id = useRef(`ring-${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <span className="m-ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" className="m-ring-stop-a" />
            <stop offset="100%" className="m-ring-stop-b" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} className="m-ring-track" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="m-ring-fill"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeDasharray={c}
          style={{ '--ring-c': c, '--ring-off': c * (1 - clamped / 100) } as CSSProperties}
        />
      </svg>
      <span className="m-ring-label">{children}</span>
    </span>
  );
}

/** The flowing strokes behind the home header: the logo's own brush sweep, drawn and drifting slowly. */
export function FlowStrokes() {
  return (
    <svg className="m-flow" viewBox="0 0 390 260" preserveAspectRatio="none" aria-hidden>
      <path className="m-flow-a" d="M-20 190 C 60 120, 140 240, 230 170 S 360 90, 420 140" />
      <path className="m-flow-b" d="M-30 120 C 50 60, 150 170, 250 100 S 380 40, 430 70" />
      <path className="m-flow-c" d="M-10 230 C 90 200, 170 260, 260 215 S 370 180, 410 200" />
    </svg>
  );
}
