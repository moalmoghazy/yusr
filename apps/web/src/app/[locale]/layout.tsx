import { LOCALES } from '@yusr/core';
import { dirOf } from '@yusr/i18n';
import { defaultTheme } from '@yusr/theme';
import { cn, DemoBanner, textFor } from '@yusr/ui';
import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans_Arabic, Reem_Kufi } from 'next/font/google';
import { Suspense, type ReactNode } from 'react';
import { PageLoading } from '@/components/page-loading';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { WhatsAppButton } from '@/components/whatsapp-button';
import { siteUrl } from '@/lib/env';
import { OG_IMAGE } from '@/lib/og';
import { pageLocale, type LocaleParams } from '@/lib/page';
import { site } from '@/lib/site';
import '../globals.css';

const sans = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-plex-arabic', display: 'swap' });
// The logo face: the English name beside the mark stays in Reem Kufi whatever the headings use.
const logo = Reem_Kufi({ subsets: ['arabic', 'latin'], weight: ['700'], variable: '--font-reem-kufi', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono', display: 'swap' });

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const dynamicParams = false;
/**
 * Pages read the API on every request (cases, partners, stats change in the hub), never at build time: the
 * build has no API to reach. Until 2026-12-21 the donor cookie read here made this so on its own.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = await pageLocale(params);
  const { t } = textFor(locale);
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t('common.appName'), template: `%s · ${t('common.appName')}` },
    description: t('landing.heroBody'),
    alternates: { canonical: `/${locale}`, languages: { ar: '/ar', en: '/en', 'x-default': '/ar' } },
    openGraph: {
      siteName: t('common.appName'),
      locale: locale === 'ar' ? 'ar_EG' : 'en_US',
      type: 'website',
      images: [OG_IMAGE],
    },
    twitter: { card: 'summary_large_image', images: [OG_IMAGE.url] },
    formatDetection: { telephone: false },
    ...(site.demo ? { robots: { index: false, follow: false } } : {}),
  };
}

// The website is light only (2026-12-10; dark only from 2026-11-17): one look for everyone, whatever the device prefers.
export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: defaultTheme.colors.light.background,
};

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: LocaleParams }) {
  const locale = await pageLocale(params);
  const { t } = textFor(locale);
  return (
    <html lang={locale} dir={dirOf(locale)} data-theme="light" className={cn(sans.variable, logo.variable, mono.variable, 'light')} suppressHydrationWarning>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          {t('a11y.skipToContent')}
        </a>
        {site.demo && <DemoBanner locale={locale} />}
        <SiteHeader locale={locale} />
        {/* In a public demo, stream a loading state at once while the (possibly sleeping) API wakes up.
            A real deployment renders pages whole, so missing pages keep their 404 status. */}
        <main id="main">{site.demo ? <Suspense fallback={<PageLoading locale={locale} />}>{children}</Suspense> : children}</main>
        <SiteFooter locale={locale} />
        {site.whatsapp && <WhatsAppButton number={site.whatsapp} label={t('nav.whatsapp')} />}
      </body>
    </html>
  );
}
