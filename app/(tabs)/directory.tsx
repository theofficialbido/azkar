import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { azkarFor } from '../../src/components/azkarData';
import { PERIOD_SUBTITLE, FONT_AR_BOLD, useTheme } from '../../src/components/theme';
import { usePrayerState } from '../../src/components/usePrayerState';
import { categories, categoryForPeriod } from '../../src/data/categories';
import { useSettings } from '../../src/lib/settings';

export default function DirectoryScreen() {
  const c = useTheme();
  const router = useRouter();
  const { settings } = useSettings();
  const state = usePrayerState(settings);
  const nowId = state ? categoryForPeriod(state.period.primary).id : null;
  const sorted = [...categories].sort((a, b) => a.order - b.order);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: c.text }]}>Directory</Text>
        {sorted.map((cat) => (
          <Pressable
            key={cat.id}
            onPress={() => router.push(`/category/${cat.id}`)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.row,
              {
                backgroundColor: c.card,
                borderColor: cat.id === nowId ? c.gold : c.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={styles.icon}>{cat.icon ?? '📿'}</Text>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={[styles.name, { color: c.text }]}>{cat.title}</Text>
                {cat.id === nowId && (
                  <View style={[styles.badge, { backgroundColor: c.gold }]}>
                    <Text style={styles.badgeText}>Now</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.sub, { color: c.muted }]}>
                {PERIOD_SUBTITLE[cat.period]} · {azkarFor(cat.id).length} azkar
              </Text>
            </View>
            <Text style={[styles.ar, { color: c.accent, fontFamily: FONT_AR_BOLD }]}>{cat.titleAr}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 30, fontWeight: '800', marginBottom: 16, marginLeft: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
    gap: 12,
  },
  icon: { fontSize: 30 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  name: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  sub: { fontSize: 12, marginTop: 3 },
  ar: { fontSize: 18, maxWidth: 130, textAlign: 'right' },
  badge: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { color: '#1B2622', fontSize: 11, fontWeight: '800' },
});
