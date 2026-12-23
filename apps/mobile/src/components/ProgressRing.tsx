import { computeProgress, type Currency } from '@yusr/core';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useI18n } from '@/lib/i18n';
import { useReducedMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';
import { Text } from './Text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * The case page's progress, as in the prototype: a ring that fills from turquoise to sand while the percent
 * counts up, beside the amount raised, the goal, donors and what remains. Same honesty rules as
 * DonationProgress (computeProgress). Still under reduced motion.
 */
export function ProgressRing({ raisedMinor, goalMinor, currency, donors }: { raisedMinor: number; goalMinor: number; currency: Currency; donors?: number }) {
  const theme = useTheme();
  const { t, f } = useI18n();
  const reduced = useReducedMotion();
  const progress = computeProgress(raisedMinor, goalMinor);
  const size = 112;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const fill = useRef(new Animated.Value(reduced ? progress.percent : 0)).current;
  const [shown, setShown] = useState(reduced ? progress.percent : 0);

  useEffect(() => {
    if (reduced) {
      fill.setValue(progress.percent);
      setShown(progress.percent);
      return;
    }
    const id = fill.addListener(({ value }) => setShown(Math.round(value)));
    const run = Animated.timing(fill, { toValue: progress.percent, duration: 1100, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    run.start();
    return () => {
      run.stop();
      fill.removeListener(id);
    };
  }, [fill, progress.percent, reduced]);

  return (
    <View
      style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border, borderRadius: theme.radius.card }]}
      accessibilityRole="progressbar"
      accessibilityLabel={t('a11y.progress', { percent: f.percent(progress.percent) })}
      accessibilityValue={{ min: 0, max: 100, now: progress.percent }}
    >
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
          <Defs>
            <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={theme.colors.primary} />
              <Stop offset="1" stopColor={theme.colors.highlight} />
            </LinearGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={theme.colors.muted} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="url(#ring)"
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${length} ${length}`}
            strokeDashoffset={fill.interpolate({ inputRange: [0, 100], outputRange: [length, 0], extrapolate: 'clamp' })}
          />
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Text variant="title" weight="bold" color={progress.isFunded ? theme.colors.highlightSoftForeground : theme.colors.primary}>
            {f.percent(shown)}
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="heading" weight="bold" numberOfLines={1} adjustsFontSizeToFit>
          {f.money(raisedMinor, currency, { fractionDigits: 0 })}
        </Text>
        <Text variant="caption" muted>
          {t('common.of')} {f.money(goalMinor, currency, { fractionDigits: 0 })}
        </Text>
        {donors !== undefined && (
          <Text variant="caption" muted>
            {t('units.donors', { count: donors })}
          </Text>
        )}
        <Text variant="label" weight="semibold" color={progress.isFunded ? theme.colors.highlightSoftForeground : theme.colors.foreground}>
          {progress.isFunded ? t('case.fundedBadge') : `${t('case.remaining')} ${f.money(progress.remainingMinor, currency, { fractionDigits: 0 })}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderWidth: StyleSheet.hairlineWidth },
  center: { alignItems: 'center', justifyContent: 'center' },
});
