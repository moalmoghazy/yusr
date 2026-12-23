// Polyfills first: @yusr/i18n formats numbers, plurals and dates with Intl.
import '@/lib/intl';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { ReemKufi_700Bold } from '@expo-google-fonts/reem-kufi';
import { ThemeProvider as NavigationTheme, type Theme as NavigationThemeValue } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppSplash, SPLASH_BACKGROUND } from '@/components/AppSplash';
import { I18nProvider, useI18n } from '@/lib/i18n';
import { SessionProvider } from '@/lib/session';
import { ThemeProvider, useTheme } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  // Registered under the names @yusr/theme's nativeFonts uses. Headings are IBM Plex Sans Arabic bold
  // (the text family); Reem Kufi is the logo face, for the English name beside the mark; Palestine
  // sets the Arabic screen titles (bundled: it is not on Google Fonts).
  const [fontsLoaded, fontError] = useFonts({
    ReemKufi_700Bold,
    Palestine_400Regular: require('../../assets/fonts/Palestine-Regular.otf'),
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
    IBMPlexMono_400Regular,
  });
  // A font that fails to load falls back to the system font rather than blocking the app.
  const ready = fontsLoaded || Boolean(fontError);
  // The opening screen (logo writing itself on the dark background) covers the app until it is ready.
  const [splash, setSplash] = useState(true);
  const hideSplash = useCallback(() => setSplash(false), []);
  return (
    <View style={{ flex: 1, backgroundColor: SPLASH_BACKGROUND }}>
      {ready && (
        <SafeAreaProvider>
          <ThemeProvider>
            <I18nProvider>
              <SignedIn>
                <Navigator />
              </SignedIn>
            </I18nProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      )}
      {splash && <AppSplash ready={ready} onDone={hideSplash} />}
    </View>
  );
}

/** Who is signed in (read from the keychain at launch), in the app's language for the sign-in API. */
function SignedIn({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  return <SessionProvider locale={locale}>{children}</SessionProvider>;
}

function Navigator() {
  const theme = useTheme();
  const { t } = useI18n();
  const navigationTheme = useMemo<NavigationThemeValue>(
    () => ({
      dark: theme.scheme === 'dark',
      colors: {
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.card,
        text: theme.colors.foreground,
        border: theme.colors.border,
        notification: theme.colors.highlight,
      },
      fonts: {
        regular: { fontFamily: theme.fonts.regular, fontWeight: '400' },
        medium: { fontFamily: theme.fonts.medium, fontWeight: '500' },
        bold: { fontFamily: theme.fonts.bold, fontWeight: '700' },
        heavy: { fontFamily: theme.fonts.bold, fontWeight: '800' },
      },
    }),
    [theme],
  );
  return (
    <NavigationTheme value={navigationTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTintColor: theme.colors.primary,
          headerStyle: { backgroundColor: theme.colors.background },
          headerTitleStyle: { fontFamily: theme.fonts.bold, color: theme.colors.foreground },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="case/[slug]" options={{ title: '' }} />
        <Stack.Screen name="receipt" options={{ title: t('receipt.title'), presentation: 'modal' }} />
        <Stack.Screen name="contribute" options={{ title: t('contribute.title'), presentation: 'modal' }} />
      </Stack>
    </NavigationTheme>
  );
}
