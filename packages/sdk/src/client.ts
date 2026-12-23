import type {
  CreatePartnerInput,
  DocumentRequestInput,
  EditCaseInput,
  PartnerApplicationInput,
  CreateContributionInput,
  PartnerLogoInput,
  PartnerProfileInput,
  PartnerShowcaseInput,
  RecordFollowupInput,
  ContributorMessageInput,
  StoryPhotoInput,
  CaseStoryInput,
  DisbursementPlanInput,
  OversightReviewInput,
  UpdatePartnerInput,
} from '@yusr/core/schemas';
import type {
  AdminCase,
  AdminStory,
  OversightItem,
  OversightReview,
  AdminDonation,
  AdminOverview,
  AuditEntry,
  AuthSession,
  CaseDetail,
  CaseFilters,
  CaseStatus,
  CaseSummary,
  ChecklistItem,
  CreateDonationRequest,
  CreateDonationResponse,
  DocumentKind,
  DocumentRequest,
  DocumentRequestInbox,
  DocumentRequestStatus,
  DonationReceipt,
  DonorNotification,
  DonorRow,
  FollowupCase,
  FollowupLog,
  ContributorCase,
  LedgerLine,
  LiveDonation,
  Locale,
  OtpChallenge,
  Page,
  Partner,
  PartnerApplication,
  PartnerApplicationStatus,
  PartnerCredentials,
  PartnerStatus,
  Payout,
  PlatformStats,
  PublicPartner,
  Refund,
  Role,
  SentMessage,
  SignInProvider,
  SubmitCaseRequest,
  SubmitCaseResult,
  SuccessStory,
  TeamMember,
  UploadTicket,
  VerificationTask,
  VolunteerRow,
  Contribution,
  ContributionSummary,
  CreateContributionResponse,
} from '@yusr/core';

/** Public + donor API used by the web and mobile apps. */
export interface YusrClient {
  stats(): Promise<PlatformStats>;
  listCases(filters?: CaseFilters): Promise<Page<CaseSummary>>;
  getCase(slug: string): Promise<CaseDetail | null>;
  liveDonations(limit?: number): Promise<LiveDonation[]>;
  /** «شركاء يُسر»: active partner associations, the most recently joined first. */
  partnerShowcase(limit?: number): Promise<PublicPartner[]>;
  /** «قصص نجاح»: closed cases, the most recently closed first. */
  successStories(limit?: number): Promise<SuccessStory[]>;
  createDonation(request: CreateDonationRequest, options?: { idempotencyKey?: string }): Promise<CreateDonationResponse>;
  getDonation(id: string, receiptToken?: string): Promise<DonationReceipt>;
  /** «ساهم معنا في يُسر»: an optional contribution to the company, separate from any donation. */
  createContribution(request: CreateContributionInput, options?: { idempotencyKey?: string }): Promise<CreateContributionResponse>;
  getContribution(id: string, token?: string): Promise<Contribution>;
  myDonations(): Promise<DonationReceipt[]>;
  myNotifications(): Promise<DonorNotification[]>;
  /**
   * Step 1 of a submission: a short-lived upload link per document (PUT the file there, then submit its key).
   * A partner association passes its رقم الإشهار and «كود يُسر» as `association` instead of signing in.
   */
  presignUpload(input: { kind: DocumentKind; contentType: string; sizeBytes: number; association?: PartnerCredentials | null }): Promise<UploadTicket>;
  submitCase(request: SubmitCaseRequest): Promise<SubmitCaseResult>;
  /** An association asks to become a partner («انضم كجمعية شريكة»); the team contacts it. */
  applyAsPartner(request: PartnerApplicationInput): Promise<{ received: true }>;
  /** «اطلب الاطلاع على الوثائق»: the team sends the case's documents to this WhatsApp number as view-once images. */
  requestDocuments(slug: string, request: DocumentRequestInput): Promise<{ received: true }>;
}

