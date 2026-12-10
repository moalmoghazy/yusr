import { honey, rose, sky, slate, turquoise } from './palette';

export type ColorScheme = 'light' | 'dark';

/**
 * Semantic color roles. Names follow shadcn/ui conventions so its components work
 * unchanged; `accent` is the subtle hover surface (shadcn meaning), and the brand
 * gold lives in `highlight`.
 */
export interface SemanticColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  primaryHover: string;
  primarySoft: string;
  primarySoftForeground: string;
  secondary: string;
  secondaryForeground: string;
  secondarySoft: string;
  secondarySoftForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  highlight: string;
  highlightForeground: string;
  highlightSoft: string;
  highlightSoftForeground: string;
  destructive: string;
  destructiveForeground: string;
  destructiveSoft: string;
  destructiveSoftForeground: string;
  success: string;
  successForeground: string;
  successSoft: string;
  successSoftForeground: string;
  warning: string;
  warningForeground: string;
  warningSoft: string;
  warningSoftForeground: string;
  info: string;
  infoForeground: string;
  infoSoft: string;
  infoSoftForeground: string;
  border: string;
  borderStrong: string;
  input: string;
  ring: string;
  overlay: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
}

export type ToneName = 'rose' | 'slate' | 'sky' | 'gold' | 'teal';

/** Category tints for chips and illustrated case covers. */
export interface ToneColors {
  soft: string;
  softForeground: string;
  solid: string;
}

export interface Typography {
  /**
   * `display`: headings; `logo`: the name beside the mark (kept apart so headings can change alone);
   * `wordmark`: the Arabic face nearest the logo's lettering, for lines in the logo's voice.
   */
  fonts: { display: string; logo: string; wordmark: string; sans: string; mono: string };
  /** Google Fonts stylesheet for the web; mobile loads the same families via @expo-google-fonts. */
  googleFontsHref: string;
  /** Font family names registered in React Native (loaded in apps/mobile/src/app/_layout.tsx). */
  nativeFonts: { display: string; logo: string; wordmark: string; regular: string; medium: string; semibold: string; bold: string; mono: string };
  /** Type scale in px. */
  scale: Readonly<Record<'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl', number>>;
  /** Arabic needs more leading than Latin; body copy uses `relaxed` in RTL. */
  lineHeight: Readonly<Record<'tight' | 'snug' | 'normal' | 'relaxed', number>>;
}

export interface Theme {
  name: string;
  colors: Readonly<Record<ColorScheme, SemanticColors>>;
  tones: Readonly<Record<ColorScheme, Readonly<Record<ToneName, ToneColors>>>>;
  typography: Typography;
  /** Corner radii in px, assigned by role rather than one radius everywhere. */
  radius: Readonly<{ control: number; card: number; sheet: number; chip: number; pill: number }>;
  shadow: Readonly<Record<ColorScheme, { sm: string; md: string; lg: string }>>;
  motion: Readonly<{ fastMs: number; baseMs: number; slowMs: number; easeStandard: string; easeEmphasized: string }>;
  layout: Readonly<{ containerPx: number; gutterPx: number }>;
}

export const lightColors: SemanticColors = {
  background: '#F7FAFA',
  foreground: '#0F2A2D',
  card: '#FFFFFF',
  cardForeground: '#0F2A2D',
  popover: '#FFFFFF',
  popoverForeground: '#0F2A2D',
  primary: turquoise[600],
  primaryForeground: '#FFFFFF',
  primaryHover: turquoise[700],
  primarySoft: '#E2F4F5',
  primarySoftForeground: turquoise[800],
  secondary: honey[700],
  secondaryForeground: '#FFFFFF',
  secondarySoft: '#FDF3DA',
  secondarySoftForeground: honey[800],
  muted: '#EEF4F4',
  mutedForeground: '#506365',
  accent: '#E8F1F1',
  accentForeground: '#0F2A2D',
  highlight: honey[400],
  highlightForeground: '#3A2508',
  highlightSoft: '#FDF3DA',
  highlightSoftForeground: honey[800],
  destructive: rose[600],
  destructiveForeground: '#FFFFFF',
  destructiveSoft: '#FDECEC',
  destructiveSoftForeground: '#9B1C23',
  success: '#17704A',
  successForeground: '#FFFFFF',
  successSoft: '#E1F3EA',
  successSoftForeground: '#145A3B',
  warning: '#B86E00',
  warningForeground: '#FFFFFF',
  warningSoft: '#FFF3DC',
  warningSoftForeground: '#7A4A00',
  info: slate[600],
  infoForeground: '#FFFFFF',
  infoSoft: '#E9EDF6',
  infoSoftForeground: slate[700],
  border: '#DCE8E8',
  borderStrong: '#C3D4D5',
  input: '#CFDEDF',
  ring: turquoise[500],
  overlay: 'rgba(6, 26, 28, 0.55)',
  chart1: turquoise[600],
  chart2: honey[500],
  chart3: turquoise[300],
  chart4: rose[500],
  chart5: sky[500],
};

