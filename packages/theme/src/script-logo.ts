/**
 * «خطّ اليُسر» — the logo approved on 2026-11-15 from the owner's Illustrator file (YUSR LOGO.ai): the
 * word «يُسر» written by hand, green with an orange ḍamma; its two colours are the site's palette since 2026-11-15. Each letter has its filled shape and the pen's
 * path through it (the file's own centrelines), so it can be written stroke by stroke: the ي and its two
 * dots, then the س, then the long ر, and the ḍamma last. Coordinates are the file's, moved to the origin.
 */

/** The logo's colours from 2026-12-10: turquoise word, gold ḍamma (the file came in green #40BB6A and orange #F9A72B). */
export const SCRIPT_LOGO_BRAND = { ink: '#3DB1B9', accent: '#F6CC72' } as const;

/**
 * The logo's colours for each surface: `css` is what the web reads (`--logo-ink` / `--logo-accent`, generated
 * by css.ts), `light` and `dark` the values for anything static. The logo keeps its turquoise and gold on
 * both backgrounds.
 */
export const SCRIPT_LOGO_COLORS = {
  /** «فيروز يُسر»: the word. */
  ink: { css: `var(--logo-ink, ${SCRIPT_LOGO_BRAND.ink})`, light: SCRIPT_LOGO_BRAND.ink, dark: SCRIPT_LOGO_BRAND.ink },
  /** «ذهب الضمّة»: the ḍamma. */
  accent: { css: `var(--logo-accent, ${SCRIPT_LOGO_BRAND.accent})`, light: SCRIPT_LOGO_BRAND.accent, dark: SCRIPT_LOGO_BRAND.accent },
} as const;

export interface ScriptLogoPart {
  /** ya, ya-dot-1, ya-dot-2, seen, ra, damma */
  id: 'ya' | 'ya-dot-1' | 'ya-dot-2' | 'seen' | 'ra' | 'damma';
  color: keyof typeof SCRIPT_LOGO_COLORS;
  /** The filled letter shape. */
  fill: string;
  /** The pen's path through it, in writing order (null: the ḍamma, which is placed, not drawn). */
  pen: string | null;
  /** How long writing it takes, in ms. */
  ms: number;
}

export const SCRIPT_LOGO: { viewBox: string; width: number; height: number; parts: readonly ScriptLogoPart[] } = {
  viewBox: '0 0 400 196',
  width: 400,
  height: 196,
  /** Writing order. */
  parts: [
    {
      id: 'ya',
      color: 'ink',
      pen: 'M 382.6 82.9 C 372.7 81.4 362.4 80 353.1 83.5 C 341.5 87.8 333.9 98.8 327.1 109.2',
      fill: 'M 388.6 61.7 C 376.6 59.9 364.3 58.6 353.4 65.2 C 344.2 70.8 338.1 79.8 332.3 88.6 C 327.5 96 325.2 105.6 323.1 114.1 C 322 118.3 320.9 122.7 320.6 127.1 C 320.6 127.6 320.5 132 322 129.8 C 327.5 121.4 333.4 112.2 342.2 106.9 C 352.6 100.7 365.1 102.3 376.5 104 C 379.9 104.5 384.4 86 385.1 83.6 C 385.6 81.9 391.2 62.1 388.6 61.7',
      ms: 420,
    },
    {
      id: 'ya-dot-1',
      color: 'ink',
      pen: 'M 334.1 139.9 C 343.9 139.2 353.9 140.7 363 144.3',
      fill: 'M 325.4 153.8 C 335.3 153.3 345 154.8 354.3 158.3 C 356.8 159.3 363.6 147.1 364.7 145.4 C 365.4 144.3 373.4 131 371.8 130.3 C 362.5 126.8 352.8 125.3 342.9 125.9 C 341.5 125.9 339.7 128.5 339.1 129.2 C 336.7 132.2 334.5 135.5 332.5 138.8 C 330.4 142.1 328.4 145.5 326.8 149 C 326.6 149.4 324.7 153.9 325.4 153.8',
      ms: 160,
    },
    {
      id: 'ya-dot-2',
      color: 'ink',
      pen: 'M 362.2 128.6 C 369.9 128.4 377.6 131.7 382.6 137.4',
      fill: 'M 353.5 142.6 C 361.4 142.5 368.5 145.6 373.8 151.4 C 375 152.6 383.6 139.5 384.2 138.5 C 386.3 135.2 388.3 131.8 389.9 128.3 C 390.4 127.4 392.2 124.3 391.3 123.4 C 386 117.7 378.8 114.6 371 114.7 C 369.6 114.7 367.8 117.3 367.2 118 C 364.8 121 362.6 124.3 360.6 127.6 C 358.5 130.9 356.5 134.3 354.9 137.8 C 354.7 138.2 352.8 142.6 353.5 142.6',
      ms: 160,
    },
    {
      id: 'seen',
      color: 'ink',
      pen: 'M 338.3 72 C 314.8 81.2 292.5 93.4 272.1 108.2 C 259.7 117.2 247.9 127.3 233.9 133.6 C 219.9 139.8 202.9 141.8 189.6 134.2',
      fill: 'M 344.3 50.9 C 317.7 61.4 293.1 75.7 270.2 92.9 C 249.4 108.5 222.1 127.2 195.6 113.1 C 193.5 111.9 187.5 131.8 187 133.5 C 185.6 138.5 184.3 143.5 183.5 148.7 C 183.3 149.9 182.1 154.6 183.5 155.4 C 209.3 169.2 236.6 151.6 257 136.2 C 280.4 118.7 305 103.9 332.2 93.2 C 334 92.5 335.2 88.8 335.8 87.5 C 337.8 82.8 339.4 77.7 340.8 72.8 C 342.2 67.8 343.6 62.7 344.4 57.6 C 344.4 57 345.1 50.6 344.3 50.9',
      ms: 520,
    },
    {
      id: 'ra',
      color: 'ink',
      pen: 'M 207 107.2 C 193.7 112.2 178 105.1 164.8 110.4 C 155.2 114.2 149.3 123.6 142.3 131.2 C 126.9 148.1 104.8 157.7 82.3 162.1 C 59.8 166.4 36.8 165.9 13.9 165.4',
      fill: 'M 213.1 86.1 C 196.6 91.6 178.8 82.2 163.7 93.4 C 157.7 97.8 153.4 104 148.5 109.5 C 142.7 116 136.1 121.5 128.7 126 C 96.1 145.7 56.7 145.1 20 144.3 C 18.5 144.3 16.5 149.7 16.4 150 C 14.4 154.7 12.7 159.8 11.4 164.7 C 10.9 166.3 5.8 186.5 7.8 186.6 C 44.6 187.4 83.9 188 116.6 168.3 C 123.7 164 130.3 159 136 153 C 141.2 147.6 145.4 141.3 151.1 136.4 C 165.6 123.8 184.4 133.9 200.9 128.4 C 202.7 127.8 204 123.8 204.5 122.7 C 206.5 118 208.1 112.9 209.5 107.9 C 210.9 102.9 212.3 97.9 213.1 92.8 C 213.2 92.2 213.9 85.8 213.1 86.1',
      ms: 620,
    },
    {
      id: 'damma',
      color: 'accent',
      pen: null,
      fill: 'M 378.9 12.6 C 377.2 13.6 375.6 14.5 373.6 15 C 372.9 15.2 372.1 15.3 371.4 15.4 C 369.4 15.4 369.3 15.6 371.1 16 C 372.3 17.5 373.5 19.1 374.7 20.6 C 376 23.7 377.1 21.6 379.2 20.9 C 380 20.7 380.8 20.5 381.6 20.4 C 384.3 20.2 383.8 18.1 380.1 14.2 C 379.3 14.7 377.9 16.9 377 17.6 C 375.6 18.7 374.2 19.7 372.8 20.8 C 367.1 24.9 361.1 28.8 355 32.3 C 350.1 35.2 358.3 47.7 363.4 44.7 C 371.7 39.9 381.4 34.6 388.1 27.7 C 394.7 20.7 388.9 8.3 379.8 7 C 371.4 5.9 361.4 11.6 365.3 20.9 C 369.5 30.9 379.4 29.8 387.3 25 C 392.2 22.1 384 9.5 378.9 12.6',
      ms: 380,
    },
  ],
};

