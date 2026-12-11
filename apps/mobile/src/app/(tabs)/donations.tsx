import { computeProgress, type CaseCategory, type CaseSummary, type DonationReceipt, type DonorNotification } from '@yusr/core';
import { router, useFocusEffect } from 'expo-router';
import type { IconName } from '@yusr/ui/icons';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CaseCover } from '@/components/CaseCover';
import { METHOD_ICON } from '@/components/DonateSheet';
import { useTabBarInset } from '@/components/GlassTabBar';
import { Icon } from '@/components/Icon';
import { ReceiptCelebration } from '@/components/ReceiptCard';
import { EmptyState, ErrorState, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { savedReceipts } from '@/lib/receipts';
import { useSession } from '@/lib/session';
import { statusColors } from '@/lib/status';
import { useTheme } from '@/lib/theme';
import { useQuery } from '@/lib/use-query';

interface Row {
  receipt: DonationReceipt;
  token: string;
  donorName: string | null;
}

interface Helped {
  slug: string;
  item: CaseSummary | null;
  title: DonationReceipt['caseTitle'];
  count: number;
  last: string;
}

interface DonationsData {
  rows: Row[];
  helped: Helped[];
  suggested: CaseSummary[];
  /** «آخر تحديثات تبرعاتك» (signed in): funded, paid out, closed, and the team's messages and videos. */
  updates: DonorNotification[];
}

const UPDATE_ICON: Record<DonorNotification['kind'], IconName> = {
  receipt: 'receipt',
  funded: 'gift',
  disbursed: 'landmark',
  closed: 'check',
  message: 'message',
};

const at = (receipt: DonationReceipt) => receipt.succeededAt ?? receipt.createdAt;

/**
 * «عطائي»: donations made from this device, read back from the API with the receipt token saved at checkout
 * (a guest donor follows each gift without an account), in four sections: the cases they helped and when,
 * their receipts (each opens the thank-you card), their payment history, and open cases like the ones they gave to.
 */
export default function Donations() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const { locale, t, f, l } = useI18n();
  const session = useSession();
  const signedIn = session.user?.id ?? null;
  const query = useQuery<DonationsData>(`donations:${locale}:${signedIn ?? 'guest'}`, async () => {
    const client = api(locale);
    const updates = signedIn
      ? (await client.myNotifications().catch(() => [] as DonorNotification[]))
          .filter((item) => item.kind !== 'receipt')
          .sort((a, b) => b.at.localeCompare(a.at))
      : [];
    const saved = await savedReceipts();
    const results = await Promise.allSettled(saved.map((entry) => client.getDonation(entry.donationId, entry.receiptToken)));
    const rows = results.flatMap((result, index) =>
      result.status === 'fulfilled' ? [{ receipt: result.value, token: saved[index]!.receiptToken, donorName: saved[index]!.donorName ?? null }] : [],
    );

    const bySlug = new Map<string, Helped>();
    for (const { receipt } of rows) {
      if (receipt.status !== 'succeeded') continue;
      const entry = bySlug.get(receipt.caseSlug);
      if (entry) {
        entry.count += 1;
        if (at(receipt) > entry.last) entry.last = at(receipt);
      } else bySlug.set(receipt.caseSlug, { slug: receipt.caseSlug, item: null, title: receipt.caseTitle, count: 1, last: at(receipt) });
    }
    const helped = [...bySlug.values()].sort((a, b) => b.last.localeCompare(a.last));
    const cases = await Promise.allSettled(helped.map((entry) => client.getCase(entry.slug)));
    cases.forEach((result, index) => {
      if (result.status === 'fulfilled') helped[index]!.item = result.value;
    });

    // Open cases in the categories given to most, taking turns between categories, minus the ones already helped.
    const weight = new Map<CaseCategory, number>();
    for (const entry of helped) if (entry.item) weight.set(entry.item.category, (weight.get(entry.item.category) ?? 0) + entry.count);
    const categories = [...weight.entries()].sort((a, b) => b[1] - a[1]).map(([category]) => category);
    let suggested: CaseSummary[] = [];
    if (categories.length > 0) {
      const page = await client.listCases({ categories, limit: 24 }).catch(() => null);
      const pool = (page?.items ?? []).filter((item) => !bySlug.has(item.slug) && item.status === 'published');
      suggested = takeTurns(pool, categories).slice(0, 4);
    }
    return { rows, helped, suggested, updates };
  });

  // Coming back to the tab (say, after donating) quietly picks up the new receipt and statuses.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      query.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const [celebrated, setCelebrated] = useState<Row | null>(null);
  const openReceipt = (row: Row) => router.push({ pathname: '/receipt', params: { donation: row.receipt.id, token: row.token } });
  const openCase = (slug: string) => router.push({ pathname: '/case/[slug]', params: { slug } });

  const data = query.data;
  const rows = data?.rows ?? [];
  const paid = rows.filter((row) => row.receipt.status === 'succeeded');

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top + 8 }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 + tabBarInset, gap: 26 }}
        refreshControl={<RefreshControl refreshing={query.refreshing} onRefresh={query.refresh} tintColor={theme.colors.primary} />}
      >
        <View style={{ gap: 4 }}>
          <Text variant="heading" accessibilityRole="header">
            {t('mobile.tabs.donations')}
          </Text>
          <Text variant="label" weight="regular" muted>
            {t('mobile.donationsHint')}
          </Text>
        </View>

        {data && data.updates.length > 0 && (
          <Section title={t('mobile.donationsPage.updates')} count={data.updates.length}>
            {(limit) => data.updates.slice(0, limit).map((item) => <UpdateRow key={item.id} item={item} onPress={() => openCase(item.caseSlug)} />)}
          </Section>
        )}

        {!data ? (
          query.loading ? (
            <Loading />
          ) : query.error ? (
            <ErrorState error={query.error} onRetry={query.refresh} />
          ) : null
        ) : rows.length === 0 ? (
          <EmptyState icon="heart" title={t('mobile.donationsEmpty')} action={{ title: t('landing.heroPrimary'), onPress: () => router.push('/explore') }} />
        ) : (
          <>
            {data.helped.length > 0 && (
              <Section title={t('mobile.donationsPage.cases')} count={data.helped.length}>
                {(limit) =>
                  data.helped
                    .slice(0, limit)
                    .map((entry) => (
                      <CaseRow
                        key={entry.slug}
                        item={entry.item}
                        title={l(entry.title) ?? ''}
                        onPress={() => openCase(entry.slug)}
                        meta={
                          entry.count > 1
                            ? t('mobile.donationsPage.donatedTimes', { donations: t('units.donations', { count: entry.count }), when: f.dateTime(entry.last) })
                            : t('mobile.donationsPage.donatedAt', { when: f.dateTime(entry.last) })
                        }
                      />
                    ))
                }
              </Section>
            )}

            {paid.length > 0 && (
              <Section title={t('mobile.donationsPage.receipts')} count={paid.length}>
                {(limit) =>
                  paid.slice(0, limit).map((row) => (
                    <Pressable
                      key={row.receipt.id}
                      accessibilityRole="button"
                      onPress={() => setCelebrated(row)}
                      style={({ pressed }) => [card(theme), { opacity: pressed ? 0.9 : 1 }]}
                    >
                      <View style={[styles.icon, { backgroundColor: theme.colors.highlightSoft }]}>
                        <Icon name="receipt" size={20} color={theme.colors.highlightSoftForeground} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text variant="mono" weight="bold" style={{ writingDirection: 'ltr', textAlign: 'right' }}>
                          {row.receipt.receiptNumber}
                        </Text>
                        <Text variant="caption" muted numberOfLines={1}>
                          {l(row.receipt.caseTitle)}
                        </Text>
                      </View>
                      <Icon name="forward" size={18} color={theme.colors.mutedForeground} />
                    </Pressable>
                  ))
                }
              </Section>
            )}

            <Section title={t('mobile.donationsPage.payments')} count={rows.length}>
              {(limit) =>
                rows.slice(0, limit).map((row) => {
                  const { receipt } = row;
                  const tone = statusColors(receipt.status, theme.colors);
                  return (
                    <Pressable
                      key={receipt.id}
                      accessibilityRole="button"
                      onPress={() => openReceipt(row)}
                      style={({ pressed }) => [card(theme), { opacity: pressed ? 0.9 : 1 }]}
                    >
                      <View style={[styles.icon, { backgroundColor: theme.colors.primarySoft }]}>
                        <Icon name={METHOD_ICON[receipt.method]} size={20} color={theme.colors.primarySoftForeground} />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text weight="semibold" numberOfLines={1}>
                          {t(`payment.methods.${receipt.method}`)} · {t(`payment.providers.${receipt.provider}`)}
                        </Text>
                        <Text variant="caption" muted>
                          {f.dateTime(at(receipt))}
                        </Text>
                        <View style={[styles.status, { backgroundColor: tone.bg }]}>
                          <Text variant="caption" weight="semibold" color={tone.fg}>
                            {t(`donationStatus.${receipt.status}`)}
                          </Text>
                        </View>
                      </View>
                      <Text weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
                        {f.money(receipt.chargedMinor, receipt.currency)}
                      </Text>
                    </Pressable>
                  );
                })
              }
            </Section>

            {data.suggested.length > 0 && (
              <View style={{ gap: 10 }}>
                <View>
                  <Text variant="title" accessibilityRole="header">
                    {t('mobile.donationsPage.suggested')}
                  </Text>
                  <Text variant="caption" muted>
                    {t('mobile.donationsPage.suggestedHint')}
                  </Text>
                </View>
                {data.suggested.map((item) => (
                  <CaseRow
                    key={item.id}
                    item={item}
                    title={l(item.title) ?? ''}
                    onPress={() => openCase(item.slug)}
                    icon="heart"
                    meta={`${t('case.remaining')} ${f.money(computeProgress(item.raisedMinor, item.goalMinor).remainingMinor, item.currency, { fractionDigits: 0 })}`}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <ReceiptCelebration
        receipt={celebrated?.receipt ?? null}
        donorName={session.user?.name || celebrated?.donorName || null}
        onClose={() => setCelebrated(null)}
        onDetails={() => {
          const row = celebrated;
          setCelebrated(null);
          if (row) openReceipt(row);
        }}
      />
    </View>
  );
}

/** One line of «آخر تحديثات تبرعاتك»; a thank-you video opens in the phone's player. */
function UpdateRow({ item, onPress }: { item: DonorNotification; onPress: () => void }) {
  const theme = useTheme();
  const { t, f, l } = useI18n();
  const title = l(item.caseTitle) ?? '';
  const headline =
    item.kind === 'funded'
      ? t('portal.notificationFunded', { title })
      : item.kind === 'disbursed'
        ? t('portal.notificationDisbursed', {
            amount: item.amountMinor && item.currency ? f.money(item.amountMinor, item.currency) : '',
            payee: item.payee ? l(item.payee) : '',
            title,
          })
        : item.kind === 'closed'
          ? t('portal.notificationClosed', { title })
          : t(item.videoUrl ? 'portal.notificationVideo' : 'portal.notificationMessage', { title });
  const [softBg, softFg] =
    item.kind === 'message'
      ? [theme.colors.highlightSoft, theme.colors.highlightSoftForeground]
      : [theme.colors.primarySoft, theme.colors.primarySoftForeground];
  return (
    <View style={[card(theme), { flexDirection: 'column', alignItems: 'stretch' }]}>
      <Pressable accessibilityRole="button" onPress={onPress} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={[styles.icon, { backgroundColor: softBg }]}>
          <Icon name={item.videoUrl ? 'play' : UPDATE_ICON[item.kind]} size={20} color={softFg} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text weight="semibold">{headline}</Text>
          {!!item.text && (
            <Text variant="label" weight="regular" numberOfLines={3}>
              {item.text}
            </Text>
          )}
          <Text variant="caption" muted>
            {f.dateTime(item.at)}
          </Text>
        </View>
      </Pressable>
      {!!item.videoUrl && (
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(item.videoUrl!)}
          style={({ pressed }) => [styles.video, { backgroundColor: theme.colors.primary, borderRadius: theme.radius.control, opacity: pressed ? 0.85 : 1 }]}
        >
          <Icon name="play" size={16} color={theme.colors.primaryForeground} />
          <Text weight="bold" color={theme.colors.primaryForeground}>
            {t('mobile.donationsPage.watchVideo')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** Interleaves the pool by category, in the order given, so one category doesn't fill every slot. */
function takeTurns(pool: CaseSummary[], categories: CaseCategory[]): CaseSummary[] {
  const queues = categories.map((category) => pool.filter((item) => item.category === category));
  const result: CaseSummary[] = [];
  while (queues.some((queue) => queue.length > 0)) for (const queue of queues) if (queue.length > 0) result.push(queue.shift()!);
  return result;
}

function card(theme: ReturnType<typeof useTheme>) {
  return [styles.row, { backgroundColor: theme.colors.card, borderColor: theme.colors.border, borderRadius: theme.radius.card }];
}

/** A section that shows its first three rows and opens to all of them. */
function Section({ title, count, children }: { title: string; count: number; children: (limit: number) => ReactNode }) {
  const theme = useTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.head}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {count > 3 && (
          <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} hitSlop={8}>
            <Text variant="label" color={theme.colors.primary}>
              {open ? t('mobile.donationsPage.showLess') : t('mobile.donationsPage.showAll', { count })}
            </Text>
          </Pressable>
        )}
      </View>
      {children(open ? count : 3)}
    </View>
  );
}

/** A case with its cover, title, a thin progress bar and one line under it. */
function CaseRow({
  item,
  title,
  meta,
  icon = 'clock',
  onPress,
}: {
  item: CaseSummary | null;
  title: string;
  meta: string;
  icon?: IconName;
  onPress: () => void;
}) {
  const theme = useTheme();
  const progress = item ? computeProgress(item.raisedMinor, item.goalMinor) : null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [card(theme), { opacity: pressed ? 0.9 : 1 }]}>
      <View style={[styles.thumb, { backgroundColor: theme.colors.muted }]}>
        {item && <CaseCover category={item.category} seed={item.coverSeed} height={64} />}
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Text weight="semibold" numberOfLines={2}>
          {title}
        </Text>
        {progress && (
          <View style={[styles.track, { backgroundColor: theme.colors.muted }]}>
            <View
              style={{
                width: `${progress.percent > 0 ? Math.max(progress.percent, 3) : 0}%`,
                height: '100%',
                borderRadius: 3,
                backgroundColor: progress.isFunded ? theme.colors.highlight : theme.colors.primary,
              }}
            />
          </View>
        )}
        <View style={styles.meta}>
          <Icon name={icon} size={13} color={theme.colors.mutedForeground} />
          <Text variant="caption" muted numberOfLines={1} style={{ flexShrink: 1 }}>
            {meta}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  video: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 42, marginTop: 10 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 64, height: 64, borderRadius: 14, overflow: 'hidden' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  status: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
});
