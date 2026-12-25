import * as Haptics from 'expo-haptics';
import { memo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Thikr } from '../types';
import { FONT_AR, useTheme } from './theme';

interface Props {
  thikr: Thikr;
  remaining: number;
  onTap: (t: Thikr) => void;
  onReset: (t: Thikr) => void;
}

export const ThikrCard = memo(function ThikrCard({ thikr, remaining, onTap, onReset }: Props) {
  const c = useTheme();
  const [showVirtue, setShowVirtue] = useState(false);
  const done = remaining === 0;

  const handleTap = () => {
    if (done) return;
    if (remaining === 1) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onTap(thikr);
  };

  const handleReset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    // Ask only when a repeated count would be lost; a single one is just tapped again.
    if (thikr.count === 1 || remaining === thikr.count) return onReset(thikr);
    Alert.alert('Reset this counter?', `This clears ${thikr.count - remaining} of ${thikr.count}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => onReset(thikr) },
    ]);
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: c.border },
        done && { opacity: 0.7, borderColor: c.gold },
      ]}
    >
      <Text style={[styles.arabic, { color: c.text, fontFamily: FONT_AR }]}>{thikr.arabic}</Text>
      <Text style={[styles.translit, { color: c.muted }]}>{thikr.transliteration}</Text>
      <Text style={[styles.source, { color: c.goldText }]}>{thikr.source}</Text>
      {thikr.virtue ? (
        <Pressable
          onPress={() => setShowVirtue((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showVirtue }}
          hitSlop={14}
        >
          <Text style={[styles.virtue, { color: c.muted }]} numberOfLines={showVirtue ? undefined : 1}>
            {showVirtue ? '' : 'Virtue: '}
            {thikr.virtue}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.counterRow}>
        <Pressable
          onPress={handleTap}
          onLongPress={handleReset}
          accessibilityRole="button"
          accessibilityLabel={done ? 'Completed' : `${remaining} remaining`}
          accessibilityHint="Double tap to count. Long press to reset."
          accessibilityActions={[{ name: 'activate' }, { name: 'longpress', label: 'Reset' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'activate') handleTap();
            else if (e.nativeEvent.actionName === 'longpress') handleReset();
          }}
          style={({ pressed }) => [
            styles.counter,
            { backgroundColor: done ? c.gold : c.accent, transform: [{ scale: pressed ? 0.94 : 1 }] },
          ]}
        >
          {/* White on the light gold is too faint, so the tick uses dark ink, like the "Now" badge. */}
          <Text maxFontSizeMultiplier={1.3} style={[styles.counterText, { color: done ? '#1B2622' : c.onAccent }]}>{done ? '✓' : remaining}</Text>
        </Pressable>
        <Text style={[styles.hint, { color: c.muted }]}>
          {done
            ? 'Done - long-press to reset'
            : thikr.count > 1
              ? `${thikr.count}x - long-press to reset`
              : 'Tap when done'}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 18, marginBottom: 14 },
  arabic: { fontSize: 25, lineHeight: 50, textAlign: 'right', writingDirection: 'rtl' },
  translit: { fontSize: 14, fontStyle: 'italic', marginTop: 10, lineHeight: 20 },
  source: { fontSize: 12, marginTop: 8, fontWeight: '600' },
  virtue: { fontSize: 12, marginTop: 6, lineHeight: 17 },
  counterRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 12 },
  counter: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  counterText: { fontSize: 24, fontWeight: '700' },
  hint: { fontSize: 12, flex: 1 },
});
