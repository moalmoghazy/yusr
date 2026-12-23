import type { DonationReceipt } from '@yusr/core';
import { defaultTheme, SCRIPT_LOGO, SCRIPT_LOGO_BRAND, toNativeTheme } from '@yusr/theme';
import * as MediaLibrary from 'expo-media-library';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/** The card keeps the dark scheme's tokens whatever the app's own theme: the logo glows on a deep background. */
const DARK = toNativeTheme(defaultTheme, 'dark');
const CONFETTI = [SCRIPT_LOGO_BRAND.ink, SCRIPT_LOGO_BRAND.accent, DARK.colors.foreground, DARK.colors.primary, DARK.colors.highlight];
const PIECES = 48;

type SaveState = 'idle' | 'saving' | 'saved' | 'denied' | 'failed';

/**
 * «إيصال تبرعك رقم …»: a floating card over the app with the logo on a dark background, the receipt number and
 * a thank-you in the donor's name, paper confetti falling once, and a button that saves the card to Photos
 * (captured with react-native-view-shot, saved with expo-media-library; add-only photo permission).
 */
export function ReceiptCelebration({
  receipt,
  donorName,
  onClose,
  onDetails,
}: {
  receipt: DonationReceipt | null;
  donorName: string | null;
  onClose: () => void;
  onDetails: () => void;
}) {
  const theme = useTheme();
  const { t, f, l } = useI18n();
  const card = useRef<View>(null);
  const [state, setState] = useState<SaveState>('idle');

  useEffect(() => setState('idle'), [receipt?.id]);

  const save = async () => {
    if (!card.current) return;
    setState('saving');
    try {
      const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
      if (!permission.granted) {
        setState('denied');
        return;
      }
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
      await MediaLibrary.saveToLibraryAsync(uri);
      setState('saved');
    } catch {
      setState('failed');
    }
  };

  const name = donorName?.trim();
  return (
    <Modal visible={receipt !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.overlay]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('mobile.receiptCard.close')}
        />
        {receipt && (
          <View style={styles.body}>
            <View ref={card} collapsable={false} style={[styles.card, { backgroundColor: DARK.colors.background, borderRadius: 28 }]}>
              <Glow />
              <ScriptLogoOnDark height={64} />
              <Text variant="label" weight="regular" color={DARK.colors.mutedForeground} style={{ marginTop: 14 }}>
                {t('mobile.receiptCard.title')}
              </Text>
              <Text
                variant="title"
                weight="bold"
                color={SCRIPT_LOGO_BRAND.accent}
                selectable
                style={{ writingDirection: 'ltr', fontVariant: ['tabular-nums'] }}
              >
                {receipt.receiptNumber}
              </Text>
              <Text variant="title" weight="bold" align="center" color={DARK.colors.foreground} style={{ marginTop: 10 }}>
                {name ? t('mobile.receiptCard.thanksName', { name }) : t('mobile.receiptCard.thanks')}
              </Text>
              <Text variant="caption" align="center" color={DARK.colors.mutedForeground} numberOfLines={2} style={{ marginTop: 6 }}>
                {l(receipt.caseTitle)}
              </Text>
              <Text variant="label" weight="bold" color={DARK.colors.foreground} style={{ fontVariant: ['tabular-nums'] }}>
                {f.money(receipt.chargedMinor, receipt.currency)}
              </Text>
            </View>
            <Button
              title={state === 'saved' ? t('mobile.receiptCard.saved') : state === 'saving' ? t('mobile.receiptCard.saving') : t('mobile.receiptCard.save')}
              icon={state === 'saved' ? 'check' : 'download'}
              loading={state === 'saving'}
              onPress={save}
            />
            {(state === 'denied' || state === 'failed') && (
              <Text variant="caption" align="center" color={theme.colors.primaryForeground}>
                {state === 'denied' ? t('mobile.receiptCard.denied') : t('mobile.receiptCard.failed')}
              </Text>
            )}
            <View style={styles.links}>
              <Pressable accessibilityRole="button" onPress={onDetails} hitSlop={8} style={styles.link}>
                <Icon name="receipt" size={16} color={theme.colors.primaryForeground} />
                <Text variant="label" color={theme.colors.primaryForeground}>
                  {t('mobile.receiptCard.details')}
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={styles.link}>
                <Text variant="label" color={theme.colors.primaryForeground}>
                  {t('mobile.receiptCard.close')}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
        {receipt && <Confetti key={receipt.id} />}
      </View>
    </Modal>
  );
}

function ScriptLogoOnDark({ height }: { height: number }) {
  const width = Math.round((height * SCRIPT_LOGO.width) / SCRIPT_LOGO.height);
  return (
    <Svg width={width} height={height} viewBox={SCRIPT_LOGO.viewBox} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SCRIPT_LOGO.parts.map((part) => (
        <Path key={part.id} d={part.fill} fill={part.color === 'ink' ? SCRIPT_LOGO_BRAND.ink : SCRIPT_LOGO_BRAND.accent} />
      ))}
    </Svg>
  );
}

/**
 * The soft turquoise light behind the logo. The Svg gets explicit 100% sizes inside a full-cover view: sized
 * by style alone, Android measured it short and the light ended on a hard edge on one side.
 */
function Glow() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="22%" r="60%">
            <Stop offset="0" stopColor={SCRIPT_LOGO_BRAND.ink} stopOpacity={0.35} />
            <Stop offset="1" stopColor={SCRIPT_LOGO_BRAND.ink} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow)" />
      </Svg>
    </View>
  );
}

/** Paper confetti falling once over the whole screen, like a birthday; off when the phone asks for less motion. */
function Confetti() {
  const { width, height } = useWindowDimensions();
  const [reduced, setReduced] = useState(false);
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, index) => ({
        x: ((index * 37.3) % 100) / 100,
        delay: (index % 12) * 90,
        duration: 2400 + ((index * 7) % 10) * 130,
        drift: ((index * 53) % 120) - 60,
        spin: 360 + ((index * 97) % 540),
        color: CONFETTI[index % CONFETTI.length]!,
        wide: index % 3 === 0,
        progress: new Animated.Value(0),
      })),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (cancelled) return;
      setReduced(on);
      if (on) return;
      Animated.parallel(
        pieces.map((piece) =>
          Animated.timing(piece.progress, { toValue: 1, duration: piece.duration, delay: piece.delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ),
      ).start();
    });
    return () => {
      cancelled = true;
    };
  }, [pieces]);

  if (reduced) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((piece, index) => (
        <Animated.View
          key={index}
          style={{
            position: 'absolute',
            top: -20,
            left: piece.x * width,
            width: piece.wide ? 13 : 8,
            height: piece.wide ? 7 : 13,
            borderRadius: 2,
            backgroundColor: piece.color,
            opacity: piece.progress.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: piece.progress.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
              { translateX: piece.progress.interpolate({ inputRange: [0, 1], outputRange: [0, piece.drift] }) },
              { rotate: piece.progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${piece.spin}deg`] }) },
              { rotateY: piece.progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  overlay: { backgroundColor: 'rgba(4, 14, 16, 0.6)' },
  body: { width: '100%', maxWidth: 340, gap: 12 },
  card: { overflow: 'hidden', alignItems: 'center', gap: 4, paddingHorizontal: 22, paddingTop: 32, paddingBottom: 26 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 24, paddingTop: 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
});
