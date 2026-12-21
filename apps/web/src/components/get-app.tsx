import type { Locale } from '@yusr/core';
import { brand } from '@yusr/theme';
import { buttonClasses, cn, Icon, StoreBadge, STORE_GLYPHS, textFor, type StoreName } from '@yusr/ui';
import qrcode from 'qrcode-generator';

/**
 * Since 2026-12-21 the website shows cases and policies only: giving happens in the Yusr app. These are the
 * pieces that send a visitor there: the store badges, a QR code (drawn on the server, no script) and the
 * case page's «تبرّع من التطبيق» panel.
 */
export function StoreBadges({ locale, className }: { locale: Locale; className?: string }) {
  const { t } = textFor(locale);
  return (
    <ul className={cn('flex flex-wrap gap-3', className)}>
      {(Object.keys(STORE_GLYPHS) as StoreName[]).map((store) => (
        <li key={store}>
          <StoreBadge
            store={store}
            name={t(`footer.stores.${store}`)}
            caption={t(brand.apps[store] ? 'footer.stores.downloadOn' : 'footer.stores.soonOn')}
            href={brand.apps[store]}
          />
        </li>
      ))}
    </ul>
  );
}

/** A QR code of `value` as one SVG path (dark modules on a light quiet zone, so phones read it in any theme). */
export function QrCode({ value, label, size = 148 }: { value: string; label: string; size?: number }) {
  const code = qrcode(0, 'M');
  code.addData(value);
  code.make();
  const count = code.getModuleCount();
  const quiet = 2;
  let d = '';
  for (let row = 0; row < count; row += 1) for (let col = 0; col < count; col += 1) if (code.isDark(row, col)) d += `M${col + quiet} ${row + quiet}h1v1h-1z`;
  const box = count + quiet * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${box} ${box}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="rounded-control bg-white"
    >
      <path d={d} className="fill-black" />
    </svg>
  );
}

/**
 * The case page's giving panel: open this case in the app (the app's own link on a phone; the case address
 * opens the app too where it is installed, through Universal Links / App Links), the store badges, and on
 * wider screens a QR code of the case for the phone's camera.
 */
export function DonateInApp({ locale, slug, url }: { locale: Locale; slug: string; url: string }) {
  const { t } = textFor(locale);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-muted-foreground">{t('appOnly.caseBody')}</p>
      <a href={`yusr://case/${encodeURIComponent(slug)}`} className={buttonClasses({ size: 'lg', block: true, className: 'md:hidden' })}>
        <Icon name="heart" size={18} />
        {t('appOnly.openInApp')}
      </a>
      <div className="hidden items-center gap-4 rounded-control bg-muted/60 p-3 md:flex">
        <QrCode value={url} label={t('appOnly.qrLabel')} size={112} />
        <p className="text-sm leading-relaxed">{t('appOnly.scan')}</p>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-muted-foreground">{t('appOnly.noApp')}</span>
        <StoreBadges locale={locale} />
      </div>
    </div>
  );
}
