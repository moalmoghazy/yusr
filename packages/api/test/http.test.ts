/**
 * End to end over real HTTP: the endpoint table served by dispatch(), driven by the
 * @yusr/sdk client the apps use, against the in-memory service graph (seeded demo data,
 * simulated gateways, dev object storage). Covers the contract between SDK and API,
 * auth and two-factor, maker-checker finance, uploads, caching, limits and errors.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import type { CreateDonationRequest } from '@yusr/core';
import { ApiError, createHttpAdminClient, createHttpAuthClient, createHttpClient } from '@yusr/sdk';
import { createServices, type Services } from '../src/app.services';
import { totpAt } from '../src/auth/totp';
import { ManualClock } from '../src/common/clock';
import { loadConfig } from '../src/config/env';
import { DEMO_PARTNER_REGISTRY, DEMO_PARTNERS } from '@yusr/sdk/mock';
import { DEMO_TOTP_SECRET } from '../src/db/seed';
import { fullPath } from '../src/http/endpoint';
import { ENDPOINTS } from '../src/http/endpoints';
import type { LogChannels } from '../src/notifications/channels';
import { serve, type TestServer } from './support/http-server';

let services: Services;
let server: TestServer;
let api: string;
/** Starts at the real time (seed dates stay recent) and moves only when a test says so. */
const clock = new ManualClock(new Date());

before(async () => {
  let current: Services | null = null;
  server = await serve(ENDPOINTS, () => current!);
  api = `${server.url}/v1`;
  current = services = await createServices(
    loadConfig({ YUSR_STORAGE: 'memory', PUBLIC_API_URL: server.url, PUBLIC_WEB_URL: 'http://localhost:3000', PUBLIC_ADMIN_URL: 'http://localhost:3001' }),
    { clock, log: () => undefined },
  );
});

after(async () => {
  assert.deepEqual(server.errors, [], 'no request failed unexpectedly (5xx)');
  await services.close();
  await server.close();
});

// ---------------------------------------------------------------------------- helpers

async function call(
  method: string,
  path: string,
  init: { body?: unknown; token?: string; headers?: Record<string, string>; form?: Record<string, string> } = {},
) {
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  if (init.token) headers['authorization'] = `Bearer ${init.token}`;
  let body: string | undefined;
  if (init.form) {
    headers['content-type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(init.form).toString();
  } else if (init.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(init.body);
  }
  const response = await fetch(path.startsWith('http') ? path : `${server.url}${path}`, { method, headers, body, redirect: 'manual' });
  const text = await response.text();
  let json: any;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, headers: response.headers, text, json };
}

function lastCode(phone: string): string {
  const sms = [...(services.channels as LogChannels).sent].reverse().find((message) => message.to === phone && message.channel === 'sms');
  const code = sms && /\b(\d{6})\b/.exec(sms.text)?.[1];
  assert.ok(code, `an SMS code was sent to ${phone}`);
  return code;
}

/** Signs in through the SDK's auth client, exactly as the control hub and the mobile app do. */
async function signIn(phone: string, options: { totp?: boolean; name?: string } = {}) {
  const auth = authClient();
  const challenge = await auth.requestOtp(phone);
  assert.ok(challenge.expiresInSeconds > 0 && challenge.resendInSeconds > 0);
  return auth.verifyOtp({
    phone,
    code: lastCode(phone),
    ...(options.totp ? { totp: totpAt(DEMO_TOTP_SECRET, clock.now()) } : {}),
    ...(options.name ? { name: options.name } : {}),
  });
}

async function staffPhone(id: string): Promise<string> {
  const staff = await services.db.read.users.staff();
  const member = staff.find((user) => user.email === `${id}@yusr.example`);
  assert.ok(member?.phone, `seeded staff member ${id}`);
  return member.phone;
}

const clientFor = (token?: string) => createHttpClient({ baseUrl: api, getAccessToken: () => token ?? null, locale: 'ar' });
const authClient = () => createHttpAuthClient({ baseUrl: api, locale: 'en' });
const adminFor = (token: string) => createHttpAdminClient({ baseUrl: api, getAccessToken: () => token });

async function isApiError(promise: Promise<unknown>, code: string, status: number) {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof ApiError, String(error));
    assert.equal(error.code, code);
    assert.equal(error.status, status);
    return true;
  });
}

/** Pays a simulated checkout the way a donor would: open the page, press the button, follow the redirect. */
async function payCheckout(url: string, outcome: 'succeeded' | 'failed' = 'succeeded') {
  const page = await call('GET', url);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type') ?? '', /text\/html/);
  const done = await call('POST', url, { form: { outcome } });
  assert.equal(done.status, 303);
  return { page, location: done.headers.get('location')! };
}

