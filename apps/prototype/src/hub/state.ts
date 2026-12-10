import type { Locale } from '@yusr/core';
import type { Persona } from '../app/backend';

/**
 * What the control-hub pages borrowed from apps/admin read instead of cookies and the URL: the persona
 * picked in the prototype, its language, and how a link or a saved form moves or refreshes the page.
 * HubPage keeps it current on every render.
 */
export const hubState: {
  persona: Persona | null;
  locale: Locale;
  path: string;
  go: (href: string) => void;
  refresh: () => void;
} = { persona: null, locale: 'ar', path: '/', go: () => {}, refresh: () => {} };
