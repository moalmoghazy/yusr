import {
  CONTRIBUTION_AMOUNTS_MINOR,
  CONTRIBUTION_CURRENCY,
  CONTRIBUTION_MAX_MINOR,
  CONTRIBUTION_METHODS,
  CONTRIBUTION_MIN_MINOR,
  parseAmountInput,
  toMinor,
  type Contribution,
  type ContributionMethod,
} from '@yusr/core';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Chip, Field, METHOD_ICON } from '@/components/DonateSheet';
import { Icon } from '@/components/Icon';
import type { IconName } from '@yusr/ui/icons';
import { ScriptLogo } from '@/components/ScriptLogo';
import { Text } from '@/components/Text';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/** Where the gateway sends the payer back after a contribution; the in-app browser closes on it. */
const CONTRIBUTE_RETURN = 'yusr://contribute';
const POLL_MS = 3_000;
const POLL_TIMES = 20;

const POINTS: ReadonlyArray<[key: 'verify' | 'follow' | 'free', icon: IconName]> = [
  ['verify', 'shield-check'],
  ['follow', 'clipboard-check'],
  ['free', 'hand-heart'],
];

type Phase = { kind: 'choose' } | { kind: 'paying' } | { kind: 'done'; contribution: Contribution } | { kind: 'failed' };

/**
 * «ساهم معنا في يُسر»: offered after a donation succeeds. Yusr takes nothing from donations, so this
 * optional contribution (a separate payment to the company, with its own receipt) is how it runs.
 * No amount is preselected and «ليس الآن» is always one tap away.
 */
