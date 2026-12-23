import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONTRIBUTION_AMOUNTS_MINOR, formatContributionNumber, isContributionReference } from '../src/contributions';
import { createContributionSchema } from '../src/schemas';

describe('«ساهم معنا في يُسر» contributions', () => {
  it('numbers contributions in their own YSC series, apart from donation receipts', () => {
    assert.equal(formatContributionNumber(2026, 42), 'YSC-2026-000042');
    assert.ok(isContributionReference('YSC-2026-000042'));
    assert.ok(!isContributionReference('YSR-2026-000042'));
  });

  it('offers 25, 50, 100 and 200 EGP, and accepts another amount within limits', () => {
    assert.deepEqual(CONTRIBUTION_AMOUNTS_MINOR, [25_00, 50_00, 100_00, 200_00]);
    assert.ok(createContributionSchema.safeParse({ amountMinor: 75_00, method: 'card' }).success);
    assert.ok(!createContributionSchema.safeParse({ amountMinor: 5_00, method: 'card' }).success, 'below 10 EGP');
    assert.ok(!createContributionSchema.safeParse({ amountMinor: 50_00, method: 'fawry' }).success, 'card or wallet only');
  });
});
