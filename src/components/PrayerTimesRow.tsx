import { StyleSheet, Text, View } from 'react-native';
import type { PrayerName, PrayerTimesDay } from '../types';
import { formatTime, PRAYER_LABELS, useTheme } from './theme';

const ORDER: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

interface Props {
  times: PrayerTimesDay;
  next?: PrayerName | null;
}

/** Compact row of the five daily prayer times, highlighting the next one. */
export function PrayerTimesRow({ times, next }: Props) {
  const c = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
      {ORDER.map((name) => {
        const active = name === next;
        return (
          <View
            key={name}
            accessible
            accessibilityLabel={`${PRAYER_LABELS[name]} ${formatTime(times[name])}${active ? ', next prayer' : ''}`}
            style={[styles.cell, active && { backgroundColor: c.accent }]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.name, { color: active ? c.onAccent : c.muted }]}
            >
              {PRAYER_LABELS[name]}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.time, { color: active ? c.onAccent : c.text }]}
            >
              {formatTime(times[name])}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 6 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 13 },
  name: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
  time: { fontSize: 12, fontWeight: '700' },
});
