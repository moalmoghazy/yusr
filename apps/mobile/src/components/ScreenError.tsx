import type { ErrorBoundaryProps } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/**
 * Shown in place of a screen that threw while rendering, instead of a blank grey page: what went wrong (so a
 * tester's screenshot tells us the cause) and a retry. Exported as `ErrorBoundary` from the route layouts.
 */
export function ScreenError({ error, retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 48, gap: 14 }}>
      <View style={{ alignItems: 'center' }}>
        <Icon name="alert" size={32} color={theme.colors.mutedForeground} />
      </View>
      <Text align="center">{t('mobile.screenError')}</Text>
      <Text variant="mono" muted selectable style={{ writingDirection: 'ltr', textAlign: 'left' }}>
        {`${error.name}: ${error.message}\n${(error.stack ?? '').split('\n').slice(0, 8).join('\n')}`}
      </Text>
      <Button title={t('common.retry')} icon="refresh" variant="outline" onPress={() => void retry()} />
    </ScrollView>
  );
}