/**
 * The long stroke of the ر, alone: the brush sweep the site borrows for its decoration (hero, section
 * accents, case covers) so every flourish comes from the logo's own hand. A filled shape on `viewBox`.
 */
export const BRUSH_SWEEP = {
  viewBox: '7 86 207 101',
  width: 207,
  height: 101,
  d: SCRIPT_LOGO.parts.find((part) => part.id === 'ra')!.fill,
} as const;

/** The logo as one SVG string (the finished word, no writing): for app icons, the splash and anything static. */
export function scriptLogoPaths(colors: { ink?: string; accent?: string } = {}): string {
  const ink = colors.ink ?? SCRIPT_LOGO_BRAND.ink;
  const accent = colors.accent ?? SCRIPT_LOGO_BRAND.accent;
  return SCRIPT_LOGO.parts.map((part) => `<path d="${part.fill}" fill="${part.color === 'accent' ? accent : ink}"/>`).join('');
}

/** The logo alone on a transparent background, cropped to the word (`width` in px; the height follows). */
export function scriptLogoSvg(colors: { ink?: string; accent?: string } = {}, width = SCRIPT_LOGO.width): string {
  const height = Math.round((width * SCRIPT_LOGO.height) / SCRIPT_LOGO.width);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SCRIPT_LOGO.viewBox}" width="${width}" height="${height}" role="img" aria-label="Yusr">${scriptLogoPaths(colors)}</svg>`;
}

/** Where the word sits in a square of `size`: centred, `share` of the width across. */
export function centreScriptLogo(size: number, share: number): string {
  const scale = (size * share) / SCRIPT_LOGO.width;
  const r = (value: number) => Math.round(value * 1000) / 1000;
  return `translate(${r((size - SCRIPT_LOGO.width * scale) / 2)} ${r((size - SCRIPT_LOGO.height * scale) / 2)}) scale(${r(scale)})`;
}

/**
 * How much of the square the word spans: the full app icon (iOS, store listing), and the adaptive icon's
 * foreground (Android crops it to a circle or squircle inside the middle ~61%, so the word stays well inside).
 */
export const SCRIPT_ICON_SHARE = { icon: 0.74, adaptive: 0.56 } as const;

/**
 * The square app icon: the word in its own green and orange on `background` (the dark theme's background,
 * as the app is dark only). Without a background the square is transparent (Android's adaptive foreground).
 */
export function scriptAppIconSvg(options: { size?: number; share?: number; background?: string; glow?: string } = {}): string {
  const size = options.size ?? 1024;
  const share = options.share ?? SCRIPT_ICON_SHARE.icon;
  const bg = options.background
    ? [
        `<rect width="${size}" height="${size}" fill="${options.background}"/>`,
        options.glow
          ? `<defs><radialGradient id="glow" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="${options.glow}" stop-opacity="0.22"/><stop offset="1" stop-color="${options.glow}" stop-opacity="0"/></radialGradient></defs><rect width="${size}" height="${size}" fill="url(#glow)"/>`
          : '',
      ].join('')
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${bg}<g transform="${centreScriptLogo(size, share)}">${scriptLogoPaths()}</g></svg>`;
}
