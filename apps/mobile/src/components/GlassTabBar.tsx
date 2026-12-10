import type { IconName } from '@yusr/ui/icons';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useTheme } from '@/lib/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const BAR_HEIGHT = 64;
const SIDE = 20;
const LIQUID_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();

/** How far the floating bar reaches up from the bottom edge: tab screens add it under their last row. */
export function useTabBarInset(): number {
  const insets = useSafeAreaInsets();
  return BAR_HEIGHT + barBottom(insets.bottom) + 12;
}

function barBottom(safeBottom: number): number {
  return Math.max(safeBottom - 8, 14);
}

/**
 * The tab bar as a floating capsule of glass, like the website's header (2026-12-10): on iOS 26 and later
 * Apple's own Liquid Glass (expo-glass-effect), on older iOS a system blur, on Android a frosted card.
 * The current tab sits in a soft turquoise pill, as the website marks the current page.
 */
export function GlassTabBar({ state, descriptors, navigation, icons }: TabBarProps & { icons: Readonly<Record<string, IconName>> }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const rim = StyleSheet.hairlineWidth * 2;

  const items = state.routes.map((route, index) => {
    const { options } = descriptors[route.key]!;
    const focused = state.index === index;
    const label = typeof options.title === 'string' ? options.title : route.name;
    const color = focused ? theme.colors.primary : theme.colors.mutedForeground;
    const onPress = () => {
      const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
    };
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        onPress={onPress}
        onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
        style={({ pressed }) => [styles.item, focused && { backgroundColor: theme.colors.primarySoft }, pressed && { opacity: 0.7 }]}
      >
        <Icon name={icons[route.name] ?? 'home'} size={22} color={color} strokeWidth={focused ? 2.1 : 1.8} />
        <Text variant="caption" weight={focused ? 'bold' : 'semibold'} color={color} align="center" numberOfLines={1} style={styles.label}>
          {label}
        </Text>
      </Pressable>
    );
  });

  const shape = { borderRadius: BAR_HEIGHT / 2 };
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: barBottom(insets.bottom) }]}>
      <View style={[styles.shadow, shape, theme.shadow.raised]}>
        {LIQUID_GLASS ? (
          <GlassView glassEffectStyle="regular" isInteractive colorScheme="light" tintColor="rgba(255,255,255,0.35)" style={[StyleSheet.absoluteFill, shape]} />
        ) : Platform.OS === 'ios' ? (
          <BlurView intensity={70} tint="systemChromeMaterialLight" style={[StyleSheet.absoluteFill, shape, styles.clip]} />
        ) : (
          <View style={[StyleSheet.absoluteFill, shape, { backgroundColor: 'rgba(255,255,255,0.94)' }]} />
        )}
        {!LIQUID_GLASS && <View pointerEvents="none" style={[StyleSheet.absoluteFill, shape, { borderWidth: rim, borderColor: 'rgba(255,255,255,0.85)' }]} />}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, shape, { borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }]} />
        <View accessibilityRole="tablist" style={styles.row}>
          {items}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', start: SIDE, end: SIDE },
  shadow: { height: BAR_HEIGHT, backgroundColor: 'transparent' },
  clip: { overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 2 },
  item: { flex: 1, height: BAR_HEIGHT - 12, borderRadius: (BAR_HEIGHT - 12) / 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 14 },
});
