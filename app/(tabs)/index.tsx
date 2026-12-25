import { Link, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { azkarFor } from '../../src/components/azkarData';
import { CitySearch } from '../../src/components/CitySearch';
import { Countdown } from '../../src/components/Countdown';
import { PeriodCard } from '../../src/components/PeriodCard';
import { PrayerTimesRow } from '../../src/components/PrayerTimesRow';
import { PRAYER_LABELS, useTheme } from '../../src/components/theme';
import { ThikrCard } from '../../src/components/ThikrCard';
import { useCounters } from '../../src/components/useCounters';
import { usePrayerState } from '../../src/components/usePrayerState';
import { categoryForPeriod } from '../../src/data/categories';
import { requestLocation } from '../../src/lib/location';
import { ensureNotificationPermission } from '../../src/lib/scheduler';
import { useSettings } from '../../src/lib/settings';
import type { Coords, Thikr } from '../../src/types';

export default function NowScreen() {
  const c = useTheme();
  const router = useRouter();
  const { settings, loading, update } = useSettings();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const state = usePrayerState(settings);

  const category = state ? categoryForPeriod(state.period.primary) : categoryForPeriod('anytime');
  const azkar = useMemo(() => azkarFor(category.id), [category.id]);
  const counters = useCounters(category.id, azkar);
  const { tap, resetOne, remaining } = counters;
  const onTap = useCallback((t: Thikr) => tap(t), [tap]);
  const onReset = useCallback((t: Thikr) => resetOne(t), [resetOne]);

  // Ask first so the reschedule triggered by update() can actually schedule.
  const saveCoords = async (coords: Coords) => {
    const granted = await ensureNotificationPermission().catch(() => false);
    await update({ coords });
    // An alert, because saving the location replaces the onboarding screen.
    if (!granted) {
      Alert.alert('Notifications are off', 'Reminders will not be sent until you allow notifications.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
      ]);
    }
  };

  const enableLocation = async () => {
    setBusy(true);
    setMessage(null);
    setDenied(false);
    try {
      const result = await requestLocation();
      if (result.status === 'ok') {
        await saveCoords(result.coords);
      } else if (result.status === 'denied') {
        setDenied(true);
        setMessage(
          result.canAskAgain
            ? 'Location permission was denied. Azkar needs it to find your location or search for a city. Please try again.'
            : 'Location access is off for Azkar. Enable it in Settings to use your location or search for a city.',
        );
      } else {
        setMessage('Could not get your location. Please try again or enter your city below.');
      }
    } catch {
      setMessage('Something went wrong. Please try again or enter your city below.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.fill, styles.center, { backgroundColor: c.bg }]} edges={['top']}>
        <ActivityIndicator color={c.accent} />
      </SafeAreaView>
    );
  }

  if (!settings.coords || !state) {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]} edges={['top']}>
        {/* Android draws edge to edge, so the window doesn't shrink for the keyboard by itself. */}
        <KeyboardAvoidingView style={styles.fill} behavior="padding">
          <ScrollView
            contentContainerStyle={[styles.center, styles.grow]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            <View style={[styles.onboard, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={styles.bigEmoji}>🕌</Text>
              <Text style={[styles.h1, { color: c.text }]}>Welcome</Text>
              <Text style={[styles.body, { color: c.muted }]}>
                Azkar needs your location to calculate accurate prayer times, so that the right
                remembrances and reminders are shown after Fajr, Asr and each salah. Your location
                stays on your device.
              </Text>
              <Pressable
                onPress={enableLocation}
                disabled={busy}
                accessibilityRole="button"
                style={[styles.button, { backgroundColor: c.accent, opacity: busy ? 0.6 : 1 }]}
              >
                <Text style={[styles.buttonText, { color: c.onAccent }]}>
                  {busy ? 'Locating...' : 'Use my location'}
                </Text>
              </Pressable>
              {message && <Text accessibilityLiveRegion="polite" style={[styles.message, { color: c.danger }]}>{message}</Text>}
              {denied && (
                <Pressable
                  onPress={() => Linking.openSettings().catch(() => {})}
                  accessibilityRole="button"
                  style={[styles.button, styles.outline, { borderColor: c.accent }]}
                >
                  <Text style={[styles.buttonText, { color: c.accent }]}>Open Settings</Text>
                </Pressable>
              )}
              <CitySearch onFound={saveCoords} disabled={busy} />
              <Link href="/directory" style={[styles.link, { color: c.accent }]}>
                Browse azkar
              </Link>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  const { period } = state;
  const postCategory = categoryForPeriod('post_prayer');
  const showPost = period.postPrayer && period.primary !== 'post_prayer';

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.location, { color: c.muted }]}>
          📍 {settings.coords.label ?? 'Current location'}
        </Text>

        <PeriodCard
          hero
          category={category}
          caption="Now"
          onPress={() => router.push(`/category/${category.id}`)}
        />
        {showPost && (
          <PeriodCard
            category={postCategory}
            caption={period.lastPrayer ? `After ${PRAYER_LABELS[period.lastPrayer]}` : 'After salah'}
            onPress={() => router.push(`/category/${postCategory.id}`)}
          />
        )}

        <View style={[styles.next, { backgroundColor: c.cardAlt }]}>
          <View style={styles.shrink}>
            <Text style={[styles.nextLabel, { color: c.muted }]}>Next prayer</Text>
            <Text style={[styles.nextName, { color: c.text }]}>{PRAYER_LABELS[period.nextPrayer.name]}</Text>
          </View>
          <Countdown target={period.nextPrayer.time} />
        </View>

        <PrayerTimesRow times={state.today} next={period.nextPrayer.name} nextTime={period.nextPrayer.time} />

        <Text style={[styles.section, { color: c.text }]}>{category.title}</Text>
        {azkar.map((t) => (
          <ThikrCard key={t.id} thikr={t} remaining={remaining(t)} onTap={onTap} onReset={onReset} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { justifyContent: 'center', padding: 20 },
  grow: { flexGrow: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  onboard: { borderRadius: 24, borderWidth: 1, padding: 28, alignItems: 'center' },
  bigEmoji: { fontSize: 52, marginBottom: 8 },
  h1: { fontSize: 26, fontWeight: '700', marginBottom: 10 },
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 22 },
  button: { paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14 },
  outline: { borderWidth: 1.5, marginTop: 12 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  message: { fontSize: 13, textAlign: 'center', marginTop: 12, lineHeight: 18 },
  link: { fontSize: 15, fontWeight: '600', marginTop: 20, paddingVertical: 12, paddingHorizontal: 12 },
  location: { fontSize: 13, marginBottom: 12, marginLeft: 4 },
  next: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
  },
  shrink: { flexShrink: 1 },
  nextLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  nextName: { fontSize: 20, fontWeight: '700', marginTop: 2 },
  section: { fontSize: 20, fontWeight: '700', marginTop: 24, marginBottom: 12 },
});
