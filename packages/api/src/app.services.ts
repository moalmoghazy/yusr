/**
 * Composition root: builds every framework-free service from the configuration.
 * NestJS registers what this returns (core.module.ts); tests and scripts can call it
 * directly. PostgreSQL, Redis, S3 and the real gateways are loaded lazily, so memory
 * mode (YUSR_STORAGE=memory) runs with none of them installed or reachable.
 */
import { AdminQueries, TeamService } from './admin/admin.queries';
import { AuthService } from './auth/auth.service';
import { MeQueries } from './auth/me.queries';
import { OAuthVerifier } from './auth/oauth';
import { DEFAULT_OTP, OtpService, type OtpSender } from './auth/otp.service';
import { CasesService } from './cases/cases.service';
import { DocumentRequestsService } from './cases/document-requests.service';
import { FollowupsService } from './cases/followups.service';
import { ContributorMessagesService } from './cases/contributor-messages.service';
import { OversightService } from './admin/oversight.service';
import { VerificationService } from './cases/verification.service';
import { FieldCipher } from './common/cipher';
import { systemClock, type Clock } from './common/clock';
import { newId, type IdGenerator } from './common/ids';
import { MemoryKv, RedisKv, type KeyValueStore, type RedisLike } from './common/kv';
import { RateLimiter } from './common/rate-limit';
import type { AppConfig } from './config/env';
import { MemoryDatabase } from './db/memory';
import type { Database } from './db/ports';
import { seedDemo } from './db/seed';
import { DocumentsService } from './documents/documents.service';
import { DevStorage, type ObjectStorage } from './documents/storage';
import { ContributionsService } from './contributions/contributions.service';
import { DEFAULT_CHECKOUT_WINDOWS, DonationsService } from './donations/donations.service';
import { PayoutsService } from './finance/payouts.service';
import { PartnersService } from './partners/partners.service';
import { RefundsService } from './finance/refunds.service';
import { BaserowClient } from './integrations/baserow';
import { Analytics } from './integrations/posthog';
import { SlackNotifier } from './integrations/slack';
import { DemoChannels, HttpChannels, LogChannels, type Channels } from './notifications/channels';
import { Dispatcher } from './notifications/dispatcher';
import { OutboxWorker } from './notifications/outbox.worker';
import { RefreshingFx, StaticFx, type FxProvider } from './payments/fx';
import type { PaymentGateway } from './payments/gateway';
import { FawryGateway } from './payments/gateways/fawry.gateway';
import { InstapayGateway } from './payments/gateways/instapay.gateway';
import { MoyasarGateway } from './payments/gateways/moyasar.gateway';
import { PaymobGateway } from './payments/gateways/paymob.gateway';
import { SimulatedGateway } from './payments/gateways/simulated.gateway';
import { StripeGateway } from './payments/gateways/stripe.gateway';
import { GatewayRegistry } from './payments/registry';

export interface Services {
  config: AppConfig;
  clock: Clock;
  ids: IdGenerator;
  db: Database;
  kv: KeyValueStore;
  limiter: RateLimiter;
  cipher: FieldCipher;
  storage: ObjectStorage;
  /** Set when no object storage is configured: the API serves /dev-storage itself. */
  devStorage: DevStorage | null;
  channels: Channels & OtpSender;
  /**
   * On demo data (YUSR_STORAGE=memory: `pnpm dev:demo` and the public demo) every message is also kept
   * for the hub's «الرسائل المرسلة» page; null on a real deployment.
   */
  demoOutbox: DemoChannels | null;
  fx: FxProvider;
  gateways: GatewayRegistry;
  simulators: ReadonlyMap<string, SimulatedGateway>;
  auth: AuthService;
  me: MeQueries;
  cases: CasesService;
  partners: PartnersService;
  /** Follow-up after funding («متابعة ما بعد الصرف»). */
  followups: FollowupsService;
  contributorMessages: ContributorMessagesService;
  /** «اطلب الاطلاع على الوثائق»: visitors ask, staff send the documents on WhatsApp. */
  documentRequests: DocumentRequestsService;
  verification: VerificationService;
  donations: DonationsService;
  /** «ساهم معنا في يُسر»: optional contributions to the company, apart from donations. */
  contributions: ContributionsService;
  payouts: PayoutsService;
  refunds: RefundsService;
  documents: DocumentsService;
  admin: AdminQueries;
  /** «قسم المراجعة والتدقيق على العمل» (super admin only). */
  oversight: OversightService;
  team: TeamService;
  dispatcher: Dispatcher;
  worker: OutboxWorker;
  /** Pings the database and the key-value store (readiness probe). */
  ready(): Promise<{ database: boolean; cache: boolean }>;
  close(): Promise<void>;
}