export interface LedgerQuery {
  limit?: number;
  kind?: LedgerLine['kind'];
  account?: string;
}

/** Operations API used by the admin dashboard. Every call is authorized server-side (RBAC). */
export interface AdminClient {
  overview(): Promise<AdminOverview>;
  cases(filter?: { status?: CaseStatus; q?: string }): Promise<AdminCase[]>;
  /** One case with every document (redacted or not); null when there is no such case. */
  getCase(caseId: string): Promise<AdminCase | null>;
  /** The disbursement plan (cases:edit), set once while the case is under review or field verified; it must add up to the case need to publish. */
  setDisbursementPlan(caseId: string, input: DisbursementPlanInput): Promise<AdminCase>;
  /** A 5-minute link to a document's original (documents:read_private); every opening is audited. */
  openOriginal(documentId: string): Promise<{ url: string; expiresInSeconds: number }>;
  /** Step 1 of a redacted copy (documents:redact): a link to PUT the file into the public bucket. */
  presignRedacted(documentId: string, input: { contentType: string; sizeBytes: number }): Promise<UploadTicket>;
  /** Step 2: the redacted copy goes on the case page. */
  confirmRedacted(documentId: string, key: string): Promise<{ publicUrl: string }>;
  transitionCase(caseId: string, to: CaseStatus, reason?: string): Promise<AdminCase>;
  setPriority(caseId: string, priority: number): Promise<AdminCase>;
  /** Shows a published case in the home page's «يحدث الآن» card, or takes it off. */
  setFeatured(caseId: string, featured: boolean): Promise<AdminCase>;
  /** Edit a case's wording, its share line («نص المشاركة»; null = composed) and flags. */
  editCase(caseId: string, patch: EditCaseInput): Promise<AdminCase>;
  assignAuditor(caseId: string, auditorId: string): Promise<VerificationTask>;
  verificationTasks(): Promise<VerificationTask[]>;
  updateChecklist(taskId: string, item: ChecklistItem, checked: boolean): Promise<VerificationTask>;
  completeVerification(taskId: string, recommendedMinor: number, notes?: string): Promise<AdminCase>;
  ledger(query?: LedgerQuery): Promise<LedgerLine[]>;
  /** «ساهم معنا في يُسر»: paid contributions, totals only. */
  contributionSummary(): Promise<ContributionSummary>;
  donations(filter?: { status?: AdminDonation['status'] }): Promise<AdminDonation[]>;
  /** InstaPay / bank transfer reconciliation: the amount must match what the donor was asked to send. */
  confirmTransfer(donationId: string, bankReference: string, receivedMinor: number): Promise<AdminDonation>;
  refunds(): Promise<Refund[]>;
  requestRefund(donationId: string, reason: string, amountMinor?: number): Promise<Refund>;
  approveRefund(refundId: string): Promise<Refund>;
  payouts(): Promise<Payout[]>;
  requestPayout(caseId: string, lineId: string): Promise<Payout>;
  approvePayout(payoutId: string): Promise<Payout>;
  markPayoutPaid(payoutId: string, bankReference: string): Promise<Payout>;
  donors(): Promise<DonorRow[]>;
  volunteers(): Promise<VolunteerRow[]>;
  team(): Promise<TeamMember[]>;
  updateRoles(userId: string, roles: Role[]): Promise<TeamMember>;
  audit(limit?: number): Promise<AuditEntry[]>;
  /** Demo data only («الرسائل المرسلة»): what the platform sent or would have sent, recipients masked. Super admins and content moderators. */
  sentMessages(limit?: number): Promise<SentMessage[]>;
  /** The approved-partner registry (partners:manage): content moderators and super admins. */
  partners(): Promise<Partner[]>;
  /** Adds an association after approval and contract signature; the result carries its new «كود يُسر». */
  createPartner(input: CreatePartnerInput): Promise<Partner>;
  updatePartner(partnerId: string, patch: UpdatePartnerInput): Promise<Partner>;
  /** Suspending stops new submissions with its code at once. */
  setPartnerStatus(partnerId: string, status: PartnerStatus, reason?: string): Promise<Partner>;
  /** A new «كود يُسر»; the old one stops working at once. */
  regeneratePartnerCode(partnerId: string): Promise<Partner>;
  /** Uploads or replaces its logo for «شركاء يُسر» on the home page. */
  setPartnerLogo(partnerId: string, input: PartnerLogoInput): Promise<Partner>;
  removePartnerLogo(partnerId: string): Promise<Partner>;
  /** Shows or hides it in «شركاء يُسر», and switches its «جديد» badge. */
  setPartnerShowcase(partnerId: string, patch: PartnerShowcaseInput): Promise<Partner>;
  /** Writes its card on the website (about it and its giving); it shows as soon as it is saved. */
  setPartnerProfile(partnerId: string, input: PartnerProfileInput): Promise<Partner>;
  removePartnerProfile(partnerId: string): Promise<Partner>;
  /** Join requests from associations, newest first (partners:manage). */
  partnerApplications(limit?: number): Promise<PartnerApplication[]>;
  setPartnerApplicationStatus(applicationId: string, status: Exclude<PartnerApplicationStatus, 'new'>): Promise<PartnerApplication>;
  /** «متابعة ما بعد الصرف»: funded and closed cases with their latest check, most pressing first (cases:read). */
  followups(): Promise<FollowupCase[]>;
  /** A funded or closed case's follow-up log, newest first. */
  caseFollowups(caseId: string): Promise<FollowupLog>;
  /** Logs a call or visit (cases:follow_up); append-only. */
  recordFollowup(caseId: string, input: RecordFollowupInput): Promise<FollowupLog>;
  /** «رسائل المساهمين»: funded and closed cases with their donor counts and what they were sent (cases:read). */
  contributorCases(): Promise<ContributorCase[]>;
  /** Sends every donor of the case the latest update or a thank-you video, WhatsApp first (donors:message). */
  sendContributorMessage(caseId: string, input: ContributorMessageInput): Promise<ContributorCase>;
  /** The real photo of a closed case's «قصص نجاح» story (cases:edit); faces blurred before upload. */
  setStoryPhoto(caseId: string, input: StoryPhotoInput): Promise<{ version: string }>;
  removeStoryPhoto(caseId: string): Promise<{ removed: true }>;
  /** The hub's «قصص النجاح» page: closed cases as stories, published or not. */
  stories(): Promise<AdminStory[]>;
  /** «قسم المراجعة والتدقيق على العمل» (super admin): what the review rules raise, and the verdicts. */
  oversight(): Promise<OversightItem[]>;
  recordOversightReview(input: OversightReviewInput): Promise<OversightReview>;
  saveStory(caseId: string, input: CaseStoryInput): Promise<{ saved: true }>;
  /** Requests to see case documents, newest first, with how many still wait (documents:share). */
  documentRequests(limit?: number): Promise<DocumentRequestInbox>;
  setDocumentRequestStatus(requestId: string, status: Exclude<DocumentRequestStatus, 'new'>): Promise<DocumentRequest>;
}

/** Sign-in and sessions (phone OTP, Google/Apple, rotation, logout). */
export interface AuthClient {
  requestOtp(phone: string, locale?: Locale): Promise<OtpChallenge>;
  /** Staff add `totp` (their authenticator code); without it the session carries mfa=false. */
  verifyOtp(input: { phone: string; code: string; totp?: string | null; name?: string | null; locale?: Locale }): Promise<AuthSession>;
  signInWithProvider(provider: SignInProvider, input: { idToken: string; nonce?: string; totp?: string | null; locale?: Locale }): Promise<AuthSession>;
  /** Each refresh token works once; the response carries its replacement. */
  refresh(refreshToken: string): Promise<AuthSession>;
  logout(refreshToken: string): Promise<void>;
}