export const darkColors: SemanticColors = {
  background: '#071719',
  foreground: '#E3F2F2',
  card: '#0D2124',
  cardForeground: '#E3F2F2',
  popover: '#10272A',
  popoverForeground: '#E3F2F2',
  primary: turquoise[400],
  primaryForeground: '#03191B',
  primaryHover: '#5CC4CB',
  primarySoft: '#0F2F32',
  primarySoftForeground: '#A6E0E4',
  secondary: honey[300],
  secondaryForeground: '#2A1A04',
  secondarySoft: '#33270F',
  secondarySoftForeground: '#FBE2A8',
  muted: '#10272A',
  mutedForeground: '#8FA9AB',
  accent: '#142C2F',
  accentForeground: '#E3F2F2',
  highlight: honey[400],
  highlightForeground: '#3A2508',
  highlightSoft: '#33270F',
  highlightSoftForeground: '#FBE2A8',
  destructive: '#F06B70',
  destructiveForeground: '#2A0507',
  destructiveSoft: '#3A1518',
  destructiveSoftForeground: '#FFB3B6',
  success: '#5CCB8C',
  successForeground: '#062212',
  successSoft: '#12301F',
  successSoftForeground: '#A6E8C2',
  warning: '#F2B24C',
  warningForeground: '#2A1A00',
  warningSoft: '#33250D',
  warningSoftForeground: '#F7D08D',
  info: '#8EA2CC',
  infoForeground: '#0E1424',
  infoSoft: '#1A2338',
  infoSoftForeground: '#B9C7E6',
  border: '#1A3538',
  borderStrong: '#264649',
  input: '#264649',
  ring: turquoise[400],
  overlay: 'rgba(0, 0, 0, 0.62)',
  chart1: turquoise[400],
  chart2: honey[400],
  chart3: '#A6E0E4',
  chart4: '#F06B70',
  chart5: '#6BB6F2',
};

export const defaultTones: Theme['tones'] = {
  light: {
    rose: { soft: '#FDEDEE', softForeground: rose[700], solid: rose[500] },
    slate: { soft: '#ECEFF7', softForeground: slate[700], solid: slate[500] },
    sky: { soft: '#E8F3FD', softForeground: sky[700], solid: sky[500] },
    gold: { soft: '#FDF3DA', softForeground: honey[800], solid: honey[500] },
    teal: { soft: '#E2F4F5', softForeground: turquoise[800], solid: turquoise[500] },
  },
  dark: {
    rose: { soft: '#3A1518', softForeground: '#FFB3B6', solid: '#F06B70' },
    slate: { soft: '#1A2338', softForeground: '#B9C7E6', solid: '#8EA2CC' },
    sky: { soft: '#10263B', softForeground: '#A9D3F6', solid: '#6BB6F2' },
    gold: { soft: '#33270F', softForeground: '#FBE2A8', solid: honey[400] },
    teal: { soft: '#0F2F32', softForeground: '#A6E0E4', solid: turquoise[400] },
  },
};

/**
 * Heading faces, all free (OFL) on Google Fonts and chosen for legibility at heading sizes.
 * `withDisplayFace(theme, face)` switches between them in one place (and the prototype's theming
 * playground compares them live on the whole platform).
 */
export const DISPLAY_FACES = {
  cairo: { family: 'Cairo', google: 'Cairo:wght@600;700;800', native: 'Cairo_700Bold' },
  tajawal: { family: 'Tajawal', google: 'Tajawal:wght@500;700;800', native: 'Tajawal_800ExtraBold' },
  notoKufiArabic: { family: 'Noto Kufi Arabic', google: 'Noto+Kufi+Arabic:wght@600;700', native: 'NotoKufiArabic_700Bold' },
  changa: { family: 'Changa', google: 'Changa:wght@600;700', native: 'Changa_700Bold' },
  almarai: { family: 'Almarai', google: 'Almarai:wght@700;800', native: 'Almarai_800ExtraBold' },
  /** The text face in bold: headings and text from one family (the default). */
  plexArabic: { family: 'IBM Plex Sans Arabic', google: 'IBM+Plex+Sans+Arabic:wght@300;400;500;600;700', native: 'IBMPlexSansArabic_700Bold' },
  /** Rounded display face, tried before the text family's bold was chosen. */
  lemonada: { family: 'Lemonada', google: 'Lemonada:wght@500;600;700', native: 'Lemonada_700Bold' },
  /** Geometric Fatimid Kufi: the face of the name in the logo, and the first heading face. */
  reemKufi: { family: 'Reem Kufi', google: 'Reem+Kufi:wght@500;600;700', native: 'ReemKufi_700Bold' },
  /** Classical Naskh: the free face nearest the approved lettering of «يُسر» (wordmark.ts). */
  amiri: { family: 'Amiri', google: 'Amiri:wght@400;700', native: 'Amiri_700Bold' },
} as const satisfies Record<string, { family: string; google: string; native: string }>;

