/**
 * «ساهم معنا في يُسر»: optional contributions to the company, the way Yusr is funded now that it takes
 * nothing from donations. A contribution is its own payment, to the company's own merchant account, with
 * its own receipt series (YSC-…). It never touches a case, a donation or the donations ledger.
 *
 * Flow: create (idempotent) → hosted checkout → webhook → succeeded. Gateway notifications reach
 * DonationsService first (one webhook URL per provider); events for a YSC-… reference, or for a provider
 * order a contribution created, are handed over here.
 */
import {
  CONTRIBUTION_CURRENCY,
  DomainError,
  formatContributionNumber,
  isContributionReference,
  resolveProvider,
  type CheckoutAction,
  type Contribution,
  type ContributionSummary,
  type CreateContributionResponse,
  type PaymentProvider,
} from '@yusr/core';
import type { CreateContributionInput } from '@yusr/core/schemas';
import type { CallContext } from '../common/actor';
import { requirePermission } from '../common/actor';
import type { Clock } from '../common/clock';
import { canonicalJson, hmacHex, safeEqual, sha256Hex } from '../common/crypto';
import type { IdGenerator } from '../common/ids';
import type { Database, Tx } from '../db/ports';
import type { ContributionRow } from '../db/rows';
import type { CheckoutResult, PaymentEvent } from '../payments/gateway';
import type { GatewayRegistry } from '../payments/registry';

export interface ContributionsConfig {
  publicApiUrl: string;
  /** Hosts (and the app scheme) a client-supplied return URL may point to. */
  allowedReturnHosts: readonly string[];
  /** Where the donor lands when the client gives no return URL. */
  defaultReturnUrl: string;
  appScheme: string;
  /** Secret for the token that lets the payer read their contribution's status without an account. */
  receiptSecret: string;
  checkoutWindowMs: number;
}

export interface ContributionsDeps {
  db: Database;
  gateways: GatewayRegistry;
  clock: Clock;
  ids: IdGenerator;
  config: ContributionsConfig;
}

export type ContributionWebhookResult =
  | { status: 'processed'; contributionId: string; contributionStatus: ContributionRow['status'] }
  | { status: 'ignored'; reason: 'unknown_reference' | 'provider_mismatch' | 'already_final' | 'amount_mismatch' };

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{16,128}$/;
const DAY_MS = 86_400_000;

export class ContributionsService {
  constructor(private readonly deps: ContributionsDeps) {}

  async create(request: CreateContributionInput, context: CallContext & { idempotencyKey: string }): Promise<CreateContributionResponse> {
    const { db, clock, ids, gateways } = this.deps;
    const key = context.idempotencyKey.trim();
    if (!IDEMPOTENCY_KEY.test(key)) {
      throw new DomainError('VALIDATION_FAILED', 'Idempotency-Key must be 16–128 URL-safe characters', { field: 'Idempotency-Key' });
    }
    const requestHash = sha256Hex(canonicalJson({ request, actor: context.actor?.id ?? null }));
    const existing = await db.read.contributions.byIdempotencyKey(key);
    if (existing) {
      if (existing.requestHash !== requestHash) throw new DomainError('IDEMPOTENCY_CONFLICT', 'This Idempotency-Key was used for a different contribution');
      return this.response(existing, existing.status === 'pending' ? await this.checkout(existing, request.returnUrl ?? null) : { type: 'none' });
    }

    const provider = resolveProvider(request.method, CONTRIBUTION_CURRENCY);
    if (!provider || !gateways.has(provider)) throw new DomainError('METHOD_NOT_AVAILABLE', 'This payment method is not available for contributions');
    const now = clock.now();
    const id = ids();
    this.returnUrl(request.returnUrl ?? null, id);
    const row = await db.transaction(async (tx) => {
      const raced = await tx.contributions.byIdempotencyKey(key);
      if (raced) return raced;
      const sequence = await tx.contributions.nextReceiptSequence(now.getUTCFullYear());
      const fresh: ContributionRow = {
        id,
        userId: context.actor?.id ?? null,
        idempotencyKey: key,
        requestHash,
        receiptNo: formatContributionNumber(now.getUTCFullYear(), sequence),
        currency: CONTRIBUTION_CURRENCY,
        amountMinor: request.amountMinor,
        method: request.method,
        provider,
        providerRef: null,
        providerOrderRef: null,
        feeMinor: null,
        status: 'pending',
        locale: request.locale,
        channel: context.channel ?? 'mobile',
        expiresAt: new Date(now.getTime() + this.deps.config.checkoutWindowMs),
        succeededAt: null,
        createdAt: now,
        updatedAt: now,
      };
      await tx.contributions.insert(fresh);
      return fresh;
    });
    if (row.id !== id && row.requestHash !== requestHash)
      throw new DomainError('IDEMPOTENCY_CONFLICT', 'This Idempotency-Key was used for a different contribution');
    return this.response(row, await this.checkout(row, request.returnUrl ?? null));
  }

  /** The payer's view: needs the token returned at creation (or the signed-in owner). */
  async get(id: string, access: { token: string | null; actorId: string | null }): Promise<Contribution> {
    const row = await this.deps.db.read.contributions.byId(id);
    const allowed = row && ((row.userId !== null && row.userId === access.actorId) || (access.token !== null && safeEqual(this.token(row.id), access.token)));
    if (!row || !allowed) throw new DomainError('NOT_FOUND', 'Contribution not found');
    return this.toContribution(row);
  }

