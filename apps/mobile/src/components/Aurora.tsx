import { mix } from '@yusr/theme';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { useReducedMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

type Variant = 'hero' | 'splash';

interface Light {
  color: string;
  opacity: number;
  size: DimensionValue;
  place: { top?: DimensionValue; bottom?: DimensionValue; start?: DimensionValue; end?: DimensionValue };
  ms: number;
  drift: [number, number];
}

/**
 * «الشفق»: the turquoise field with three soft lights drifting slowly and the logo's flowing strokes along the
 * bottom, as in the prototype and on the website. A light turquoise light, a small sand light (kept low and
 * away from text and logo: sand over turquoise turns olive) and a deep teal pool. The lights are plain radial
 * gradients moved with native-driver transforms, so the field costs almost nothing while scrolling. Still
 * under reduced motion. Fills its parent (absolute); put content above it.
 */
export function Aurora({ variant = 'hero', flow = true }: { variant?: Variant; flow?: boolean }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const primary = theme.colors.primary;
  const lights: Light[] = useMemo(
    () => [
      {
        color: mix(primary, theme.colors.primaryForeground, 0.45),
        opacity: 0.85,
        size: '95%',
        place: variant === 'splash' ? { top: '-6%', start: '-22%' } : { top: '-30%', start: '-18%' },
        ms: 16000,
        drift: [26, 18],
      },
      {
        color: theme.colors.highlight,
        opacity: variant === 'splash' ? 0.5 : 0.42,
        size: '60%',
        place: variant === 'splash' ? { bottom: '6%', end: '-16%' } : { bottom: '-14%', end: '-12%' },
        ms: 20000,
        drift: [-20, -14],
      },
      {
        color: mix(primary, theme.colors.foreground, 0.35),
        opacity: 0.9,
        size: '90%',
        place: variant === 'splash' ? { top: '34%', start: '6%' } : { top: '10%', end: '-30%' },
        ms: 24000,
        drift: [-18, 22],
      },
    ],
    [primary, theme.colors.highlight, theme.colors.primaryForeground, theme.colors.foreground, variant],
  );

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.field, { backgroundColor: primary }]}>
      {lights.map((light, index) => (
        <DriftingLight key={index} id={`aurora-${variant}-${index}`} light={light} still={reduced} />
      ))}
      {flow && <FlowStrokes highlight={theme.colors.highlight} still={reduced} />}
    </View>
  );
}

function DriftingLight({ id, light, still }: { id: string; light: Light; still: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      t.setValue(0);
      return;
    }
    const half = light.ms / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [still, light.ms, t]);
  const [dx, dy] = light.drift;
  return (
    <Animated.View
      style={[
        styles.light,
        light.place,
        {
          width: light.size,
          opacity: light.opacity,
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
          ],
        },
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={light.color} stopOpacity={1} />
            <Stop offset="0.35" stopColor={light.color} stopOpacity={0.55} />
            <Stop offset="0.7" stopColor={light.color} stopOpacity={0.12} />
            <Stop offset="1" stopColor={light.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * The logo's flowing strokes along the bottom edge: sand, white, and a wide faint white band. They sit low
 * (under the header's cards) and sway slowly sideways and up and down, on the native driver; still under
 * reduced motion. The paths run past both edges, so the sway never shows their ends.
 */
export function FlowStrokes({ highlight, still = false }: { highlight: string; still?: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      t.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 7000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 7000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [still, t]);
  return (
    <Animated.View
      style={[
        styles.flow,
        {
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-16, 16] }) },
            { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 8, 0] }) },
          ],
        },
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 390 260" preserveAspectRatio="none">
        <Path d="M-10 230 C 90 200, 170 260, 260 215 S 370 180, 410 200" stroke="rgba(255,255,255,0.16)" strokeWidth={9} fill="none" strokeLinecap="round" />
        <Path d="M-30 120 C 50 60, 150 170, 250 100 S 380 40, 430 70" stroke="rgba(255,255,255,0.32)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <Path
          d="M-20 190 C 60 120, 140 240, 230 170 S 360 90, 420 140"
          stroke={highlight}
          strokeOpacity={0.85}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  field: { overflow: 'hidden' },
  light: { position: 'absolute', aspectRatio: 1 },
  flow: { position: 'absolute', start: -20, end: -20, bottom: -34, height: '38%' },
});
