import type { CaseSummary } from '@yusr/core';
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import { useT } from '../app/i18n';
import { usePrototype } from '../app/prefs';
import { openCaseInApp } from '../app/proto-session';
import { Icon } from '../ui/icons';
import { Button } from '../ui/primitives';

/**
 * Since 2026-12-21 the website shows cases and policies only and giving happens in the app, as on the real site
 * (apps/web/src/components/get-app.tsx): a QR code of the case, a button that opens it in the app (here it
 * switches the prototype to the app surface on that case), and the stores (still «قريبًا»).
 */
export function QrCode({ value, label, size = 120 }: { value: string; label: string; size?: number }) {
  const { d, box } = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(value);
    code.make();
    const count = code.getModuleCount();
    const quiet = 2;
    let path = '';
    for (let row = 0; row < count; row += 1)
      for (let col = 0; col < count; col += 1) if (code.isDark(row, col)) path += `M${col + quiet} ${row + quiet}h1v1h-1z`;
    return { d: path, box: count + quiet * 2 };
  }, [value]);
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${box} ${box}`} width={size} height={size} shapeRendering="crispEdges" className="qr-code">
      <path d={d} />
    </svg>
  );
}

export function StorePills() {
  const { t } = useT();
  const stores = ['appStore', 'googlePlay', 'appGallery'] as const;
  return (
    <ul className="pay-pills store-pills">
      {stores.map((store) => (
        <li key={store}>
          <Icon name="download" size={15} />
          <span>
            {t('footer.stores.soonOn')} {t(`footer.stores.${store}`)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AppPanel({ item }: { item?: CaseSummary }) {
  const { t } = useT();
  const { setSurface } = usePrototype();
  const open = () => {
    if (item) openCaseInApp(item.slug);
    setSurface('mobile');
  };
  return (
    <div className="app-panel">
      <p className="app-panel-body">{item ? t('appOnly.caseBody') : t('appOnly.footerBody')}</p>
      <Button size="lg" block icon="smartphone" onClick={open}>
        {item ? t('appOnly.openInApp') : t('proto.web.openApp')}
      </Button>
      <div className="app-panel-qr">
        <QrCode value={item ? `https://yusr.example/c/${item.reference}` : 'https://yusr.example/app'} label={t('appOnly.qrLabel')} size={104} />
        <p>{t('appOnly.scan')}</p>
      </div>
      <div className="app-panel-stores">
        <span>{t('appOnly.noApp')}</span>
        <StorePills />
      </div>
    </div>
  );
}
