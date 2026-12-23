import type { CheckoutAction, Currency, PaymentMethod } from './types';

/**
 * «ساهم معنا في يُسر»: Yusr takes nothing from donations (they go straight to the association's own
 * account), and is kept running by optional contributions. A contribution is a separate payment to the
 * company's own merchant account with its own receipt series (YSC-…). It is not a donation, not zakat and
 * never touches a case or the donations ledger; the app offers it only after a donation succeeds, with
 * no amount preselected.
 */
export const CONTRIBUTION_CURRENCY: Currency = 'EGP';

/** The amounts offered, in piasters: 25, 50, 100 and 200 EGP, plus «مبلغ آخر». */
export const CONTRIBUTION_AMOUNTS_MINOR = [25_00, 50_00, 100_00, 200_00] as const;

export const CONTRIBUTION_MIN_MINOR = 10_00;
export const CONTRIBUTION_MAX_MINOR = 50_000_00;

/** Card and mobile wallet only: a contribution is small and paid on the spot. */
export const CONTRIBUTION_METHODS = ['card', 'vodafone_cash'] as const satisfies readonly PaymentMethod[];
export type ContributionMethod = (typeof CONTRIBUTION_METHODS)[number];

export const CONTRIBUTION_STATUSES = ['pending', 'succeeded', 'failed', 'expired'] as const;
export type ContributionStatus = (typeof CONTRIBUTION_STATUSES)[number];

export const CONTRIBUTION_RECEIPT_PREFIX = 'YSC';

/** YSC-2026-000042: the contributions' own receipt series, apart from the donations' YSR-… */
export function formatContributionNumber(year: number, sequence: number): string {
  return `${CONTRIBUTION_RECEIPT_PREFIX}-${year}-${String(sequence).padStart(6, '0')}`;
}

export function isContributionReference(reference: string): boolean {
  return reference.startsWith(`${CONTRIBUTION_RECEIPT_PREFIX}-`);
}

export interface Contribution {
  id: string;
  receiptNumber: string;
  amountMinor: number;
  currency: Currency;
  method: ContributionMethod;
  status: ContributionStatus;
  createdAt: string;
  succeededAt: string | null;
}

export interface CreateContributionResponse {
  contribution: Contribution;
  /** The checkout step: a hosted payment page for card and wallet. */
  action: CheckoutAction;
  /** Lets the payer read the contribution's status without an account (like a donation's receipt token). */
  token: string;
}

/** What the hub shows on «المساهمات»: totals only, never who gave. */
export interface ContributionSummary {
  currency: Currency;
  count: number;
  amountMinor: number;
  last30Days: { count: number; amountMinor: number };
}
