import { toE164, type CaseDetail, type DomainErrorCode } from '@yusr/core';
import { documentRequestSchema } from '@yusr/core/schemas';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Button } from '@/components/Button';
import { Field } from '@/components/DonateSheet';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';

/**
 * «اطلب الاطلاع على الوثائق», as on the website: name, WhatsApp number and agreement to view only. The team
 * sends the documents to that number as view-once images; the number never reaches a public page. A signed-in
 * donor finds their name and number filled in.
 */
export function DocumentRequestSheet({ item, visible, onClose }: { item: CaseDetail; visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { locale, t } = useI18n();
  const session = useSession();
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<{ code: DomainErrorCode | 'generic'; fields: string[] } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSent(false);
    setProblem(null);
    setAgree(false);
    if (session.user) setName((value) => value || session.user!.name);
    if (session.phone) setWhatsapp((value) => value || session.phone!.replace(/^\+20/, '0'));
  }, [visible, session.user, session.phone]);

  const send = async () => {
    const parsed = documentRequestSchema.safeParse({ name: name.trim(), whatsapp: toE164(whatsapp.trim(), 'EG'), viewOnly: agree });
    if (!parsed.success) {
      setProblem({ code: 'VALIDATION_FAILED', fields: [...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? '')))] });
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await api(locale).requestDocuments(item.slug, parsed.data);
      setSent(true);
    } catch (error) {
      setProblem({ code: ((error as { code?: DomainErrorCode } | null)?.code ?? 'generic') as DomainErrorCode | 'generic', fields: [] });
    } finally {
      setBusy(false);
    }
  };

  const invalid = (field: string) => problem?.fields.includes(field) ?? false;
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <Text variant="title" style={{ flex: 1 }}>
            {sent ? t('case.requestDocs.sentTitle') : t('case.requestDocs.title')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('case.requestDocs.close')}
            onPress={onClose}
            hitSlop={12}
            style={[styles.close, { backgroundColor: theme.colors.muted }]}
          >
            <Icon name="x" size={18} color={theme.colors.foreground} />
          </Pressable>
        </View>
        {sent ? (
          <View style={styles.sent} accessibilityLiveRegion="polite">
            <View style={[styles.check, { backgroundColor: theme.colors.successSoft }]}>
              <Icon name="check" size={30} color={theme.colors.successSoftForeground} strokeWidth={2.2} />
            </View>
            <Text align="center" muted>
              {t('case.requestDocs.sentBody')}
            </Text>
            <Button title={t('case.requestDocs.close')} variant="outline" onPress={onClose} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
            <Text muted>{t('case.requestDocs.body')}</Text>
            <Field
              label={t('case.requestDocs.name')}
              value={name}
              onChangeText={setName}
              autoComplete="name"
              textContentType="name"
              maxLength={80}
              invalid={invalid('name')}
            />
            <View style={{ gap: 6 }}>
              <Field
                label={t('case.requestDocs.whatsapp')}
                value={whatsapp}
                onChangeText={setWhatsapp}
                placeholder="01xxxxxxxxx"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                invalid={invalid('whatsapp')}
                ltr
              />
              <Text variant="caption" muted>
                {t('case.requestDocs.whatsappHint')}
              </Text>
            </View>
            <View style={[styles.note, { backgroundColor: theme.colors.warningSoft, borderRadius: theme.radius.control }]}>
              <Icon name="eye-off" size={18} color={theme.colors.warningSoftForeground} />
              <Text variant="label" weight="regular" color={theme.colors.warningSoftForeground} style={{ flex: 1 }}>
                {t('case.requestDocs.viewOnly')}
              </Text>
            </View>
            <View style={styles.agree}>
              <Text variant="label" weight="regular" style={{ flex: 1 }} color={invalid('viewOnly') ? theme.colors.destructive : undefined}>
                {t('case.requestDocs.agree')}
              </Text>
              <Switch
                value={agree}
                onValueChange={setAgree}
                accessibilityLabel={t('case.requestDocs.agree')}
                trackColor={{ true: theme.colors.primary, false: theme.colors.muted }}
                thumbColor={theme.colors.card}
              />
            </View>
            {problem && (
              <View
                style={[styles.note, { backgroundColor: theme.colors.destructiveSoft, borderRadius: theme.radius.control }]}
                accessibilityLiveRegion="polite"
              >
                <Icon name="alert" size={18} color={theme.colors.destructiveSoftForeground} />
                <Text variant="label" weight="regular" color={theme.colors.destructiveSoftForeground} style={{ flex: 1 }}>
                  {t(`errors.${problem.code}`)}
                </Text>
              </View>
            )}
            <Button title={t('case.requestDocs.send')} icon="send" loading={busy} disabled={!agree} onPress={() => void send()} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  sent: { alignItems: 'center', gap: 14, padding: 28 },
  check: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12 },
  agree: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
