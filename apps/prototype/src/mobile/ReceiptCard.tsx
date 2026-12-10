import type { Currency, Localized } from '@yusr/core';
import { SCRIPT_LOGO, SCRIPT_LOGO_BRAND } from '@yusr/theme';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useProtoSession } from '../app/proto-session';
import { useL, useT } from '../app/i18n';
import { ScriptMark } from '../ui/brand';
import { Icon } from '../ui/icons';

export interface ReceiptCardData {
  receiptNumber: string;
  caseTitle: Localized;
  amountMinor: number | null;
  currency: Currency | null;
}

/** The card's own colours: a deep turquoise night behind the logo, whatever the app's theme. */
const CARD = { top: '#123A3E', bottom: '#081A1C', text: '#F4FBFB', muted: '#9CC3C6' } as const;
const CONFETTI_COLORS = [SCRIPT_LOGO_BRAND.ink, SCRIPT_LOGO_BRAND.accent, '#FFFFFF', '#7FD3D9', '#F9A72B'];

/**
 * «إيصال تبرعك رقم …» in «تبرعاتي»: a floating card over the app (the logo on a dark background, the receipt
 * number, a thank-you in the account holder's name) with paper confetti, and a button that saves the card
 * as a picture. The real app captures the card with react-native-view-shot and saves it to Photos with
 * expo-media-library; the prototype draws the same card on a canvas and downloads it.
 */
export function ReceiptCelebration({ receipt, onClose }: { receipt: ReceiptCardData; onClose: () => void }) {
  const { t, f } = useT();
  const l = useL();
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const name = useProtoSession().name?.trim() ?? '';
  const thanks = name ? t('mobile.receiptCard.thanksName', { name }) : t('mobile.receiptCard.thanks');
  const amount = receipt.amountMinor !== null && receipt.currency ? f.money(receipt.amountMinor, receipt.currency) : null;
  const title = l(receipt.caseTitle) ?? '';

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async () => {
    setSaved('saving');
    try {
      const blob = await drawCard({ label: t('mobile.receiptCard.title'), number: receipt.receiptNumber, thanks, title, amount });
      const filename = `yusr-${receipt.receiptNumber}.png`;
      // Inside a claude.ai artifact the page may not download by itself: the viewer's own save dialog does it.
      const host = (window as unknown as { claude?: { use(name: string): Promise<unknown> } }).claude;
      const downloads = (await host?.use('downloads').catch(() => null)) as
        { save(file: { filename: string; data: Blob }): Promise<unknown> } | null | undefined;
      if (downloads) {
        await downloads.save({ filename, data: blob });
        setSaved('saved');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 4_000);
      setSaved('saved');
    } catch {
      setSaved('failed');
    }
  };

  const host = document.querySelector('.m-app') ?? document.body;
  return createPortal(
    <div className="m-receipt-pop" role="dialog" aria-modal="true" aria-label={t('mobile.receiptCard.title')}>
      <div className="m-receipt-pop-overlay" onClick={onClose} aria-hidden />
      <Confetti />
      <div className="m-receipt-pop-body">
        <div className="m-receipt-card">
          <span className="m-receipt-card-glow" aria-hidden />
          <ScriptMark height={58} ink={SCRIPT_LOGO_BRAND.ink} accent={SCRIPT_LOGO_BRAND.accent} />
          <span className="m-receipt-card-label">{t('mobile.receiptCard.title')}</span>
          <strong className="m-receipt-card-number mono" dir="ltr">
            {receipt.receiptNumber}
          </strong>
          <p className="m-receipt-card-thanks">{thanks}</p>
          <span className="m-receipt-card-meta">
            {title}
            {amount && <b>{amount}</b>}
          </span>
        </div>
        <button type="button" className="m-receipt-save" onClick={save} disabled={saved === 'saving'}>
          <Icon name={saved === 'saved' ? 'check' : 'download'} size={18} strokeWidth={2.2} />
          {saved === 'saving' ? t('mobile.receiptCard.saving') : saved === 'saved' ? t('mobile.receiptCard.saved') : t('mobile.receiptCard.save')}
        </button>
        {saved === 'failed' && <p className="m-receipt-error">{t('mobile.receiptCard.failed')}</p>}
        <button type="button" className="m-receipt-close" onClick={onClose}>
          {t('mobile.receiptCard.close')}
        </button>
      </div>
    </div>,
    host,
  );
}

