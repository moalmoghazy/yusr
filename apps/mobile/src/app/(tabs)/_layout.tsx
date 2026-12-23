import type { IconName } from '@yusr/ui/icons';
import { Redirect, Tabs } from 'expo-router';
import { GlassTabBar } from '@/components/GlassTabBar';
import { Icon } from '@/components/Icon';
import { ScreenError } from '@/components/ScreenError';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';

const TABS: ReadonlyArray<{ name: 'index' | 'explore' | 'donations' | 'profile'; icon: IconName }> = [
  { name: 'index', icon: 'home' },
  { name: 'explore', icon: 'compass' },
  { name: 'donations', icon: 'receipt' },
  { name: 'profile', icon: 'user' },
];

/** A tab that throws shows what went wrong instead of a blank screen. */
export { ScreenError as ErrorBoundary };

const ICONS = Object.fromEntries(TABS.map((tab) => [tab.name, tab.icon]));

/** Four tabs in a floating glass bar (GlassTabBar); in Arabic the bar runs right to left with the layout. */
export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useI18n();
  const session = useSession();
  // The way in: the sign-in screen opens by itself until the person signs in or chooses to look around first.
  if (session.loaded && !session.user && !session.skipped) return <Redirect href="/sign-in" />;
  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} icons={ICONS} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.mutedForeground,
        tabBarStyle: { position: 'absolute' },
        tabBarLabelStyle: { fontFamily: theme.fonts.semibold, fontSize: 11 },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(`mobile.tabs.${tab.name === 'index' ? 'home' : tab.name}`),
            tabBarIcon: ({ color, size }) => <Icon name={tab.icon} size={size - 2} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
