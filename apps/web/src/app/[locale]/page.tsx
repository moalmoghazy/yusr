import type { Locale, PlatformStats, PublicPartner } from '@yusr/core';
import { brand } from '@yusr/theme';
import { buttonClasses, cn, Icon, ScriptLogo, textFor, type IconName } from '@yusr/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AuroraBackdrop } from '@/components/aurora';
import { PartnerCardButton, PartnerCardDialog } from '@/components/partner-card';
import { SupervisionBadge } from '@/components/supervision-badge';
import { catalog, fresh } from '@/lib/api';
import { href } from '@/lib/i18n';
import { pageLocale, type LocaleParams } from '@/lib/page';
import { partnerInitial } from '@/lib/partner';

/**
 * The home page since 2026-12-21: the website introduces Yusr (giving happens in the app). The living
 * turquoise header shared with the app, «شركاء يُسر», why Yusr, the two doors for
 * associations (join, or submit a case as an active partner). The app's stores are in the footer.
 */
export default async function HomePage({ params }: { params: LocaleParams }) {
  const locale = await pageLocale(params);
  const { t } = textFor(locale);
  const [stats, partners] = await Promise.all([
    catalog(locale).stats(),
    // Never cached: what staff change in «شركاء الموقع» in the hub shows here on the next visit.
    fresh(locale)
      .partnerShowcase(24)
      .catch((): PublicPartner[] => []),
  ]);

  return (
    <>
      {/* ---------------------------------------------------------------- hero */}
      <section className="aurora-hero aurora-bleed">
        <AuroraBackdrop />
        <div className="container-page relative grid grid-cols-1 items-center gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="flex flex-col gap-7">
            <div className="aurora-rise">
              <SupervisionBadge locale={locale} />
            </div>
            <h1
              className={cn(
                'aurora-rise aurora-rise-2 font-display font-bold',
                locale === 'en' ? 'text-[clamp(2.05rem,1.2rem+2.6vw,3.4rem)] leading-[1.15]' : 'text-[clamp(2.05rem,1.2rem+2.6vw,3.3rem)] leading-[1.35]',
              )}
            >
              {t('intro.heroTitle')}
            </h1>
            <p className="aurora-rise aurora-rise-2 max-w-[60ch] text-[1.08rem] leading-[1.9] text-white/85">{t('intro.heroBody')}</p>
            <div className="aurora-rise aurora-rise-3 flex flex-wrap gap-3">
              <Link href={href(locale, '/join')} className={buttonClasses({ variant: 'gold', size: 'lg', className: 'lift shine' })}>
                <Icon name="hand-heart" size={18} />
                {t('landing.ctaButton')}
              </Link>
              <Link href={href(locale, '/submit')} className={buttonClasses({ size: 'lg', className: 'lift glass-on-aurora text-white hover:bg-white/20' })}>
                <Icon name="send" size={18} />
                {t('intro.submitCta')}
              </Link>
              <a href="#get-app" className={buttonClasses({ size: 'lg', className: 'lift glass-on-aurora text-white hover:bg-white/20' })}>
                <Icon name="download" size={18} />
                {t('intro.appCta')}
              </a>
            </div>
          </div>
          <div className="aurora-rise aurora-rise-3 flex flex-col items-center gap-6">
            <div className="aurora-float text-white drop-shadow-[0_12px_30px_rgb(0_0_0/0.18)]">
              <ScriptLogo label={brand.name[locale]} height={150} ink="currentColor" className="max-md:h-28 max-md:w-auto" />
            </div>
            <HeroStats locale={locale} stats={stats} partners={partners.length} />
          </div>
        </div>
      </section>

      {partners.length > 0 && <PartnersMarquee locale={locale} partners={partners} />}

      <Pillars locale={locale} />

      <Doors locale={locale} />
    </>
  );
}

