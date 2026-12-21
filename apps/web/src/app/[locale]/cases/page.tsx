import { permanentRedirect } from 'next/navigation';
import { href } from '@/lib/i18n';
import { pageLocale, type LocaleParams } from '@/lib/page';

/**
 * Since 2026-12-21 the website introduces Yusr and its partners; cases are browsed and given to in the app.
 * The old catalog address goes home. A single case's page (/cases/<slug>) stays, because shared links, QR
 * codes and the app's universal links open it.
 */
export default async function CasesPage({ params }: { params: LocaleParams }) {
  const locale = await pageLocale(params);
  permanentRedirect(href(locale));
}
