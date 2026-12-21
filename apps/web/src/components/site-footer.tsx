import type { Locale, PaymentMethod } from '@yusr/core';
import { Icon, Logo, PaymentMark, textFor, type IconName } from '@yusr/ui';
import Link from 'next/link';
import { href } from '@/lib/i18n';
import { StoreBadges } from './get-app';

/**
 * «الدفع متاح عبر»: each way to pay as a plain icon that says what it is (a card, a wallet, a bill…),
 * in Yusr's turquoise. Apple Pay keeps Apple's own logo, as on the App Store badge.
 */
const PAYMENT_METHODS: ReadonlyArray<{ key: PaymentMethod | 'paymob'; icon: IconName | 'apple' }> = [
  { key: 'card', icon: 'credit-card' },
  { key: 'vodafone_cash', icon: 'wallet' },
  { key: 'instapay', icon: 'zap' },
  { key: 'fawry', icon: 'receipt' },
  { key: 'apple_pay', icon: 'apple' },
  { key: 'mada', icon: 'landmark' },
  { key: 'paymob', icon: 'banknote' },
];

/** Under the footer's columns, across its whole width: the ways to pay share the row equally. */
function PaymentMethods({ locale }: { locale: Locale }) {
  const { t } = textFor(locale);
  return (
    <section aria-labelledby="pay-with-title" className="flex flex-col gap-3 md:col-span-3">
      <h2 id="pay-with-title" className="font-bold text-foreground">
        {t('footer.payWith')}
      </h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {PAYMENT_METHODS.map(({ key, icon }) => (
          <li
            key={key}
            className="group flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-semibold transition-colors hover:border-primary/30"
          >
            {icon === 'apple' ? <PaymentMark name="apple_pay" size={17} /> : <Icon name={icon} size={17} className="text-primary" />}
            {key === 'paymob' ? t('footer.paymob') : t(`payment.methods.${key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SiteFooter({ locale }: { locale: Locale }) {
  const { t, f } = textFor(locale);
  return (
    <footer className="mt-24 border-t border-border bg-card">
      <div className="container-page grid grid-cols-1 gap-10 py-12 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex max-w-sm flex-col gap-3">
          <Logo locale={locale} size={28} />
          <p className="text-sm text-muted-foreground">{t('footer.aboutBody')}</p>
        </div>
        <nav aria-label={t('footer.platform')} className="flex flex-col gap-2 text-sm">
          <h2 className="mb-1 font-bold text-foreground">{t('footer.platform')}</h2>
          <Link className="text-muted-foreground hover:text-primary" href={href(locale, '/partners')}>
            {t('nav.partners')}
          </Link>
          <Link className="text-muted-foreground hover:text-primary" href={href(locale, '/about')}>
            {t('nav.about')}
          </Link>
          <Link className="text-muted-foreground hover:text-primary" href={href(locale, '/join')}>
            {t('nav.join')}
          </Link>
          <Link className="text-muted-foreground hover:text-primary" href={href(locale, '/submit')}>
            {t('nav.submitCase')}
          </Link>
        </nav>
        <div className="flex flex-col gap-2 text-sm">
          <h2 className="mb-1 font-bold text-foreground">{t('footer.help')}</h2>
          <Link className="text-muted-foreground hover:text-primary" href={href(locale, '/faq')}>
            {t('footer.faq')}
          </Link>
          <Link className="text-muted-foreground hover:text-primary" href={href(locale, '/privacy')}>
            {t('footer.privacy')}
          </Link>
          <Link className="text-muted-foreground hover:text-primary" href={href(locale, '/contact')}>
            {t('footer.contact')}
          </Link>
        </div>
        <PaymentMethods locale={locale} />
      </div>
      <div id="get-app" className="scroll-mt-28 border-t border-border">
        <div className="container-page flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="font-bold text-foreground">{t('footer.getApp')}</h2>
            <p className="text-sm text-muted-foreground">{t('appOnly.footerBody')}</p>
          </div>
          <StoreBadges locale={locale} />
        </div>
      </div>
      <div className="border-t border-border">
        <p className="container-page py-5 text-xs text-muted-foreground">
          {t('footer.rights', { year: f.number(new Date().getFullYear(), { useGrouping: false }) })}
        </p>
      </div>
    </footer>
  );
}
