import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { geocodeCity, LocationPermissionNeededError } from '../lib/location';
import type { Coords } from '../types';
import { useTheme } from './theme';

interface Props {
  /** Called with the geocoded coordinates; may reject (shown as an error). */
  onFound: (coords: Coords) => Promise<void>;
  disabled?: boolean;
}

/** Manual city fallback for when a position fix is unavailable. */
export function CitySearch({ onFound, disabled }: Props) {
  const c = useTheme();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const submit = async () => {
    const q = query.trim();
    if (!q || busy) return;
    setBusy(true);
    setNote(null);
    let coords: Coords | null;
    try {
      coords = await geocodeCity(q);
    } catch (e) {
      setNote(
        e instanceof LocationPermissionNeededError
          ? 'Android only allows city search with location permission (approximate is enough). Allow it in your phone settings, then try again.'
          : 'Could not look up that city. Check your connection and try again.',
      );
      setBusy(false);
      return;
    }
    try {
      if (!coords) setNote('City not found');
      else {
        await onFound(coords);
        setQuery('');
      }
    } catch {
      setNote('Could not set city. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const off = busy || disabled || !query.trim();

  return (
    <View style={styles.wrap}>
      <TextInput
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          if (note) setNote(null);
        }}
        placeholder="City (e.g. London)"
        placeholderTextColor={c.muted}
        accessibilityLabel="City name"
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={submit}
        style={[styles.input, { color: c.text, backgroundColor: c.cardAlt, borderColor: c.border }]}
      />
      <Pressable
        onPress={submit}
        disabled={off}
        accessibilityRole="button"
        style={[styles.button, { borderColor: c.accent, opacity: off ? 0.5 : 1 }]}
      >
        <Text style={[styles.buttonText, { color: c.accent }]}>{busy ? 'Searching...' : 'Set city'}</Text>
      </Pressable>
      {note && <Text accessibilityLiveRegion="polite" style={[styles.note, { color: c.danger }]}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', marginTop: 12 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  button: { borderWidth: 1.5, borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  note: { fontSize: 13, marginTop: 8, textAlign: 'center' },
});
