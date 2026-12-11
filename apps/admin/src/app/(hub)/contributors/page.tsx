import type { ContributorMessage } from '@yusr/core';
import { Badge, cn, Icon, textFor } from '@yusr/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ContributorMessagePanel } from '@/components/contributor-message-form';
import { NoAccess } from '@/components/no-access';
import { hubLocale, hubText } from '@/lib/i18n';
import { adminApi, currentStaff } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await hubText();
  return { title: t('admin.contributors.title') };
}

/**
 * «رسائل المساهمين». Every funded and closed case with how many people gave to it, and what they were sent.
 * The team sends the latest update or a thank-you video; donors get it on WhatsApp (email when they left no
 * number) and, in the app, under «آخر تحديثات تبرعاتك». Counts only: no donor's name or number shows here.
 */
export default async function ContributorsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const [staff, locale, query] = await Promise.all([currentStaff(), hubLocale(), searchParams]);
  const { t, f, l } = textFor(locale);
  if (!staff.permissions.has('donors:message')) return <NoAccess message={t('admin.noAccess')} />;

  const api = await adminApi();
  const board = await api.contributorCases();
  const quiet = query.show === 'quiet';
  const shown = quiet ? board.filter((item) => item.messages.length === 0) : board;
  const chip = (active: boolean) =>
    cn(
      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors',
      active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
    );
  const line = (message: ContributorMessage) => (
    <>
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <Badge tone={message.kind === 'thanks_video' ? 'gold' : 'info'} icon={message.kind === 'thanks_video' ? 'play' : 'message'}>
          {t(`admin.contributors.kinds.${message.kind}`)}
        </Badge>
      </p>
      <p className="whitespace-pre-line text-sm leading-relaxed" dir="auto">
        {message.body}
      </p>
      {message.videoUrl && (
        <a
          href={message.videoUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <Icon name="play" size={15} />
          {t('admin.contributors.watchVideo')}
        </a>
      )}
      <p className="text-xs text-muted-foreground">
        {t('admin.contributors.by', { name: message.sentBy.name, date: f.date(message.sentAt, 'medium'), count: f.number(message.recipients) })}
      </p>
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold">{t('admin.contributors.title')}</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{t('admin.contributors.subtitle')}</p>
      </header>

      <nav aria-label={t('admin.contributors.title')} className="flex flex-wrap gap-2">
        <Link href="/contributors" className={chip(!quiet)}>
          {t('admin.contributors.all')}
          <span className="tabular-nums opacity-80">{f.number(board.length)}</span>
        </Link>
        <Link href="/contributors?show=quiet" className={chip(quiet)}>
          {t('admin.contributors.notMessaged')}
          <span className="tabular-nums opacity-80">{f.number(board.filter((item) => item.messages.length === 0).length)}</span>
        </Link>
      </nav>

      {shown.length === 0 ? (
        <p className="rounded-card border border-dashed border-border-strong p-8 text-center text-sm text-muted-foreground">{t('admin.contributors.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {shown.map((item) => {
            const [last, ...earlier] = item.messages;
            return (
              <li key={item.caseId} className="flex flex-col gap-4 rounded-card border border-border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <Link href={`/cases?q=${encodeURIComponent(item.reference)}`} className="font-bold hover:text-primary">
                      {l(item.title)}
                    </Link>
                    <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                      <span dir="ltr" className="font-mono">
                        {item.reference}
                      </span>
                      {item.fundedAt && <span>· {t('admin.contributors.fundedOn', { date: f.date(item.fundedAt, 'medium') })}</span>}
                      {item.closedAt && <span>· {t('admin.contributors.closedOn', { date: f.date(item.closedAt, 'medium') })}</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="neutral">{t(`status.${item.status}`)}</Badge>
                    <Badge tone="primary" icon="users">
                      {t('admin.contributors.contributors', { count: item.contributors })}
                    </Badge>
                    {item.contributors > 0 && (
                      <Badge tone="success" icon="message">
                        {t('admin.contributors.onWhatsapp', { count: f.number(item.onWhatsapp) })}
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 rounded-control bg-muted/60 p-3">
                  <span className="text-xs font-semibold text-muted-foreground">{t('admin.contributors.lastSent')}</span>
                  {last ? line(last) : <p className="text-sm text-muted-foreground">{t('admin.contributors.nothingSent')}</p>}
                </div>

                {earlier.length > 0 && (
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-primary">
                      <Icon name="history" size={16} />
                      {t('admin.contributors.history')} · {f.number(item.messages.length)}
                      <Icon name="chevron-down" size={16} className="transition-transform group-open:rotate-180" />
                    </summary>
                    <ol className="mt-3 flex flex-col gap-3 border-s-2 border-border ps-4">
                      {earlier.map((message) => (
                        <li key={message.id} className="flex flex-col gap-1">
                          {line(message)}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}

                {item.contributors > 0 ? (
                  <ContributorMessagePanel locale={locale} caseId={item.caseId} contributors={item.contributors} open={item.messages.length === 0} />
                ) : (
                  <p className="text-sm text-muted-foreground">{t('admin.contributors.noContributors')}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