async function createDatabase(config: AppConfig, clock: Clock, cipher: FieldCipher): Promise<{ db: Database; close: () => Promise<void> }> {
  if (config.storage === 'memory') {
    const db = new MemoryDatabase(() => clock.now());
    await db.seed((tx) => seedDemo(tx, { now: clock.now(), cipher, codePepper: config.crypto.nationalIdPepper }).then(() => undefined));
    return { db, close: async () => undefined };
  }
  const [{ Pool }, { drizzle }, { DrizzleDatabase }, { schema }] = await Promise.all([
    import('pg'),
    import('drizzle-orm/node-postgres'),
    import('./db/drizzle'),
    import('./db/schema'),
  ]);
  const pool = new Pool({ connectionString: config.databaseUrl, max: 20, idleTimeoutMillis: 30_000, application_name: 'yusr-api' });
  return { db: new DrizzleDatabase(drizzle(pool, { schema })), close: () => pool.end() };
}

async function createKv(config: AppConfig, clock: Clock): Promise<{ kv: KeyValueStore; close: () => Promise<void> }> {
  if (!config.redisUrl) return { kv: new MemoryKv(clock), close: async () => undefined };
  const { Redis } = await import('ioredis');
  const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 2, enableAutoPipelining: true });
  return { kv: new RedisKv(redis as unknown as RedisLike), close: async () => void (await redis.quit()) };
}

async function createStorage(config: AppConfig, clock: Clock): Promise<ObjectStorage> {
  if (!config.storageBuckets) return new DevStorage(config.urls.api, { now: () => clock.now().getTime() });
  const { S3Storage } = await import('./documents/s3.storage');
  const buckets = config.storageBuckets;
  return new S3Storage({
    endpoint: buckets.endpoint,
    region: buckets.region,
    accessKeyId: buckets.accessKeyId,
    secretAccessKey: buckets.secretAccessKey,
    buckets: { private: buckets.privateBucket, public: buckets.publicBucket },
    publicBaseUrl: buckets.publicBaseUrl,
  });
}

function createGateways(config: AppConfig): { gateways: GatewayRegistry; simulators: Map<string, SimulatedGateway> } {
  const payments = config.payments;
  const simulators = new Map<string, SimulatedGateway>();
  const list: PaymentGateway[] = [new InstapayGateway(payments.instapay)];
  if (payments.mode === 'simulated') {
    for (const provider of ['paymob', 'fawry', 'stripe', 'moyasar'] as const) {
      const gateway = new SimulatedGateway(provider, { apiBaseUrl: config.urls.api, secret: payments.simulatorSecret });
      simulators.set(provider, gateway);
      list.push(gateway);
    }
  } else {
    if (payments.paymob) list.push(new PaymobGateway(payments.paymob));
    if (payments.fawry) list.push(new FawryGateway(payments.fawry));
    if (payments.stripe) list.push(new StripeGateway(payments.stripe));
    if (payments.moyasar) list.push(new MoyasarGateway(payments.moyasar));
  }
  return { gateways: new GatewayRegistry(list), simulators };
}