async function donationRequest(overrides: Partial<CreateDonationRequest> = {}): Promise<CreateDonationRequest> {
  const page = await clientFor().listCases({ limit: 5 });
  const target = page.items.find((item) => item.currency === 'EGP')!;
  return {
    caseId: target.id,
    amountMinor: 500_00,
    currency: 'EGP',
    method: 'card',
    coverFees: true,
    anonymous: false,
    type: 'sadaqah',
    dedication: null,
    donor: { name: 'منى', email: 'mona@example.com', phone: null },
    locale: 'ar',
    returnUrl: null,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------- tests

describe('public catalog', () => {
  it('serves guests from the catalog, with shared caching and validated filters', async () => {
    const client = clientFor();
    const stats = await client.stats();
    assert.ok(stats.raisedMinor > 0 && stats.casesFunded > 0 && stats.donors > 0);

    const first = await call('GET', '/v1/stats');
    const second = await call('GET', '/v1/stats');
    assert.equal(second.headers.get('x-cache'), 'hit');
    assert.match(second.headers.get('cache-control') ?? '', /^public, max-age=60/);
    assert.equal(second.text, first.text);

    const medical = await client.listCases({ categories: ['medical'], limit: 5 });
    assert.ok(medical.items.length > 0 && medical.items.every((item) => item.category === 'medical'));
    const detail = await client.getCase(medical.items[0]!.slug);
    assert.equal(detail?.id, medical.items[0]!.id);
    assert.equal(await client.getCase('no-such-case'), null);

    const invalid = await call('GET', '/v1/cases?limit=500&categories=spaceships');
    assert.equal(invalid.status, 422);
    assert.equal(invalid.json.error.code, 'VALIDATION_FAILED');
    assert.deepEqual([...invalid.json.error.details.fields].sort(), ['categories.0', 'limit']);
    assert.equal(invalid.headers.get('cache-control'), 'no-store');
  });
});

describe('giving', () => {
  it('takes a guest donation through the hosted checkout to a receipt, idempotently', async () => {
    const client = clientFor();
    const request = await donationRequest();
    const created = await client.createDonation(request, { idempotencyKey: 'e2e-guest-donation-0001' });
    assert.equal(created.status, 'requires_action');
    assert.ok(created.action.type === 'redirect' && created.action.url.startsWith(`${server.url}/v1/dev/checkout/${created.receiptNumber}?`));

    const replay = await client.createDonation(request, { idempotencyKey: 'e2e-guest-donation-0001' });
    assert.equal(replay.donationId, created.donationId, 'same key and body → same donation');
    await isApiError(client.createDonation({ ...request, amountMinor: 900_00 }, { idempotencyKey: 'e2e-guest-donation-0001' }), 'IDEMPOTENCY_CONFLICT', 409);

    const url = created.action.type === 'redirect' ? created.action.url : '';
    const forged = await call('GET', url.replace(/sig=[^&]+/, 'sig=0000000000000000000000000000dead'));
    assert.equal(forged.status, 403, 'a checkout link with a forged return address is refused');

    const { page, location } = await payCheckout(url);
    assert.ok(page.text.includes(created.receiptNumber));
    assert.match(page.headers.get('content-security-policy') ?? '', /form-action 'self' http:\/\/localhost:3000/);
    assert.ok(location.startsWith(`http://localhost:3000/ar/receipt?donation=${created.donationId}&token=`));

    const receipt = await client.getDonation(created.donationId, created.receiptToken);
    assert.equal(receipt.status, 'succeeded');
    assert.equal(receipt.chargedMinor, created.breakdown.chargedMinor);
    await isApiError(client.getDonation(created.donationId), 'NOT_FOUND', 404);
    await isApiError(client.getDonation(created.donationId, 'x'.repeat(40)), 'NOT_FOUND', 404);
  });

  it('refuses donations that break the rules, with a code the app can translate', async () => {
    const client = clientFor();
    await isApiError(client.createDonation(await donationRequest({ amountMinor: 1 }), { idempotencyKey: 'e2e-too-small-000001' }), 'AMOUNT_TOO_LOW', 422);
    const missingKey = await call('POST', '/v1/donations', { body: await donationRequest() });
    assert.equal(missingKey.status, 422);
    assert.equal(missingKey.json.error.details.field, 'Idempotency-Key');
    const malformed = await call('POST', '/v1/donations', {
      body: { caseId: 'not-a-uuid', amountMinor: -5 },
      headers: { 'idempotency-key': 'e2e-malformed-00001' },
    });
    assert.equal(malformed.status, 422);
    assert.ok(malformed.json.error.details.fields.includes('caseId'));
  });
});

describe('accounts', () => {
  const phone = '+201099887766';

  it('signs a donor in with a phone code, rotates the session and shows their own giving', async () => {
    const session = await signIn(phone, { name: 'Omar' });
    assert.deepEqual(session.user.roles, ['donor']);
    const again = await call('POST', '/v1/auth/otp', { body: { phone, locale: 'en' } });
    assert.equal(again.status, 429);
    assert.ok(Number(again.headers.get('retry-after')) > 0);

    const client = clientFor(session.accessToken);
    const created = await client.createDonation(await donationRequest({ donor: null, anonymous: true }), { idempotencyKey: 'e2e-donor-donation-001' });
    await payCheckout(created.action.type === 'redirect' ? created.action.url : '');
    const mine = await client.myDonations();
    assert.ok(mine.some((donation) => donation.id === created.donationId && donation.status === 'succeeded'));
    await services.worker.tick();
    const inbox = await client.myNotifications();
    assert.ok(inbox.some((item) => item.kind === 'receipt' && item.receiptNumber === created.receiptNumber));

    const me = await call('GET', '/v1/me', { token: session.accessToken });
    assert.equal(me.json.name, 'Omar');

    const auth = authClient();
    const rotated = await auth.refresh(session.refreshToken);
    assert.notEqual(rotated.refreshToken, session.refreshToken);
    assert.equal(rotated.user.id, session.user.id);
    await isApiError(auth.refresh(session.refreshToken), 'SESSION_REVOKED', 401);
    await assert.rejects(
      auth.refresh(rotated.refreshToken),
      (error: unknown) => error instanceof ApiError && error.status === 401,
      'reuse revokes the whole login',
    );
  });

  it('ends a login on sign-out', async () => {
    const session = await signIn('+201011122233');
    const auth = authClient();
    await auth.logout(session.refreshToken);
    await assert.rejects(auth.refresh(session.refreshToken), (error: unknown) => error instanceof ApiError && error.status === 401);
  });

  it('keeps staff routes behind a staff session with two-factor authentication', async () => {
    const anonymous = await call('GET', '/v1/admin/overview');
    assert.equal(anonymous.status, 401);
    assert.equal(anonymous.json.error.code, 'UNAUTHENTICATED');

    const donor = await signIn('+201055544433');
    await isApiError(adminFor(donor.accessToken).overview(), 'FORBIDDEN', 403);

    const bad = await call('GET', '/v1/admin/overview', { token: 'not.a.jwt' });
    assert.equal(bad.status, 401);

    const auditorWithoutMfa = await signIn(await staffPhone('aya'));
    const refused = await call('GET', '/v1/admin/overview', { token: auditorWithoutMfa.accessToken });
    assert.equal(refused.status, 403);
    assert.equal(refused.json.error.details.mfaRequired, true);

    const auditor = await staffPhone('mahmoud');
    await call('POST', '/v1/auth/otp', { body: { phone: auditor, locale: 'en' } });
    const noTotp = await call('POST', '/v1/auth/otp/verify', { body: { phone: auditor, code: lastCode(auditor) } });
    assert.equal(noTotp.status, 401);
    assert.equal(noTotp.json.error.details.mfaRequired, true);
    clock.advance(61_000); // past the resend cooldown, so the auditor can sign in properly later
  });
});

describe('operations', () => {
  let heba: string;
  let karim: string;
  let youssef: string;
  let mahmoud: string;
  let sara: string;

  before(async () => {
    // Codes are per phone and rate-limited, so each officer signs in once for the suite.
    heba = (await signIn(await staffPhone('heba'), { totp: true })).accessToken;
    karim = (await signIn(await staffPhone('karim'), { totp: true })).accessToken;
    youssef = (await signIn(await staffPhone('youssef'), { totp: true })).accessToken;
    mahmoud = (await signIn(await staffPhone('mahmoud'), { totp: true })).accessToken;
    sara = (await signIn(await staffPhone('sara'), { totp: true })).accessToken;
  });

  it('reconciles an InstaPay transfer only for the amount the donor was asked to send', async () => {
    const finance = adminFor(heba);
    const pending = (await finance.donations({ status: 'awaiting_transfer' })).find((donation) => donation.method === 'instapay');
    assert.ok(pending, 'the demo data has an InstaPay transfer waiting');
    await isApiError(finance.confirmTransfer(pending.id, 'CIB-7781203', pending.chargedMinor - 1_00), 'AMOUNT_MISMATCH', 422);
    const confirmed = await finance.confirmTransfer(pending.id, 'CIB-7781203', pending.chargedMinor);
    assert.equal(confirmed.status, 'succeeded');
    await isApiError(adminFor(youssef).confirmTransfer(pending.id, 'CIB-7781203', pending.chargedMinor), 'FORBIDDEN', 403);
  });

  it('takes «ساهم معنا في يُسر» as its own payment, apart from donations and the ledger', async () => {
    const finance = adminFor(heba);
    const before = await finance.contributionSummary();
    const ledgerBefore = (await finance.ledger({ limit: 500 })).length;
    const guest = clientFor();
    const request = { amountMinor: 50_00, method: 'card' as const, locale: 'ar' as const, returnUrl: 'yusr://contribute' };
    const created = await guest.createContribution(request, { idempotencyKey: 'e2e-contribution-000001' });
    assert.match(created.contribution.receiptNumber, /^YSC-\d{4}-\d{6}$/);
    assert.equal(created.contribution.status, 'pending');
    assert.ok(created.action.type === 'redirect' && created.action.url.includes(`/v1/dev/checkout/${created.contribution.receiptNumber}?`));
    const replay = await guest.createContribution(request, { idempotencyKey: 'e2e-contribution-000001' });
    assert.equal(replay.contribution.id, created.contribution.id, 'same key and body → same contribution');
    await isApiError(guest.createContribution({ ...request, amountMinor: 5_00 }, { idempotencyKey: 'e2e-contribution-000002' }), 'VALIDATION_FAILED', 422);

    const { page, location } = await payCheckout(created.action.type === 'redirect' ? created.action.url : '');
    assert.ok(page.text.includes('مساهمة في تشغيل يُسر'));
    assert.ok(location.startsWith(`yusr://contribute?contribution=${created.contribution.id}&token=`));

    const paid = await guest.getContribution(created.contribution.id, created.token);
    assert.equal(paid.status, 'succeeded');
    await isApiError(guest.getContribution(created.contribution.id), 'NOT_FOUND', 404);
    const after = await finance.contributionSummary();
    assert.equal(after.count, before.count + 1);
    assert.equal(after.amountMinor, before.amountMinor + 50_00);
    assert.equal((await finance.ledger({ limit: 500 })).length, ledgerBefore, 'a contribution never touches the donations ledger');
    await isApiError(
      clientFor(heba).createContribution({ ...request, method: 'card' }, { idempotencyKey: 'e2e-contribution-000001' }),
      'IDEMPOTENCY_CONFLICT',
      409,
    );
  });

  it('lets a moderator write a case’s share line, shows it publicly, and clears it back to the composed one', async () => {
    const [item] = await adminFor(youssef).cases({ status: 'published' });
    assert.ok(item, 'the demo data has a published case');
    const line = {
      ar: 'تبرعك يقرّبنا من إنقاذ إيناس من حروق الدرجة الثانية، وتستطيع أن تساهم في اكتمال تكاليف علاجها',
      en: 'Your gift brings us closer to saving Enas',
    };
    const edited = await adminFor(youssef).editCase(item.id, { shareText: line });
    assert.deepEqual(edited.shareText, line);
    assert.deepEqual((await clientFor().getCase(item.slug))?.shareText, line, 'the public case carries it');
    await isApiError(adminFor(heba).editCase(item.id, { shareText: line }), 'FORBIDDEN', 403);
    await isApiError(adminFor(youssef).editCase(item.id, { shareText: { ar: 'x'.repeat(221), en: 'x' } }), 'VALIDATION_FAILED', 422);
    const cleared = await adminFor(youssef).editCase(item.id, { shareText: null });
    assert.equal(cleared.shareText, null);
  });

  it('pays a hospital through maker-checker and records it in the ledger and the audit log', async () => {
    const maker = adminFor(heba);
    const checker = adminFor(karim);
    const published = await maker.cases({ status: 'published' });
    const payable = (item: (typeof published)[number]) => item.disbursements.find((line) => line.status === 'planned' && line.amountMinor <= item.raisedMinor);
    const target = published.find((item) => payable(item));
    assert.ok(target, 'a case whose fund already covers a planned line');
    const line = payable(target)!;

    const payout = await maker.requestPayout(target.id, line.id);
    assert.equal(payout.status, 'requested');
    await isApiError(maker.approvePayout(payout.id), 'SELF_APPROVAL_FORBIDDEN', 403);
    const approved = await checker.approvePayout(payout.id);
    assert.equal(approved.approvedBy?.name, 'كريم سامي');
    await isApiError(maker.markPayoutPaid(payout.id, ''), 'VALIDATION_FAILED', 422);
    await isApiError(maker.markPayoutPaid(payout.id, 'CIB-TRX-99120'), 'SELF_APPROVAL_FORBIDDEN', 403);
    const paid = await checker.markPayoutPaid(payout.id, 'CIB-TRX-99120');
    assert.equal(paid.status, 'paid');

    const ledger = await maker.ledger({ kind: 'payout', limit: 50 });
    const posted = ledger.filter((entry) => entry.reference === payout.reference);
    assert.equal(posted.length, 2, 'one debit and one credit');
    assert.equal(
      posted.reduce((sum, entry) => sum + (entry.direction === 'debit' ? entry.amountMinor : -entry.amountMinor), 0),
      0,
    );
    const audit = await call('GET', '/v1/admin/audit?limit=30', { token: heba });
    assert.equal(audit.status, 403, 'finance officers do not read the audit log');
    const trail = await adminFor(sara).audit(30);
    assert.ok(trail.some((entry) => entry.action === 'payout.paid' && entry.entityLabel === payout.reference));
  });

  it('accepts a submission with documents uploaded straight to storage, and audits every look at the original', async () => {
    const volunteer = await signIn('+201066677788', { name: 'Hala' });
    const client = clientFor(volunteer.accessToken);
    const bytes = Buffer.from('%PDF-1.7\n% medical report for the demo\n');
    const ticket = await client.presignUpload({ kind: 'medical_report', contentType: 'application/pdf', sizeBytes: bytes.length });
    assert.ok(ticket.key.startsWith(`uploads/${volunteer.user.id}/`));

    const tampered = await fetch(ticket.url.replace(/sig=[^&]+/, 'sig=nope'), { method: 'PUT', headers: ticket.headers, body: bytes });
    assert.equal(tampered.status, 403);
    const uploaded = await fetch(ticket.url, { method: 'PUT', headers: ticket.headers, body: bytes });
    assert.equal(uploaded.status, 200);

    const result = await client.submitCase({
      category: 'medical',
      submitterRelation: 'volunteer',
      title: { ar: 'غسيل كلوي منتظم لأب من أسيوط' },
      story: { ar: 'يحتاج الأب إلى ثلاث جلسات غسيل كلوي أسبوعيًا، والأسرة لا تملك تكلفة المواصلات والأدوية بعد توقفه عن العمل. '.repeat(2) },
      region: 'EG-AST',
      currency: 'EGP',
      goalMinor: 36_000_00,
      isUrgent: false,
      deadline: null,
      beneficiary: { pseudonym: { ar: 'أبو محمود' }, nationalId: '27501011234567', householdSize: 5 },
      documents: [{ kind: 'medical_report', storageKey: ticket.key, sha256: createHash('sha256').update(bytes).digest('hex') }],
      consent: true,
    });
    assert.equal(result.status, 'under_review');
    assert.equal('possibleDuplicate' in result, false, 'duplicates are flagged to reviewers only');

    const submitted = await call('GET', `/v1/admin/cases/${result.id}`, { token: youssef });
    assert.equal(submitted.status, 200, submitted.text);
    assert.equal(submitted.json.beneficiary.ar, 'أبو محمود');
    const documentId = submitted.json.documents[0].id as string;
    const moderator = await call('GET', `/v1/admin/documents/${documentId}/original`, { token: youssef });
    assert.equal(moderator.status, 403, 'moderators work with redacted copies only');
    assert.equal(moderator.json.error.details.permission, 'documents:read_private');
    const unassigned = await call('GET', `/v1/admin/documents/${documentId}/original`, { token: mahmoud });
    assert.equal(unassigned.status, 403, 'a field auditor opens only the cases assigned to them');
    const auditorId = (await services.db.read.users.byPhone(await staffPhone('mahmoud')))!.id;
    const assigned = await call('POST', `/v1/admin/cases/${result.id}/verification`, { token: youssef, body: { auditorId } });
    assert.equal(assigned.status, 201, assigned.text);
    const link = await call('GET', `/v1/admin/documents/${documentId}/original`, { token: mahmoud });
    assert.equal(link.status, 200, link.text);
    const original = await fetch(link.json.url);
    assert.equal(original.status, 200);
    assert.deepEqual(Buffer.from(await original.arrayBuffer()), bytes);
    assert.equal((await fetch(link.json.url.replace(/sig=[^&]+/, 'sig=x'))).status, 403);
    const views = await services.db.read.audit.list({ limit: 5 });
    assert.ok(views.some((row) => row.action === 'document.viewed' && row.entityId === result.id));
  });

  it('lets only moderators and super admins manage partners, and shows codes only to them', async () => {
    for (const token of [heba, mahmoud]) {
      const listed = await call('GET', '/v1/admin/partners', { token });
      assert.equal(listed.status, 403);
      assert.equal(listed.json.error.details.permission, 'partners:manage');
    }
    assert.equal((await call('GET', '/v1/admin/partners')).status, 401);
    const demo = await adminFor(sara).partners();
    assert.equal(demo.length, DEMO_PARTNERS.length, 'every demo partner is in the registry');
    assert.ok(demo.every((partner) => partner.status === 'active'));
    assert.equal(demo.filter((partner) => partner.casesCount > 0).length, 3, 'three carry the seed cases, the others joined recently');
    assert.deepEqual(demo.map((partner) => partner.yusrCode).sort(), DEMO_PARTNER_REGISTRY.map((entry) => entry.yusrCode).sort());

    const created = await adminFor(youssef).createPartner({
      name: 'جمعية البر بالمنيا',
      registrationNumber: ' ٨٨١ / 2015 ',
      region: 'EG-MN',
      contractSignedOn: '2026-01-20',
      contactName: 'أحمد فتحي',
      contactPhone: '+201011112222',
    });
    assert.equal(created.registrationNumber, '881/2015');
    assert.match(created.yusrCode, /^YSR-[2-9A-HJKMNP-Z]{8}$/);
    await isApiError(adminFor(youssef).createPartner({ ...created, registrationNumber: '881/2015', contractSignedOn: '2026-01-20' }), 'VALIDATION_FAILED', 422);
    await isApiError(adminFor(heba).regeneratePartnerCode(created.id), 'FORBIDDEN', 403);
    const regenerated = await adminFor(youssef).regeneratePartnerCode(created.id);
    assert.notEqual(regenerated.yusrCode, created.yusrCode);

    // Nothing public carries a code.
    const codes = [...demo.map((partner) => partner.yusrCode), created.yusrCode, regenerated.yusrCode];
    const catalog = await call('GET', '/v1/cases?limit=50&includeFunded=true');
    const first = catalog.json.items[0];
    const page = await call('GET', `/v1/cases/${first.slug}`);
    const showcase = await call('GET', '/v1/partners?limit=24');
    const stories = await call('GET', '/v1/stories');
    for (const body of [
      catalog.text,
      page.text,
      showcase.text,
      stories.text,
      (await call('GET', '/v1/openapi.json')).text,
      (await call('GET', '/v1/stats')).text,
    ]) {
      for (const code of codes) assert.ok(!body.includes(code), 'no code in public responses');
    }
    assert.ok(
      DEMO_PARTNERS.some((partner) => partner.name === first.partner?.name),
      'the public partner is a registry entry',
    );
    assert.ok(!page.text.includes(DEMO_PARTNERS[0]!.contactPhone));
  });

  it('shows «شركاء يُسر» and «قصص نجاح» on the home page with public facts only', async () => {
    const partners = await clientFor().partnerShowcase(24);
    assert.ok(partners.length >= DEMO_PARTNERS.length);
    const joined = partners.map((partner) => partner.joinedOn);
    assert.deepEqual(joined, [...joined].sort().reverse(), 'the most recently joined first');
    for (const partner of partners) {
      assert.deepEqual(Object.keys(partner).sort(), [
        'casesCount',
        'id',
        'isNew',
        'joinedOn',
        'logoVersion',
        'name',
        'profile',
        'region',
        'registrationNumber',
      ]);
    }
    const showcase = await call('GET', '/v1/partners?limit=24');
    for (const partner of DEMO_PARTNERS) assert.ok(!showcase.text.includes(partner.contactPhone), 'no contact phone');
    assert.equal((await clientFor().partnerShowcase(2)).length, 2);

    const stories = await clientFor().successStories(8);
    assert.ok(stories.length >= 3);
    assert.ok(
      stories.every((story) => story.status === 'closed' && story.story.ar.length > 0),
      'closed, with their story',
    );
    const closed = stories.map((story) => Date.parse(story.closedAt));
    assert.deepEqual(
      closed,
      [...closed].sort((a, b) => b - a),
      'the most recently closed first',
    );
    assert.ok(
      stories.every((story) => story.confirmedAt),
      'each demo story has a confirming follow-up',
    );
    const text = (await call('GET', '/v1/stories')).text;
    assert.ok(!text.includes('تواصلنا مع ولي الأمر'), 'follow-up notes stay private');
  });

  it('lets the hub manage «شركاء يُسر»: logos, hiding and the «جديد» badge, live on the site', async () => {
    const staff = adminFor(youssef);
    const guest = clientFor();
    const [first] = await guest.partnerShowcase(24);
    assert.ok(first?.logoVersion, 'demo partners have logos');
    assert.ok(
      (await guest.partnerShowcase(24)).some((partner) => partner.isNew),
      'the newest demo partners wear «جديد»',
    );

    // The logo: its type, a sandboxing CSP, and a long cache only for the current version.
    const logo = await call('GET', `/v1/partners/${first.id}/logo?v=${first.logoVersion}`);
    assert.equal(logo.status, 200);
    assert.equal(logo.headers.get('content-type'), 'image/svg+xml');
    assert.match(logo.headers.get('content-security-policy') ?? '', /sandbox/);
    assert.match(logo.headers.get('cache-control') ?? '', /immutable/);
    assert.doesNotMatch((await call('GET', `/v1/partners/${first.id}/logo?v=old`)).headers.get('cache-control') ?? '', /immutable/);
    assert.equal((await call('GET', '/v1/partners/00000000-0000-4000-8000-000000000000/logo')).status, 404);

    // Uploads: checked against their type; SVG with a script or a link is refused.
    const svg = (body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8">${body}</svg>`).toString('base64');
    await isApiError(staff.setPartnerLogo(first.id, { contentType: 'image/svg+xml', dataBase64: svg('<script>alert(1)</script>') }), 'VALIDATION_FAILED', 422);
    await isApiError(staff.setPartnerLogo(first.id, { contentType: 'image/svg+xml', dataBase64: svg('<rect onload="x()"/>') }), 'VALIDATION_FAILED', 422);
    await isApiError(
      staff.setPartnerLogo(first.id, { contentType: 'image/svg+xml', dataBase64: svg('<image href="https://x.test/a.png"/>') }),
      'VALIDATION_FAILED',
      422,
    );
    await isApiError(staff.setPartnerLogo(first.id, { contentType: 'image/png', dataBase64: svg('<rect/>') }), 'VALIDATION_FAILED', 422);
    await isApiError(adminFor(heba).setPartnerLogo(first.id, { contentType: 'image/svg+xml', dataBase64: svg('<rect/>') }), 'FORBIDDEN', 403);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]).toString('base64');
    const updated = await staff.setPartnerLogo(first.id, { contentType: 'image/png', dataBase64: png });
    assert.equal(updated.logo?.type, 'image/png');
    const after = (await guest.partnerShowcase(24)).find((partner) => partner.id === first.id);
    assert.ok(after?.logoVersion && after.logoVersion !== first.logoVersion, 'a new upload is visible at once, with a new version');
    assert.equal((await call('GET', `/v1/partners/${first.id}/logo`)).headers.get('content-type'), 'image/png');

    // Hiding and the badge show on the very next read (no response cache on the list).
    await staff.setPartnerShowcase(first.id, { newBadge: true });
    assert.equal((await guest.partnerShowcase(24)).find((partner) => partner.id === first.id)?.isNew, true);
    await staff.setPartnerShowcase(first.id, { showcased: false });
    assert.ok(!(await guest.partnerShowcase(24)).some((partner) => partner.id === first.id), 'hidden partners leave the row');
    assert.equal((await call('GET', `/v1/partners/${first.id}/logo`)).status, 404, 'and their logo with it');
    assert.equal((await call('GET', `/v1/admin/partners/${first.id}/logo`, { token: youssef })).status, 200, 'the hub still previews it');

    const removed = await staff.removePartnerLogo(first.id);
    assert.equal(removed.logo, null);
    await staff.setPartnerShowcase(first.id, { showcased: true, newBadge: false });
    const back = (await guest.partnerShowcase(24)).find((partner) => partner.id === first.id);
    assert.deepEqual([back?.logoVersion, back?.isNew], [null, false]);
    const audit = (await adminFor(sara).audit(20)).map((entry) => entry.action);
    for (const action of ['partner.logo_set', 'partner.logo_removed', 'partner.showcase_updated']) assert.ok(audit.includes(action), action);
  });

  it('accepts an association’s case with its رقم الإشهار and «كود يُسر», without an account', async () => {
    const guest = clientFor();
    const [partner] = await adminFor(youssef).partners();
    assert.ok(partner);
    const credentials = { registrationNumber: partner.registrationNumber, yusrCode: partner.yusrCode.toLowerCase() };
    const bytes = Buffer.from('%PDF-1.7\n% quote from the hospital\n');
    await isApiError(guest.presignUpload({ kind: 'price_quote', contentType: 'application/pdf', sizeBytes: bytes.length }), 'UNAUTHENTICATED', 401);
    const wrong = await call('POST', '/v1/uploads', {
      body: { kind: 'price_quote', contentType: 'application/pdf', sizeBytes: bytes.length, association: { ...credentials, yusrCode: 'YSR-AAAAAAAA' } },
    });
    assert.equal(wrong.status, 422);
    assert.deepEqual(wrong.json.error.details.fields ?? [wrong.json.error.details.field], ['association.yusrCode']);

    const ticket = await guest.presignUpload({ kind: 'price_quote', contentType: 'application/pdf', sizeBytes: bytes.length, association: credentials });
    assert.ok(ticket.key.startsWith(`uploads/partner-${partner.id}/`));
    assert.equal((await fetch(ticket.url, { method: 'PUT', headers: ticket.headers, body: bytes })).status, 200);

    const request = {
      category: 'medical' as const,
      submitterRelation: 'association' as const,
      association: { ...credentials, contactName: 'منسقة الحالات', contactPhone: '+201022223333' },
      title: { ar: 'تركيب دعامة قلبية لرجل في الستين' },
      story: { ar: 'يحتاج المريض إلى تركيب دعامة قلبية عاجلة بحسب التقرير الطبي، ولا يغطي التأمين الصحي تكلفة الدعامة المستوردة. '.repeat(2) },
      region: 'EG-C',
      currency: 'EGP' as const,
      goalMinor: 45_000_00,
      isUrgent: false,
      deadline: null,
      beneficiary: {},
      documents: [{ kind: 'price_quote' as const, storageKey: ticket.key, sha256: createHash('sha256').update(bytes).digest('hex') }],
      consent: true as const,
    };
    await isApiError(guest.submitCase({ ...request, association: { ...request.association, yusrCode: 'YSR-AAAAAAAA' } }), 'VALIDATION_FAILED', 422);
    const result = await guest.submitCase(request);
    assert.equal(result.status, 'under_review');
    const submitted = (await call('GET', `/v1/admin/cases/${result.id}`, { token: youssef })).json;
    assert.equal(submitted.submittedBy.name, partner.name, 'named from the registry');
    assert.equal(submitted.partner.registrationNumber, partner.registrationNumber);
    assert.ok(!JSON.stringify(submitted).includes(partner.yusrCode));

    const suspended = await adminFor(youssef).setPartnerStatus(partner.id, 'suspended', 'Contract renewal');
    assert.equal(suspended.status, 'suspended');
    await isApiError(guest.submitCase(request), 'VALIDATION_FAILED', 422);
    await adminFor(youssef).setPartnerStatus(partner.id, 'active');
  });
});

describe('demo outbox («الرسائل المرسلة»)', () => {
  it('lists what was sent to the donor’s chosen channel, masked, for super admins and moderators only', async () => {
    const phone = '+201007778889';
    const request = await donationRequest({ contactChannel: 'whatsapp', donor: { name: 'منى', phone, email: null } });
    const created = await clientFor().createDonation(request, { idempotencyKey: 'e2e-whatsapp-preference-01' });
    await payCheckout(created.action.type === 'redirect' ? created.action.url : '');
    await services.worker.tick();

    const missing = await call('POST', '/v1/donations', {
      body: { ...request, donor: { email: 'mona@example.com' } },
      headers: { 'idempotency-key': 'e2e-whatsapp-no-number-01' },
    });
    assert.equal(missing.status, 422, 'the WhatsApp number is required when WhatsApp is chosen');

    // These officers signed in earlier in the suite: wait out the resend window.
    clock.advance(10 * 60_000);
    const sara = (await signIn(await staffPhone('sara'), { totp: true })).accessToken;
    const messages = await adminFor(sara).sentMessages(50);
    const receipt = messages.find((message) => message.donationId === created.donationId && message.template === 'receipt');
    assert.ok(receipt, 'the receipt is in the outbox');
    assert.equal(receipt.channel, 'whatsapp');
    assert.equal(receipt.to, '+20••••••8889');
    assert.equal(receipt.delivery, 'logged');
    const raw = await call('GET', '/v1/admin/demo/messages', { token: sara });
    assert.equal(raw.status, 200);
    assert.ok(!raw.text.includes(phone) && !raw.text.includes(created.receiptToken), 'no contact or receipt token in the response');

    const donation = await adminFor(sara).donations();
    const row = donation.find((item) => item.id === created.donationId);
    assert.equal(row?.contactChannel, 'whatsapp');
    assert.ok(row?.donorContact && !row.donorContact.includes('7778889'), 'staff lists mask the contact');

    const heba = (await signIn(await staffPhone('heba'), { totp: true })).accessToken;
    await isApiError(adminFor(heba).sentMessages(), 'FORBIDDEN', 403);
    const donor = (await signIn('+201066677788')).accessToken;
    assert.equal((await call('GET', '/v1/admin/demo/messages', { token: donor })).status, 403);
    assert.equal((await call('GET', '/v1/admin/demo/messages')).status, 401);
  });

  it('exists only on demo data', () => {
    const route = ENDPOINTS.find((item) => item.id === 'demo.messages.list')!;
    assert.equal(route.enabled!(services), true);
    assert.equal(route.enabled!({ ...services, demoOutbox: null }), false, 'a real deployment has no such route');
  });
});

describe('contract', () => {
  it('publishes every non-development route in OpenAPI, from the same schemas', async () => {
    const response = await call('GET', '/v1/openapi.json');
    assert.equal(response.status, 200);
    const document = response.json;
    assert.equal(document.openapi, '3.1.0');
    const operations = Object.values(document.paths as Record<string, Record<string, { operationId: string }>>).flatMap((item) =>
      Object.values(item).map((operation) => operation.operationId),
    );
    const expected = ENDPOINTS.filter((route) => route.tag !== 'Development').map((route) => route.id);
    assert.deepEqual([...operations].sort(), [...expected].sort());
    const create = document.paths['/v1/donations'].post;
    assert.ok(create.requestBody.content['application/json'].schema.properties.amountMinor);
    assert.ok(create.parameters.some((parameter: { name: string; required: boolean }) => parameter.name === 'Idempotency-Key' && parameter.required));
  });

  it('keeps routes and operation ids unique', () => {
    const ids = ENDPOINTS.map((route) => route.id);
    assert.equal(new Set(ids).size, ids.length);
    const routes = ENDPOINTS.map((route) => `${route.method} ${fullPath(route)}`);
    assert.equal(new Set(routes).size, routes.length);
  });

  it('answers webhooks only with a valid signature, and unknown routes with a problem', async () => {
    const unsigned = await call('POST', '/v1/webhooks/paymob', { body: { obj: { id: 1 } } });
    assert.equal(unsigned.status, 401);
    assert.equal(unsigned.json.error.code, 'INVALID_SIGNATURE');
    assert.equal((await call('POST', '/v1/webhooks/bitcoin', { body: {} })).status, 404);
    const missing = await call('GET', '/v1/nothing-here');
    assert.equal(missing.status, 404);
    assert.equal(missing.json.error.code, 'NOT_FOUND');
    const health = await call('GET', '/health/ready');
    assert.deepEqual(health.json, { status: 'ok', database: true, cache: true });
  });
});
