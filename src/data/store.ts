import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Channel, Comp, GameData, Locale } from '../types';
import { normalize } from './normalize';
import { fetchJson } from '../platform';

/* ---------- localStorage an toàn ---------- */
export function readLS<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
export function writeLS(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Không lưu được', key, e);
  }
  window.dispatchEvent(new CustomEvent('ls-change', { detail: key }));
}

/** Giá trị localStorage đồng bộ giữa các component và giữa cửa sổ chính với cửa sổ mini. */
export function useLS<T>(key: string, fallback: T): [T, (v: T | ((p: T) => T)) => void] {
  const subscribe = useCallback(
    (cb: () => void) => {
      const onStorage = (e: StorageEvent) => e.key === key && cb();
      const onLocal = (e: Event) => (e as CustomEvent).detail === key && cb();
      window.addEventListener('storage', onStorage);
      window.addEventListener('ls-change', onLocal);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('ls-change', onLocal);
      };
    },
    [key],
  );
  const getSnap = useCallback(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }, [key]);
  const rawVal = useSyncExternalStore(subscribe, getSnap);
  let value = fallback;
  if (rawVal != null) {
    try {
      value = JSON.parse(rawVal) as T;
    } catch {
      /* giữ fallback */
    }
  }
  const set = useCallback(
    (v: T | ((p: T) => T)) => {
      const prev = readLS<T>(key, fallback);
      writeLS(key, typeof v === 'function' ? (v as (p: T) => T)(prev) : v);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set];
}

/* ---------- Cài đặt ---------- */
export interface Settings {
  locale: Locale;
  channel: Channel;
  mutator: string | null; // null = set mới nhất
}
export const DEFAULT_SETTINGS: Settings = { locale: 'vi_vn', channel: 'latest', mutator: null };
export const useSettings = () => useLS<Settings>('settings', DEFAULT_SETTINGS);

/* ---------- Dữ liệu game ---------- */
const DATA_KEY = 'gamedata-v1';
const MAX_AGE = 6 * 60 * 60 * 1000; // 6 tiếng thì tải lại

export function cdragonUrl(s: Settings) {
  return `https://raw.communitydragon.org/${s.channel}/cdragon/tft/${s.locale}.json`;
}

function cacheMatches(d: GameData | null, s: Settings): d is GameData {
  return !!d && d.locale === s.locale && d.channel === s.channel && (s.mutator == null || d.set.mutator === s.mutator);
}

export function useGameData() {
  const [settings] = useSettings();
  const [data, setData] = useState<GameData | null>(() => {
    const c = readLS<GameData | null>(DATA_KEY, null);
    return cacheMatches(c, readLS('settings', DEFAULT_SETTINGS)) ? c : null;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (force = false) => {
    const s = readLS('settings', DEFAULT_SETTINGS);
    const cached = readLS<GameData | null>(DATA_KEY, null);
    if (!force && cacheMatches(cached, s)) {
      setData(cached);
      if (Date.now() - cached.fetchedAt < MAX_AGE) return;
    }
    setLoading(true);
    setError(null);
    try {
      const raw = await fetchJson(cdragonUrl(s));
      const d = normalize(raw, { locale: s.locale, channel: s.channel, mutator: s.mutator ?? undefined });
      writeLS(DATA_KEY, d);
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load, settings.locale, settings.channel, settings.mutator]);

  // cửa sổ khác tải xong thì cập nhật theo
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key === DATA_KEY) setData(readLS<GameData | null>(DATA_KEY, null));
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  return { data, loading, error, reload: () => load(true) };
}

/* ---------- Đội hình ---------- */
export const useComps = () => useLS<Comp[]>('comps', []);
export const usePinned = () => useLS<string | null>('pinned-comp', null);

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
