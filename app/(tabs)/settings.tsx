import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CitySearch } from '../../src/components/CitySearch';
import { PrayerTimesRow } from '../../src/components/PrayerTimesRow';
import { formatTime, useTheme } from '../../src/components/theme';
import { usePrayerState } from '../../src/components/usePrayerState';
import { requestLocation } from '../../src/lib/location';
import { CALC_METHODS } from '../../src/lib/prayerTimes';
import {
  ensureNotificationPermission,
  rescheduleAll,
  scheduleTestDhikr,
  scheduleTestNotification,
} from '../../src/lib/scheduler';
import { MAX_OFFSET, useSettings } from '../../src/lib/settings';
import {
  checkForUpdate,
  currentVersion,
  getLastChecked,
  openPrompt,
  updatesSupported,
  useUpdateUi,
} from '../../src/lib/updater';
import type { Coords, Madhab, NotificationKind, Settings } from '../../src/types';

const KINDS: { kind: NotificationKind; label: string; hint: string }[] = [
  { kind: 'morning', label: 'Morning azkar', hint: 'after Fajr' },
  { kind: 'evening', label: 'Evening azkar', hint: 'after Asr' },
  { kind: 'post_prayer', label: 'After salah', hint: 'after each prayer' },
  { kind: 'sleep', label: 'Before sleep', hint: '' },
];

const SLEEP_PRESETS: (string | null)[] = [null, '21:00', '22:00', '23:00'];

// Clock times follow the phone's 12/24-hour format, like the prayer times.
const sleepLabel = (value: string | null) =>
  value === null ? 'Isha + 2h' : formatTime(new Date(2000, 0, 1, Number(value.slice(0, 2))));