export default function ContributeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { locale, t, f } = useI18n();
  const [preset, setPreset] = useState<number | null>(null);
  const [other, setOther] = useState('');
  const [method, setMethod] = useState<ContributionMethod>('card');
  const [phase, setPhase] = useState<Phase>({ kind: 'choose' });
  const [problem, setProblem] = useState<string | null>(null);
  const key = useRef(`contribution-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  const otherMajor = other.trim() ? parseAmountInput(other) : null;
  const amountMinor = preset ?? (otherMajor === null ? null : toMinor(otherMajor, CONTRIBUTION_CURRENCY));
  const valid = amountMinor !== null && amountMinor >= CONTRIBUTION_MIN_MINOR && amountMinor <= CONTRIBUTION_MAX_MINOR;
  const money = (minor: number) => f.money(minor, CONTRIBUTION_CURRENCY, { fractionDigits: 0 });

  async function pay() {
    if (!valid || amountMinor === null) {
      setProblem(t('contribute.invalid', { min: money(CONTRIBUTION_MIN_MINOR), max: money(CONTRIBUTION_MAX_MINOR) }));
      return;
    }
    setProblem(null);
    setPhase({ kind: 'paying' });
    try {
      const client = api(locale);
      const created = await client.createContribution({ amountMinor, method, locale, returnUrl: CONTRIBUTE_RETURN }, { idempotencyKey: key.current });
      if (created.action.type === 'redirect') await WebBrowser.openAuthSessionAsync(created.action.url, CONTRIBUTE_RETURN);
      let current = created.contribution;
      for (let attempt = 0; current.status === 'pending' && attempt < POLL_TIMES; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 600 : POLL_MS));
        current = await client.getContribution(current.id, created.token);
      }
      if (current.status === 'succeeded') setPhase({ kind: 'done', contribution: current });
      else {
        // A new attempt gets a new key: the pending one is left to expire.
        key.current = `contribution-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        setPhase({ kind: 'failed' });
      }
    } catch {
      setPhase({ kind: 'failed' });
    }
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (phase.kind === 'done') {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background, paddingBottom: insets.bottom + 24 }]}>
        <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
          <Icon name="heart" size={32} color={theme.colors.primaryForeground} strokeWidth={2.2} />
        </View>
        <Text variant="heading" align="center">
          {t('contribute.thanksTitle')}
        </Text>
        <Text align="center" muted>
          {t('contribute.thanksBody', { amount: money(phase.contribution.amountMinor) })}
        </Text>
        <View style={[styles.receipt, { borderColor: theme.colors.border, backgroundColor: theme.colors.card, borderRadius: theme.radius.card }]}>
          <Text variant="caption" muted>
            {t('contribute.receiptNumber')}
          </Text>
          <Text variant="mono" selectable style={{ writingDirection: 'ltr' }}>
            {phase.contribution.receiptNumber}
          </Text>
        </View>
        <Button title={t('contribute.done')} onPress={close} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: theme.colors.background }}
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.hero, { backgroundColor: theme.colors.primary, borderRadius: theme.radius.card }]}>
          <ScriptLogo height={40} ink={theme.colors.primaryForeground} />
          <Text variant="caption" weight="bold" color={theme.colors.primaryForeground} style={{ opacity: 0.85 }}>
            {t('contribute.eyebrow')}
          </Text>
          <Text variant="heading" color={theme.colors.primaryForeground}>
            {t('contribute.headline')}
          </Text>
          <Text color={theme.colors.primaryForeground} style={{ opacity: 0.92 }}>
            {t('contribute.lead')}
          </Text>
        </View>

        <View style={{ gap: 12 }}>
          {POINTS.map(([point, icon]) => (
            <View key={point} style={styles.point}>
              <View style={[styles.pointIcon, { backgroundColor: theme.colors.muted }]}>
                <Icon name={icon} size={18} color={theme.colors.primary} />
              </View>
              <Text style={{ flex: 1 }}>{t(`contribute.points.${point}`)}</Text>
            </View>
          ))}
        </View>

        <View style={{ gap: 10 }}>
          <Text variant="label" weight="bold">
            {t('contribute.amountLabel')}
          </Text>
          <View style={styles.chips}>
            {CONTRIBUTION_AMOUNTS_MINOR.map((value) => (
              <Chip
                key={value}
                label={money(value)}
                selected={preset === value}
                onPress={() => {
                  setPreset(preset === value ? null : value);
                  setOther('');
                  setProblem(null);
                }}
              />
            ))}
          </View>
          <Field
            label={t('contribute.otherAmount')}
            placeholder={t('contribute.otherPlaceholder')}
            keyboardType="decimal-pad"
            value={other}
            invalid={problem !== null}
            suffix={f.currencyLabel(CONTRIBUTION_CURRENCY)}
            onChangeText={(text) => {
              setOther(text);
              setPreset(null);
              setProblem(null);
            }}
          />
        </View>

        <View style={{ gap: 10 }}>
          <Text variant="label" weight="bold">
            {t('contribute.method')}
          </Text>
          <View style={styles.chips}>
            {CONTRIBUTION_METHODS.map((option) => (
              <Chip
                key={option}
                label={t(`payment.methods.${option}`)}
                icon={METHOD_ICON[option]}
                selected={method === option}
                onPress={() => setMethod(option)}
              />
            ))}
          </View>
        </View>

        {problem && (
          <Text variant="caption" color={theme.colors.destructive} accessibilityLiveRegion="polite">
            {problem}
          </Text>
        )}
        {phase.kind === 'failed' && (
          <Text variant="caption" color={theme.colors.destructive} accessibilityLiveRegion="polite">
            {t('contribute.failed')}
          </Text>
        )}

        <View style={{ gap: 10 }}>
          <Button
            title={amountMinor !== null && valid ? t('contribute.pay', { amount: money(amountMinor) }) : t('contribute.choose')}
            icon="heart"
            loading={phase.kind === 'paying'}
            disabled={amountMinor === null || phase.kind === 'paying'}
            onPress={pay}
          />
          <Button title={t('contribute.notNow')} variant="ghost" onPress={close} disabled={phase.kind === 'paying'} />
        </View>

        <Text variant="caption" muted align="center">
          {t('contribute.disclaimer')}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, gap: 10, overflow: 'hidden' },
  point: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pointIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  badge: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  receipt: { alignSelf: 'stretch', alignItems: 'center', gap: 4, padding: 14, borderWidth: StyleSheet.hairlineWidth },
});
