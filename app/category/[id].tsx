import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { azkarFor } from '../../src/components/azkarData';
import { FONT_AR_BOLD, useTheme } from '../../src/components/theme';
import { ThikrCard } from '../../src/components/ThikrCard';
import { useCounters } from '../../src/components/useCounters';
import { getCategory } from '../../src/data/categories';
import type { Thikr } from '../../src/types';

export default function CategoryScreen() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const categoryId = String(id);
  const category = getCategory(categoryId);
  const azkar = useMemo(() => azkarFor(categoryId), [categoryId]);
  const counters = useCounters(categoryId, azkar);
  const { tap, resetOne, reset, remaining } = counters;
  const onTap = useCallback((t: Thikr) => tap(t), [tap]);
  const onReset = useCallback((t: Thikr) => resetOne(t), [resetOne]);

  const confirmReset = () =>
    Alert.alert('Reset progress?', categoryId === 'post_prayer' ? 'This clears all counters in this category.' : 'This clears all counters in this category for today.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: reset },
    ]);

  if (!category) {
    return (
      <View style={[styles.fill, styles.empty, { backgroundColor: c.bg }]}>
        <Stack.Screen options={{ title: 'Azkar' }} />
        <Text style={[styles.emptyTitle, { color: c.text }]}>Category not found</Text>
        <Link href="/directory" style={[styles.link, { color: c.accent }]}>
          Browse azkar
        </Link>
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <Stack.Screen
        options={{
          title: category.title,
          headerRight: () => (
            <Pressable onPress={confirmReset} hitSlop={10} accessibilityRole="button" accessibilityLabel="Reset all counters">
              <Text style={{ color: c.accent, fontSize: 15, fontWeight: '600' }}>Reset</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={azkar}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.ar, { color: c.accent, fontFamily: FONT_AR_BOLD }]}>{category.titleAr}</Text>
            <Text style={[styles.progress, { color: c.muted }]}>
              {counters.completedCount} / {azkar.length} completed
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ThikrCard thikr={item} remaining={remaining(item)} onTap={onTap} onReset={onReset} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { fontSize: 20, fontWeight: '700' },
  link: { fontSize: 16, fontWeight: '600', marginTop: 16, padding: 8 },
  list: { padding: 16, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 16 },
  ar: { fontSize: 30 },
  progress: { fontSize: 14, marginTop: 4, fontWeight: '600' },
});
