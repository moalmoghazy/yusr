import { defaultTheme, toNativeTheme, type NativeTheme } from '@yusr/theme';
import { createContext, useContext, type ReactNode } from 'react';

/** The app is light only, like the website (2026-12-10): one look for everyone, whatever the device prefers. */
const LIGHT = toNativeTheme(defaultTheme, 'light');
const Context = createContext<NativeTheme>(LIGHT);

/** The same tokens as the website (colors, radii, type scale), in the light scheme. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={LIGHT}>{children}</Context.Provider>;
}

export function useTheme(): NativeTheme {
  return useContext(Context);
}
