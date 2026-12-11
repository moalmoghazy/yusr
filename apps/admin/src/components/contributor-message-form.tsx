'use client';

import { CONTRIBUTOR_MESSAGE_KINDS, CONTRIBUTOR_MESSAGE_MAX_LENGTH, type ContributorMessageKind, type Locale } from '@yusr/core';
import { buttonClasses, cn, Icon, textFor } from '@yusr/ui';
import { useActionState, useState } from 'react';
import { sendContributorMessage } from '@/app/(hub)/contributors/actions';
import type { ActionResult } from '@/lib/session';

const control =
  'h-10 w-full rounded-control border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40';

/**
 * «ابعت للمساهمين» on one case: the latest update, or a thank-you video (its MP4 link), to everyone who gave.
 * Folded unless nothing was sent yet; it keeps its own open state so the confirmation stays after a save.
 */
export function ContributorMessagePanel({ locale, caseId, contributors, open }: { locale: Locale; caseId: string; contributors: number; open: boolean }) {
  const { t, f } = textFor(locale);
  const [expanded, setExpanded] = useState(open);
  const [kind, setKind] = useState<ContributorMessageKind>('update');
  const [result, action, pending] = useActionState<ActionResult, FormData>(sendContributorMessage, null);
  return (
    <details className="group rounded-control border border-border" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 text-sm font-bold">
        <span className="inline-flex items-center gap-2">
          <Icon name="send" size={16} className="text-primary" />
          {t('admin.contributors.form.title')}
        </span>
        <Icon name="chevron-down" size={16} className="text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <form action={action} className="grid grid-cols-1 gap-3 border-t border-border p-3">
        <input type="hidden" name="caseId" value={caseId} />
        <fieldset className="flex flex-col gap-1.5 text-sm">
          <legend className="mb-1.5 font-semibold">{t('admin.contributors.form.kind')}</legend>
          <div className="flex flex-wrap gap-2">
            {CONTRIBUTOR_MESSAGE_KINDS.map((value) => (
              <label
                key={value}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 font-semibold',
                  kind === value ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border bg-card',
                )}
              >
                <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
                <Icon name={value === 'update' ? 'message' : 'play'} size={15} />
                {t(`admin.contributors.kinds.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-semibold">{t('admin.contributors.form.body')}</span>
          <textarea
            name="body"
            required
            minLength={5}
            maxLength={CONTRIBUTOR_MESSAGE_MAX_LENGTH}
            rows={3}
            dir="auto"
            placeholder={t(kind === 'update' ? 'admin.contributors.form.bodyUpdate' : 'admin.contributors.form.bodyThanks')}
            className={cn(control, 'h-auto py-2 leading-relaxed')}
          />
        </label>
        {kind === 'thanks_video' && (
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">{t('admin.contributors.form.videoUrl')}</span>
            <input name="videoUrl" type="url" required dir="ltr" placeholder="https://…/thanks.mp4" pattern="https://.+" className={control} />
            <span className="text-xs text-muted-foreground">{t('admin.contributors.form.videoHint')}</span>
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className={buttonClasses()}>
            <Icon name="send" size={17} />
            {t('admin.contributors.form.submit', { count: f.number(contributors) })}
          </button>
          {result && (
            <p role="status" className={cn('text-xs font-semibold', result.ok ? 'text-success' : 'text-destructive')}>
              {result.message}
            </p>
          )}
        </div>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Icon name="lock" size={13} className="mt-0.5 shrink-0" />
          {t('admin.contributors.form.privacy')}
        </p>
      </form>
    </details>
  );
}
