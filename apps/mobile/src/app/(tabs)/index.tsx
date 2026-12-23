import type { CaseSummary, PlatformStats } from '@yusr/core';
import { useIsFocused } from '@react-navigation/native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { Animated, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aurora } from '@/components/Aurora';
import { useTabBarInset } from '@/components/GlassTabBar';
import { CaseCard } from '@/components/CaseCard';
import { DonateSheet, type DonateTarget } from '@/components/DonateSheet';
import { Icon } from '@/components/Icon';
import { ScriptLogo } from '@/components/ScriptLogo';
import { ErrorState, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { useQuery } from '@/lib/use-query';

interface HomeData {
  stats: PlatformStats;
  urgent: CaseSummary[];
  closest: CaseSummary[];
}

/**
 * Home: the turquoise «الشفق» header (greeting, promise and the numbers on glass), then urgent cases in a carousel that tilts and scales as it scrolls, and cases close to their goal.
 */
export default function Home() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const { width } = useWindowDimensions();
  const { locale, t, f } = useI18n();
  const [donating, setDonating] = useState<DonateTarget | null>(null);
  const query = useQuery<HomeData>(`home:${locale}`, async () => {
    const client = api(locale);
    const [stats, urgent, closest] = await Promise.all([
      client.stats(),
      client.listCases({ urgentOnly: true, sort: 'urgent', limit: 6 }),
      client.listCases({ sort: 'closest', limit: 4 }),
    ]);
    return { stats, urgent: urgent.items, closest: closest.items };
  });
  const onDonate = (item: CaseSummary, presetMinor?: number) => setDonating({ item, presetMinor });
  const railCard = Math.min(320, width - 56);
  // The account holder's own name; a guest sees «أهلًا» alone.
  const accountName = useSession().user?.name?.trim();
  const data = query.data;
  const focused = useIsFocused();
  const glass = { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.32)' };
  const onAurora = theme.colors.primaryForeground;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* Turquoise behind the very top edge, so no sliver of the page shows above the header on Android. */}
      <View pointerEvents="none" style={[styles.topFill, { height: insets.top + 60, backgroundColor: theme.colors.primary }]} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 + tabBarInset, gap: 22 }}
        refreshControl={<RefreshControl refreshing={query.refreshing} onRefresh={query.refresh} tintColor={theme.colors.primary} />}
      >
        {focused && <StatusBar style="light" />}
        <View style={[styles.hero, { paddingTop: insets.top + 10 }]}>
          <Aurora />
          <View style={[styles.pad, styles.topBar]}>
            <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel={t('a11y.logo')}>
              <ScriptLogo height={36} ink={onAurora} />
            </View>
            <View style={styles.hello}>
              <Text variant="caption" color="rgba(255,255,255,0.85)">
                {t('mobile.greeting')}
              </Text>
              {!!accountName && (
                <Text variant="title" color={onAurora} numberOfLines={1}>
                  {accountName}
                </Text>
              )}
            </View>
          </View>

          <View style={[styles.pad, { gap: 10 }]}>
            <Text variant="display" color={onAurora} accessibilityRole="header" style={styles.shadow}>
              {t('landing.heroTitle')}
            </Text>
            <Text color="rgba(255,255,255,0.9)">{t('landing.heroBody')}</Text>
          </View>

          {data && (
            <View style={[styles.pad, styles.stats]}>
              {[
                { value: f.money(data.stats.raisedMinor, 'EGP', { compact: true }), label: t('landing.stats.raised') },
                { value: f.number(data.stats.casesFunded), label: t('landing.stats.funded') },
                { value: f.compact(data.stats.donors), label: t('landing.stats.donors') },
              ].map((stat) => (
                <View key={stat.label} style={[styles.stat, glass, { borderRadius: theme.radius.control }]}>
                  <Text variant="title" color={onAurora} numberOfLines={1} adjustsFontSizeToFit>
                    {stat.value}
                  </Text>
                  <Text variant="caption" color="rgba(255,255,255,0.88)" numberOfLines={2}>
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {query.loading && !data ? (
          <Loading />
        ) : query.error && !data ? (
          <ErrorState error={query.error} onRetry={query.refresh} />
        ) : data ? (
          <>
            {data.urgent.length > 0 && (
              <View style={{ gap: 12 }}>
                <SectionHeader title={t('mobile.urgentNow')} icon="clock" onSeeAll={() => router.push('/explore')} />
                <UrgentCarousel items={data.urgent} cardWidth={railCard} onDonate={onDonate} />
              </View>
            )}

            <View style={{ gap: 12 }}>
              <SectionHeader title={t('mobile.forYou')} icon="trend-up" onSeeAll={() => router.push('/explore')} />
              <View style={[styles.pad, { gap: 16 }]}>
                {data.closest.map((item) => (
                  <CaseCard key={item.id} item={item} onDonate={onDonate} />
                ))}
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
      <DonateSheet target={donating} onClose={() => setDonating(null)} />
    </View>
  );
}

/** Urgent cases: the card in the middle sits forward, its neighbours turn away and shrink a little. */
function UrgentCarousel({ items, cardWidth, onDonate }: { items: CaseSummary[]; cardWidth: number; onDonate: (item: CaseSummary) => void }) {
  const x = useRef(new Animated.Value(0)).current;
  const step = cardWidth + 14;
  return (
    <Animated.FlatList
      horizontal
      data={items}
      keyExtractor={(item) => item.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 14, paddingVertical: 6 }}
      snapToInterval={step}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true })}
      renderItem={({ item, index }) => {
        const inputRange = [(index - 1) * step, index * step, (index + 1) * step];
        return (
          <Animated.View
            style={{
              opacity: x.interpolate({ inputRange, outputRange: [0.75, 1, 0.75], extrapolate: 'clamp' }),
              transform: [
                { perspective: 900 },
                { scale: x.interpolate({ inputRange, outputRange: [0.92, 1, 0.92], extrapolate: 'clamp' }) },
                { rotateY: x.interpolate({ inputRange, outputRange: ['-10deg', '0deg', '10deg'], extrapolate: 'clamp' }) },
              ],
            }}
          >
            <CaseCard item={item} onDonate={onDonate} width={cardWidth} />
          </Animated.View>
        );
      }}
    />
  );
}

function SectionHeader({ title, icon, onSeeAll }: { title: string; icon: 'clock' | 'trend-up'; onSeeAll: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={[styles.pad, styles.sectionHeader]}>
      <View style={styles.brand}>
        <Icon name={icon} size={18} color={theme.colors.primary} />
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
      </View>
      <Pressable accessibilityRole="link" onPress={onSeeAll} hitSlop={10} style={styles.brand}>
        <Text variant="label" weight="semibold" color={theme.colors.primary}>
          {t('common.seeAll')}
        </Text>
        <Icon name="arrow-forward" size={16} color={theme.colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topFill: { position: 'absolute', top: 0, start: 0, end: 0 },
  hero: { gap: 18, paddingBottom: 26, overflow: 'hidden', borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  shadow: { textShadowColor: 'rgba(0,0,0,0.18)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 10 },
  hello: { alignItems: 'flex-end', maxWidth: '55%' },
  pad: { paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, gap: 2, paddingVertical: 12, paddingHorizontal: 12, borderWidth: StyleSheet.hairlineWidth },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
