import { regionByCode, type PublicPartner } from '@yusr/core';
import { Icon, textFor } from '@yusr/ui';
import type { Metadata } from 'next';
import { PageHero } from '@/components/aurora';
import { PartnerCardButton, PartnerCardDialog } from '@/components/partner-card';
import { fresh } from '@/lib/api';
import { pageLocale, type LocaleParams } from '@/lib/page';
import { partnerInitial } from '@/lib/partner';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = await pageLocale(params);
  const { t } = textFor(locale);
  return {
    title: t('nav.partners'),
    description: t('intro.partnersPageBody'),
    alternates: { canonical: `/${locale}/partners`, languages: { ar: '/ar/partners', en: '/en/partners' } },
  };
}

/**
 * «شركاؤنا»: every partner association staff show in «شركاء الموقع» in the hub, as cards. A card opens the
 * association's own card (about, and how to give), the same dialog as the home page's logo row.
 */
export default async function PartnersPage({ params }: { params: LocaleParams }) {
  const locale = await pageLocale(params);
  const { t, f, l } = textFor(locale);
  // Never cached, like the home page's row: changes in the hub show on the next visit.
  const partners = await fresh(locale)
    .partnerShowcase(24)
    .catch((): PublicPartner[] => []);
  return (
    <>
      <PageHero title={t('nav.partners')} body={t('intro.partnersPageBody')} />
      <section className="container-page py-12" aria-label={t('nav.partners')}>
        {partners.length === 0 ? (
          <p className="text-muted-foreground">{t('intro.partnersEmpty')}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {partners.map((partner) => {
              const region = regionByCode(partner.region);
              return (
                <li key={partner.id} className="reveal h-full">
                  <PartnerCardButton partnerId={partner.id} label={t('landing.partners.open', { name: partner.name })} className="h-full w-full">
                    <span className="lift flex h-full w-full items-center gap-4 rounded-[1.6rem] border border-border bg-card p-5 text-start shadow-sm">
                      <span className="relative shrink-0">
                        {partner.isNew && <span className="partners-new">{t('landing.partners.new')}</span>}
                        <span className="grid size-18 place-items-center overflow-hidden rounded-[1.2rem] border border-border bg-white">
                          {partner.logoVersion ? (
                            // eslint-disable-next-line @next/next/no-img-element -- a tiny logo from our own route; next/image adds nothing here
                            <img
                              src={`/partner-logos/${encodeURIComponent(partner.id)}?v=${partner.logoVersion}`}
                              alt=""
                              width={72}
                              height={72}
                              loading="lazy"
                              decoding="async"
                              className="size-full object-contain"
                            />
                          ) : (
                            <span aria-hidden className="font-display text-2xl font-bold text-primary">
                              {partnerInitial(partner.name)}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="font-bold leading-snug" dir="auto">
                          {partner.name}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {t('landing.partners.registration')}{' '}
                          <span dir="ltr" className="font-mono">
                            {partner.registrationNumber}
                          </span>
                        </span>
                        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {region && (
                            <span className="inline-flex items-center gap-1">
                              <Icon name="map-pin" size={13} />
                              {l(region.name)}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Icon name="heart" size={13} />
                            {t('units.cases', { count: partner.casesCount })}
                          </span>
                          <span>{f.date(partner.joinedOn, 'short')}</span>
                        </span>
                      </span>
                    </span>
                  </PartnerCardButton>
                </li>
              );
            })}
          </ul>
        )}
        <PartnerCardDialog locale={locale} partners={partners} />
      </section>
    </>
  );
}
