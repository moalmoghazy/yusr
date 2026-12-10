import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const ANONYMOUS_KEY = 'yusr.giveAnonymously';
let cached: boolean | null = null;
const listeners = new Set<(value: boolean) => void>();

/** «تبرّع باسم فاعل خير»: hide the donor's name on every donation by default. Never throws. */
export async function giveAnonymously(): Promise<boolean> {
  if (cached !== null) return cached;
  try {
    cached = (await AsyncStorage.getItem(ANONYMOUS_KEY)) === '1';
  } catch {
    cached = false;
  }
  return cached;
}

export async function setGiveAnonymously(on: boolean): Promise<void> {
  cached = on;
  for (const listener of listeners) listener(on);
  try {
    await AsyncStorage.setItem(ANONYMOUS_KEY, on ? '1' : '0');
  } catch {
    // Storage can fail; the choice then lasts until the app closes.
  }
}

/** The saved choice (false until it has loaded) and a setter that saves it. */
export function useGiveAnonymously(): [boolean, (on: boolean) => void] {
  const [value, setValue] = useState(cached ?? false);
  useEffect(() => {
    let alive = true;
    void giveAnonymously().then((saved) => alive && setValue(saved));
    listeners.add(setValue);
    return () => {
      alive = false;
      listeners.delete(setValue);
    };
  }, []);
  return [value, (on) => void setGiveAnonymously(on)];
}
