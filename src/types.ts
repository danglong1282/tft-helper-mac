export type Locale = 'vi_vn' | 'en_us';
export type Channel = 'latest' | 'pbe';

export interface Champion {
  id: string;
  name: string;
  cost: number;
  traits: string[]; // trait ids
  ability: { name: string; desc: string; vars: Record<string, number[]> };
  stats: Record<string, number | null>;
  icon: string;
  splash: string;
}

export interface TraitBreakpoint {
  min: number;
  max: number;
  style: number; // 1 đồng, 3 bạc, 4 duy nhất, 5 vàng, 6 kim cương
  vars: Record<string, number | null>;
}

export interface Trait {
  id: string;
  name: string;
  desc: string;
  icon: string;
  breakpoints: TraitBreakpoint[];
}

export type ItemKind = 'component' | 'completed' | 'emblem' | 'radiant' | 'artifact';

export interface Item {
  id: string;
  name: string;
  desc: string;
  icon: string;
  effects: Record<string, number | null>;
  from: [string, string] | null;
  kind: ItemKind;
}

export interface Augment {
  id: string;
  name: string;
  desc: string;
  icon: string;
  effects: Record<string, number | null>;
  tier: 1 | 2 | 3 | 0; // 1 bạc, 2 vàng, 3 kim cương, 0 không rõ
}

export interface SetInfo {
  number: number;
  mutator: string;
  name: string;
}

export interface GameData {
  source: 'ddragon' | 'cdragon';
  version: string;
  locale: Locale;
  channel: Channel;
  set: SetInfo;
  availableSets: SetInfo[];
  champions: Champion[];
  traits: Trait[];
  items: Item[];
  augments: Augment[];
  fetchedAt: number;
}

export type Tier = 'S' | 'A' | 'B' | 'C';

export interface CompUnit {
  id: string; // champion id
  items: string[];
  star: 1 | 2 | 3;
  carry: boolean;
  pos: { row: number; col: number } | null;
}

export interface Comp {
  id: string;
  name: string;
  tier: Tier;
  setMutator: string;
  style: string;
  units: CompUnit[];
  augments: string[];
  early: string;
  guide: string;
  updatedAt: number;
  /** đội hình do app tự tính từ trận đấu Riot */
  auto?: boolean;
  stats?: { games: number; avgPlace: number; top4: number; win: number };
}

/** Dữ liệu suy ra từ trận đấu (bù cho phần Data Dragon thiếu). */
export interface Inferred {
  setNumber: number;
  champTraits: Record<string, string[]>;
  traitBreakpoints: Record<string, { min: number; style: number }[]>;
  updatedAt: number;
}
