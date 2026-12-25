import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  closePrompt,
  downloadAndInstall,
  skipVersion,
  updatesSupported,
  useUpdateUi,
} from '../lib/updater';
import { useTheme } from './theme';

/** Modal shown when a newer release is found. Mounted once in the root layout. */
export function UpdatePrompt() {
  const c = useTheme();
  const { available, prompt } = useUpdateUi();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!updatesSupported || !available) return null;
  const downloading = progress !== null && !error;

  const install = async () => {
    setError(null);
    setProgress(0);
    try {
      await downloadAndInstall(available, (p) => setProgress(p.fraction));
      setProgress(null);
      closePrompt();
    } catch (e) {
      setProgress(null);
      setError(e instanceof Error && e.message ? e.message : 'The update could not be installed.');
    }
  };

  return (
    <Modal visible={prompt} transparent animationType="fade" onRequestClose={() => {
        if (!downloading) closePrompt();
      }}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.title, { color: c.text }]}>Update available</Text>
          <Text style={{ color: c.muted, marginTop: 2 }}>Azkar {available.version}</Text>
          {available.notes.trim() !== '' && (
            <ScrollView style={styles.notes}>
              <Text style={{ color: c.text }}>{available.notes.trim()}</Text>
            </ScrollView>
          )}
          {downloading && (
            <View style={styles.progressRow}>
              <ActivityIndicator color={c.accent} />
              <Text style={{ color: c.muted, marginLeft: 10 }}>
                Downloading... {Math.round((progress ?? 0) * 100)}%
              </Text>
            </View>
          )}
          {error && <Text accessibilityLiveRegion="polite" style={{ color: c.danger, marginTop: 10 }}>{error}</Text>}
          <Pressable
            onPress={install}
            disabled={downloading}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: c.accent, opacity: downloading ? 0.6 : 1 }]}
          >
            <Text style={[styles.buttonText, { color: c.onAccent }]}>{error ? 'Try again' : 'Update'}</Text>
          </Pressable>
          <View style={styles.row}>
            <Pressable
              onPress={closePrompt}
              disabled={downloading}
              accessibilityRole="button"
              style={[styles.half, { backgroundColor: c.cardAlt, opacity: downloading ? 0.6 : 1 }]}
            >
              <Text style={[styles.buttonText, { color: c.accent }]}>Later</Text>
            </Pressable>
            <Pressable
              onPress={() => skipVersion(available.version)}
              disabled={downloading}
              accessibilityRole="button"
              style={[styles.half, { backgroundColor: c.cardAlt, opacity: downloading ? 0.6 : 1 }]}
            >
              <Text style={[styles.buttonText, { color: c.accent }]}>Skip this version</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  sheet: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 18 },
  title: { fontSize: 20, fontWeight: '800' },
  notes: { maxHeight: 220, marginTop: 12 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  button: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 14 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  half: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
});
