import { cn } from '@yusr/ui';
import type { ReactNode } from 'react';

/**
 * The design language shared with the app since 2026-12-21: a turquoise field with drifting light (turquoise,
 * sand and deep teal) and the logo's flowing strokes drawn across it. Pure CSS (globals.css, `.aurora-*`,
 * `.flow-*`); still under reduced motion.
 */
export function AuroraBackdrop({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('aurora', className)}>
      <span className="aurora-lights">
        <i />
        <i />
        <i />
      </span>
      <svg className="flow" viewBox="0 0 1200 400" preserveAspectRatio="none" focusable="false">
        <path className="flow-a" d="M-40 300 C 180 190, 420 380, 660 270 S 1040 150, 1260 220" />
        <path className="flow-b" d="M-60 190 C 160 100, 440 270, 700 160 S 1080 60, 1260 110" />
        <path className="flow-c" d="M-30 360 C 260 320, 500 400, 760 340 S 1080 290, 1250 320" />
      </svg>
    </span>
  );
}

/** The top of an inner page: its title and lead on the living turquoise field, the rest of the page below. */
export function PageHero({ title, body, children, className }: { title: ReactNode; body?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={cn('aurora-hero mx-2 mt-3 sm:mx-4', className)}>
      <AuroraBackdrop />
      <div className="container-page relative flex flex-col gap-3 pb-14 pt-10 md:pb-16 md:pt-14">
        <h1 className="aurora-rise max-w-4xl font-display text-3xl font-bold leading-[1.35] md:text-[2.6rem]">{title}</h1>
        {body && <div className="aurora-rise aurora-rise-2 max-w-3xl text-[1.05rem] leading-[1.9] text-white/85">{body}</div>}
        {children}
      </div>
    </section>
  );
}
