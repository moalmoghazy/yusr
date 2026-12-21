import { DEMO_PARTNER_LOGOS } from '@yusr/sdk/mock';
import type { PublicPartner } from '@yusr/core';
import { useEffect, useState, type ReactNode } from 'react';
import mossLogo from '../assets/moss-egypt.webp';
import { backend, useRead } from '../app/backend';
import { useT } from '../app/i18n';
import { usePrototype } from '../app/prefs';
import { ScriptMark } from '../ui/brand';
import { Icon, type IconName } from '../ui/icons';
import { Button, cx } from '../ui/primitives';

/**
 * The website since 2026-12-21, as on the real site (apps/web): an introduction to Yusr in the app's design
 * language. Giving happens in the app; the site shows the partners, who we are, the policies, and the two
 * doors for associations (join, or submit a case as an active partner).
 */

/** The living turquoise field: drifting light in turquoise, sand and deep teal, and the logo's strokes. */
export function Aurora() {
  return (
    <span className="site-aurora" aria-hidden>
      <span className="site-aurora-lights">
        <i />
        <i />
        <i />
      </span>
      <svg className="site-flow" viewBox="0 0 1200 400" preserveAspectRatio="none" focusable="false">
        <path className="site-flow-a" d="M-40 300 C 180 190, 420 380, 660 270 S 1040 150, 1260 220" />
        <path className="site-flow-b" d="M-60 190 C 160 100, 440 270, 700 160 S 1080 60, 1260 110" />
        <path className="site-flow-c" d="M-30 360 C 260 320, 500 400, 760 340 S 1080 290, 1250 320" />
      </svg>
    </span>
  );
}

export function PageHero({ title, body, children }: { title: ReactNode; body?: ReactNode; children?: ReactNode }) {
  return (
    <section className="aurora-band">
      <Aurora />
      <div className="container aurora-band-inner">
        <h1 className="aurora-in">{title}</h1>
        {body && <div className="aurora-band-body aurora-in aurora-in-2">{body}</div>}
        {children}
      </div>
    </section>
  );
}

function usePartners(): PublicPartner[] {
  const [partners, setPartners] = useState<PublicPartner[]>([]);
  useEffect(() => {
    let live = true;
    void backend.client.partnerShowcase(24).then((list) => {
      if (live) setPartners(list);
    });
    return () => {
      live = false;
    };
  }, []);
  return partners;
}

function PartnerLogo({ partner, size = 64 }: { partner: PublicPartner; size?: number }) {
  const svg = DEMO_PARTNER_LOGOS[partner.registrationNumber];
  return (
    <span className="intro-logo" style={{ width: size, height: size }}>
      {svg ? (
        <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} alt="" width={size} height={size} />
      ) : (
        <b>{partner.name.replace(/^جمعية\s+/, '').charAt(0)}</b>
      )}
    </span>
  );
}