/** The platform's numbers on a glass card inside the header. */
function HeroStats({ locale, stats, partners }: { locale: Locale; stats: PlatformStats; partners: number }) {
  const { t, f } = textFor(locale);
  const items: Array<[IconName, string, string]> = [
    ['coins', f.money(stats.raisedMinor, 'EGP', { compact: true }), t('landing.stats.raised')],
    ['check', f.number(stats.casesFunded), t('landing.stats.funded')],
    ['users', f.number(stats.donors), t('landing.stats.donors')],
    ['landmark', f.number(partners), t('intro.partnersCount')],
  ];
  return (
    <dl className="glass-on-aurora grid w-full max-w-md grid-cols-2 gap-x-4 gap-y-5 rounded-[1.6rem] p-5">
      {items.map(([icon, value, label]) => (
        <div key={label} className="flex flex-col gap-0.5">
          <dt className="order-2 inline-flex items-center gap-1.5 text-sm text-white/95">
            <Icon name={icon} size={16} className="text-highlight" />
            {label}
          </dt>
          <dd className="stat-digits order-1 font-display text-2xl font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const PILLARS: ReadonlyArray<{ key: 'partners' | 'verify' | 'follow'; icon: IconName }> = [
  { key: 'partners', icon: 'landmark' },
  { key: 'verify', icon: 'shield-check' },
  { key: 'follow', icon: 'receipt' },
];

/** «لماذا يُسر؟»: the three commitments behind every case. */
function Pillars({ locale }: { locale: Locale }) {
  const { t } = textFor(locale);
  return (
    <section className="container-page pt-16" aria-labelledby="pillars-title">
      <SectionHead id="pillars-title" title={t('intro.pillarsTitle')} body={t('intro.pillarsBody')} />
      <ul className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {PILLARS.map(({ key, icon }, index) => (
          <li key={key} className="reveal lift relative flex flex-col gap-3 overflow-hidden rounded-[1.6rem] border border-border bg-card p-6 shadow-sm">
            <span aria-hidden className="absolute -top-6 font-display text-[7rem] font-bold leading-none text-primary/[0.06] ltr:-right-2 rtl:-left-2">
              {index + 1}
            </span>
            <span
              aria-hidden
              className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_10px_24px_-12px_var(--primary)]"
            >
              <Icon name={icon} size={22} />
            </span>
            <h3 className="font-display text-xl font-bold">{t(`intro.pillars.${key}.title`)}</h3>
            <p className="leading-[1.85] text-muted-foreground">{t(`intro.pillars.${key}.body`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** «للجمعيات الأهلية»: join as a partner, or (already a partner) submit a case. */
function Doors({ locale }: { locale: Locale }) {
  const { t } = textFor(locale);
  return (
    <section className="container-page pt-12 pb-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <article className="aurora-hero reveal lift flex flex-col items-start gap-4 p-7 md:p-9">
          <AuroraBackdrop />
          <span aria-hidden className="glass-on-aurora grid size-12 place-items-center rounded-2xl">
            <Icon name="hand-heart" size={22} />
          </span>
          <h3 className="font-display text-2xl font-bold">{t('intro.joinTitle')}</h3>
          <p className="max-w-[48ch] leading-[1.85] text-white/85">{t('intro.joinBody')}</p>
          <Link href={href(locale, '/join')} className={buttonClasses({ variant: 'gold', size: 'lg', className: 'shine mt-auto' })}>
            {t('landing.ctaButton')}
            <Icon name="arrow-forward" size={17} />
          </Link>
        </article>
        <article className="reveal lift flex flex-col items-start gap-4 rounded-[2rem] border border-border bg-card p-7 shadow-sm md:p-9">
          <span aria-hidden className="grid size-12 place-items-center rounded-2xl bg-highlight-soft text-highlight-soft-foreground">
            <Icon name="send" size={22} />
          </span>
          <h3 className="font-display text-2xl font-bold">{t('intro.submitTitle')}</h3>
          <p className="max-w-[48ch] leading-[1.85] text-muted-foreground">{t('intro.submitBody')}</p>
          <Link href={href(locale, '/submit')} className={buttonClasses({ size: 'lg', className: 'mt-auto' })}>
            {t('nav.submitCase')}
            <Icon name="arrow-forward" size={17} />
          </Link>
        </article>
      </div>
    </section>
  );
}

function SectionHead({ id, title, body, children }: { id: string; title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="flex max-w-2xl flex-col gap-1.5">
        <h2 id={id} className="font-display text-[1.9rem] font-bold leading-snug">
          {title}
        </h2>
        {body && <p className="text-muted-foreground">{body}</p>}
      </div>
      {children}
    </div>
  );
}

/** How many logos one pass of the row holds at least (short lists repeat), so it never runs out. */
const MARQUEE_MIN_ITEMS = 8;

/**
 * «شركاء يُسر» in the hero: the partners' logos, each with its name and its registration number at the
 * Ministry of Social Solidarity, drifting left to right and fading in and out at the edges
 * (globals.css, `.partners-*`). They are muted until the pointer rests on one, which brings back its
 * colours; resting on the row stops it. With reduced motion it is a still row to swipe through.
 */
function PartnersMarquee({ locale, partners }: { locale: Locale; partners: PublicPartner[] }) {
  const { t } = textFor(locale);
  const pass: PublicPartner[] = [];
  while (pass.length < Math.max(MARQUEE_MIN_ITEMS, partners.length)) pass.push(...partners);
  // Two identical passes: moving by exactly one pass, then starting over, looks endless.
  const items = [...pass, ...pass];
  return (
    // Right under the header, on the page background so the header fades straight into it.
    <section aria-labelledby="partners-title">
      <div className="container-page flex flex-col gap-4 py-10">
        <div className="flex flex-col gap-1.5">
          <h2 id="partners-title" className="font-display text-[1.9rem] font-bold leading-snug">
            {t('landing.partnersTitle')}
          </h2>
          <p className="max-w-[70ch] text-muted-foreground">{t('landing.partnersBody')}</p>
        </div>
        <div className="partners-marquee" style={{ ['--partners-duration' as string]: `${pass.length * 5.75}s` }}>
          <ul className="partners-track">
            {items.map((partner, index) => (
              // Only the first of each partner is read out; the repeats are for the eye.
              <li
                key={`${partner.id}-${index}`}
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
                className="partners-item"
                aria-hidden={index >= partners.length || undefined}
                data-repeat={index >= partners.length || undefined}
              >
                <PartnerCardButton partnerId={partner.id} label={t('landing.partners.open', { name: partner.name })} repeat={index >= partners.length}>
                  <span className="relative shrink-0">
                    {partner.isNew && <span className="partners-new">{t('landing.partners.new')}</span>}
                    <span className="partners-logo grid size-15 place-items-center overflow-hidden rounded-[1.1rem] border border-border bg-white">
                      {partner.logoVersion ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a tiny logo from our own route; next/image adds nothing here
                        <img
                          src={`/partner-logos/${encodeURIComponent(partner.id)}?v=${partner.logoVersion}`}
                          alt=""
                          width={60}
                          height={60}
                          loading="lazy"
                          decoding="async"
                          className="size-full object-contain"
                        />
                      ) : (
                        <span aria-hidden className="font-display text-[1.375rem] font-bold text-primary">
                          {partnerInitial(partner.name)}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="partners-text flex min-w-0 flex-col gap-0.5">
                    <span className="whitespace-nowrap text-[1.1rem] font-bold leading-snug" dir="auto">
                      {partner.name}
                    </span>
                    <span className="whitespace-nowrap text-sm text-muted-foreground">
                      {t('landing.partners.registration')}{' '}
                      <span dir="ltr" className="font-mono">
                        {partner.registrationNumber}
                      </span>
                    </span>
                  </span>
                </PartnerCardButton>
              </li>
            ))}
          </ul>
        </div>
        <PartnerCardDialog locale={locale} partners={partners} />
      </div>
    </section>
  );
}
