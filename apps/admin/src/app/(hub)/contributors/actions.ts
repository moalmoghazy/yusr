'use server';

import { contributorMessageSchema } from '@yusr/core/schemas';
import { textFor } from '@yusr/ui';
import { revalidatePath } from 'next/cache';
import { formId, text } from '@/lib/form';
import { hubLocale } from '@/lib/i18n';
import { adminApi, attempt, type ActionResult } from '@/lib/session';

/** «رسائل المساهمين»: sends every donor of a funded or closed case the latest update or a thank-you video. */
export async function sendContributorMessage(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = textFor(await hubLocale());
  const caseId = formId(form, 'caseId');
  const parsed = contributorMessageSchema.safeParse({
    kind: text(form, 'kind'),
    body: text(form, 'body'),
    videoUrl: text(form, 'videoUrl') || null,
  });
  if (!caseId || !parsed.success) return { ok: false, message: t('errors.VALIDATION_FAILED') };
  const api = await adminApi();
  const result = await attempt(() => api.sendContributorMessage(caseId, parsed.data), t('admin.contributors.form.sent'));
  if (result?.ok) revalidatePath('/contributors');
  return result;
}