export type DisplayFace = keyof typeof DISPLAY_FACES;

/** Headings are set in the text family's bold: one family, the clearest reading at every size. */
export const DEFAULT_DISPLAY_FACE: DisplayFace = 'plexArabic';
/** «يُسر» beside the mark is set in this face, whatever the headings use. */
export const LOGO_FACE: DisplayFace = 'reemKufi';
/** Fallback for lines in the logo's voice where the wordmark font is not shipped (the prototype). */
export const WORDMARK_FACE: DisplayFace = 'amiri';
/**
 * The face of the main page titles and the homepage's opening line, in Arabic: Palestine (one
 * weight, already heavy; its Latin letters, ḍamma and shadda are blank, so the web keeps Latin on
 * the text face). Not on Google Fonts: the web self-hosts it (apps/web/src/fonts) and mobile
 * bundles it (assets/fonts).
 */
export const WORDMARK_FONT = { family: 'Palestine', native: 'Palestine_400Regular' } as const;

/** The CSS font stack for a heading face, falling back to the text face. */
export function displayStack(face: DisplayFace): string {
  if (face === 'plexArabic') return '"IBM Plex Sans Arabic", "IBM Plex Sans", "Segoe UI", Tahoma, sans-serif';
  return `"${DISPLAY_FACES[face].family}", "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif`;
}

const TEXT_FACES = 'family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700';

/** The Google Fonts stylesheet: the text faces, one heading face, the logo face and the wordmark face (bold only). */
export function webFontsHref(face: DisplayFace): string {
  const families = [TEXT_FACES];
  if (face !== 'plexArabic') families.push(`family=${DISPLAY_FACES[face].google}`);
  if (face !== LOGO_FACE) families.push('family=Reem+Kufi:wght@700');
  if (face !== WORDMARK_FACE) families.push('family=Amiri:wght@700');
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

export const defaultTypography: Typography = {
  fonts: {
    display: displayStack(DEFAULT_DISPLAY_FACE),
    logo: displayStack(LOGO_FACE),
    wordmark: `"${WORDMARK_FONT.family}", ${displayStack(WORDMARK_FACE)}`,
    sans: '"IBM Plex Sans Arabic", "IBM Plex Sans", "Segoe UI", Tahoma, Arial, sans-serif',
    mono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  },
  googleFontsHref: webFontsHref(DEFAULT_DISPLAY_FACE),
  nativeFonts: {
    display: DISPLAY_FACES[DEFAULT_DISPLAY_FACE].native,
    logo: DISPLAY_FACES[LOGO_FACE].native,
    wordmark: WORDMARK_FONT.native,
    regular: 'IBMPlexSansArabic_400Regular',
    medium: 'IBMPlexSansArabic_500Medium',
    semibold: 'IBMPlexSansArabic_600SemiBold',
    bold: 'IBMPlexSansArabic_700Bold',
    mono: 'IBMPlexMono_400Regular',
  },
  scale: { xs: 12, sm: 14, base: 16, lg: 18, xl: 21, '2xl': 25, '3xl': 31, '4xl': 39, '5xl': 50 },
  lineHeight: { tight: 1.2, snug: 1.4, normal: 1.6, relaxed: 1.8 },
};

export const defaultTheme: Theme = {
  name: 'fayrouz',
  colors: { light: lightColors, dark: darkColors },
  tones: defaultTones,
  typography: defaultTypography,
  radius: { control: 10, card: 18, sheet: 26, chip: 999, pill: 999 },
  shadow: {
    light: {
      sm: '0 1px 2px rgba(15, 42, 45, 0.06), 0 1px 1px rgba(15, 42, 45, 0.04)',
      md: '0 6px 18px -6px rgba(24, 105, 111, 0.16), 0 2px 6px rgba(15, 42, 45, 0.05)',
      lg: '0 24px 48px -18px rgba(24, 105, 111, 0.26), 0 8px 18px -8px rgba(15, 42, 45, 0.10)',
    },
    dark: {
      sm: '0 1px 2px rgba(0, 0, 0, 0.4)',
      md: '0 8px 22px -8px rgba(0, 0, 0, 0.6)',
      lg: '0 28px 56px -20px rgba(0, 0, 0, 0.75)',
    },
  },
  motion: {
    fastMs: 120,
    baseMs: 200,
    slowMs: 380,
    easeStandard: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    easeEmphasized: 'cubic-bezier(0.34, 1.3, 0.5, 1)',
  },
  layout: { containerPx: 1200, gutterPx: 16 },
};
