import { useSyncExternalStore } from 'react';

/**
 * «حسابي ← تبرّع باسم فاعل خير»: the donor's standing choice to hide their name on every donation. It is the
 * starting value of «تبرّع دون إظهار اسمي» in each checkout (still changeable per donation).
 */
const KEY = 'yusr.proto.giveAnonymously';
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return memory;
  }
}

let memory = false;

export function giveAnonymously(): boolean {
  return read();
}

export function setGiveAnonymously(on: boolean): void {
  memory = on;
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // Storage can be unavailable; the choice then lasts for this visit.
  }
  for (const listener of listeners) listener();
}

export function useGiveAnonymously(): [boolean, (on: boolean) => void] {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => false,
  );
  return [value, setGiveAnonymously];
}
