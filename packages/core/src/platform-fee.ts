import { DomainError } from './errors';
import { ACCOUNTS, assertBalanced, type Posting } from './ledger';
import type { Currency } from './types';

/**
 * Yusr takes nothing from a donation (2026-12-23). Under the associations law the company must never
 * collect donation money: each gift goes to the partner association's own account, and a case's goal is
 * exactly what the association asks for. Yusr is funded by an optional contribution that donors make
 * separately (see contributions), never by a share of the gift. The 10% fee of 2026-10-22 is retired;
 * cases funded before then keep their recorded `platformFeeMinor` for the books, new cases carry 0.
 */
export const PLATFORM_FEE_BPS = 0;

/** Yusr's share for a case that needs `needMinor` (rounded to the nearest minor unit). */
export function platformFeeFor(needMinor: number, bps: number = PLATFORM_FEE_BPS): number {
  if (!Number.isInteger(needMinor) || needMinor < 0) throw new RangeError(`needMinor must be a non-negative integer, received ${needMinor}`);
  return Math.round((needMinor * bps) / 10_000);
}

export interface CaseAmounts {
  /** What the partner association asked for: the disbursement plan adds up to this. */
  needMinor: number;
  /** Yusr's share. */
  platformFeeMinor: number;
  /** What donors are asked to give: need + fee. */
  goalMinor: number;
}

/** The goal donors see for a case that needs `needMinor`. */
export function caseAmountsFor(needMinor: number, bps: number = PLATFORM_FEE_BPS): CaseAmounts {
  const platformFeeMinor = platformFeeFor(needMinor, bps);
  return { needMinor, platformFeeMinor, goalMinor: needMinor + platformFeeMinor };
}

/** The part of a case's goal that goes to its payees. */
export function caseNeedMinor(item: { goalMinor: number; platformFeeMinor: number }): number {
  return item.goalMinor - item.platformFeeMinor;
}

/**
 * Moves Yusr's share out of a funded case's fund into revenue. Posted once, when the case is
 * fully funded; the rest of the fund is paid to the payees.
 */
export function buildPlatformFeePostings(caseId: string, feeMinor: number, currency: Currency): Posting[] {
  if (!Number.isInteger(feeMinor) || feeMinor <= 0) throw new DomainError('VALIDATION_FAILED', 'Platform fee must be a positive integer');
  const postings: Posting[] = [
    { account: ACCOUNTS.caseFund(caseId), direction: 'debit', amountMinor: feeMinor, currency, memo: 'Yusr platform fee' },
    { account: ACCOUNTS.platformFees, direction: 'credit', amountMinor: feeMinor, currency, memo: 'platform fee earned' },
  ];
  assertBalanced(postings);
  return postings;
}
