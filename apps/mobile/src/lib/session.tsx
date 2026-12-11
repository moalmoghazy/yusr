import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthSession, AuthUser, Locale } from '@yusr/core';
import { createHttpAuthClient, type AuthClient } from '@yusr/sdk';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { API_URL, setAccessTokenSource } from './api';

/** The login itself (refresh token included) lives in the phone's keychain/keystore, never in plain storage. */
const SESSION_KEY = 'yusr.session';
/** «تصفّح بدون تسجيل»: the person chose to look around first; the sign-in screen stops opening by itself. */
const SKIPPED_KEY = 'yusr.signInSkipped';

interface Stored {
  refreshToken: string;
  accessToken: string;
  expiresAt: number;
  user: AuthUser;
  phone: string;
}

interface SessionState {
  /** False until the saved login (if any) has been read. */
  loaded: boolean;
  user: AuthUser | null;
  phone: string | null;
  skipped: boolean;
  signIn: (session: AuthSession, phone: string) => Promise<void>;
  signOut: () => Promise<void>;
  skip: () => void;
}

const Context = createContext<SessionState | null>(null);

const auth = new Map<Locale, AuthClient>();
/** The same sign-in API as the website and the hub: a code to the phone, no password. */
export function authApi(locale: Locale): AuthClient {
  let client = auth.get(locale);
  if (!client) {
    client = createHttpAuthClient({ baseUrl: API_URL, locale, timeoutMs: 20_000 });
    auth.set(locale, client);
  }
  return client;
}

async function readStored(): Promise<Stored | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    const value = raw ? (JSON.parse(raw) as Partial<Stored>) : null;
    return value?.refreshToken && value.user && value.phone ? (value as Stored) : null;
  } catch {
    return null;
  }
}

async function writeStored(value: Stored | null): Promise<void> {
  try {
    if (value) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(value));
    else await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    // The keychain can be unavailable (a locked device): the login then lasts until the app closes.
  }
}

const toStored = (session: AuthSession, phone: string): Stored => ({
  refreshToken: session.refreshToken,
  accessToken: session.accessToken,
  expiresAt: Date.now() + session.expiresIn * 1000,
  user: session.user,
  phone,
});

export function SessionProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [stored, setStored] = useState<Stored | null>(null);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [saved, skip] = await Promise.all([readStored(), AsyncStorage.getItem(SKIPPED_KEY).catch(() => null)]);
      if (!alive) return;
      setStored(saved);
      setSkipped(skip === '1');
      setLoaded(true);
      if (!saved) return;
      // Rotate the refresh token on each launch so a login stays fresh; a revoked one signs the person out.
      try {
        const next = toStored(await authApi(locale).refresh(saved.refreshToken), saved.phone);
        await writeStored(next);
        if (alive) setStored(next);
      } catch (error) {
        const code = (error as { code?: string; status?: number } | null)?.code;
        if (code === 'SESSION_REVOKED' || code === 'UNAUTHENTICATED') {
          await writeStored(null);
          if (alive) setStored(null);
        }
        // Offline or the API asleep: keep the saved login and try again next launch.
      }
    })();
    return () => {
      alive = false;
    };
    // Read once per launch; the language doesn't change who is signed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A fresh access token for API calls (renewed a minute before it lapses); null for guests or when the
  // login was revoked (which signs the person out).
  const current = useRef<Stored | null>(null);
  current.current = stored;
  const renewing = useRef<Promise<string | null> | null>(null);
  useEffect(() => {
    setAccessTokenSource(async () => {
      const saved = current.current;
      if (!saved) return null;
      if (saved.expiresAt - Date.now() > 60_000) return saved.accessToken;
      renewing.current ??= (async () => {
        try {
          const next = toStored(await authApi(locale).refresh(saved.refreshToken), saved.phone);
          await writeStored(next);
          setStored(next);
          current.current = next;
          return next.accessToken;
        } catch (error) {
          const code = (error as { code?: string } | null)?.code;
          if (code === 'SESSION_REVOKED' || code === 'UNAUTHENTICATED') {
            await writeStored(null);
            setStored(null);
          }
          return null;
        } finally {
          renewing.current = null;
        }
      })();
      return renewing.current;
    });
    return () => setAccessTokenSource(null);
  }, [locale]);

  const signIn = useCallback(async (session: AuthSession, phone: string) => {
    const next = toStored(session, phone);
    setStored(next);
    await writeStored(next);
  }, []);

  const signOut = useCallback(async () => {
    const current = stored;
    setStored(null);
    await writeStored(null);
    if (current)
      await authApi(locale)
        .logout(current.refreshToken)
        .catch(() => undefined);
  }, [stored, locale]);

  const skip = useCallback(() => {
    setSkipped(true);
    void AsyncStorage.setItem(SKIPPED_KEY, '1').catch(() => undefined);
  }, []);

  const value = useMemo<SessionState>(
    () => ({ loaded, user: stored?.user ?? null, phone: stored?.phone ?? null, skipped, signIn, signOut, skip }),
    [loaded, stored, skipped, signIn, signOut, skip],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(Context);
  if (!value) throw new Error('useSession outside SessionProvider');
  return value;
}