/** Paper confetti falling over the phone once, like a birthday. */
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 56 }, (_, index) => ({
        left: (index * 37.3) % 100,
        delay: (index % 14) * 0.09,
        duration: 2.4 + ((index * 7) % 10) / 8,
        drift: ((index * 53) % 120) - 60,
        spin: 360 + ((index * 97) % 540),
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length]!,
        wide: index % 3 === 0,
      })),
    [],
  );
  return (
    <div className="m-confetti" aria-hidden>
      {pieces.map((piece, index) => (
        <i
          key={index}
          className={piece.wide ? 'is-wide' : undefined}
          style={
            {
              left: `${piece.left}%`,
              background: piece.color,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              '--drift': `${piece.drift}px`,
              '--spin': `${piece.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** The same card as a 1080×1350 picture (the size phones show best in Photos and stories). */
async function drawCard(text: { label: string; number: string; thanks: string; title: string; amount: string | null }): Promise<Blob> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  await document.fonts?.ready;
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif';

  const background = ctx.createLinearGradient(0, 0, 0, height);
  background.addColorStop(0, CARD.top);
  background.addColorStop(1, CARD.bottom);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width / 2, 330, 20, width / 2, 330, 520);
  glow.addColorStop(0, 'rgba(61,177,185,0.35)');
  glow.addColorStop(1, 'rgba(61,177,185,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // A few confetti pieces frozen on the picture.
  for (let index = 0; index < 34; index += 1) {
    ctx.save();
    ctx.translate((index * 211) % width, ((index * 389) % 1240) + 30);
    ctx.rotate(((index * 47) % 180) * (Math.PI / 180));
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = CONFETTI_COLORS[index % CONFETTI_COLORS.length]!;
    ctx.fillRect(-9, -4, index % 3 === 0 ? 26 : 16, 9);
    ctx.restore();
  }

  const logoHeight = 230;
  const scale = logoHeight / SCRIPT_LOGO.height;
  ctx.save();
  ctx.translate((width - SCRIPT_LOGO.width * scale) / 2, 210);
  ctx.scale(scale, scale);
  for (const part of SCRIPT_LOGO.parts) {
    ctx.fillStyle = part.color === 'ink' ? SCRIPT_LOGO_BRAND.ink : SCRIPT_LOGO_BRAND.accent;
    ctx.fill(new Path2D(part.fill));
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillStyle = CARD.muted;
  ctx.font = `500 40px ${font}`;
  ctx.fillText(text.label, width / 2, 600);
  ctx.fillStyle = SCRIPT_LOGO_BRAND.accent;
  ctx.direction = 'ltr';
  ctx.font = `700 76px 'IBM Plex Mono', ui-monospace, monospace`;
  ctx.fillText(text.number, width / 2, 700);
  ctx.direction = 'rtl';
  ctx.fillStyle = CARD.text;
  ctx.font = `700 58px ${font}`;
  let y = 860;
  for (const line of wrap(ctx, text.thanks, 900)) {
    ctx.fillText(line, width / 2, y);
    y += 84;
  }
  ctx.fillStyle = CARD.muted;
  ctx.font = `400 36px ${font}`;
  y += 30;
  for (const line of wrap(ctx, text.title, 880).slice(0, 2)) {
    ctx.fillText(line, width / 2, y);
    y += 54;
  }
  if (text.amount) {
    ctx.fillStyle = CARD.text;
    ctx.font = `700 44px ${font}`;
    ctx.fillText(text.amount, width / 2, y + 20);
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('empty'))), 'image/png'));
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