export default function SettingsScreen() {
  const c = useTheme();
  const { settings, loading, update } = useSettings();
  const state = usePrayerState(settings);
  const [status, setStatus] = useState<string | null>(null);
  const [locStatus, setLocStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locDenied, setLocDenied] = useState(false);
  const [notifOff, setNotifOff] = useState(false);
  const [exactOff, setExactOff] = useState(false);
  const [checking, setChecking] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<number | null>(null);
  const { available } = useUpdateUi();

  // Re-check permissions when the tab regains focus, and when the app resumes on it (back from
  // system Settings, which doesn't change navigation focus).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = () => {
        Notifications.getPermissionsAsync()
          .then((p) => {
            if (active) setNotifOff(!p.granted);
          })
          .catch(() => {});
        // Android 12+ may deliver reminders late without exact alarms; Android 14+ denies them by default.
        if (Platform.OS === 'android') {
          Notifications.getExactAlarmPermissionsAsync()
            .then((p) => {
              if (active) setExactOff(!p.granted);
            })
            .catch(() => {});
        }
        getLastChecked()
          .then((t) => {
            if (active) setLastChecked(t);
          })
          .catch(() => {});
      };
      refresh();
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') refresh();
      });
      return () => {
        active = false;
        sub.remove();
      };
    }, []),
  );

  const saveFailed = () => setStatus('Could not save settings. Please try again.');

  // Persist a change; update() re-plans notifications with the new values.
  const change = (patch: Partial<Settings>) => {
    if (loading) return;
    update(patch).catch(saveFailed);
  };

  // Functional form so the patch derives from the latest settings, not a stale render.
  const setPref = (kind: NotificationKind, patch: Partial<Settings['notifications'][NotificationKind]>) => {
    if (loading) return;
    update((prev) => ({
      notifications: {
        ...prev.notifications,
        [kind]: { ...prev.notifications[kind], ...patch },
      },
    })).catch(saveFailed);
  };

  // Ask first so the reschedule triggered by update() can actually schedule.
  const saveCoords = async (coords: Coords) => {
    const granted = await ensureNotificationPermission().catch(() => false);
    setNotifOff(!granted);
    await update({ coords });
  };

  const updateLocation = async () => {
    setBusy(true);
    setLocDenied(false);
    setLocStatus('Locating...');
    try {
      const result = await requestLocation();
      if (result.status === 'ok') {
        await saveCoords(result.coords);
        setLocStatus('Location updated');
      } else if (result.status === 'denied') {
        setLocDenied(true);
        setLocStatus(
          result.canAskAgain
            ? 'Location permission was denied. Azkar needs it to find your location or search for a city. Please try again.'
            : 'Location access is off for Azkar. Enable it in Settings to use your location or search for a city.',
        );
      } else {
        setLocStatus('Could not get your location. Please try again or set your city below.');
      }
    } catch {
      setLocStatus('Could not update location. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const setCity = async (coords: Coords) => {
    await saveCoords(coords);
    setLocDenied(false);
    setLocStatus('Location updated');
  };

  const sendTest = async () => {
    try {
      const ok = await ensureNotificationPermission();
      if (!ok) return setStatus('Notifications are not allowed. Enable them in Settings.');
      await scheduleTestNotification('morning', 10);
      setStatus('Test notification scheduled in 10 seconds. Lock the screen or leave the app.');
    } catch {
      setStatus('Could not schedule the test notification.');
    }
  };

  const previewDhikr = async () => {
    try {
      const ok = await ensureNotificationPermission();
      if (!ok) return setStatus('Notifications are not allowed. Enable them in Settings.');
      await scheduleTestDhikr(5);
      setStatus('Dhikr reminder scheduled in 5 seconds. Lock the screen or leave the app.');
    } catch {
      setStatus('Could not schedule the dhikr preview.');
    }
  };

  const allowExactAlarms = async () => {
    try {
      const p = await Notifications.requestExactAlarmPermissionsAsync();
      setExactOff(!p.granted);
      if (p.granted) {
        // Reminders already scheduled as inexact alarms only become exact once re-registered.
        await rescheduleAll();
        setStatus('Reminders will now arrive on time.');
      }
    } catch {
      setStatus('Could not open the alarm settings.');
    }
  };

  const checkNow = async () => {
    setChecking(true);
    setUpdateStatus(null);
    try {
      const r = await checkForUpdate(true);
      if (r.status === 'available') setUpdateStatus(`Version ${r.release.version} is available`);
      else if (r.status === 'error') setUpdateStatus(r.message);
      else setUpdateStatus("You're up to date");
      setLastChecked(await getLastChecked());
    } finally {
      setChecking(false);
    }
  };

  const card = [styles.card, { backgroundColor: c.card, borderColor: c.border }];

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
      >
        <Text style={[styles.title, { color: c.text }]}>Settings</Text>

        {notifOff && (
          <View style={[styles.banner, { backgroundColor: c.cardAlt, borderColor: c.danger }]}>
            <Text style={[styles.rowText, { color: c.text }]}>Notifications are off for Azkar</Text>
            <Pressable
              onPress={() => Linking.openSettings().catch(() => {})}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: c.accent }]}
            >
              <Text style={[styles.buttonText, { color: c.onAccent }]}>Open Settings</Text>
            </Pressable>
          </View>
        )}

        <Text style={[styles.header, { color: c.muted }]}>LOCATION</Text>
        <View style={card}>
          <Text style={[styles.rowText, { color: c.text }]}>
            {settings.coords ? settings.coords.label ?? 'Location set' : 'No location set'}
          </Text>
          <Pressable
            onPress={updateLocation}
            disabled={busy}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: c.accent, opacity: busy ? 0.6 : 1 }]}
          >
            <Text style={[styles.buttonText, { color: c.onAccent }]}>
              {busy ? 'Locating...' : 'Update location'}
            </Text>
          </Pressable>
          {locDenied && (
            <Pressable
              onPress={() => Linking.openSettings().catch(() => {})}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: c.cardAlt }]}
            >
              <Text style={[styles.buttonText, { color: c.accent }]}>Open Settings</Text>
            </Pressable>
          )}
          <CitySearch onFound={setCity} disabled={busy || loading} />
          {locStatus && <Text accessibilityLiveRegion="polite" style={[styles.status, { color: c.muted }]}>{locStatus}</Text>}
        </View>

        <Text style={[styles.header, { color: c.muted }]}>CALCULATION METHOD</Text>
        <View style={card}>
          {CALC_METHODS.map((m) => (
            <Pressable
              key={m.value}
              onPress={() => change({ calcMethod: m.value })}
              accessibilityRole="button"
              accessibilityState={{ selected: settings.calcMethod === m.value }}
              style={styles.option}
            >
              <Text style={[styles.rowText, { color: c.text }]}>{m.label}</Text>
              {settings.calcMethod === m.value && <Text style={{ color: c.accent, fontSize: 18 }}>✓</Text>}
            </Pressable>
          ))}
        </View>

        <Text style={[styles.header, { color: c.muted }]}>ASR (MADHAB)</Text>
        <View style={[styles.segment, { backgroundColor: c.cardAlt }]}>
          {([['shafi', "Shafi'i"], ['hanafi', 'Hanafi']] as [Madhab, string][]).map(([value, label]) => {
            const active = settings.madhab === value;
            return (
              <Pressable
                key={value}
                onPress={() => change({ madhab: value })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.segItem, active && { backgroundColor: c.accent }]}
              >
                <Text style={{ color: active ? c.onAccent : c.text, fontWeight: '600' }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.header, { color: c.muted }]}>NOTIFICATIONS</Text>
        {exactOff && !notifOff && (
          <View style={card}>
            <Text style={[styles.rowText, { color: c.text, fontWeight: '600' }]}>On-time reminders</Text>
            <Text style={{ color: c.muted, marginTop: 4 }}>
              Without exact alarms, Android may deliver reminders several minutes late.
            </Text>
            <Pressable
              onPress={allowExactAlarms}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: c.accent }]}
            >
              <Text style={[styles.buttonText, { color: c.onAccent }]}>Allow exact alarms</Text>
            </Pressable>
          </View>
        )}
        {KINDS.map(({ kind, label, hint }) => {
          const pref = settings.notifications[kind];
          return (
            <View key={kind} style={card}>
              <View style={styles.between}>
                <Text style={[styles.rowText, { color: c.text, fontWeight: '600' }]}>{label}</Text>
                <Switch
                  value={pref.enabled}
                  onValueChange={(enabled) => setPref(kind, { enabled })}
                  accessibilityLabel={`${label} notification`}
                  trackColor={{ true: c.accent }}
                />
              </View>
              {pref.enabled && kind !== 'sleep' && (
                <View style={[styles.between, { marginTop: 10 }]}>
                  <Text style={{ color: c.muted }}>
                    {pref.offsetMinutes} min {hint}
                  </Text>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() => setPref(kind, { offsetMinutes: Math.max(0, pref.offsetMinutes - 5) })}
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease ${label} reminder offset`}
                      style={[styles.step, { backgroundColor: c.cardAlt }]}
                    >
                      <Text style={[styles.stepText, { color: c.text }]}>−</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setPref(kind, { offsetMinutes: Math.min(MAX_OFFSET, pref.offsetMinutes + 5) })}
                      accessibilityRole="button"
                      accessibilityLabel={`Increase ${label} reminder offset`}
                      style={[styles.step, { backgroundColor: c.cardAlt }]}
                    >
                      <Text style={[styles.stepText, { color: c.text }]}>+</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              {pref.enabled && kind === 'sleep' && (
                <View style={styles.chips}>
                  {SLEEP_PRESETS.map((value) => {
                    const active = settings.sleepTime === value;
                    return (
                      <Pressable
                        key={value ?? 'auto'}
                        onPress={() => change({ sleepTime: value })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.chip, { backgroundColor: active ? c.accent : c.cardAlt }]}
                      >
                        <Text style={{ color: active ? c.onAccent : c.text, fontSize: 13, fontWeight: '600' }}>
                          {sleepLabel(value)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}

        <View style={card}>
          <View style={styles.between}>
            <View style={styles.flex}>
              <Text style={[styles.rowText, { color: c.text, fontWeight: '600' }]}>Random dhikr reminders</Text>
              <Text style={{ color: c.muted, marginTop: 2 }}>3–5 times a day, 9am–9pm</Text>
            </View>
            <Switch
              value={settings.randomDhikr}
              onValueChange={(randomDhikr) => change({ randomDhikr })}
              accessibilityLabel="Random dhikr reminders"
              trackColor={{ true: c.accent }}
            />
          </View>
          {settings.randomDhikr && (
            <Pressable
              onPress={previewDhikr}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: c.cardAlt }]}
            >
              <Text style={[styles.buttonText, { color: c.accent }]}>Preview (5s)</Text>
            </Pressable>
          )}
        </View>

        <Pressable onPress={sendTest} accessibilityRole="button" style={[styles.button, styles.testButton, { borderColor: c.accent }]}>
          <Text style={[styles.buttonText, { color: c.accent }]}>Send test notification (10s)</Text>
        </Pressable>
        {status && <Text accessibilityLiveRegion="polite" style={[styles.status, { color: c.muted }]}>{status}</Text>}

        {updatesSupported && (
          <>
            <Text style={[styles.header, { color: c.muted }]}>UPDATES</Text>
            <View style={card}>
              <View style={styles.between}>
                <Text style={[styles.rowText, { color: c.text }]}>Current version</Text>
                <Text style={{ color: c.muted }}>{currentVersion}</Text>
              </View>
              <View style={[styles.between, { marginTop: 12 }]}>
                <Text style={[styles.rowText, styles.flex, { color: c.text }]}>Check for updates automatically</Text>
                <Switch
                  value={settings.autoCheckUpdates}
                  onValueChange={(autoCheckUpdates) => change({ autoCheckUpdates })}
                  accessibilityLabel="Check for updates automatically"
                  trackColor={{ true: c.accent }}
                />
              </View>
              <Pressable
                onPress={checkNow}
                disabled={checking}
                accessibilityRole="button"
                style={[styles.button, { backgroundColor: c.accent, opacity: checking ? 0.6 : 1 }]}
              >
                <Text style={[styles.buttonText, { color: c.onAccent }]}>{checking ? 'Checking...' : 'Check now'}</Text>
              </Pressable>
              {updateStatus && <Text accessibilityLiveRegion="polite" style={[styles.status, { color: c.text }]}>{updateStatus}</Text>}
              {available && (
                <Pressable
                  onPress={openPrompt}
                  accessibilityRole="button"
                  style={[styles.button, { backgroundColor: c.cardAlt }]}
                >
                  <Text style={[styles.buttonText, { color: c.accent }]}>Update to {available.version}</Text>
                </Pressable>
              )}
              <Text style={[styles.status, { color: c.muted }]}>
                {lastChecked ? `Last checked ${new Date(lastChecked).toLocaleString()}` : 'Never checked'}
              </Text>
            </View>
          </>
        )}

        {state && (
          <>
            <Text style={[styles.header, { color: c.muted }]}>{"TODAY'S PRAYER TIMES"}</Text>
            <PrayerTimesRow
              times={state.today}
              next={state.period.nextPrayer.name}
              nextTime={state.period.nextPrayer.time}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, marginRight: 12 },
  scroll: { padding: 16, paddingBottom: 48 },
  title: { fontSize: 30, fontWeight: '800', marginBottom: 8, marginLeft: 4 },
  header: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 22, marginBottom: 8, marginLeft: 6 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 10 },
  banner: { borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 6 },
  rowText: { fontSize: 15 },
  option: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, minHeight: 44 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  button: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  testButton: { borderWidth: 1.5, marginTop: 18 },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 4 },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingVertical: 10, borderRadius: 9 },
  stepper: { flexDirection: 'row', gap: 10 },
  step: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, minHeight: 44, justifyContent: 'center' },
  status: { fontSize: 13, textAlign: 'center', marginTop: 10 },
});
