/** Donor-facing API: the catalog, giving (guest checkout included), receipts and case submission. */
import {
  caseFiltersSchema,
  createContributionSchema,
  createDonationSchema,
  liveQuerySchema,
  presignUploadSchema,
  quoteDonationSchema,
  showcaseQuerySchema,
  submitCaseSchema,
} from '@yusr/core/schemas';
import { endpoint, header, reply } from '../endpoint';

export const publicEndpoints = [
  endpoint({
    id: 'stats.get',
    method: 'GET',
    path: '/stats',
    version: '1',
    access: 'public',
    tag: 'Catalog',
    summary: 'Headline numbers for the landing page',
    returns: 'PlatformStats',
    cache: { seconds: 60 },
    handle: ({ services }) => services.admin.publicStats(),
  }),

  endpoint({
    id: 'cases.list',
    method: 'GET',
    path: '/cases',
    version: '1',
    access: 'public',
    tag: 'Catalog',
    summary: 'Browse published cases',
    description: 'Filter by category, governorate, completion range, urgency and zakat eligibility. Cursor-paginated.',
    query: caseFiltersSchema,
    returns: 'Page<CaseSummary>',
    cache: { seconds: 15 },
    handle: ({ services, query }) => services.cases.list(query),
  }),

  endpoint({
    id: 'cases.get',
    method: 'GET',
    path: '/cases/:slug',
    version: '1',
    access: 'public',
    tag: 'Catalog',
    summary: 'A case page: story, verified documents (redacted), disbursement plan and recent donations',
    returns: 'CaseDetail',
    cache: { seconds: 15 },
    handle: ({ services, params }) => services.cases.detail(params['slug']!),
  }),

  endpoint({
    id: 'partners.showcase',
    method: 'GET',
    path: '/partners',
    version: '1',
    access: 'public',
    tag: 'Catalog',
    summary: '«شركاء يُسر»: active partner associations, the most recently joined first',
    description: 'Name, registration number, region, joining date and published cases only. Contact details and «كود يُسر» never appear here.',
    query: showcaseQuerySchema,
    returns: 'PublicPartner[]',
    // No response cache: staff changes in the hub («شركاء الموقع») must show on the site at once.
    handle: ({ services, query }) => services.partners.showcase(query.limit),
  }),

  endpoint({
    id: 'partners.logo',
    method: 'GET',
    path: '/partners/:id/logo',
    version: '1',
    access: 'public',
    tag: 'Catalog',
    summary: "A showcased partner's logo (SVG, WebP, PNG or JPEG)",
    description: 'Link it with `?v=<logoVersion>` from GET /partners: each upload gets a new version, so the image may be cached for a year.',
    handle: async ({ services, params, request }) => {
      const logo = await services.partners.publicLogo(params['id']!);
      const versioned = request.query['v'] === logo.version;
      return reply.content(Buffer.from(logo.bytes), logo.type, {
        'cache-control': versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=60',
        // An SVG opened on its own can run nothing and load nothing.
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'x-content-type-options': 'nosniff',
      });
    },
  }),

  endpoint({
    id: 'stories.list',
    method: 'GET',
    path: '/stories',
    version: '1',
    access: 'public',
    tag: 'Catalog',
    summary: '«قصص نجاح»: closed cases, the most recently closed first, with the day follow-up confirmed the help arrived',
    query: showcaseQuerySchema,
    returns: 'SuccessStory[]',
    cache: { seconds: 60 },
    handle: ({ services, query }) => services.cases.stories(query.limit),
  }),

  endpoint({
    id: 'stories.photo',
    method: 'GET',
    path: '/stories/:id/photo',
    version: '1',
    access: 'public',
    tag: 'Catalog',
    summary: "A closed case's «قصص نجاح» photo (WebP or JPEG, faces blurred)",
    description: 'Link it with `?v=<photoVersion>` from GET /stories: each upload gets a new version, so it may be cached for a year.',
    handle: async ({ services, params, request }) => {
      const photo = await services.cases.publicStoryPhoto(params['id']!);
      const versioned = request.query['v'] === photo.version;
      return reply.content(Buffer.from(photo.bytes), photo.type, {
        'cache-control': versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=60',
        'x-content-type-options': 'nosniff',
      });
    },
  }),

  endpoint({
    id: 'donations.live',
    method: 'GET',
    path: '/donations/live',
    version: '1',
    access: 'public',
    tag: 'Donations',
    summary: 'The latest donations for the live ticker (anonymous donors stay anonymous)',
    query: liveQuerySchema,
    returns: 'LiveDonation[]',
    cache: { seconds: 5 },
    handle: ({ services, query }) => services.donations.live(query.limit),
  }),

  endpoint({
    id: 'donations.quote',
    method: 'POST',
    path: '/donations/quote',
    version: '1',
    access: 'public',
    tag: 'Donations',
    summary: 'Price a donation: provider, fee, amount charged and what reaches the case',
    body: quoteDonationSchema,
    returns: 'DonationBreakdown',
    rateLimit: { name: 'donations:quote', limit: 120, windowSeconds: 60, by: 'ip' },
    handle: ({ services, body }) => services.donations.quoteForCase(body.caseId, body),
  }),

  endpoint({
    id: 'donations.create',
    method: 'POST',
    path: '/donations',
    version: '1',
    access: 'public',
    tag: 'Donations',
    summary: 'Start a donation (guest checkout allowed) and get the next checkout step',
    description:
      'Idempotent: repeating a request with the same Idempotency-Key and body returns the same donation and checkout step; ' +
      'the same key with a different body is refused. The receipt token in the response lets a guest open the receipt.',
    body: createDonationSchema,
    status: 201,
    headers: [{ name: 'Idempotency-Key', required: true, description: '16–128 URL-safe characters, one per donation attempt (a UUID works).' }],
    returns: 'CreateDonationResponse',
    rateLimit: { name: 'donations:create', limit: 30, windowSeconds: 600, by: 'ip' },
    handle: ({ services, ctx, body, request }) => services.donations.create(body, { ...ctx, idempotencyKey: header(request, 'idempotency-key') ?? '' }),
  }),

  endpoint({
    id: 'donations.get',
    method: 'GET',
    path: '/donations/:id',
    version: '1',
    access: 'public',
    tag: 'Donations',
    summary: 'A receipt, for its donor, finance staff, or anyone holding its receipt token',
    headers: [{ name: 'X-Receipt-Token', required: false, description: 'From the create response or the receipt email; lets a guest open the receipt.' }],
    returns: 'DonationReceipt',
    handle: ({ services, ctx, params, request }) => services.donations.receipt(params['id']!, { actor: ctx.actor, token: header(request, 'x-receipt-token') }),
  }),

  endpoint({
    id: 'contributions.create',
    method: 'POST',
    path: '/contributions',
    version: '1',
    access: 'public',
    tag: 'Contributions',
    summary: '«ساهم معنا في يُسر»: an optional contribution to the company (EGP), separate from any donation',
    description:
      'Paid to the company’s own merchant account with its own receipt series (YSC-…); it is not a donation, not zakat and never ' +
      'touches a case. Idempotent like donations. The token in the response lets the payer read the status without an account.',
    body: createContributionSchema,
    status: 201,
    headers: [{ name: 'Idempotency-Key', required: true, description: '16–128 URL-safe characters, one per contribution attempt (a UUID works).' }],
    returns: 'CreateContributionResponse',
    rateLimit: { name: 'contributions:create', limit: 20, windowSeconds: 600, by: 'ip' },
    handle: ({ services, ctx, body, request }) => services.contributions.create(body, { ...ctx, idempotencyKey: header(request, 'idempotency-key') ?? '' }),
  }),

  endpoint({
    id: 'contributions.get',
    method: 'GET',
    path: '/contributions/:id',
    version: '1',
    access: 'public',
    tag: 'Contributions',
    summary: 'A contribution’s status, for its signed-in payer or anyone holding its token',
    headers: [{ name: 'X-Contribution-Token', required: false, description: 'From the create response.' }],
    returns: 'Contribution',
    handle: ({ services, ctx, params, request }) =>
      services.contributions.get(params['id']!, { actorId: ctx.actor?.id ?? null, token: header(request, 'x-contribution-token') ?? null }),
  }),

  endpoint({
    id: 'uploads.create',
    method: 'POST',
    path: '/uploads',
    version: '1',
    access: 'public',
    tag: 'Submissions',
    summary: 'A 10-minute upload link into private storage (step 1 of submitting a document)',
    description:
      'PUT the file to the returned URL with the returned headers, then reference its key when submitting the case. ' +
      'A partner association sends `association` (رقم الإشهار and «كود يُسر») instead of signing in; anyone else needs a session.',
    body: presignUploadSchema,
    returns: 'UploadTicket',
    rateLimit: { name: 'uploads:create', limit: 60, windowSeconds: 3_600, by: 'ip' },
    handle: ({ services, ctx, body }) => services.documents.presignUpload(body, ctx),
  }),

  endpoint({
    id: 'cases.submit',
    method: 'POST',
    path: '/cases',
    version: '1',
    access: 'public',
    tag: 'Submissions',
    summary: 'Submit a case for review',
    description:
      'Starts the pipeline under_review → field_verified → published. A repeat national ID is flagged for reviewers, never rejected. ' +
      'An association’s case (submitterRelation `association`) always carries its رقم الإشهار and «كود يُسر», checked against the approved-partner ' +
      'registry (a session is not needed); its documents must have been uploaded with the same credentials. Other submissions need a session.',
    body: submitCaseSchema,
    status: 201,
    returns: 'SubmitCaseResult',
    rateLimit: { name: 'cases:submit', limit: 10, windowSeconds: 86_400, by: 'ip' },
    handle: ({ services, ctx, body }) => services.cases.submit(body, ctx),
  }),
];
