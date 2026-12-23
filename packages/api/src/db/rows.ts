/**
 * Row shapes the services work with — camelCase mirrors of the tables in
 * migrations/0000_init.sql. Both storage adapters (Drizzle/PostgreSQL and the
 * in-memory demo store) read and write exactly these.
 */
import type {
  CaseCategory,
  ContributionMethod,
  ContributionStatus,
  CaseStatus,
  CheckoutAction,
  Currency,
  DocumentKind,
  DonationStatus,
  DonationType,
  ContributorMessageKind,
  FollowupKind,
  FollowupOutcome,
  Locale,
  Localized,
  OversightArea,
  OversightVerdict,
  PayeeType,
  PaymentMethod,
  PartnerAssociation,
  PartnerApplicationStatus,
  PartnerProfile,
  StoryPhotoType,
  DocumentRequestStatus,
  PartnerLogoType,
  PartnerStatus,
  PaymentProvider,
  Role,
  SubmitterRelation,
} from '@yusr/core';
import type { ContactChannel } from '@yusr/core';

export type Id = string;
export type Timestamp = Date;

export interface UserRow {
  id: Id;
  phone: string | null;
  email: string | null;
  displayName: string;
  locale: Locale;
  roles: Role[];
  region: string | null;
  mfaEnabled: boolean;
  /** Encrypted authenticator (TOTP) secret; staff only. */
  totpSecretCipher: Uint8Array | null;
  /** The 30-second step of the last accepted authenticator code: a code works once. */
  totpLastStep: number | null;
  /** An administrator opened authenticator enrollment for this person until then (staff cannot self-enroll). */
  mfaEnrollmentExpiresAt: Timestamp | null;
  marketingOptIn: boolean;
  status: 'active' | 'suspended' | 'deleted';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AuthIdentityRow {
  id: Id;
  userId: Id;
  provider: 'phone' | 'google' | 'apple' | 'email';
  subject: string;
  createdAt: Timestamp;
}

export interface VolunteerProfileRow {
  userId: Id;
  status: 'onboarding' | 'active' | 'paused';
  region: string;
  skills: string[];
  baserowRowId: number | null;
  joinedAt: Timestamp;
}

export interface RefreshTokenRow {
  id: Id;
  userId: Id;
  familyId: Id;
  tokenHash: string;
  /** The login passed a second factor; kept server-side so a client cannot upgrade itself. */
  mfa: boolean;
  replacedBy: Id | null;
  revokedAt: Timestamp | null;
  expiresAt: Timestamp;
  userAgent: string | null;
  createdAt: Timestamp;
}

export interface CaseRow {
  id: Id;
  reference: string;
  slug: string;
  category: CaseCategory;
  status: CaseStatus;
  beneficiaryId: Id;
  /** Null when a partner submitted with its «كود يُسر» and no account (0006). */
  submittedBy: Id | null;
  submitterRelation: SubmitterRelation;
  /** The partner association that submitted the case (0002_partner_association.sql); null for individuals. */
  association: PartnerAssociation | null;
  /** The approved partner (0006_partner_registry.sql); its registry name and number fill `association`. */
  partnerId: Id | null;
  title: Localized;
  summary: Localized;
  /** «نص المشاركة»: the case's own line for social sharing; null = composed from title and category. */
  shareText: Localized | null;
  story: Localized;
  region: string;
  currency: Currency;
  /** What donors are asked for: the partner's need plus Yusr's fee. */
  goalMinor: number;
  /** Yusr's 10% inside the goal; the disbursement plan adds up to the rest. */
  platformFeeMinor: number;
  raisedMinor: number;
  donorsCount: number;
  isUrgent: boolean;
  deadline: Timestamp | null;
  zakatEligible: boolean;
  priority: number;
  /** Chosen for the home page's «يحدث الآن» card (0008_case_featured.sql); null when not. */
  featuredAt: Timestamp | null;
  coverSeed: number;
  auditorId: Id | null;
  verifiedAt: Timestamp | null;
  publishedAt: Timestamp | null;
  fundedAt: Timestamp | null;
  closedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** An approved partner association (0006_partner_registry.sql). */
export interface PartnerRow {
  id: Id;
  name: string;
  /** رقم الإشهار, normalized (ASCII digits, no spaces). */
  registrationNumber: string;
  region: string;
  /** YYYY-MM-DD. */
  contractSignedOn: string;
  contactName: string;
  contactPhone: string;
  status: PartnerStatus;
  suspendedAt: Timestamp | null;
  /** HMAC-SHA256 of «كود يُسر» (hex); unique. */
  codeHash: string;
  /** «كود يُسر», AES-256-GCM with the partner id as associated data. */
  codeCipher: Uint8Array;
  codeIssuedAt: Timestamp;
  /** Logo for «شركاء يُسر» (0011): bytes, type and when it was uploaded, all set or all null. */
  logo: Uint8Array | null;
  logoType: PartnerLogoType | null;
  logoUpdatedAt: Timestamp | null;
  showcased: boolean;
  newBadge: boolean;
  /** Its card on the website (0013), or null. */
  profile: PartnerProfile | null;
  /** The association's own account for its donations (0020): all three set or all null. Staff only. */
  bankName: string | null;
  accountHolder: string | null;
  iban: string | null;
  createdBy: Id;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** An association's request to join (0009_partner_applications.sql). */
export interface PartnerApplicationRow {
  id: Id;
  name: string;
  registrationNumber: string;
  region: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  message: string | null;
  /** 0020: all three set on requests since direct routing, all null before. */
  bankName: string | null;
  accountHolder: string | null;
  iban: string | null;
  fundraisingPermit: string | null;
  status: PartnerApplicationStatus;
  handledBy: Id | null;
  handledAt: Timestamp | null;
  createdAt: Timestamp;
}

/** A real photo for a closed case's «قصص نجاح» story (0014_story_photos.sql). */
export interface StoryPhotoRow {
  caseId: Id;
  photo: Uint8Array;
  photoType: StoryPhotoType;
  uploadedBy: Id;
  uploadedAt: Timestamp;
}

/** A closed case's «قصص نجاح» text and visibility, edited in the hub (0015_case_stories.sql). */
export interface CaseStoryRow {
  caseId: Id;
  title: Localized;
  story: Localized;
  outcome: Localized;
  published: boolean;
  /** The story's video (0017_story_videos.sql), or null. */
  videoUrl: string | null;
  updatedBy: Id;
  updatedAt: Timestamp;
}

/** A request to see a case's documents (0012_document_requests.sql). The number is staff only. */
export interface DocumentRequestRow {
  id: Id;
  caseId: Id;
  name: string;
  whatsapp: string;
  status: DocumentRequestStatus;
  handledBy: Id | null;
  handledAt: Timestamp | null;
  createdAt: Timestamp;
}

export interface BeneficiaryRow {
  id: Id;
  pseudonym: Localized;
  nationalIdHash: string | null;
  nationalIdCipher: Uint8Array | null;
  phoneCipher: Uint8Array | null;
  region: string;
  householdSize: number | null;
  createdAt: Timestamp;
}

/** A super admin's verdict on a piece of work (0016_oversight_reviews.sql). */
export interface OversightReviewRow {
  id: Id;
  area: OversightArea;
  subjectId: Id;
  caseId: Id;
  verdict: OversightVerdict;
  note: string;
  reviewerId: Id;
  createdAt: Timestamp;
}

/** A follow-up call or visit (0010_case_followups.sql). */
export interface CaseFollowupRow {
  id: Id;
  caseId: Id;
  kind: FollowupKind;
  outcome: FollowupOutcome;
  note: string;
  /** Calendar day, YYYY-MM-DD. */
  nextDueOn: string | null;
  recordedBy: Id;
  recordedAt: Timestamp;
}

/** An update or thank-you video sent to a case's donors (0018_contributor_messages.sql). */
export interface ContributorMessageRow {
  id: Id;
  caseId: Id;
  kind: ContributorMessageKind;
  body: string;
  videoUrl: string | null;
  recipients: number;
  sentBy: Id;
  sentAt: Timestamp;
}

export interface CaseDocumentRow {
  id: Id;
  caseId: Id;
  kind: DocumentKind;
  storageKey: string;
  redactedKey: string | null;
  sha256: string;
  pages: number;
  /** Null when a partner uploaded with its «كود يُسر» and no account (0006). */
  uploadedBy: Id | null;
  redactedBy: Id | null;
  createdAt: Timestamp;
}

export interface CaseTransitionRow {
  id: number;
  caseId: Id;
  fromStatus: CaseStatus;
  toStatus: CaseStatus;
  actorId: Id | null;
  reason: string | null;
  createdAt: Timestamp;
}

export type ChecklistKey = 'identity' | 'residence' | 'documents' | 'cost' | 'alternatives';

export interface VerificationTaskRow {
  id: Id;
  caseId: Id;
  auditorId: Id;
  assignedBy: Id;
  status: 'assigned' | 'scheduled' | 'completed' | 'cancelled';
  visitAt: Timestamp | null;
  checklist: Record<ChecklistKey, boolean>;
  recommendedMinor: number | null;
  notes: string | null;
  baserowRowId: number | null;
  completedAt: Timestamp | null;
  createdAt: Timestamp;
}

export interface DisbursementLineRow {
  id: Id;
  caseId: Id;
  payeeType: PayeeType;
  payee: Localized;
  purpose: Localized;
  amountMinor: number;
  payeeAccountMasked: string | null;
  position: number;
}

export interface GuestContact {
  name: string | null;
  email: string | null;
  phone: string | null;
}

/** «ساهم معنا في يُسر» (0021): a payment to the company, apart from every donation. */
export interface ContributionRow {
  id: Id;
  userId: Id | null;
  idempotencyKey: string;
  requestHash: string;
  receiptNo: string;
  currency: Currency;
  amountMinor: number;
  method: ContributionMethod;
  provider: PaymentProvider;
  providerRef: string | null;
  providerOrderRef: string | null;
  feeMinor: number | null;
  status: ContributionStatus;
  locale: Locale;
  channel: 'web' | 'mobile' | 'admin';
  expiresAt: Date;
  succeededAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DonationRow {
  id: Id;
  caseId: Id;
  donorId: Id | null;
  /** A guest's receipt contact, or the WhatsApp number / email a donor chose for messages. */
  guestContact: GuestContact | null;
  /** «طريقة التواصل المفضلة» (0007): where messages about this gift go; null = before it was asked. */
  contactChannel: ContactChannel | null;
  idempotencyKey: string;
  requestHash: string;
  type: DonationType;
  anonymous: boolean;
  dedication: string | null;
  currency: Currency;
  amountMinor: number;
  coverFees: boolean;
  estimatedFeeMinor: number;
  feeMinor: number | null;
  chargedMinor: number;
  caseCurrency: Currency;
  fxRate: number;
  netToCaseMinor: number;
  method: PaymentMethod;
  provider: PaymentProvider;
  status: DonationStatus;
  receiptNo: string;
  receiptTokenHash: string;
  locale: Locale;
  channel: 'web' | 'mobile' | 'admin';
  expiresAt: Timestamp;
  succeededAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type AttemptStatus = 'created' | 'action_required' | 'captured' | 'failed' | 'refunded';

export interface PaymentAttemptRow {
  id: Id;
  donationId: Id;
  provider: PaymentProvider;
  providerRef: string | null;
  /** The provider's order for this checkout (Paymob); its callbacks are matched by it (0004). */
  providerOrderRef: string | null;
  status: AttemptStatus;
  amountMinor: number;
  currency: Currency;
  action: CheckoutAction | null;
  failureCode: string | null;
  createdAt: Timestamp;
}

export interface WebhookEventRow {
  id: Id;
  provider: PaymentProvider;
  eventId: string;
  signatureValid: boolean;
  payload: unknown;
  receivedAt: Timestamp;
  processedAt: Timestamp | null;
  error: string | null;
}

export type PayoutStatus = 'requested' | 'approved' | 'paid' | 'rejected';

export interface PayoutRow {
  id: Id;
  reference: string;
  caseId: Id;
  lineId: Id;
  amountMinor: number;
  currency: Currency;
  payeeAccountMasked: string;
  status: PayoutStatus;
  requestedBy: Id;
  approvedBy: Id | null;
  approvedAt: Timestamp | null;
  paidAt: Timestamp | null;
  /** Who recorded the bank transfer; never the requester (0004). */
  paidBy: Id | null;
  bankReference: string | null;
  proofDocumentId: Id | null;
  createdAt: Timestamp;
}

/** `sending`: approved and handed to the provider; it is never sent again (0004). */
export type RefundStatus = 'requested' | 'approved' | 'sending' | 'processed' | 'rejected';

export interface RefundRow {
  id: Id;
  donationId: Id;
  amountMinor: number;
  reason: string;
  status: RefundStatus;
  requestedBy: Id;
  approvedBy: Id | null;
  providerRef: string | null;
  processedAt: Timestamp | null;
  createdAt: Timestamp;
}

export type EntryKind = 'donation' | 'refund' | 'payout' | 'settlement' | 'adjustment' | 'platform_fee';

export interface JournalLineInput {
  account: string;
  direction: 'debit' | 'credit';
  amountMinor: number;
  currency: Currency;
  memo?: string;
}

export interface JournalEntryInput {
  kind: EntryKind;
  memo?: string | null;
  donationId?: Id | null;
  payoutId?: Id | null;
  refundId?: Id | null;
  postedBy?: Id | null;
  /** Only for backfills and seeds; live postings take the database clock. */
  postedAt?: Timestamp;
  lines: readonly JournalLineInput[];
}

export interface JournalLineRow extends JournalLineInput {
  id: number;
  entryId: Id;
  kind: EntryKind;
  postedAt: Timestamp;
  reference: string | null;
}

export interface OutboxInput {
  type: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  availableAt?: Timestamp;
}

export interface OutboxRow extends Required<OutboxInput> {
  id: number;
  status: 'pending' | 'processing' | 'sent' | 'failed';
  attempts: number;
  lastError: string | null;
  createdAt: Timestamp;
}

export interface AuditInput {
  actorId: Id | null;
  actorRole: Role | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ip?: string | null;
  requestId?: string | null;
  /** Only for backfills and seeds. */
  createdAt?: Timestamp;
}

export interface AuditRow extends AuditInput {
  id: number;
  createdAt: Timestamp;
}

export interface NotificationRow {
  id: Id;
  userId: Id | null;
  donationId: Id | null;
  channel: 'push' | 'sms' | 'whatsapp' | 'email' | 'in_app';
  template: string;
  locale: Locale;
  payload: Record<string, unknown>;
  sentAt: Timestamp | null;
  readAt: Timestamp | null;
  createdAt: Timestamp;
}

/** What is held for a case, per currency (from the case_fund_summary view). */
export interface CaseFundSummary {
  caseId: Id;
  currency: Currency;
  raisedMinor: number;
  refundedMinor: number;
  disbursedMinor: number;
  heldMinor: number;
}