export function IntroHome() {
  const { t, f } = useT();
  const { goWeb } = usePrototype();
  const stats = useRead((read) => read.stats());
  const partners = usePartners();
  const numbers: Array<[IconName, string, string]> = [
    ['coins', f.money(stats.raisedMinor, 'EGP', { compact: true }), t('landing.stats.raised')],
    ['check', f.number(stats.casesFunded), t('landing.stats.funded')],
    ['users', f.number(stats.donors), t('landing.stats.donors')],
    ['landmark', f.number(partners.length), t('intro.partnersCount')],
  ];
  const pillars: Array<{ key: 'partners' | 'verify' | 'follow'; icon: IconName }> = [
    { key: 'partners', icon: 'landmark' },
    { key: 'verify', icon: 'shield-check' },
    { key: 'follow', icon: 'receipt' },
  ];
  const steps = ['submit', 'verify', 'publish', 'disburse', 'follow'] as const;
  return (
    <>
      <section className="aurora-band aurora-home">
        <Aurora />
        <div className="container intro-hero">
          <div className="intro-hero-copy">
            <p className="supervision aurora-in">
              <span className="supervision-logo">
                <img src={mossLogo} alt="" width={54} height={54} decoding="async" />
              </span>
              <span className="supervision-text">
                {t('landing.supervision.lead')} <span className="supervision-authority">{t('landing.supervision.authority')}</span>
              </span>
            </p>
            <h1 className="aurora-in aurora-in-2">{t('intro.heroTitle')}</h1>
            <p className="aurora-band-body aurora-in aurora-in-2">{t('intro.heroBody')}</p>
            <div className="intro-ctas aurora-in aurora-in-3">
              <Button size="lg" variant="gold" icon="hand-heart" className="lift shine" onClick={() => goWeb({ page: 'join' })}>
                {t('landing.ctaButton')}
              </Button>
              <Button size="lg" icon="send" className="lift glass-btn" onClick={() => goWeb({ page: 'submit' })}>
                {t('intro.submitCta')}
              </Button>
            </div>
          </div>
          <div className="intro-hero-side aurora-in aurora-in-3">
            <span className="intro-float">
              <ScriptMark height={130} ink="currentColor" />
            </span>
            <dl className="intro-stats glass">
              {numbers.map(([icon, value, label]) => (
                <div key={label}>
                  <dt>
                    <Icon name={icon} size={15} /> {label}
                  </dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {partners.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>{t('landing.partnersTitle')}</h2>
                <p>{t('landing.partnersBody')}</p>
              </div>
              <Button variant="ghost" iconEnd="arrow-forward" onClick={() => goWeb({ page: 'partners' })}>
                {t('common.seeAll')}
              </Button>
            </div>
            <div className="intro-marquee">
              <ul>
                {[...partners, ...partners].map((partner, index) => (
                  <li key={`${partner.id}-${index}`} aria-hidden={index >= partners.length || undefined}>
                    <PartnerLogo partner={partner} size={56} />
                    <span>
                      <strong>{partner.name}</strong>
                      <small>
                        {t('landing.partners.registration')} <span dir="ltr">{partner.registrationNumber}</span>
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>{t('intro.pillarsTitle')}</h2>
              <p>{t('intro.pillarsBody')}</p>
            </div>
          </div>
          <ul className="intro-pillars">
            {pillars.map(({ key, icon }, index) => (
              <li key={key} className="reveal lift">
                <span className="intro-num" aria-hidden>
                  {f.number(index + 1)}
                </span>
                <span className="intro-icon">
                  <Icon name={icon} size={22} />
                </span>
                <h3>{t(`intro.pillars.${key}.title`)}</h3>
                <p>{t(`intro.pillars.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section-tint" id="how">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>{t('landing.howTitle')}</h2>
              <p>{t('landing.howBody')}</p>
            </div>
          </div>
          <ol className="intro-how">
            {steps.map((step, index) => (
              <li key={step} className="reveal">
                <span className="intro-how-num">{f.number(index + 1)}</span>
                <h3>{t(`landing.howSteps.${step}.title`)}</h3>
                <p>{t(`landing.howSteps.${step}.body`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>{t('intro.doorsTitle')}</h2>
              <p>{t('intro.doorsBody')}</p>
            </div>
          </div>
          <div className="intro-doors">
            <article className="aurora-band intro-door reveal lift">
              <Aurora />
              <span className="intro-icon glass">
                <Icon name="hand-heart" size={22} />
              </span>
              <h3>{t('intro.joinTitle')}</h3>
              <p>{t('intro.joinBody')}</p>
              <Button size="lg" variant="gold" iconEnd="arrow-forward" className="shine" onClick={() => goWeb({ page: 'join' })}>
                {t('landing.ctaButton')}
              </Button>
            </article>
            <article className="intro-door intro-door-plain reveal lift">
              <span className="intro-icon intro-icon-gold">
                <Icon name="send" size={22} />
              </span>
              <h3>{t('intro.submitTitle')}</h3>
              <p>{t('intro.submitBody')}</p>
              <Button size="lg" iconEnd="arrow-forward" onClick={() => goWeb({ page: 'submit' })}>
                {t('nav.submitCase')}
              </Button>
            </article>
          </div>
        </div>
      </section>
    </>
  );
}

export function PartnersPage() {
  const { t, f } = useT();
  const partners = usePartners();
  return (
    <>
      <PageHero title={t('nav.partners')} body={t('intro.partnersPageBody')} />
      <section className="section">
        <div className="container">
          {partners.length === 0 ? (
            <p>{t('intro.partnersEmpty')}</p>
          ) : (
            <ul className="intro-partner-grid">
              {partners.map((partner) => (
                <li key={partner.id} className="reveal lift">
                  <span className="intro-partner-logo">
                    {partner.isNew && <span className="intro-new">{t('landing.partners.new')}</span>}
                    <PartnerLogo partner={partner} size={68} />
                  </span>
                  <span className="intro-partner-text">
                    <strong>{partner.name}</strong>
                    <small>
                      {t('landing.partners.registration')} <span dir="ltr">{partner.registrationNumber}</span>
                    </small>
                    <small>
                      <Icon name="heart" size={12} /> {t('units.cases', { count: partner.casesCount })} · {f.date(partner.joinedOn, 'short')}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}

export function AboutPage() {
  const { t } = useT();
  const values: Array<{ key: 'fair' | 'lasting' | 'open' | 'dignity'; icon: IconName }> = [
    { key: 'fair', icon: 'users' },
    { key: 'lasting', icon: 'heart' },
    { key: 'open', icon: 'receipt' },
    { key: 'dignity', icon: 'hand-heart' },
  ];
  return (
    <>
      <PageHero title={t('about.question')} body={<p className="about-lead">{t('about.lead')}</p>} />
      <section className="section">
        <div className="container">
          <p className="about-body reveal">{t('about.body')}</p>
          <ul className="intro-pillars intro-pillars-4">
            {values.map(({ key, icon }) => (
              <li key={key} className="reveal lift">
                <span className="intro-icon">
                  <Icon name={icon} size={22} />
                </span>
                <h3>{t(`about.values.${key}.title`)}</h3>
                <p>{t(`about.values.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

export function JoinPage() {
  const { t } = useT();
  const [sent, setSent] = useState(false);
  const steps: Array<{ key: 'apply' | 'call' | 'contract' | 'code'; icon: IconName }> = [
    { key: 'apply', icon: 'send' },
    { key: 'call', icon: 'phone' },
    { key: 'contract', icon: 'file-text' },
    { key: 'code', icon: 'shield-check' },
  ];
  return (
    <>
      <PageHero title={t('join.title')} body={t('join.subtitle')} />
      <section className="section">
        <div className="container intro-join">
          <ol className="intro-join-steps">
            {steps.map(({ key, icon }) => (
              <li key={key}>
                <span className="intro-icon intro-icon-soft">
                  <Icon name={icon} size={18} />
                </span>
                <span>
                  <strong>{t(`join.steps.${key}.title`)}</strong>
                  <small>{t(`join.steps.${key}.body`)}</small>
                </span>
              </li>
            ))}
          </ol>
          <form
            className={cx('intro-join-form', sent && 'is-sent')}
            onSubmit={(event) => {
              event.preventDefault();
              setSent(true);
            }}
          >
            {sent ? (
              <div className="intro-join-sent">
                <Icon name="check" size={28} />
                <h3>{t('join.sentTitle')}</h3>
                <p>{t('join.sentBody')}</p>
              </div>
            ) : (
              <>
                <label>
                  <span>{t('join.fields.name')}</span>
                  <input className="input" required />
                </label>
                <label>
                  <span>{t('join.fields.registrationNumber')}</span>
                  <input className="input" dir="ltr" placeholder="1234/2020" required />
                </label>
                <label>
                  <span>{t('join.fields.contactName')}</span>
                  <input className="input" required />
                </label>
                <label>
                  <span>{t('join.fields.contactPhone')}</span>
                  <input className="input" dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" required />
                </label>
                <Button type="submit" size="lg" block icon="send">
                  {t('join.send')}
                </Button>
              </>
            )}
          </form>
        </div>
      </section>
    </>
  );
}
