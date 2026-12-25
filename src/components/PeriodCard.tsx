import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Category } from '../types';
import { FONT_AR_BOLD, useTheme } from './theme';

interface Props {
  category: Category;
  /** Hero cards are large and filled with the accent color. */
  hero?: boolean;
  caption?: string;
  onPress: () => void;
}

export function PeriodCard({ category, hero, caption, onPress }: Props) {
  const c = useTheme();
  const bg = hero ? c.accent : c.card;
  const fg = hero ? c.onAccent : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        hero && styles.hero,
        { backgroundColor: bg, borderColor: hero ? c.gold : c.border, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={{ flex: 1 }}>
        {caption ? <Text style={[styles.caption, { color: hero ? c.onAccent : c.muted }]}>{caption}</Text> : null}
        <Text style={[styles.title, hero && styles.heroTitle, { color: fg }]}>{category.title}</Text>
        <Text style={[styles.ar, hero && styles.heroAr, { color: fg, fontFamily: FONT_AR_BOLD }]}>
          {category.titleAr}
        </Text>
      </View>
      <Text style={[styles.icon, hero && { fontSize: 44 }]}>{category.icon ?? '📿'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  hero: { padding: 22, borderWidth: 1.5 },
  caption: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  title: { fontSize: 17, fontWeight: '600' },
  heroTitle: { fontSize: 24, fontWeight: '700' },
  ar: { fontSize: 20, marginTop: 4, textAlign: 'left' },
  heroAr: { fontSize: 26, marginTop: 6 },
  icon: { fontSize: 30, marginLeft: 12 },
});
