import type { Locale } from '@yusr/core';
import { buttonClasses, Icon, textFor } from '@yusr/ui';
import Link from 'next/link';
import { href } from '@/lib/i18n';
import { LiquidGlass } from './liquid-glass';
import { LocaleSwitch } from './locale-switch';
import { NavLink } from './nav-link';
import { WritingLogo } from './writing-logo';

/**
 * Since 2026-12-21 the website introduces Yusr: its partners, who we are, the policies, and the two doors for
 * associations (join, or submit a case as an active partner). Giving, receipts and «عطائي» live in the app,
 * so the header's one button sends people to the app's store links (the footer's «حمّل تطبيق يُسر»).
 * No light/dark switch: the website is light only (2026-12-10).
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const { t } = textFor(locale);
  const links = [
    { href: href(locale), label: t('nav.home'), exact: true },
    { href: href(locale, '/partners'), label: t('nav.partners') },
    { href: href(locale, '/about'), label: t('nav.about') },
    { href: href(locale, '/join'), label: t('nav.join') },
    { href: href(locale, '/submit'), label: t('nav.submitCase') },
  ];
  return (
    // A floating pane of «liquid glass» (components/liquid-glass.tsx) that the page scrolls under.
    <header className="pointer-events-none sticky top-0 z-40 px-2 pt-2.5 sm:px-4 sm:pt-3">
      <LiquidGlass className="pointer-events-auto mx-auto max-w-[78rem] rounded-[1.75rem]">
        {/* The menu and the buttons sit where the spread-out row puts them; from md up the logo is centred in
            the space between the bar's edge and the menu (its box and the spacer before the buttons share the
            free width equally, which is exactly where `justify-between` would leave the menu). */}
        <div className="flex h-16 items-center justify-between gap-3 px-3 sm:px-5 md:justify-start md:gap-0">
          {/* Nudged by half the bar's inner padding, so it is centred from the glass's own edge. */}
          <div className="md:flex md:grow md:justify-center md:ltr:-translate-x-2.5 md:rtl:translate-x-2.5">
            <Link href={href(locale)} className="block rounded-control outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              {/* «خطّ اليُسر» writes itself when the page opens, and again when the pointer comes back to it. */}
              <WritingLogo label={t('a11y.logo')} height={44} loop className="max-sm:h-9 max-sm:w-auto" />
            </Link>
          </div>
          <nav aria-label={t('nav.menu')} className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <NavLink key={link.href} href={link.href} exact={link.exact}>
                {link.label}
              </NavLink>
            ))}
          </nav>
          <span aria-hidden className="hidden md:block md:grow" />
          <div className="flex items-center gap-1.5">
            <LocaleSwitch locale={locale} label={t('nav.switchLanguage')} />
            <a href="#get-app" className={buttonClasses({ size: 'sm' })}>
              <Icon name="download" size={16} />
              {t('appOnly.getApp')}
            </a>
          </div>
        </div>
        <nav aria-label={t('nav.menu')} className="-mt-1 flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none] md:hidden">
          {links.map((link) => (
            <NavLink key={link.href} href={link.href} exact={link.exact}>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </LiquidGlass>
    </header>
  );
}
