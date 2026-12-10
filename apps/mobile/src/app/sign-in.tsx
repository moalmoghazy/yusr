import { toE164, type DomainErrorCode } from '@yusr/core';
import { phoneSchema } from '@yusr/core/schemas';
import { SCRIPT_LOGO, SCRIPT_LOGO_BRAND } from '@yusr/theme';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { SPLASH_BACKGROUND } from '@/components/AppSplash';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useI18n } from '@/lib/i18n';
import { authApi, useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';

type Problem = DomainErrorCode | 'generic' | 'phoneRequired' | 'phoneUnknown';
type Step = { step: 'phone' } | { step: 'code'; phone: string; demoCode: string | null };

const errorCode = (error: unknown): DomainErrorCode | 'generic' =>
  ((error as { code?: DomainErrorCode } | null)?.code ?? 'generic') as DomainErrorCode | 'generic';

/**
 * The way into the app, as on the website: the mobile number, then the 6-digit code sent to it (and, on a
 * first sign-in, the name to greet them by). No password. The logo sits on the opening screen's dark background
 * above the form, so the app opens from the splash straight into it.
 */
export default function SignIn() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { locale, t, f } = useI18n();
  const session = useSession();
  const [step, setStep] = useState<Step>({ step: 'phone' });
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const send = async (raw: string) => {
    if (raw.trim() === '') return setProblem('phoneRequired');
    const e164 = toE164(raw, 'EG');
    if (!e164 || !phoneSchema.safeParse(e164).success) return setProblem('phoneUnknown');
    setBusy(true);
    setProblem(null);
    try {
      const challenge = await authApi(locale).requestOtp(e164, locale);
      setStep({ step: 'code', phone: e164, demoCode: challenge.demoCode ?? null });
      setWait(challenge.resendInSeconds);
      setCode('');
    } catch (error) {
      setProblem(errorCode(error));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (step.step !== 'code') return;
    setBusy(true);
    setProblem(null);
    try {
      const trimmed = name.trim();
      const result = await authApi(locale).verifyOtp({ phone: step.phone, code: code.trim(), name: trimmed.length >= 2 ? trimmed : null, locale });
      await session.signIn(result, step.phone);
      leave();
    } catch (error) {
      setProblem(errorCode(error));
    } finally {
      setBusy(false);
    }
  };

  const skip = () => {
    session.skip();
    leave();
  };

  const field = [
    styles.input,
    { borderRadius: theme.radius.control, borderColor: theme.colors.input, backgroundColor: theme.colors.card, color: theme.colors.foreground },
  ];
  const logoHeight = 74;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: SPLASH_BACKGROUND }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[styles.hero, { paddingTop: insets.top + 48 }]} accessible accessibilityRole="image" accessibilityLabel={t('common.appName')}>
          <Svg width={Math.round((logoHeight * SCRIPT_LOGO.width) / SCRIPT_LOGO.height)} height={logoHeight} viewBox={SCRIPT_LOGO.viewBox}>
            {SCRIPT_LOGO.parts.map((part) => (
              <Path key={part.id} d={part.fill} fill={part.color === 'ink' ? SCRIPT_LOGO_BRAND.ink : SCRIPT_LOGO_BRAND.accent} />
            ))}
          </Svg>
        </View>

        <View style={[styles.sheet, { backgroundColor: theme.colors.background, paddingBottom: insets.bottom + 20 }]}>
          <View style={{ gap: 6 }}>
            <Text variant="heading" accessibilityRole="header">
              {t('mobile.signIn.title')}
            </Text>
            <Text muted>{t('mobile.signIn.body')}</Text>
          </View>

          {step.step === 'phone' ? (
            <>
              <View style={{ gap: 6 }}>
                <Text variant="label">{t('auth.phone')}</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="01xxxxxxxxx"
                  placeholderTextColor={theme.colors.mutedForeground}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  accessibilityLabel={t('auth.phone')}
                  returnKeyType="send"
                  onSubmitEditing={() => void send(phone)}
                  style={[field, styles.ltr, { fontFamily: theme.fonts.mono }]}
                />
              </View>
              <Button title={t('auth.sendCode')} icon="send" loading={busy} onPress={() => void send(phone)} />
            </>
          ) : (
            <>
              <Text muted>
                {t('auth.codeSent', { phone: '' })}
                <Text weight="bold" style={styles.ltr}>
                  {step.phone}
                </Text>
              </Text>
              {step.demoCode && (
                <View style={[styles.note, { backgroundColor: theme.colors.warningSoft, borderRadius: theme.radius.control }]}>
                  <Text variant="label" weight="regular" color={theme.colors.warningSoftForeground}>
                    {t('auth.demoCode')}{' '}
                    <Text weight="bold" color={theme.colors.warningSoftForeground} style={{ fontFamily: theme.fonts.mono }}>
                      {step.demoCode}
                    </Text>
                  </Text>
                </View>
              )}
              <View style={{ gap: 6 }}>
                <Text variant="label">{t('auth.code')}</Text>
                <TextInput
                  value={code}
                  onChangeText={(value) => {
                    setCode(value.replace(/\D/g, '').slice(0, 6));
                    setProblem(null);
                  }}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={6}
                  accessibilityLabel={t('auth.code')}
                  style={[field, styles.ltr, styles.code, { fontFamily: theme.fonts.mono }]}
                />
              </View>
              <View style={{ gap: 6 }}>
                <Text variant="label">{t('account.name')}</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  autoComplete="name"
                  textContentType="name"
                  maxLength={80}
                  accessibilityLabel={t('account.name')}
                  style={[field, { fontFamily: theme.fonts.regular, textAlign: 'right' }]}
                />
                <Text variant="caption" muted>
                  {t('account.nameHint')}
                </Text>
              </View>
              <Button title={t('auth.verify')} icon="lock" loading={busy} disabled={code.length !== 6} onPress={() => void verify()} />
              <View style={styles.links}>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    setStep({ step: 'phone' });
                    setProblem(null);
                  }}
                >
                  <Text variant="label" color={theme.colors.primary}>
                    {t('auth.changePhone')}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" hitSlop={8} disabled={wait > 0 || busy} onPress={() => void send(step.phone)}>
                  <Text variant="label" color={wait > 0 ? theme.colors.mutedForeground : theme.colors.primary}>
                    {wait > 0 ? t('auth.resendIn', { seconds: f.number(wait) }) : t('auth.sendCode')}
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {problem && (
            <View
              accessibilityLiveRegion="polite"
              style={[styles.note, styles.problem, { backgroundColor: theme.colors.destructiveSoft, borderRadius: theme.radius.control }]}
            >
              <Icon name="alert" size={18} color={theme.colors.destructiveSoftForeground} />
              <Text variant="label" weight="regular" color={theme.colors.destructiveSoftForeground} style={{ flex: 1 }}>
                {problem === 'phoneRequired' || problem === 'phoneUnknown' ? t(`auth.${problem}`) : t(`errors.${problem}`)}
              </Text>
            </View>
          )}

          <Pressable accessibilityRole="button" onPress={skip} hitSlop={8} style={styles.skip}>
            <Text variant="label" muted>
              {t('mobile.signIn.skip')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', justifyContent: 'center', paddingBottom: 44, minHeight: 230 },
  sheet: { flexGrow: 1, gap: 18, paddingHorizontal: 22, paddingTop: 28, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  input: { height: 52, borderWidth: 1, paddingHorizontal: 14, fontSize: 18 },
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
  code: { textAlign: 'center', letterSpacing: 8, fontSize: 22 },
  note: { padding: 12 },
  problem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  skip: { alignSelf: 'center', paddingVertical: 6 },
});
