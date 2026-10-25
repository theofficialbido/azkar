import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { formatCountdown, useTheme } from './theme';

/** Live countdown to `target`; owns its 1s interval so the parent screen doesn't re-render. */
export function Countdown({ target }: { target: Date }) {
  const c = useTheme();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);

  return (
    <Text style={[styles.text, { color: c.accent }]} accessibilityRole="timer">
      {formatCountdown(target.getTime() - now)}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
