import { CATEGORY_META, type CaseCategory } from '@yusr/core';
import { ICON_NODES } from '@yusr/ui/icons';
import { useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { G } from 'react-native-svg';
import { SVG_SHAPES } from '@/components/Icon';
import { morphClock, useReducedMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

/**
 * The website's cover, with the motif in the middle: every card, list thumbnail and case header in the app
 * shows its icon at the same size and in the same place, whatever width the cover is cut to: the motif is
 * 24 × 3.4 units of the web cover's 180-unit height.
 */
const GLYPH_SHARE = (24 * 3.4) / 180;

/**
 * The website's illustrated cover (no beneficiary photos), drawn natively: the category's motif on its own
 * plain tone, with no ornament behind it (as on the web since 2026-11-17). The motif appears, rests and
 * fades in a 9 s loop; covers start the loop at different moments (by seed). With reduced motion it is still.
 * The motion moves a plain view (opacity and scale on the native driver), never SVG props: on Android's new
 * architecture an animated SVG transform took the whole screen down.
 */
export function CaseCover({ category, seed, height = 170 }: { category: CaseCategory; seed: number; height?: number }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const tone = theme.tones[CATEGORY_META[category].tone];
  const glyph = Math.round(height * GLYPH_SHARE);

  const motion = useMemo(() => {
    if (reduced) return null;
    // As on the web (--morph-delay): each cover is ahead in the 9s loop by its own amount.
    const t = Animated.modulo(Animated.add(morphClock(), ((seed * 1.7) % 9) / 9), 1);
    return {
      opacity: t.interpolate({ inputRange: [0, 0.08, 0.86, 0.96, 1], outputRange: [0, 1, 1, 0, 0] }),
      transform: [{ scale: t.interpolate({ inputRange: [0, 0.2, 0.86, 0.96, 1], outputRange: [0.88, 1, 1, 0.94, 0.88] }) }],
    };
  }, [reduced, seed]);

  return (
    <View style={[styles.cover, { height, backgroundColor: tone.soft }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={motion ?? undefined}>
        <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
          <G fill="none" stroke={tone.softForeground} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
            {ICON_NODES[CATEGORY_META[category].icon].map(([tag, attrs], index) => {
              const Shape = SVG_SHAPES[tag];
              return <Shape key={index} {...attrs} />;
            })}
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
