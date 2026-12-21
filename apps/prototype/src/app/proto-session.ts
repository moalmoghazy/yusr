import { useSyncExternalStore } from 'react';

/**
 * The prototype app's sign-in (the real app keeps the API's session in the keychain): the phone number and
 * name used, or that the visitor chose «تصفّح بدون تسجيل». Kept in this browser only.
 */
export interface ProtoSession {
  phone: string | null;
  name: string | null;
  skipped: boolean;
}

const KEY = 'yusr.proto.session';
const listeners = new Set<() => void>();
const EMPTY: ProtoSession = { phone: null, name: null, skipped: false };
let memory = JSON.stringify(EMPTY);

function raw(): string {
  try {
    return window.localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

let parsedFrom = '';
let parsed: ProtoSession = EMPTY;
function read(): ProtoSession {
  const value = raw();
  if (value !== parsedFrom) {
    parsedFrom = value;
    try {
      parsed = { ...EMPTY, ...(JSON.parse(value) as Partial<ProtoSession>) };
    } catch {
      parsed = EMPTY;
    }
  }
  return parsed;
}

export function setProtoSession(next: ProtoSession): void {
  memory = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {
    // Storage can be unavailable; the sign-in then lasts for this visit.
  }
  for (const listener of listeners) listener();
}

export function useProtoSession(): ProtoSession {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => EMPTY,
  );
}

/**
 * Gifts made in this visit without signing in. The demo's donation history belongs to the demo account, so a
 * guest sees only these (as the real app shows only the gifts made on that phone), never someone else's.
 */
export const guestGifts = new Set<string>();

/**
 * A case the website asked the app to open («افتح الحالة في التطبيق»), as the real site's yusr://case/<slug>
 * link does. The app opens on it once, then forgets it.
 */
let pendingAppCase: string | null = null;
export function openCaseInApp(slug: string): void {
  pendingAppCase = slug;
}
export function peekAppCase(): string | null {
  return pendingAppCase;
}
export function clearAppCase(): void {
  pendingAppCase = null;
}
