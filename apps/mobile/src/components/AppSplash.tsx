import { defaultTheme, SCRIPT_LOGO, SCRIPT_LOGO_BRAND, toNativeTheme } from '@yusr/theme';
import { Aurora } from './Aurora';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Defs, Mask, Path } from 'react-native-svg';

/** The opening screen's field: the brand turquoise, the same as the native splash (app.json), under the «الشفق» lights. */
export const SPLASH_BACKGROUND = toNativeTheme(defaultTheme, 'light').colors.primary;
/** The word in white on the turquoise field; the ḍamma keeps its sand. */
const LOGO_INK = toNativeTheme(defaultTheme, 'light').colors.primaryForeground;

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** Wide enough for the pen (round-capped) to cover each letter's full stroke, as on the website. */
const PEN_WIDTH = 58;
/** A small pause between letters, like lifting the pen. */
const LIFT_MS = 70;
const START_MS = 200;
const HOLD_MS = 450;
const FADE_MS = 380;
const LOGO_HEIGHT = 92;

/** Length of a pen path made of `M x y` and cubic `C …` segments (the logo's pens), by sampling each curve. */
export function penLength(d: string): number {
  const numbers = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  let [x, y] = [numbers[0] ?? 0, numbers[1] ?? 0];
  let length = 0;
  for (let i = 2; i + 5 < numbers.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = numbers.slice(i, i + 6) as [number, number, number, number, number, number];
    let [px, py] = [x, y];
    for (let step = 1; step <= 24; step += 1) {
      const t = step / 24;
      const u = 1 - t;
      const qx = u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
      const qy = u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
      length += Math.hypot(qx - px, qy - py);
      [px, py] = [qx, qy];
    }
    [x, y] = [x3, y3];
  }
  return length;
}

/**
 * The app's opening screen: on the turquoise «الشفق» field (drifting lights and the logo's flowing strokes), «يُسر» writes itself letter by letter
 * as in the website's header (ي and its dots, س, ر, then the ḍamma drops in). It stays until the writing is
 * done and the app is `ready`, then fades into the app. Under reduced motion the finished logo shows.
 */
export function AppSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [written, setWritten] = useState(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const parts = useMemo(
    () =>
      SCRIPT_LOGO.parts.map((part) => {
        const length = part.pen ? penLength(part.pen) + PEN_WIDTH : 0;
        return { ...part, length, progress: new Animated.Value(0) };
      }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((on) => {
        if (!cancelled) setReduced(on);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (reduced === null) return;
    if (reduced) {
      parts.forEach((part) => part.progress.setValue(1));
      const timer = setTimeout(() => setWritten(true), 600);
      return () => clearTimeout(timer);
    }
    const steps = parts.flatMap((part, index) => [
      ...(index > 0 ? [Animated.delay(LIFT_MS)] : []),
      Animated.timing(part.progress, {
        toValue: 1,
        duration: part.ms,
        easing: part.pen ? Easing.bezier(0.45, 0.05, 0.4, 1) : Easing.out(Easing.back(2)),
        useNativeDriver: false,
      }),
    ]);
    const writing = Animated.sequence([Animated.delay(START_MS), ...steps, Animated.delay(HOLD_MS)]);
    writing.start(({ finished }) => finished && setWritten(true));
    return () => writing.stop();
  }, [reduced, parts]);

  useEffect(() => {
    if (!written || !ready) return;
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone());
  }, [written, ready, opacity, onDone]);

  const width = Math.round((LOGO_HEIGHT * SCRIPT_LOGO.width) / SCRIPT_LOGO.height);
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { opacity }]}
      // The first frame of this screen replaces the native splash, which has the same background.
      onLayout={() => SplashScreen.hideAsync().catch(() => undefined)}
      accessible
      accessibilityRole="image"
      accessibilityLabel="يُسر"
    >
      <StatusBar style="light" />
      <Aurora variant="splash" />
      <Svg width={width} height={LOGO_HEIGHT} viewBox={SCRIPT_LOGO.viewBox}>
        <Defs>
          {parts.map((part) =>
            part.pen ? (
              <Mask key={part.id} id={`pen-${part.id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={SCRIPT_LOGO.width} height={SCRIPT_LOGO.height}>
                <AnimatedPath
                  d={part.pen}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={PEN_WIDTH}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={[part.length, part.length]}
                  strokeDashoffset={part.progress.interpolate({ inputRange: [0, 1], outputRange: [part.length, 0] })}
                />
              </Mask>
            ) : null,
          )}
        </Defs>
        {parts.map((part) => {
          const fill = part.color === 'ink' ? LOGO_INK : SCRIPT_LOGO_BRAND.accent;
          return part.pen ? (
            <Path key={part.id} d={part.fill} fill={fill} mask={`url(#pen-${part.id})`} />
          ) : (
            <AnimatedPath key={part.id} d={part.fill} fill={fill} opacity={part.progress} />
          );
        })}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: SPLASH_BACKGROUND },
});
