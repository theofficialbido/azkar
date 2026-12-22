import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { AppState } from 'react-native';
import { localDateKey, progressSlot } from '../lib/progressSlot';
import { useSettings } from '../lib/settings';
import type { Thikr } from '../types';

const storageKey = (slot: string, categoryId: string) => `azkar.progress.${slot}.${categoryId}`;

type Counts = Record<string, number>;
const EMPTY: Counts = {};

// Module-level store so every screen using the hook shares the same counts.
type Update = (prev: Counts) => Counts;

interface Entry {
  data: Counts;
  loaded: boolean;
  pending: Update[]; // changes made before the storage read resolved
}
const cache = new Map<string, Entry>();
const subscribers = new Set<(key: string) => void>();

function emit(key: string) {
  subscribers.forEach((fn) => fn(key));
}

function entryFor(key: string): Entry {
  let e = cache.get(key);
  if (!e) {
    e = { data: EMPTY, loaded: false, pending: [] };
    cache.set(key, e);
    AsyncStorage.getItem(key)
      .then((raw) => (raw ? (JSON.parse(raw) as Counts) : {}))
      .catch(() => ({} as Counts))
      .then((stored) => {
        const entry = cache.get(key)!;
        // Replay taps/resets made while the read was in flight on top of the stored counts.
        entry.data = entry.pending.reduce((acc, fn) => fn(acc), stored);
        entry.loaded = true;
        if (entry.pending.length) AsyncStorage.setItem(key, JSON.stringify(entry.data)).catch(() => {});
        entry.pending = [];
        emit(key);
      });
  }
  return e;
}

function write(key: string, fn: Update) {
  const e = entryFor(key);
  e.data = fn(e.data);
  if (e.loaded) AsyncStorage.setItem(key, JSON.stringify(e.data)).catch(() => {});
  else e.pending.push(fn);
  emit(key);
}

/**
 * Per-category counter progress, persisted per local day so it resets daily ("After Salah": per prayer).
 * Stored value: map of thikrId -> number of taps done.
 */
export function useCounters(categoryId: string, azkar: Thikr[]) {
  const { settings } = useSettings();
  const [slot, setSlot] = useState(() => localDateKey());
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const key = storageKey(slot, categoryId);

  // Roll over to the new day (or prayer) when the app returns to the foreground, or while it stays open.
  // Done cards ignore taps, so a tap alone would never move them off yesterday's key.
  useEffect(() => {
    const roll = () => setSlot(progressSlot(categoryId, settings));
    roll();
    const id = setInterval(roll, 30000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') roll();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [categoryId, settings]);

  useEffect(() => {
    const fn = (changed: string) => {
      if (changed === key) rerender();
    };
    subscribers.add(fn);
    entryFor(key);
    return () => {
      subscribers.delete(fn);
    };
  }, [key]);

  const done = cache.get(key)?.data ?? EMPTY;

  // Recompute at tap time so a tap never lands on the previous day's or prayer's key.
  const currentKey = useCallback(() => {
    const next = progressSlot(categoryId, settings);
    setSlot(next);
    return storageKey(next, categoryId);
  }, [categoryId, settings]);

  const remaining = useCallback((t: Thikr) => Math.max(0, t.count - (done[t.id] ?? 0)), [done]);

  const tap = useCallback(
    (t: Thikr) => {
      write(currentKey(), (cur) => {
        const n = cur[t.id] ?? 0;
        return n >= t.count ? cur : { ...cur, [t.id]: n + 1 };
      });
    },
    [currentKey],
  );

  /** Reset a single thikr. */
  const resetOne = useCallback(
    (t: Thikr) => {
      write(currentKey(), (cur) => {
        const next = { ...cur };
        delete next[t.id];
        return next;
      });
    },
    [currentKey],
  );

  /** Reset every counter in the category. */
  const reset = useCallback(() => write(currentKey(), () => ({})), [currentKey]);

  const completedCount = useMemo(
    () => azkar.filter((t) => (done[t.id] ?? 0) >= t.count).length,
    [azkar, done],
  );

  return { remaining, tap, reset, resetOne, completedCount };
}
