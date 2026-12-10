import type { Locale } from '@yusr/core';
import { textFor } from '@yusr/ui';
import { hubState } from '../state';

export async function hubLocale(): Promise<Locale> {
  return hubState.locale;
}

export async function hubText() {
  return textFor(hubState.locale);
}
