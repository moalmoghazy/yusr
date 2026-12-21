import { Logo, textFor } from '@yusr/ui';
import type { Metadata } from 'next';
import { StoreBadges } from '@/components/get-app';
import { pageLocale, type LocaleParams } from '@/lib/page';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const { t } = textFor(await pageLocale(params));
  return { title: t('portal.title'), robots: { index: false, follow: false } };
}

/**
 * «عطائي» moved to the app on 2026-12-21: the website shows cases and policies only. Old links (and
 * messages sent before the change) land here and point to the app; receipt links still open /receipt.
 */
export default async function AccountPage({ params }: { params: LocaleParams }) {
  const locale = await pageLocale(params);
  const { t } = textFor(locale);
  return (
    <div className="container-page grid place-items-center py-12">
      <section
        className="flex w-full max-w-md flex-col items-center gap-5 rounded-sheet border border-border bg-card p-7 text-center shadow-lg"
        aria-labelledby="moved-title"
      >
        <Logo locale={locale} size={32} />
        <h1 id="moved-title" className="font-display text-2xl font-bold">
          {t('portal.title')}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t('appOnly.accountMoved')}</p>
        <StoreBadges locale={locale} className="justify-center" />
      </section>
    </div>
  );
}
