import {
  CASE_CATEGORIES,
  CONTRIBUTION_AMOUNTS_MINOR,
  CONTRIBUTION_CURRENCY,
  CONTRIBUTION_MAX_MINOR,
  CONTRIBUTION_METHODS,
  CONTRIBUTION_MIN_MINOR,
  parseAmountInput,
  toMinor,
  type Contribution,
  type ContributionMethod,
  CATEGORY_META,
  CURRENCY_META,
  DEDICATION_MAX_LENGTH,
  computeProgress,
  groupDigits,
  toE164,
  type CaseCategory,
  type CaseSummary,
  type CreateDonationResponse,
  type DonorNotification,
} from '@yusr/core';
import { documentRequestSchema } from '@yusr/core/schemas';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { backend, useRead } from '../app/backend';
import { useNow } from '../app/clock';
import { useL, useT } from '../app/i18n';
import { useGiveAnonymously } from '../app/give-anonymously';
import { usePrototype } from '../app/prefs';
import { ScriptMark, WRITING_MS } from '../ui/brand';
import { categoryIcon, CaseCover, CountdownChip, DonationProgress, RegionLabel } from '../ui/case-ui';
import { Icon, type IconName } from '../ui/icons';
import { ReceiptCelebration, type ReceiptCardData } from './ReceiptCard';
import { SignInScreen } from './SignIn';
import { CountUp, FlowStrokes, ProgressRing, useCarouselDepth, useScrollVar } from './motion';
import { clearAppCase, guestGifts, peekAppCase, setProtoSession, useProtoSession } from '../app/proto-session';
import { Avatar, Badge, Button, Segmented, Switch, cx } from '../ui/primitives';
import { METHOD_ICON, useDonationDraft } from '../web/donation';

export function MobileSurface() {
  const { t } = useT();
  const { goAdmin } = usePrototype();
  const features: Array<{ icon: IconName; text: string }> = [
    { icon: 'languages', text: t('proto.mobile.features.rtl') },
    { icon: 'credit-card', text: t('proto.mobile.features.pay') },
    { icon: 'bell', text: t('proto.mobile.features.push') },
    { icon: 'cloud', text: t('proto.mobile.features.offline') },
  ];
  return (
    <div className="mobile-surface">
      <div className="container mobile-layout">
        <section className="mobile-copy">
          <p className="eyebrow">
            <Icon name="smartphone" size={16} /> React Native · Expo
          </p>
          <h1>{t('proto.mobile.title')}</h1>
          <p className="mobile-lead">{t('proto.mobile.body')}</p>
          <ul className="feature-list">
            {features.map((feature) => (
              <li key={feature.icon}>
                <span className="feature-icon">
                  <Icon name={feature.icon} size={18} />
                </span>
                {feature.text}
              </li>
            ))}
          </ul>
          <div className="shared-packages">
            {['@yusr/core', '@yusr/i18n', '@yusr/theme', '@yusr/sdk'].map((name) => (
              <span key={name} className="mono pkg-chip">
                {name}
              </span>
            ))}
          </div>
          <Button variant="outline" icon="kanban" onClick={() => goAdmin({ section: 'finance', financeTab: 'ledger' }, 'u_heba')}>
            {t('proto.surfaces.admin')}
          </Button>
        </section>
        <div className="phone-stage">
          <div className="phone" aria-label={t('proto.mobile.title')}>
            <span className="phone-island" aria-hidden />
            <MobileApp />
          </div>
        </div>
      </div>
    </div>
  );
}

type Tab = 'home' | 'explore' | 'donations' | 'profile';
type Screen =
  { kind: 'case'; slug: string } | { kind: 'success'; response: CreateDonationResponse; slug: string } | { kind: 'pending'; response: CreateDonationResponse };

function MobileApp() {
  const session = useProtoSession();
  if (!session.phone && !session.skipped)
    return (
      <div className="m-app">
        <AppSplash />
        <StatusBar />
        <SignInScreen />
      </div>
    );
  return <SignedInApp />;
}