  /** Totals for the hub, never who gave. */
  async summary(context: CallContext): Promise<ContributionSummary> {
    requirePermission(context.actor, 'finance:read');
    const since = new Date(this.deps.clock.now().getTime() - 30 * DAY_MS);
    const totals = await this.deps.db.read.contributions.totals(since);
    return {
      currency: CONTRIBUTION_CURRENCY,
      count: totals.count,
      amountMinor: totals.amountMinor,
      last30Days: { count: totals.recentCount, amountMinor: totals.recentAmountMinor },
    };
  }

  /** Whether a gateway event belongs to a contribution (its YSC-… reference, or the order its checkout created). */
  async owns(tx: Tx, provider: PaymentProvider, event: PaymentEvent): Promise<ContributionRow | null> {
    if (event.providerOrderRef !== undefined) return tx.contributions.byOrderRef(provider, event.providerOrderRef, 'update');
    return isContributionReference(event.reference) ? tx.contributions.byReceipt(event.reference, 'update') : null;
  }

  /** Applies a verified gateway event inside the webhook's transaction. */
  async apply(tx: Tx, provider: PaymentProvider, row: ContributionRow, event: PaymentEvent): Promise<ContributionWebhookResult> {
    if (row.provider !== provider) return { status: 'ignored', reason: 'provider_mismatch' };
    if (row.status !== 'pending') return { status: 'ignored', reason: 'already_final' };
    const now = this.deps.clock.now();
    switch (event.outcome) {
      case 'succeeded': {
        if (event.amountMinor !== row.amountMinor || event.currency !== row.currency) {
          await tx.audit.record({
            actorId: null,
            actorRole: null,
            action: 'contribution.amount_mismatch',
            entityType: 'contribution',
            entityId: row.id,
            before: { amountMinor: row.amountMinor, currency: row.currency },
            after: { amountMinor: event.amountMinor, currency: event.currency },
          });
          return { status: 'ignored', reason: 'amount_mismatch' };
        }
        await tx.contributions.update(row.id, {
          status: 'succeeded',
          succeededAt: now,
          feeMinor: event.feeMinor,
          providerRef: event.providerRef ?? row.providerRef,
        });
        return { status: 'processed', contributionId: row.id, contributionStatus: 'succeeded' };
      }
      case 'failed':
      case 'expired': {
        const status = event.outcome;
        await tx.contributions.update(row.id, { status });
        return { status: 'processed', contributionId: row.id, contributionStatus: status };
      }
      default:
        return { status: 'processed', contributionId: row.id, contributionStatus: row.status };
    }
  }

  token(contributionId: string): string {
    return hmacHex('sha256', this.deps.config.receiptSecret, `contribution:${contributionId}`).slice(0, 40);
  }

  private async checkout(row: ContributionRow, requestedReturn: string | null): Promise<CheckoutAction> {
    const { gateways, config, db } = this.deps;
    let result: CheckoutResult;
    try {
      result = await gateways.get(row.provider).createCheckout({
        donationId: row.id,
        reference: row.receiptNo,
        method: row.method,
        currency: row.currency,
        amountMinor: row.amountMinor,
        description: row.locale === 'ar' ? 'مساهمة في تشغيل يُسر' : 'Contribution to running Yusr',
        customer: { name: null, email: null, phone: null },
        locale: row.locale,
        returnUrl: this.returnUrl(requestedReturn, row.id),
        notificationUrl: `${config.publicApiUrl.replace(/\/$/, '')}/v1/webhooks/${row.provider}`,
        expiresAt: row.expiresAt,
        idempotencyKey: `contribution-${row.id}`,
      });
    } catch (error) {
      throw DomainError.is(error) ? error : new DomainError('PAYMENT_PROVIDER_ERROR', 'The payment provider could not be reached');
    }
    await db.transaction(async (tx) => {
      const current = await tx.contributions.byId(row.id, 'update');
      if (current && current.status === 'pending') {
        await tx.contributions.update(row.id, { providerRef: result.providerRef, providerOrderRef: result.providerOrderRef ?? current.providerOrderRef });
      }
    });
    return result.action;
  }

  private returnUrl(requested: string | null, id: string): string {
    const params = `contribution=${encodeURIComponent(id)}&token=${this.token(id)}`;
    const base = requested ?? this.deps.config.defaultReturnUrl;
    let url: URL;
    try {
      url = new URL(base);
    } catch {
      throw new DomainError('VALIDATION_FAILED', 'returnUrl is not a valid URL', { field: 'returnUrl' });
    }
    if (requested) {
      const appLink = url.protocol === `${this.deps.config.appScheme}:`;
      const allowedHost = (url.protocol === 'https:' || url.hostname === 'localhost') && this.deps.config.allowedReturnHosts.includes(url.host);
      if (!appLink && !allowedHost) throw new DomainError('VALIDATION_FAILED', 'returnUrl host is not allowed', { field: 'returnUrl' });
    }
    return `${url.toString()}${url.search ? '&' : '?'}${params}`;
  }

  private response(row: ContributionRow, action: CheckoutAction): CreateContributionResponse {
    return { contribution: this.toContribution(row), action, token: this.token(row.id) };
  }

  private toContribution(row: ContributionRow): Contribution {
    return {
      id: row.id,
      receiptNumber: row.receiptNo,
      amountMinor: row.amountMinor,
      currency: row.currency,
      method: row.method,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      succeededAt: row.succeededAt?.toISOString() ?? null,
    };
  }
}
