import { createContext, useContext, useMemo } from 'react';
import type { Augment, Champion, CompUnit, GameData, Item, Trait } from '../types';

export interface Lookup {
  data: GameData;
  champ: Map<string, Champion>;
  trait: Map<string, Trait>;
  item: Map<string, Item>;
  augment: Map<string, Augment>;
  recipe: Map<string, Item>; // "a|b" (đã sắp xếp) -> đồ ghép
}

const Ctx = createContext<Lookup | null>(null);

export function buildLookup(data: GameData): Lookup {
  const recipe = new Map<string, Item>();
  for (const it of data.items) if (it.from) recipe.set([...it.from].sort().join('|'), it);
  return {
    data,
    champ: new Map(data.champions.map((c) => [c.id, c])),
    trait: new Map(data.traits.map((t) => [t.id, t])),
    item: new Map(data.items.map((i) => [i.id, i])),
    augment: new Map(data.augments.map((a) => [a.id, a])),
    recipe,
  };
}

export function DataProvider({ data, children }: { data: GameData; children: React.ReactNode }) {
  const v = useMemo(() => buildLookup(data), [data]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useLookup(): Lookup {
  const v = useContext(Ctx);
  if (!v) throw new Error('Thiếu DataProvider');
  return v;
}

export interface ActiveTrait {
  trait: Trait;
  count: number;
  style: number; // 0 = chưa kích hoạt
  next: number | null;
}

/** Đếm tộc hệ của đội hình (mỗi tướng chỉ tính một lần). */
export function computeTraits(units: CompUnit[], lk: Lookup): ActiveTrait[] {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const u of units) {
    if (seen.has(u.id)) continue;
    seen.add(u.id);
    const c = lk.champ.get(u.id);
    if (!c) continue;
    for (const t of c.traits) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const out: ActiveTrait[] = [];
  for (const [id, count] of counts) {
    const trait = lk.trait.get(id);
    if (!trait) continue;
    const bps = [...trait.breakpoints].sort((a, b) => a.min - b.min);
    let style = 0;
    let next: number | null = bps[0]?.min ?? null;
    for (const bp of bps) {
      if (count >= bp.min) {
        style = bp.style;
        next = null;
      } else {
        next = bp.min;
        break;
      }
    }
    out.push({ trait, count, style, next });
  }
  return out.sort((a, b) => b.style - a.style || b.count - a.count || a.trait.name.localeCompare(b.trait.name));
}