function SignedInApp() {
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('home');
  // A case the website sent here («افتح الحالة في التطبيق») opens first, like the real app's yusr://case link.
  const [stack, setStack] = useState<Screen[]>(() => {
    const slug = peekAppCase();
    return slug ? [{ kind: 'case', slug }] : [];
  });
  useEffect(() => clearAppCase(), []);
  const top = stack[stack.length - 1];
  const push = (screen: Screen) => setStack((current) => [...current, screen]);
  const pop = () => setStack((current) => current.slice(0, -1));
  const openCase = (slug: string) => push({ kind: 'case', slug });
  const body = useRef<HTMLDivElement>(null);
  useScrollVar(body, top ? `push-${stack.length}` : `tab-${tab}`);
  // Each new screen starts at the top (the stack and the tabs share one scroll area).
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [tab, stack.length]);

  const tabs: Array<{ key: Tab; icon: IconName; label: string }> = [
    { key: 'home', icon: 'home', label: t('mobile.tabs.home') },
    { key: 'explore', icon: 'compass', label: t('mobile.tabs.explore') },
    { key: 'donations', icon: 'heart', label: t('mobile.tabs.donations') },
    { key: 'profile', icon: 'user', label: t('mobile.tabs.profile') },
  ];

  return (
    <div className="m-app">
      <AppSplash />
      <StatusBar />
      <div ref={body} className={cx('m-body', !top && 'has-tabbar', top && 'is-pushed')} key={top ? `push-${stack.length}` : `tab-${tab}`}>
        {top?.kind === 'case' && (
          <CaseScreen
            slug={top.slug}
            onBack={pop}
            onDone={(response, pending) =>
              setStack((current) => [...current.slice(0, -1), pending ? { kind: 'pending', response } : { kind: 'success', response, slug: top.slug }])
            }
          />
        )}
        {top?.kind === 'success' && <SuccessScreen response={top.response} onDone={() => setStack([])} />}
        {top?.kind === 'pending' && <PendingScreen response={top.response} onDone={() => setStack([])} />}
        {!top && tab === 'home' && <HomeScreen onOpen={openCase} onExplore={() => setTab('explore')} />}
        {!top && tab === 'explore' && <ExploreScreen onOpen={openCase} />}
        {!top && tab === 'donations' && <DonationsScreen onOpen={openCase} />}
        {!top && tab === 'profile' && <ProfileScreen />}
      </div>
      {!top && (
        <nav className="m-tabbar" aria-label={t('nav.menu')} style={{ '--tab': tabs.findIndex((item) => item.key === tab) } as CSSProperties}>
          <span className="m-tab-glow" aria-hidden />
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              className={cx('m-tab', tab === item.key && 'is-active')}
              aria-current={tab === item.key ? 'page' : undefined}
              onClick={() => setTab(item.key)}
            >
              <Icon name={item.icon} size={22} strokeWidth={tab === item.key ? 2.2 : 1.7} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

function StatusBar() {
  const { f } = useT();
  const now = useNow();
  const date = new Date(now);
  return (
    <div className="m-status" dir="ltr" aria-hidden>
      <span className="m-time">
        {f.number(date.getHours(), { useGrouping: false })}:{f.number(date.getMinutes(), { minimumIntegerDigits: 2 })}
      </span>
      <span className="m-status-icons">
        <svg width="18" height="11" viewBox="0 0 18 11">
          <rect x="0" y="7" width="3" height="4" rx="1" fill="currentColor" />
          <rect x="5" y="5" width="3" height="6" rx="1" fill="currentColor" />
          <rect x="10" y="2.5" width="3" height="8.5" rx="1" fill="currentColor" />
          <rect x="15" y="0" width="3" height="11" rx="1" fill="currentColor" />
        </svg>
        <svg width="25" height="12" viewBox="0 0 25 12">
          <rect x="0.5" y="0.5" width="21" height="11" rx="3" fill="none" stroke="currentColor" opacity="0.5" />
          <rect x="2" y="2" width="15" height="8" rx="2" fill="currentColor" />
          <rect x="23" y="4" width="1.5" height="4" rx="0.75" fill="currentColor" opacity="0.5" />
        </svg>
      </span>
    </div>
  );
}

function HomeScreen({ onOpen, onExplore }: { onOpen: (slug: string) => void; onExplore: () => void }) {
  const { t, f } = useT();
  const l = useL();
  const urgent = useRead((read) => read.cases({ urgentOnly: true, sort: 'urgent', limit: 5 }).items);
  const close = useRead((read) => read.cases({ sort: 'closest', limit: 4 }).items);
  const notifications = useRead((read) => read.myNotifications().filter((n) => !n.read).length);
  // The account holder's own name from sign-in; a guest (or an account with no name yet) sees «أهلًا» alone.
  const session = useProtoSession();
  const accountName = session.name;
  // A guest has no history here: the impact card and the bell's dot are the signed-in account's.
  const signedIn = session.phone !== null;
  const carousel = useRef<HTMLDivElement>(null);
  useCarouselDepth(carousel, urgent.length);
  return (
    <div className="m-screen m-home">
      <div className="m-hero">
        <span className="m-aurora" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <FlowStrokes />
        <header className="m-home-head">
          <div>
            <span className="m-greeting">{t('mobile.greeting')}</span>
            {accountName && <strong className="m-name">{accountName}</strong>}
          </div>
          <button type="button" className="m-icon-btn m-press" aria-label={t('portal.notifications')}>
            <Icon name="bell" size={21} />
            {signedIn && notifications > 0 && <span className="m-dot" />}
          </button>
        </header>
        {signedIn && <ImpactBanner />}
      </div>
      <button type="button" className="m-search m-press" onClick={onExplore}>
        <Icon name="search" size={18} />
        <span>{t('proto.mobile.search')}</span>
      </button>

      <section className="m-section">
        <div className="m-section-head">
          <h2>{t('mobile.urgentNow')}</h2>
          <button type="button" onClick={onExplore}>
            {t('proto.mobile.viewAll')}
          </button>
        </div>
        <div className="m-carousel" ref={carousel}>
          {urgent.map((item) => (
            <button key={item.id} type="button" className="m-urgent-card m-press" onClick={() => onOpen(item.slug)}>
              <span className="m-urgent-cover">
                <CaseCover category={item.category} seed={item.coverSeed} centered />
                <span className="m-urgent-chip">
                  <CountdownChip deadline={item.deadline} />
                </span>
              </span>
              <span className="m-urgent-body">
                <strong>{l(item.title)}</strong>
                <DonationProgress raisedMinor={item.raisedMinor} goalMinor={item.goalMinor} currency={item.currency} size="sm" showAmounts={false} />
                <span className="m-urgent-meta">
                  <RegionLabel code={item.region} />
                  <b>{t('case.percentFunded', { percent: f.percent(computeProgress(item.raisedMinor, item.goalMinor).percent) })}</b>
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="m-chips">
        {CASE_CATEGORIES.map((category, index) => (
          <span key={category} className="m-chip m-chip-tone m-pop" style={{ '--i': index } as CSSProperties} data-tone={CATEGORY_META[category].tone}>
            <Icon name={categoryIcon(category)} size={15} /> {t(`categories.${category}`)}
          </span>
        ))}
      </div>

      <section className="m-section">
        <div className="m-section-head">
          <h2>{t('mobile.forYou')}</h2>
        </div>
        <div className="m-list">
          {close.map((item, index) => (
            <CaseRow key={item.id} item={item} onOpen={onOpen} index={index} />
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * The app's opening screen while it loads: the logo writes itself on the dark background, as in the website's
 * header, then the screen fades into the app. The real app shows the same over its native splash (same colour).
 */
function AppSplash() {
  const { t } = useT();
  const { reducedMotion } = usePrototype();
  // Once per page load, like an app launch (signing in doesn't open it again).
  const [phase, setPhase] = useState<'writing' | 'leaving' | 'gone'>(() => (splashShown ? 'gone' : 'writing'));
  useEffect(() => {
    if (splashShown) return;
    splashShown = true;
    const hold = reducedMotion ? 900 : SPLASH_DELAY_MS + WRITING_MS + 550;
    const leave = window.setTimeout(() => setPhase('leaving'), hold);
    const gone = window.setTimeout(() => setPhase('gone'), hold + 450);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(gone);
    };
  }, [reducedMotion]);
  if (phase === 'gone') return null;
  return (
    <div className={cx('m-splash', phase === 'leaving' && 'is-leaving')} role="img" aria-label={t('common.appName')}>
      <span className="m-aurora" aria-hidden>
        <i />
        <i />
        <i />
      </span>
      <FlowStrokes />
      <span className="m-splash-logo">
        <ScriptMark height={84} ink="currentColor" writing={!reducedMotion} delayMs={SPLASH_DELAY_MS} />
      </span>
    </div>
  );
}
const SPLASH_DELAY_MS = 250;
let splashShown = false;

/** The site the share link opens (the public demo while Yusr is pre-launch). */
const SHARE_URL = 'https://yusr-eg.vercel.app';

/**
 * «أثرك يا … هذا الشهر»: the logo as it is on one side; on the other, how many cases the donor gave to this
 * calendar month and a share button (the system share sheet, or copying the link where there is none).
 */
function ImpactBanner() {
  const { t, locale } = useT();
  const now = useNow();
  const [copied, setCopied] = useState(false);
  const count = useRead(
    (read) =>
      new Set(
        read
          .myDonations()
          .filter((d) => {
            if (d.status !== 'succeeded') return false;
            const at = new Date(d.succeededAt ?? d.createdAt);
            const today = new Date(now);
            return at.getFullYear() === today.getFullYear() && at.getMonth() === today.getMonth();
          })
          .map((d) => d.caseId),
      ).size,
  );
  const firstName = (useProtoSession().name ?? '').split(' ')[0] ?? '';
  const impactTitle = firstName ? t('proto.mobile.impactTitle', { name: firstName }) : t('proto.mobile.impactTitleNoName');
  const cases = t('units.cases', { count });
  const url = `${SHARE_URL}/${locale}`;
  const text = t('proto.mobile.impactShareText', { count: cases });
  const [sheet, setSheet] = useState(false);
  // The real app calls React Native's Share.share(), which opens the phone's own share sheet; inside this
  // drawn phone the prototype draws that sheet.
  const share = () => setSheet(true);
  const done = async (target: ShareTarget) => {
    setSheet(false);
    if (target !== 'copy') return;
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // No clipboard in this frame: nothing to do.
    }
  };
  return (
    <section className="m-impact" aria-label={impactTitle}>
      <div className="m-impact-text">
        <strong>{impactTitle}</strong>
        <span className="m-impact-count">{t('proto.mobile.impactBody', { count: cases })}</span>
        <div className="m-impact-share">
          <span>{t('proto.mobile.impactShare')}</span>
          <button type="button" className="m-impact-btn" onClick={share}>
            <Icon name={copied ? 'check' : 'share'} size={15} strokeWidth={2} />
            {copied ? t('proto.mobile.impactCopied') : t('proto.mobile.impactShareButton')}
          </button>
        </div>
      </div>
      <div className="m-impact-logo" aria-hidden>
        <ScriptMark height={44} ink="currentColor" />
      </div>
      {sheet &&
        createPortal(
          <SystemShareSheet text={text} url={url} onClose={() => setSheet(false)} onPick={done} />,
          document.querySelector('.m-app') ?? document.body,
        )}
    </section>
  );
}

type ShareTarget = 'messages' | 'whatsapp' | 'mail' | 'facebook' | 'copy';
const SHARE_TARGETS: ReadonlyArray<{ key: ShareTarget; icon: IconName | null; glyph?: string; color: string }> = [
  { key: 'messages', icon: 'message', color: '#34C759' },
  { key: 'whatsapp', icon: 'message', color: '#25D366' },
  { key: 'mail', icon: 'mail', color: '#0A84FF' },
  { key: 'facebook', icon: null, glyph: 'f', color: '#1877F2' },
  { key: 'copy', icon: 'copy', color: '#8E8E93' },
];

/** A drawing of the phone's own share sheet (iOS style): what the real app's Share.share() opens. */
function SystemShareSheet({ text, url, onClose, onPick }: { text: string; url: string; onClose: () => void; onPick: (target: ShareTarget) => void }) {
  const { t } = useT();
  return (
    <div className="m-sheet-root m-os-share-root">
      <div className="m-sheet-overlay" onClick={onClose} aria-hidden />
      <div className="m-os-share" role="dialog" aria-modal="true" aria-label={t('proto.mobile.impactShare')}>
        <div className="m-os-share-head">
          <span className="m-os-share-app">
            <ScriptMark height={22} />
          </span>
          <span className="m-os-share-preview">
            <strong>{text}</strong>
            <small dir="ltr">{url.replace('https://', '')}</small>
          </span>
          <button type="button" className="m-os-share-x" onClick={onClose} aria-label={t('proto.mobile.shareClose')}>
            <Icon name="x" size={14} strokeWidth={2.4} />
          </button>
        </div>
        <div className="m-os-share-apps">
          {SHARE_TARGETS.map((target) => (
            <button key={target.key} type="button" onClick={() => onPick(target.key)}>
              <span style={{ background: target.color }}>{target.icon ? <Icon name={target.icon} size={26} strokeWidth={2} /> : <b>{target.glyph}</b>}</span>
              <small>{t(`proto.mobile.shareTo.${target.key}`)}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function CaseRow({ item, onOpen, index = 0 }: { item: CaseSummary; onOpen: (slug: string) => void; index?: number }) {
  const { t, f } = useT();
  const l = useL();
  const progress = computeProgress(item.raisedMinor, item.goalMinor);
  return (
    <button type="button" className="m-row m-press m-reveal" style={{ '--i': Math.min(index, 8) } as CSSProperties} onClick={() => onOpen(item.slug)}>
      <span className="m-row-thumb">
        <CaseCover category={item.category} seed={item.coverSeed} centered />
      </span>
      <span className="m-row-body">
        <strong>{l(item.title)}</strong>
        <DonationProgress raisedMinor={item.raisedMinor} goalMinor={item.goalMinor} currency={item.currency} size="sm" showAmounts={false} />
        <span className="m-row-meta">
          <span>
            {t('case.remaining')} {f.money(progress.remainingMinor, item.currency, { fractionDigits: 0 })}
          </span>
          <b>{f.percent(progress.percent)}</b>
        </span>
      </span>
    </button>
  );
}

function ExploreScreen({ onOpen }: { onOpen: (slug: string) => void }) {
  const { t } = useT();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<CaseCategory | null>(null);
  const page = useRead((read) => read.cases({ q, categories: category ? [category] : [], limit: 30 }));
  return (
    <div className="m-screen">
      <h1 className="m-title">{t('mobile.tabs.explore')}</h1>
      <label className="m-search m-search-input">
        <Icon name="search" size={18} />
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder={t('proto.mobile.search')} aria-label={t('common.search')} />
      </label>
      <div className="m-chips">
        <button type="button" className={cx('m-chip', !category && 'is-active')} onClick={() => setCategory(null)}>
          {t('common.all')}
        </button>
        {CASE_CATEGORIES.map((value) => (
          <button
            key={value}
            type="button"
            className={cx('m-chip', 'm-chip-tone', category === value && 'is-active')}
            data-tone={CATEGORY_META[value].tone}
            onClick={() => setCategory(value)}
          >
            <Icon name={categoryIcon(value)} size={15} /> {t(`categories.${value}`)}
          </button>
        ))}
      </div>
      <p className="m-count">{t('units.results', { count: page.total })}</p>
      <div className="m-list">
        {page.items.map((item, index) => (
          <CaseRow key={item.id} item={item} onOpen={onOpen} index={index} />
        ))}
      </div>
    </div>
  );
}

function CaseScreen({ slug, onBack, onDone }: { slug: string; onBack: () => void; onDone: (response: CreateDonationResponse, pending: boolean) => void }) {
  const { t, f } = useT();
  const l = useL();
  const item = useRead((read) => read.caseBySlug(slug));
  const [sheet, setSheet] = useState(false);
  const [docsSheet, setDocsSheet] = useState(false);
  if (!item) return null;
  const story = (l(item.story) ?? '').split('\n\n');
  const progress = computeProgress(item.raisedMinor, item.goalMinor);
  return (
    <div className="m-screen m-case">
      <div className="m-case-bar" aria-hidden>
        <strong>{l(item.title)}</strong>
      </div>
      <button type="button" className="m-back m-press" onClick={onBack} aria-label={t('common.back')}>
        <Icon name="back" size={20} />
      </button>
      <div className="m-case-cover">
        <span className="m-case-parallax">
          <CaseCover category={item.category} seed={item.coverSeed} centered />
        </span>
      </div>
      <div className="m-case-body">
        <div className="m-badges">
          <Badge tone="primary" icon="shield-check">
            {t('case.verified')}
          </Badge>
          {item.zakatEligible && (
            <Badge tone="gold" icon="coins">
              {t('case.zakatEligible')}
            </Badge>
          )}
        </div>
        <h1>{l(item.title)}</h1>
        <p className="m-case-meta">
          <RegionLabel code={item.region} /> · <span className="mono">{item.reference}</span>
        </p>
        <div className="m-goal">
          <ProgressRing percent={progress.percent}>
            <b>
              <CountUp value={Math.round(progress.percent)} format={(n) => f.percent(n)} />
            </b>
          </ProgressRing>
          <dl className="m-goal-stats">
            <div>
              <dt>{t('case.raised')}</dt>
              <dd>
                <CountUp value={item.raisedMinor} format={(n) => f.money(n, item.currency, { fractionDigits: 0 })} />
              </dd>
            </div>
            <div>
              <dt>{t('case.remaining')}</dt>
              <dd>{f.money(progress.remainingMinor, item.currency, { fractionDigits: 0 })}</dd>
            </div>
            <div>
              <dt>{t('case.goal')}</dt>
              <dd>{f.money(item.goalMinor, item.currency, { fractionDigits: 0 })}</dd>
            </div>
            <div className="m-goal-donors">
              <Icon name="users" size={14} /> {t('units.donors', { count: item.donorsCount })}
            </div>
          </dl>
        </div>
        {item.isUrgent && item.status === 'published' && (
          <div className="m-urgent-line">
            <CountdownChip deadline={item.deadline} />
            <span>{t('case.endsIn')}</span>
          </div>
        )}
        <h2>{t('case.story')}</h2>
        <p className="m-story">{story[0]}</p>
        <h2>{t('case.verification')}</h2>
        <ol className="m-steps">
          {item.timeline.slice(-4).map((event, index) => (
            <li key={index}>
              <span className="m-step-dot" />
              <span>
                <strong>{t(`case.timeline.${event.kind}`)}</strong>
                <small>{f.date(event.at, 'short')}</small>
              </span>
            </li>
          ))}
        </ol>
        <h2>{t('case.disbursementPlan')}</h2>
        <ul className="m-plan">
          {item.disbursements.map((line) => (
            <li key={line.id}>
              <span>{l(line.payee)}</span>
              <strong>{f.money(line.amountMinor, item.currency)}</strong>
            </li>
          ))}
        </ul>
        {item.documents.length > 0 && (
          <>
            <h2>{t('case.documents')}</h2>
            <ul className="m-docs">
              {item.documents.map((document) => (
                <li key={document.id}>
                  <Icon name="file-text" size={18} />
                  <span className="m-docs-text">
                    <strong>{t(`case.documentKinds.${document.kind}`)}</strong>
                    <small>
                      {t('units.pages', { count: document.pages })} · {f.date(document.issuedAt, 'short')}
                    </small>
                  </span>
                  {document.redacted && <Badge tone="neutral">{t('case.redacted')}</Badge>}
                </li>
              ))}
            </ul>
            {item.documents.some((document) => document.redacted) && (
              <Button block variant="outline" icon="eye" onClick={() => setDocsSheet(true)}>
                {t('case.requestDocs.title')}
              </Button>
            )}
          </>
        )}
      </div>
      {docsSheet &&
        createPortal(<DocumentRequestSheet slug={item.slug} onClose={() => setDocsSheet(false)} />, document.querySelector('.m-app') ?? document.body)}
      {item.status === 'published' && (
        <div className="m-cta">
          <Button block size="lg" icon="heart" className="m-shine" onClick={() => setSheet(true)}>
            {t('case.donateCta')}
          </Button>
        </div>
      )}
      {sheet &&
        createPortal(
          <DonateSheet
            item={item}
            onClose={() => setSheet(false)}
            onDone={(response, pending) => {
              setSheet(false);
              onDone(response, pending);
            }}
          />,
          document.querySelector('.m-app') ?? document.body,
        )}
    </div>
  );
}

function DonateSheet({
  item,
  onClose,
  onDone,
}: {
  item: CaseSummary;
  onClose: () => void;
  onDone: (response: CreateDonationResponse, pending: boolean) => void;
}) {
  const { t, f, locale } = useT();
  const draft = useDonationDraft(item, { channel: 'mobile', locale });
  const [processing, setProcessing] = useState(false);
  const quick = CURRENCY_META[item.currency].quickAmounts;
  const methods = useMemo(() => {
    const ordered = [...draft.methods];
    const apple = ordered.indexOf('apple_pay');
    if (apple > 0) ordered.unshift(...ordered.splice(apple, 1));
    return ordered;
  }, [draft.methods]);

  const pay = () => {
    const response = draft.submit();
    guestGifts.add(response.donationId);
    if (response.action.type === 'fawry_reference' || response.action.type === 'bank_transfer') {
      onDone(response, true);
      return;
    }
    setProcessing(true);
    setTimeout(() => {
      backend.completePayment(response.donationId, 'success');
      onDone(response, false);
    }, 1_400);
  };

  return (
    <div className="m-sheet-root">
      <div className="m-sheet-overlay" onClick={onClose} aria-hidden />
      <div className="m-sheet" role="dialog" aria-modal="true" aria-label={t('proto.mobile.donateSheetTitle')}>
        <span className="m-grabber" aria-hidden />
        {processing ? (
          <div className="processing">
            <span className="processing-ring" />
            <p>{t('proto.web.processingGateway')}</p>
          </div>
        ) : (
          <>
            <div className="m-sheet-head">
              <h2>{t('proto.mobile.donateSheetTitle')}</h2>
              <button type="button" className="m-icon-btn" onClick={onClose} aria-label={t('common.close')}>
                <Icon name="x" size={18} />
              </button>
            </div>
            <div className="m-amounts">
              {quick.map((amount) => {
                const selected = draft.amountMinor === amount * 100;
                return (
                  <button
                    key={amount}
                    type="button"
                    className={cx('m-amount', selected && 'is-selected')}
                    onClick={() => draft.setAmountInput(f.number(amount, { useGrouping: false }))}
                  >
                    {f.number(amount)}
                  </button>
                );
              })}
            </div>
            <label className="m-field">
              <span>
                {t('donate.dedication')} <small>({t('common.optional')})</small>
              </span>
              <input
                maxLength={DEDICATION_MAX_LENGTH}
                value={draft.dedication}
                placeholder={t('donate.dedicationPlaceholder')}
                onChange={(event) => draft.setDedication(event.target.value)}
              />
            </label>
            <span className="m-label">{t('proto.mobile.payWith')}</span>
            <div className="m-methods" role="radiogroup">
              {methods.map((method) => (
                <button
                  key={method}
                  type="button"
                  role="radio"
                  aria-checked={draft.method === method}
                  className={cx('m-method', draft.method === method && 'is-selected', method === 'apple_pay' && 'm-method-apple')}
                  onClick={() => draft.setMethod(method)}
                >
                  <Icon name={METHOD_ICON[method]} size={18} />
                  <span>{t(`payment.methods.${method}`)}</span>
                  {draft.method === method && <Icon name="check" size={16} strokeWidth={2.4} className="m-method-check" />}
                </button>
              ))}
            </div>
            <Button
              block
              size="lg"
              icon={draft.method === 'apple_pay' ? 'scan-face' : 'lock'}
              disabled={!draft.canContinue}
              onClick={pay}
              className={draft.method === 'apple_pay' ? 'm-pay-apple' : undefined}
            >
              {t('donate.pay', { amount: draft.breakdown ? f.money(draft.breakdown.chargedMinor, draft.currency) : '' })}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** «اطلب الاطلاع على الوثائق», as on the website: name, WhatsApp and agreement to view only. */
function DocumentRequestSheet({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { t } = useT();
  const session = useProtoSession();
  const [name, setName] = useState(session.name ?? '');
  const [whatsapp, setWhatsapp] = useState(session.phone ? session.phone.replace(/^\+20/, '0') : '');
  const [agree, setAgree] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async () => {
    const parsed = documentRequestSchema.safeParse({ name: name.trim(), whatsapp: toE164(whatsapp.trim(), 'EG'), viewOnly: agree });
    if (!parsed.success) {
      setProblem(t('errors.VALIDATION_FAILED'));
      return;
    }
    try {
      await backend.client.requestDocuments(slug, parsed.data);
      setSent(true);
    } catch {
      setProblem(t('errors.generic'));
    }
  };

  return (
    <div className="m-sheet-root">
      <div className="m-sheet-overlay" onClick={onClose} aria-hidden />
      <div className="m-sheet" role="dialog" aria-modal="true" aria-label={t('case.requestDocs.title')}>
        <span className="m-grabber" aria-hidden />
        <div className="m-sheet-head">
          <h2>{sent ? t('case.requestDocs.sentTitle') : t('case.requestDocs.title')}</h2>
          <button type="button" className="m-icon-btn" onClick={onClose} aria-label={t('case.requestDocs.close')}>
            <Icon name="x" size={18} />
          </button>
        </div>
        {sent ? (
          <div className="m-docs-sent">
            <span className="result-icon">
              <Icon name="check" size={30} strokeWidth={2.4} />
            </span>
            <p>{t('case.requestDocs.sentBody')}</p>
            <Button block variant="outline" onClick={onClose}>
              {t('case.requestDocs.close')}
            </Button>
          </div>
        ) : (
          <>
            <p className="m-docs-body">{t('case.requestDocs.body')}</p>
            <label className="m-field">
              <span>{t('case.requestDocs.name')}</span>
              <input value={name} maxLength={80} autoComplete="name" onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="m-field">
              <span>{t('case.requestDocs.whatsapp')}</span>
              <input
                dir="ltr"
                type="tel"
                inputMode="tel"
                placeholder="01xxxxxxxxx"
                value={whatsapp}
                onChange={(event) => {
                  setWhatsapp(event.target.value);
                  setProblem(null);
                }}
              />
              <small>{t('case.requestDocs.whatsappHint')}</small>
            </label>
            <p className="m-docs-note">
              <Icon name="eye-off" size={16} /> {t('case.requestDocs.viewOnly')}
            </p>
            <Switch checked={agree} onChange={setAgree} label={t('case.requestDocs.agree')} />
            {problem && (
              <p className="m-docs-error" role="alert">
                {problem}
              </p>
            )}
            <Button block size="lg" icon="send" disabled={!agree} onClick={() => void send()}>
              {t('case.requestDocs.send')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function SuccessScreen({ response, onDone }: { response: CreateDonationResponse; onDone: () => void }) {
  const { t, f } = useT();
  const [contributing, setContributing] = useState(false);
  if (contributing) return <ContributeScreen onDone={onDone} />;
  return (
    <div className="m-screen m-result">
      <span className="result-icon">
        <Icon name="check" size={34} strokeWidth={2.4} />
      </span>
      <h1>{t('donate.successTitle')}</h1>
      <p>{t('donate.successBody', { amount: f.money(response.breakdown.netToCaseMinor, response.breakdown.caseCurrency) })}</p>
      <div className="m-receipt">
        <span>{t('donate.receiptNumber')}</span>
        <strong className="mono">{response.receiptNumber}</strong>
      </div>
      <div className="m-contribute-cta">
        <strong>
          <Icon name="heart" size={17} /> {t('contribute.cta.title')}
        </strong>
        <span>{t('contribute.cta.body')}</span>
        <Button block icon="heart" onClick={() => setContributing(true)}>
          {t('contribute.cta.button')}
        </Button>
      </div>
      <Button block size="lg" variant="ghost" onClick={onDone}>
        {t('proto.mobile.done')}
      </Button>
    </div>
  );
}

const CONTRIBUTION_POINTS: ReadonlyArray<['verify' | 'follow' | 'free', IconName]> = [
  ['verify', 'shield-check'],
  ['follow', 'clipboard-check'],
  ['free', 'hand-heart'],
];

/**
 * «ساهم معنا في يُسر» after a successful gift, as in the app: optional, no amount preselected, a separate
 * payment to the company with its own YSC receipt (paid on the spot on demo data).
 */
function ContributeScreen({ onDone }: { onDone: () => void }) {
  const { t, f } = useT();
  const [preset, setPreset] = useState<number | null>(null);
  const [other, setOther] = useState('');
  const [method, setMethod] = useState<ContributionMethod>('card');
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState<Contribution | null>(null);
  const otherMajor = other.trim() ? parseAmountInput(other) : null;
  const amountMinor = preset ?? (otherMajor === null ? null : toMinor(otherMajor, CONTRIBUTION_CURRENCY));
  const valid = amountMinor !== null && amountMinor >= CONTRIBUTION_MIN_MINOR && amountMinor <= CONTRIBUTION_MAX_MINOR;
  const money = (minor: number) => f.money(minor, CONTRIBUTION_CURRENCY, { fractionDigits: 0 });

  const pay = async () => {
    if (!valid || amountMinor === null) return;
    setPaying(true);
    const created = await backend.client.createContribution({ amountMinor, method, locale: 'ar' });
    setTimeout(() => {
      setPaying(false);
      setDone(created.contribution);
    }, 1_200);
  };

  if (done)
    return (
      <div className="m-screen m-result">
        <span className="result-icon">
          <Icon name="heart" size={32} strokeWidth={2.2} />
        </span>
        <h1>{t('contribute.thanksTitle')}</h1>
        <p>{t('contribute.thanksBody', { amount: money(done.amountMinor) })}</p>
        <div className="m-receipt">
          <span>{t('contribute.receiptNumber')}</span>
          <strong className="mono">{done.receiptNumber}</strong>
        </div>
        <Button block size="lg" onClick={onDone}>
          {t('contribute.done')}
        </Button>
      </div>
    );

  return (
    <div className="m-screen m-contribute">
      <section className="m-contribute-hero">
        <ScriptMark className="m-contribute-logo" height={36} ink="var(--primary-foreground)" />
        <small>{t('contribute.eyebrow')}</small>
        <h1>{t('contribute.headline')}</h1>
        <p>{t('contribute.lead')}</p>
      </section>
      <ul className="m-contribute-points">
        {CONTRIBUTION_POINTS.map(([key, icon]) => (
          <li key={key}>
            <span>
              <Icon name={icon} size={17} />
            </span>
            {t(`contribute.points.${key}`)}
          </li>
        ))}
      </ul>
      <span className="m-label">{t('contribute.amountLabel')}</span>
      <div className="m-amounts">
        {CONTRIBUTION_AMOUNTS_MINOR.map((value) => (
          <button
            key={value}
            type="button"
            className={cx('m-amount', preset === value && 'is-selected')}
            aria-pressed={preset === value}
            onClick={() => {
              setPreset(preset === value ? null : value);
              setOther('');
            }}
          >
            {f.number(value / 100)}
          </button>
        ))}
      </div>
      <label className="m-field">
        <span className="m-label">{t('contribute.otherAmount')}</span>
        <input
          inputMode="decimal"
          placeholder={t('contribute.otherPlaceholder')}
          value={other}
          onChange={(event) => {
            setOther(event.target.value);
            setPreset(null);
          }}
        />
      </label>
      <span className="m-label">{t('contribute.method')}</span>
      <div className="m-contribute-methods">
        {CONTRIBUTION_METHODS.map((option) => (
          <button key={option} type="button" className={cx('m-chip', method === option && 'is-active')} onClick={() => setMethod(option)}>
            <Icon name={METHOD_ICON[option]} size={15} /> {t(`payment.methods.${option}`)}
          </button>
        ))}
      </div>
      {amountMinor !== null && !valid && (
        <p className="m-docs-error" role="alert">
          {t('contribute.invalid', { min: money(CONTRIBUTION_MIN_MINOR), max: money(CONTRIBUTION_MAX_MINOR) })}
        </p>
      )}
      <Button block size="lg" icon="heart" disabled={!valid || paying} onClick={() => void pay()}>
        {paying ? t('contribute.processing') : valid && amountMinor !== null ? t('contribute.pay', { amount: money(amountMinor) }) : t('contribute.choose')}
      </Button>
      <Button block variant="ghost" disabled={paying} onClick={onDone}>
        {t('contribute.notNow')}
      </Button>
      <p className="m-contribute-note">{t('contribute.disclaimer')}</p>
    </div>
  );
}

function PendingScreen({ response, onDone }: { response: CreateDonationResponse; onDone: () => void }) {
  const { t, f } = useT();
  const action = response.action;
  return (
    <div className="m-screen m-result">
      <span className="result-icon result-pending">
        <Icon name={action.type === 'fawry_reference' ? 'store' : 'landmark'} size={30} />
      </span>
      <h1>{action.type === 'fawry_reference' ? t('donate.fawryTitle') : t('donate.instapayTitle')}</h1>
      <div className="m-receipt">
        <span>{action.type === 'fawry_reference' ? t('donate.fawryReference') : t('donate.instapayAddress')}</span>
        <strong className="mono">
          {action.type === 'fawry_reference' ? groupDigits(action.referenceNumber) : action.type === 'bank_transfer' ? action.ipa : ''}
        </strong>
        <span>{f.money(response.breakdown.chargedMinor, response.breakdown.currency)}</span>
      </div>
      <p>{action.type === 'fawry_reference' ? t('donate.fawryBody') : t('donate.instapayBody')}</p>
      <Button block size="lg" onClick={onDone}>
        {t('proto.mobile.done')}
      </Button>
    </div>
  );
}

/**
 * «عطائي» in four sections: the cases the donor helped (with when they gave), their receipts (each opens the
 * thank-you card), their payment history (amount, how they paid, status) and cases like the ones they gave to.
 */
function DonationsScreen({ onOpen }: { onOpen: (slug: string) => void }) {
  const { t, f } = useT();
  const l = useL();
  const now = useNow();
  const signedIn = useProtoSession().phone !== null;
  // Signed in: the account's gifts and updates. A guest: only what they gave in this visit, and no updates.
  const mine = useRead((read) => read.myDonations().filter((donation) => signedIn || guestGifts.has(donation.id)));
  const notifications = useRead((read) =>
    signedIn
      ? read
          .myNotifications()
          .filter((item) => item.kind !== 'receipt')
          .sort((a, b) => b.at.localeCompare(a.at))
      : [],
  );
  const [receipt, setReceipt] = useState<ReceiptCardData | null>(null);
  const [video, setVideo] = useState<{ url: string; title: string } | null>(null);
  const paid = mine.filter((donation) => donation.status === 'succeeded');

  // One row per case, newest gift first, with how many times and when the donor last gave.
  const helped = useRead((read) => {
    const byCase = new Map<string, { item: CaseSummary; count: number; last: string }>();
    for (const donation of mine) {
      if (donation.status !== 'succeeded') continue;
      const at = donation.succeededAt ?? donation.createdAt;
      const entry = byCase.get(donation.caseId);
      if (entry) {
        entry.count += 1;
        if (at > entry.last) entry.last = at;
        continue;
      }
      const item = read.caseBySlug(donation.caseSlug);
      if (item) byCase.set(donation.caseId, { item, count: 1, last: at });
    }
    return [...byCase.values()].sort((a, b) => b.last.localeCompare(a.last));
  });

  // Open cases in the categories the donor gave to (most given first), leaving out the ones they already helped.
  const suggested = useRead((read) => {
    const weight = new Map<CaseCategory, number>();
    for (const { item, count } of helped) weight.set(item.category, (weight.get(item.category) ?? 0) + count);
    const categories = [...weight.entries()].sort((a, b) => b[1] - a[1]).map(([category]) => category);
    const given = new Set(helped.map(({ item }) => item.id));
    const pool = read.cases({ categories, limit: 40 }).items.filter((item) => !given.has(item.id) && item.raisedMinor < item.goalMinor);
    // Take turns between categories so one doesn't fill every slot.
    const queues = categories.map((category) => pool.filter((item) => item.category === category));
    const picked: CaseSummary[] = [];
    while (picked.length < 4 && queues.some((queue) => queue.length > 0))
      for (const queue of queues) if (queue.length > 0 && picked.length < 4) picked.push(queue.shift()!);
    return picked;
  });

  return (
    <div className="m-screen">
      <h1 className="m-title">{t('mobile.tabs.donations')}</h1>
      {receipt && <ReceiptCelebration key={receipt.receiptNumber} receipt={receipt} onClose={() => setReceipt(null)} />}
      {video &&
        createPortal(<VideoSheet url={video.url} title={video.title} onClose={() => setVideo(null)} />, document.querySelector('.m-app') ?? document.body)}

      {!signedIn && (
        <div className="m-guest">
          <p className="m-hint">{t('mobile.signIn.guestHint')}</p>
          <button type="button" className="m-signin-btn" onClick={() => setProtoSession({ phone: null, name: null, skipped: false })}>
            <Icon name="lock" size={17} /> {t('mobile.signIn.signIn')}
          </button>
        </div>
      )}
      {signedIn && mine.length === 0 && <p className="m-hint">{t('mobile.donationsPage.empty')}</p>}

      {notifications.length > 0 && (
        <DonationsSection title={t('mobile.donationsPage.updates')} count={notifications.length}>
          {(limit) =>
            notifications
              .slice(0, limit)
              .map((notification) => (
                <UpdateRow
                  key={notification.id}
                  notification={notification}
                  now={now}
                  onOpen={() => onOpen(notification.caseSlug)}
                  onVideo={(url) => setVideo({ url, title: l(notification.caseTitle) ?? '' })}
                />
              ))
          }
        </DonationsSection>
      )}

      {helped.length > 0 && (
        <DonationsSection title={t('mobile.donationsPage.cases')} count={helped.length}>
          {(limit) =>
            helped.slice(0, limit).map(({ item, count, last }) => (
              <button key={item.id} type="button" className="m-row m-helped" onClick={() => onOpen(item.slug)}>
                <span className="m-row-thumb">
                  <CaseCover category={item.category} seed={item.coverSeed} centered />
                </span>
                <span className="m-row-body">
                  <strong>{l(item.title)}</strong>
                  <DonationProgress raisedMinor={item.raisedMinor} goalMinor={item.goalMinor} currency={item.currency} size="sm" showAmounts={false} />
                  <span className="m-row-meta">
                    <span>
                      <Icon name="clock" size={13} />{' '}
                      {count > 1
                        ? t('mobile.donationsPage.donatedTimes', { donations: t('units.donations', { count }), when: f.dateTime(last) })
                        : t('mobile.donationsPage.donatedAt', { when: f.dateTime(last) })}
                    </span>
                  </span>
                </span>
              </button>
            ))
          }
        </DonationsSection>
      )}

      {paid.length > 0 && (
        <DonationsSection title={t('mobile.donationsPage.receipts')} count={paid.length}>
          {(limit) =>
            paid.slice(0, limit).map((donation) => (
              <button
                key={donation.id}
                type="button"
                className="m-gift m-receipt-row"
                onClick={() =>
                  setReceipt({
                    receiptNumber: donation.receiptNumber,
                    caseTitle: donation.caseTitle,
                    amountMinor: donation.chargedMinor,
                    currency: donation.currency,
                  })
                }
              >
                <span className="m-gift-icon m-receipt-icon">
                  <Icon name="receipt" size={18} />
                </span>
                <span className="m-gift-body">
                  <strong className="mono" dir="ltr">
                    {donation.receiptNumber}
                  </strong>
                  <small>{l(donation.caseTitle)}</small>
                </span>
                <Icon name="forward" size={16} />
              </button>
            ))
          }
        </DonationsSection>
      )}

      {mine.length > 0 && (
        <DonationsSection title={t('mobile.donationsPage.payments')} count={mine.length}>
          {(limit) =>
            mine.slice(0, limit).map((donation) => (
              <div key={donation.id} className="m-gift m-payment">
                <span className="m-gift-icon">
                  <Icon name={METHOD_ICON[donation.method]} size={18} />
                </span>
                <span className="m-gift-body">
                  <strong>
                    {t(`payment.methods.${donation.method}`)} · {t(`payment.providers.${donation.provider}`)}
                  </strong>
                  <small>
                    {f.dateTime(donation.succeededAt ?? donation.createdAt)} · {t(`donationStatus.${donation.status}`)}
                  </small>
                </span>
                <b>{f.money(donation.chargedMinor, donation.currency)}</b>
              </div>
            ))
          }
        </DonationsSection>
      )}

      {suggested.length > 0 && (
        <section className="m-section">
          <div className="m-section-head m-section-head-stack">
            <h2>{t('mobile.donationsPage.suggested')}</h2>
            <small>{t('mobile.donationsPage.suggestedHint')}</small>
          </div>
          <div className="m-list">
            {suggested.map((item) => (
              <CaseRow key={item.id} item={item} onOpen={onOpen} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** A «عطائي» section that shows its first three rows and opens to all of them. */
const UPDATE_ICON: Record<Exclude<DonorNotification['kind'], 'receipt'>, IconName> = {
  funded: 'gift',
  disbursed: 'landmark',
  closed: 'check',
  message: 'message',
};

/** One line of «آخر تحديثات تبرعاتك»: funded, paid out, closed, or a message (and video) from the team. */
function UpdateRow({
  notification,
  now,
  onOpen,
  onVideo,
}: {
  notification: DonorNotification;
  now: number;
  onOpen: () => void;
  onVideo: (url: string) => void;
}) {
  const { t, f } = useT();
  const l = useL();
  const title = l(notification.caseTitle) ?? '';
  const kind = notification.kind === 'receipt' ? 'funded' : notification.kind;
  const headline =
    kind === 'funded'
      ? t('portal.notificationFunded', { title })
      : kind === 'disbursed'
        ? t('portal.notificationDisbursed', {
            amount: notification.amountMinor && notification.currency ? f.money(notification.amountMinor, notification.currency) : '',
            payee: l(notification.payee) ?? '',
            title,
          })
        : kind === 'closed'
          ? t('portal.notificationClosed', { title })
          : t(notification.videoUrl ? 'portal.notificationVideo' : 'portal.notificationMessage', { title });
  return (
    <div className={cx('m-update', `m-update-${kind}`)}>
      <button type="button" className="m-update-main" onClick={onOpen}>
        <span className="m-update-icon">
          <Icon name={notification.videoUrl ? 'play' : UPDATE_ICON[kind]} size={18} />
        </span>
        <span className="m-update-text">
          <strong>{headline}</strong>
          {notification.text && <span dir="auto">{notification.text}</span>}
          <small>{f.relative(notification.at, now)}</small>
        </span>
      </button>
      {notification.videoUrl && (
        <button type="button" className="m-update-video" onClick={() => onVideo(notification.videoUrl!)}>
          <Icon name="play" size={15} /> {t('mobile.donationsPage.watchVideo')}
        </button>
      )}
    </div>
  );
}

/** The team's thank-you video, played in the app (the real app uses expo-video full screen). */
function VideoSheet({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const { t } = useT();
  return (
    <div className="m-sheet-root">
      <div className="m-sheet-overlay" onClick={onClose} aria-hidden />
      <div className="m-sheet" role="dialog" aria-modal="true" aria-label={t('mobile.donationsPage.videoTitle')}>
        <span className="m-grabber" aria-hidden />
        <div className="m-sheet-head">
          <h2>{t('mobile.donationsPage.videoTitle')}</h2>
          <button type="button" className="m-icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <p className="m-docs-body">{title}</p>
        <video className="m-video" src={url} controls autoPlay playsInline />
      </div>
    </div>
  );
}

function DonationsSection({ title, count, children }: { title: string; count: number; children: (limit: number) => ReactNode }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <section className="m-section">
      <div className="m-section-head">
        <h2>{title}</h2>
        {count > 3 && (
          <button type="button" onClick={() => setOpen(!open)}>
            {open ? t('mobile.donationsPage.showLess') : t('mobile.donationsPage.showAll', { count })}
          </button>
        )}
      </div>
      <div className="m-list">{children(open ? count : 3)}</div>
    </section>
  );
}

function ProfileScreen() {
  const { t } = useT();
  const l = useL();
  const { locale, setLocale, colorMode, setColorMode } = usePrototype();
  const [push, setPush] = useState(true);
  const [anonymous, setAnonymous] = useGiveAnonymously();
  const session = useProtoSession();
  const dark = colorMode === 'dark' || (colorMode === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  return (
    <div className="m-screen">
      {session.phone ? (
        <div className="m-profile">
          <Avatar name={session.name ?? l(backend.currentDonor.name) ?? ''} size={64} tone={2} />
          <strong>{session.name ?? l(backend.currentDonor.name)}</strong>
          <span className="mono" dir="ltr">
            {session.phone}
          </span>
          <button type="button" className="m-profile-out" onClick={() => setProtoSession({ phone: null, name: null, skipped: false })}>
            <Icon name="log-out" size={16} /> {t('account.signOut')}
          </button>
        </div>
      ) : (
        <div className="m-profile">
          <Avatar name="?" size={64} tone={2} />
          <span className="m-hint">{t('mobile.signIn.guestHint')}</span>
          <button type="button" className="m-signin-btn" onClick={() => setProtoSession({ phone: null, name: null, skipped: false })}>
            <Icon name="lock" size={17} /> {t('mobile.signIn.signIn')}
          </button>
        </div>
      )}
      <div className="m-settings">
        <span className="m-label">{t('mobile.settings')}</span>
        <div className="m-setting">
          <span>
            <Icon name="languages" size={18} /> {t('nav.language')}
          </span>
          <Segmented
            size="sm"
            label={t('nav.language')}
            value={locale}
            onChange={setLocale}
            options={[
              { value: 'ar', label: 'العربية' },
              { value: 'en', label: 'English' },
            ]}
          />
        </div>
        <p className="m-hint">{t('proto.mobile.restartNote')}</p>
        <div className="m-setting">
          <Switch checked={Boolean(dark)} onChange={(on) => setColorMode(on ? 'dark' : 'light')} label={t('mobile.darkMode')} />
        </div>
        <div className="m-setting">
          <Switch checked={push} onChange={setPush} label={t('mobile.notifications')} />
        </div>
        <div className="m-setting">
          <Switch checked={anonymous} onChange={setAnonymous} label={t('proto.mobile.giveAnonymously')} />
        </div>
        <p className="m-hint">{t('proto.mobile.giveAnonymouslyHint')}</p>
        <button type="button" className="m-setting m-link">
          <span>
            <Icon name="message" size={18} /> {t('mobile.support')}
          </span>
          <Icon name="forward" size={16} />
        </button>
        <div className="m-setting">
          <span>
            <Icon name="info" size={18} /> {t('proto.mobile.version')}
          </span>
          <span className="mono muted">1.0.0</span>
        </div>
      </div>
    </div>
  );
}
