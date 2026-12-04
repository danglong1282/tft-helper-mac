import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Channel, Comp, GameData, Inferred, Locale } from '../types';
import { normalize } from './normalize';
import { buildFromDDragon, DD, ddUrls } from './ddragon';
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
export const DATA_KEY = 'gamedata-v2';
const MAX_AGE = 6 * 60 * 60 * 1000; // 6 tiếng thì tải lại

export function cdragonUrl(s: Settings) {
  return `https://raw.communitydragon.org/${s.channel}/cdragon/tft/${s.locale}.json`;
}

function cacheMatches(d: GameData | null, s: Settings): d is GameData {
  return !!d && !!d.source && d.locale === s.locale;
}

export const INFERRED_KEY = 'inferred-v1';

/** Tải dữ liệu: Data Dragon (chính) + Community Dragon (bổ sung). */
export async function fetchGameData(s: Settings): Promise<GameData> {
  const inferred = readLS<Inferred | null>(INFERRED_KEY, null);
  const cdPromise = fetchJson(cdragonUrl(s)).catch((e) => {
    console.warn('Không tải được Community Dragon, bỏ qua phần bổ sung', e);
    return null;
  });
  try {
    const versions = (await fetchJson(`${DD}/api/versions.json`)) as string[];
    const version = versions[0];
    const u = ddUrls(version, s.locale);
    const [champions, traits, items, augments] = await Promise.all([
      fetchJson(u.champions),
      fetchJson(u.traits),
      fetchJson(u.items),
      fetchJson(u.augments),
    ]);
    const cd = await cdPromise;
    return buildFromDDragon({ version, champions, traits, items, augments }, cd, inferred, s.locale);
  } catch (e) {
    console.warn('Data Dragon lỗi, dùng Community Dragon', e);
    const cd = await cdPromise;
    if (!cd) throw e;
    return normalize(cd, { locale: s.locale, channel: s.channel, mutator: s.mutator ?? undefined });
  }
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
      const d = await fetchGameData(s);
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
  }, [load, settings.locale]);

  // cửa sổ khác tải xong thì cập nhật theo
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key === DATA_KEY) setData(readLS<GameData | null>(DATA_KEY, null));
    };
    const onLocal = (e: Event) => {
      if ((e as CustomEvent).detail === DATA_KEY) setData(readLS<GameData | null>(DATA_KEY, null));
    };
    window.addEventListener('storage', on);
    window.addEventListener('ls-change', onLocal);
    return () => {
      window.removeEventListener('storage', on);
      window.removeEventListener('ls-change', onLocal);
    };
  }, []);

  return { data, loading, error, reload: () => load(true) };
}

/* ---------- Đội hình ---------- */
export const useComps = () => useLS<Comp[]>('comps', []);
export const usePinned = () => useLS<string | null>('pinned-comp', null);

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