export async function createServices(config: AppConfig, options: { clock?: Clock; ids?: IdGenerator; log?: (line: string) => void } = {}): Promise<Services> {
  const clock = options.clock ?? systemClock;
  const ids = options.ids ?? newId;
  const cipher = new FieldCipher(config.crypto.dataKeyBase64);
  const [{ db, close: closeDb }, { kv, close: closeKv }, storage] = await Promise.all([
    createDatabase(config, clock, cipher),
    createKv(config, clock),
    createStorage(config, clock),
  ]);
  const limiter = new RateLimiter(kv);
  const messaging = config.messaging;
  const http =
    messaging.email || messaging.sms || messaging.whatsapp
      ? new HttpChannels({
          email: messaging.email ?? undefined,
          sms: messaging.sms ?? undefined,
          whatsapp: messaging.whatsapp ?? undefined,
        })
      : null;
  // Demo data keeps a record of every message and still uses a real provider when one is set up
  // (free test accounts: docs/GUIDE.ar.md); a real deployment sends through the providers only.
  const log = new LogChannels(options.log, { reveal: config.nodeEnv !== 'production' && !config.demo, now: () => clock.now() });
  const demoOutbox = config.storage === 'memory' ? new DemoChannels(log, http, options.log ?? ((line) => console.error(line))) : null;
  const channels: Channels & OtpSender = demoOutbox ?? http ?? log;
  const fx: FxProvider = config.payments.fxFeedUrl ? new RefreshingFx({ url: config.payments.fxFeedUrl }) : new StaticFx();
  if (fx instanceof RefreshingFx) fx.start();
  const { gateways, simulators } = createGateways(config);

  const otp = new OtpService(kv, limiter, channels, clock, {
    ...DEFAULT_OTP,
    pepper: config.auth.otpPepper,
    revealCode: config.demo,
    countryCodes: config.auth.otpCountryCodes,
    hourlyBudget: config.auth.otpHourlyBudget,
  });
  const oauth = new OAuthVerifier({ clientIds: { google: config.auth.googleClientIds, apple: config.auth.appleClientIds } }, clock);
  const auth = new AuthService({
    db,
    otp,
    oauth,
    cipher,
    clock,
    ids,
    config: {
      jwtSecrets: config.auth.jwtSecrets,
      activeKeyId: config.auth.activeKeyId,
      issuer: config.auth.issuer,
      audience: 'yusr-api',
      accessTtlSeconds: config.auth.accessTtlSeconds,
      refreshTtlDays: config.auth.refreshTtlDays,
    },
  });
  // The codes' keyed hash reuses the national-ID pepper, domain-separated ("yusr-code:" prefix).
  const partners = new PartnersService({ db, cipher, clock, ids, limiter, config: { codePepper: config.crypto.nationalIdPepper } });
  const cases = new CasesService({ db, cipher, clock, ids, partners, config: { nationalIdPepper: config.crypto.nationalIdPepper } });
  const followups = new FollowupsService({ db, clock, ids });
  const contributorMessages = new ContributorMessagesService({ db, clock, ids });
  const documentRequests = new DocumentRequestsService({ db, clock, ids });
  const verification = new VerificationService({ db, cases, clock, ids });
  const webHost = new URL(config.urls.web).host;
  const contributions = new ContributionsService({
    db,
    gateways,
    clock,
    ids,
    config: {
      publicApiUrl: config.urls.api,
      allowedReturnHosts: [webHost, new URL(config.urls.admin).host],
      defaultReturnUrl: `${config.urls.web.replace(/\/$/, '')}/ar`,
      appScheme: 'yusr',
      receiptSecret: config.crypto.receiptSecret,
      checkoutWindowMs: DEFAULT_CHECKOUT_WINDOWS.hosted,
    },
  });
  const donations = new DonationsService({
    db,
    gateways,
    contributions,
    fx,
    clock,
    ids,
    config: {
      publicApiUrl: config.urls.api,
      publicWebUrl: config.urls.web,
      allowedReturnHosts: [webHost, new URL(config.urls.admin).host],
      appScheme: 'yusr',
      receiptSecret: config.crypto.receiptSecret,
      feePolicy: 'case_absorbs',
      checkoutWindowMs: DEFAULT_CHECKOUT_WINDOWS,
    },
  });
  const payouts = new PayoutsService({ db, clock, ids });
  const refunds = new RefundsService({ db, gateways, clock, ids });
  const documents = new DocumentsService({ db, storage, limiter, clock, ids, partners });
  const admin = new AdminQueries({ db, cases, donations, fx, clock });
  const oversight = new OversightService({ db, clock, ids, cases, admin, followups });
  const team = new TeamService(db, clock);
  const me = new MeQueries({ db, clock, chatwootHmacToken: config.ops.chatwootHmacToken });
  const dispatcher = new Dispatcher({
    db,
    channels,
    slack: new SlackNotifier(config.ops.slack),
    baserow: new BaserowClient(config.ops.baserow),
    analytics: new Analytics(config.ops.posthog),
    links: { web: config.urls.web, admin: config.urls.admin },
    receiptLink: (donationId, locale) => donations.receiptLink(donationId, locale),
    clock: () => clock.now(),
  });
  const worker = new OutboxWorker(db, dispatcher, donations, clock);

  return {
    config,
    clock,
    ids,
    db,
    kv,
    limiter,
    cipher,
    storage,
    devStorage: storage instanceof DevStorage ? storage : null,
    channels,
    demoOutbox,
    fx,
    gateways,
    simulators,
    auth,
    me,
    cases,
    partners,
    followups,
    contributorMessages,
    documentRequests,
    verification,
    donations,
    contributions,
    payouts,
    refunds,
    documents,
    admin,
    oversight,
    team,
    dispatcher,
    worker,
    async ready() {
      const [database, cache] = await Promise.all([
        db.read.reports.caseCounts().then(
          () => true,
          () => false,
        ),
        kv.set('health:ping', '1', { ttlSeconds: 5 }).then(
          () => true,
          () => false,
        ),
      ]);
      return { database, cache };
    },
    async close() {
      worker.stop();
      if (fx instanceof RefreshingFx) fx.stop();
      await Promise.allSettled([closeDb(), closeKv()]);
    },
  };
}

export const SERVICES = Symbol('SERVICES');
