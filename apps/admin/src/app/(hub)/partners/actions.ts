'use server';

import { toE164 } from '@yusr/core';
import { createPartnerSchema, idSchema, partnerBankAccountSchema } from '@yusr/core/schemas';
import { textFor } from '@yusr/ui';
import { revalidatePath } from 'next/cache';
import { formId, text } from '@/lib/form';
import { hubLocale } from '@/lib/i18n';
import { adminApi, attempt, type ActionResult } from '@/lib/session';

/** What the partner forms report back: the result line, and the code to show (on creation or regeneration). */
export type PartnerActionResult = (NonNullable<ActionResult> & { code?: string }) | null;

/**
 * Adds an association to the approved list. The form asks the moderator to confirm approval and
 * contract signature first; the API issues the «كود يُسر», shown once here and kept in the list.
 */
export async function createPartner(_previous: PartnerActionResult, form: FormData): Promise<PartnerActionResult> {
  const { t } = textFor(await hubLocale());
  if (text(form, 'confirm') !== 'on') return { ok: false, message: t('admin.partners.confirmContract') };
  const region = text(form, 'region');
  const parsed = createPartnerSchema.safeParse({
    name: text(form, 'name'),
    registrationNumber: text(form, 'registrationNumber'),
    region,
    contractSignedOn: text(form, 'contractSignedOn'),
    contactName: text(form, 'contactName'),
    contactPhone: toE164(text(form, 'contactPhone'), region.startsWith('SA-') ? 'SA' : 'EG') ?? '',
  });
  if (!parsed.success) return { ok: false, message: t('errors.VALIDATION_FAILED') };
  const api = await adminApi();
  let code = '';
  const result = await attempt(async () => {
    code = (await api.createPartner(parsed.data)).yusrCode;
  }, '');
  if (!result?.ok) return result;
  revalidatePath('/partners');
  revalidatePath('/showcase');
  return { ok: true, message: t('admin.partners.created'), code };
}

export async function setPartnerStatus(_previous: PartnerActionResult, form: FormData): Promise<PartnerActionResult> {
  const { t } = textFor(await hubLocale());
  const partnerId = formId(form, 'partnerId');
  const status = text(form, 'status');
  if (!partnerId || (status !== 'active' && status !== 'suspended')) return { ok: false, message: t('errors.VALIDATION_FAILED') };
  const api = await adminApi();
  const result = await attempt(
    () => api.setPartnerStatus(partnerId, status),
    status === 'suspended' ? t('admin.partners.suspended') : t('admin.partners.reactivated'),
  );
  if (result?.ok) revalidatePath('/partners');
  return result;
}

export async function regeneratePartnerCode(_previous: PartnerActionResult, form: FormData): Promise<PartnerActionResult> {
  const { t } = textFor(await hubLocale());
  const partnerId = text(form, 'partnerId');
  if (!idSchema.safeParse(partnerId).success) return { ok: false, message: t('errors.VALIDATION_FAILED') };
  const api = await adminApi();
  let code = '';
  const result = await attempt(async () => {
    code = (await api.regeneratePartnerCode(partnerId)).yusrCode;
  }, '');
  if (!result?.ok) return result;
  revalidatePath('/partners');
  return { ok: true, message: t('admin.partners.regenerated'), code };
}

/**
 * Sets the association's own account, where the gateway pays its donations (direct routing). The moderator
 * confirms they checked it with the association; the API logs every change by the IBAN's last four only.
 */
export async function setPartnerBankAccount(_previous: PartnerActionResult, form: FormData): Promise<PartnerActionResult> {
  const { t } = textFor(await hubLocale());
  const partnerId = formId(form, 'partnerId');
  if (text(form, 'confirm') !== 'on') return { ok: false, message: t('admin.partners.bank.confirm') };
  const parsed = partnerBankAccountSchema.safeParse({ bankName: text(form, 'bankName'), accountHolder: text(form, 'accountHolder'), iban: text(form, 'iban') });
  if (!partnerId || !parsed.success) return { ok: false, message: t('admin.partners.bank.invalid') };
  const api = await adminApi();
  const result = await attempt(() => api.updatePartner(partnerId, { bankAccount: parsed.data }), t('admin.partners.bank.saved'));
  if (result?.ok) revalidatePath('/partners');
  return result;
}

/** Marks a join request («انضم كجمعية شريكة») as contacted, approved or rejected. */
export async function setApplicationStatus(_previous: PartnerActionResult, form: FormData): Promise<PartnerActionResult> {
  const { t } = textFor(await hubLocale());
  const applicationId = formId(form, 'applicationId');
  const status = text(form, 'status');
  if (!applicationId || (status !== 'contacted' && status !== 'approved' && status !== 'rejected')) {
    return { ok: false, message: t('errors.VALIDATION_FAILED') };
  }
  const api = await adminApi();
  const result = await attempt(
    () => api.setPartnerApplicationStatus(applicationId, status),
    t('admin.partners.requests.marked', { status: t(`admin.partners.requests.statuses.${status}`) }),
  );
  if (result?.ok) revalidatePath('/partners');
  return result;
}
