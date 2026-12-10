/**
 * Raw color scales. Components never use these directly — they use the semantic
 * tokens in tokens.ts, so a rebrand only touches this file (or a preset).
 */

export type Scale = Readonly<Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950, string>>;

/** «فيروز يُسر»: the brand from 2026-12-10, the turquoise of the «خطّ اليُسر» word (#3DB1B9 at 400). Text and
 * filled buttons use 600–700, which read on white; 400 is the logo and the brush strokes. */
export const turquoise: Scale = {
  50: '#EEF9FA',
  100: '#D5F0F2',
  200: '#AAE0E4',
  300: '#74CBD1',
  400: '#3DB1B9',
  500: '#2A969E',
  600: '#1B767D',
  700: '#18696F',
  800: '#155B60',
  900: '#124A4E',
  950: '#082B2E',
};

/** «ذهب الضمّة»: the logo's ḍamma (#F6CC72 at 400). Highlights and milestones, with dark text on it. */
export const honey: Scale = {
  50: '#FEFAF0',
  100: '#FDF3DA',
  200: '#FBE6B6',
  300: '#F9D990',
  400: '#F6CC72',
  500: '#E8B24E',
  600: '#B9801F',
  700: '#94631A',
  800: '#7A5016',
  900: '#634115',
  950: '#3A2508',
};

/** «أخضر النماء»: the green the «خطّ اليُسر» file came in (#40BB6A at 400), the brand 2026-11-15 to 2026-12-10
 * (kept as the `khatt` preset). */
export const green: Scale = {
  50: '#EEF9F2',
  100: '#D5F1DF',
  200: '#ABE2BF',
  300: '#7BD09B',
  400: '#40BB6A',
  500: '#2FA058',
  600: '#1F7A43',
  700: '#1C6A3C',
  800: '#185532',
  900: '#14462A',
  950: '#0A2817',
};

/** «برتقالي العطاء»: the file's ḍamma (#F9A72B at 400), beside the green 2026-11-15 to 2026-12-10. */
export const orange: Scale = {
  50: '#FFF7EA',
  100: '#FEEBC9',
  200: '#FDD592',
  300: '#FBBE5C',
  400: '#F9A72B',
  500: '#E58B0F',
  600: '#C06C0A',
  700: '#98520D',
  800: '#7B4311',
  900: '#663811',
  950: '#3A1C05',
};

/** Yusr turquoise (the «فيروز ورمل» brand, 2026-11-06 to 2026-11-15): Pharaonic faience, calm and trusted. Kept under the name teal. */
export const teal: Scale = {
  50: '#EEF8F8',
  100: '#D3EEEF',
  200: '#A6DCDF',
  300: '#6CC3C8',
  400: '#34A6AE',
  500: '#0F8A93',
  600: '#00707A',
  700: '#055A62',
  800: '#0A4A50',
  900: '#0B3D42',
  950: '#042427',
};

/** Sand gold for the ḍamma mark, milestones and "funded" moments — used sparingly. */
export const gold: Scale = {
  50: '#FCF7EA',
  100: '#F8EBCB',
  200: '#F0D594',
  300: '#E6BD62',
  400: '#D9A441',
  500: '#C08A2A',
  600: '#A06D1E',
  700: '#80541B',
  800: '#69451B',
  900: '#573A1A',
  950: '#321E0A',
};

/** Soft slate blue for information and data. */
export const slate: Scale = {
  50: '#F3F5FA',
  100: '#E4E9F3',
  200: '#C9D2E6',
  300: '#A2B1D1',
  400: '#7489B6',
  500: '#556C9D',
  600: '#445783',
  700: '#39476B',
  800: '#323D5A',
  900: '#2D354C',
  950: '#1D2232',
};

/** Neutrals biased toward papyrus sand so greys never look accidental. */
export const neutral: Scale = {
  50: '#F8F5EE',
  100: '#EFEBE2',
  200: '#E1DBCF',
  300: '#C7BFB1',
  400: '#9C958A',
  500: '#7A746A',
  600: '#5E5952',
  700: '#48443F',
  800: '#2F2D2A',
  900: '#1D1C1A',
  950: '#111110',
};

/** Burnt clay: the secondary voice beside the turquoise (outline actions, charts). */
export const clay: Scale = {
  50: '#FBF4EE',
  100: '#F5E4D6',
  200: '#EBC8AC',
  300: '#DDA67F',
  400: '#CC8455',
  500: '#B56C3D',
  600: '#9C5A2E',
  700: '#7E4826',
  800: '#673C22',
  900: '#55331F',
  950: '#2F1A0E',
};

export const rose: Scale = {
  50: '#FFF1F1',
  100: '#FFE0E0',
  200: '#FFC7C8',
  300: '#FF9EA1',
  400: '#F8676C',
  500: '#E5484D',
  600: '#C8323A',
  700: '#A51D22',
  800: '#881B20',
  900: '#711C20',
  950: '#3E090C',
};

export const sky: Scale = {
  50: '#EFF7FF',
  100: '#DCEEFD',
  200: '#B8DCFA',
  300: '#86C3F5',
  400: '#4EA4EC',
  500: '#2A86D6',
  600: '#1B6AB5',
  700: '#185593',
  800: '#194879',
  900: '#1A3D65',
  950: '#112743',
};

export const palette = { turquoise, honey, green, orange, teal, gold, clay, slate, neutral, rose, sky } as const;
