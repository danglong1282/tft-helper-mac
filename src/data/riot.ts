import type { Comp, CompUnit, Inferred, Tier } from '../types';
import type { Lookup } from './context';
import { riotFetch } from '../platform';

/* Lấy trận đấu của người chơi top server qua Riot API rồi tự tính đội hình mạnh. */

export const PLATFORMS: { id: string; label: string; region: string }[] = [
  { id: 'vn2', label: 'Việt Nam', region: 'sea' },
  { id: 'sg2', label: 'Singapore', region: 'sea' },
  { id: 'tw2', label: 'Đài Loan', region: 'sea' },
  { id: 'oc1', label: 'Châu Đại Dương', region: 'sea' },
  { id: 'kr', label: 'Hàn Quốc', region: 'asia' },
  { id: 'jp1', label: 'Nhật Bản', region: 'asia' },
  { id: 'na1', label: 'Bắc Mỹ', region: 'americas' },
  { id: 'br1', label: 'Brazil', region: 'americas' },
  { id: 'euw1', label: 'Tây Âu', region: 'europe' },
  { id: 'eun1', label: 'Bắc & Đông Âu', region: 'europe' },
];

export interface RiotSettings {
  apiKey: string;
  platform: string;
  players: number;
  matchesPerPlayer: number;
}
export const DEFAULT_RIOT: RiotSettings = { apiKey: '', platform: 'vn2', players: 30, matchesPerPlayer: 5 };

/** Một bàn cờ đã rút gọn: [unitId, sao, items][], [traitId, số tướng, style, bậc][], hạng */
export interface Board {
  m: string;
  p: number;
  t: number; // thời điểm trận
  v: string; // phiên bản game
  u: [string, number, string[]][];
  tr: [string, number, number, number][];
  a: string[];
}

/* ---------- Gọi API có giới hạn tốc độ (key dev: 20/giây, 100/2 phút) ---------- */
class Limiter {
  private stamps: number[] = [];
  async wait() {
    for (;;) {
      const now = Date.now();
      this.stamps = this.stamps.filter((s) => now - s < 121_000);
      const lastSec = this.stamps.filter((s) => now - s < 1_050).length;
      if (this.stamps.length < 95 && lastSec < 18) break;
      const waitFor = this.stamps.length >= 95 ? 121_000 - (now - this.stamps[0]) : 1_100;
      await new Promise((r) => setTimeout(r, Math.max(200, waitFor)));
    }
    this.stamps.push(Date.now());
  }
}

async function call(limiter: Limiter, url: string, key: string, signal: AbortSignal): Promise<any> {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (signal.aborted) throw new Error('Đã dừng');
    await limiter.wait();
    const res = await riotFetch(url, key);
    if (res.status === 429) {
      const ra = Number(res.headers.get('Retry-After') ?? '10');
      await new Promise((r) => setTimeout(r, (ra + 1) * 1000));
      continue;
    }
    if (res.status === 401 || res.status === 403) throw new Error('API key sai hoặc đã hết hạn (key dev của Riot hết hạn sau 24 giờ).');
    if (res.status >= 500) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    if (!res.ok) throw new Error(`Riot API trả lỗi ${res.status}`);
    return res.json();
  }
  throw new Error('Riot API bận, thử lại sau.');
}

export async function collectBoards(
  s: RiotSettings,
  known: Set<string>,
  onProgress: (msg: string, frac: number) => void,
  signal: AbortSignal,
): Promise<Board[]> {
  const pf = PLATFORMS.find((p) => p.id === s.platform) ?? PLATFORMS[0];
  const lim = new Limiter();
  const key = s.apiKey.trim();
  onProgress('Lấy danh sách người chơi top…', 0);
  const leagues: any[] = [];
  for (const tier of ['challenger', 'grandmaster', 'master']) {
    const l = await call(lim, `https://${pf.id}.api.riotgames.com/tft/league/v1/${tier}?queue=RANKED_TFT`, key, signal);
    leagues.push(...(l.entries ?? []));
    if (leagues.length >= s.players) break;
  }
  const puuids = leagues
    .sort((a, b) => (b.leaguePoints ?? 0) - (a.leaguePoints ?? 0))
    .map((e) => e.puuid)
    .filter(Boolean)
    .slice(0, s.players);
  if (!puuids.length) throw new Error('Không lấy được người chơi nào (API có thể đã đổi).');

  const ids = new Set<string>();
  for (let i = 0; i < puuids.length; i++) {
    onProgress(`Lấy lịch sử đấu ${i + 1}/${puuids.length}…`, 0.05 + (0.25 * i) / puuids.length);
    const list: string[] = await call(
      lim,
      `https://${pf.region}.api.riotgames.com/tft/match/v1/matches/by-puuid/${puuids[i]}/ids?count=${s.matchesPerPlayer}`,
      key,
      signal,
    );
    list.forEach((m) => ids.add(m));
  }
  const matchIds = [...ids];
  const boards: Board[] = [];
  for (let i = 0; i < matchIds.length; i++) {
    onProgress(`Đọc trận ${i + 1}/${matchIds.length}…`, 0.3 + (0.7 * i) / matchIds.length);
    let m: any;
    try {
      m = await call(lim, `https://${pf.region}.api.riotgames.com/tft/match/v1/matches/${matchIds[i]}`, key, signal);
    } catch (e) {
      if (signal.aborted) throw e;
      continue;
    }
    const info = m?.info;
    if (!info || (info.queue_id !== 1100 && info.queueId !== 1100)) continue; // chỉ lấy rank
    for (const p of info.participants ?? []) {
      const u: Board['u'] = (p.units ?? []).map((x: any) => [x.character_id, x.tier ?? 1, x.itemNames ?? []]);
      const knownCount = u.filter(([id]) => known.has(canon(id))).length;
      if (!u.length || knownCount / u.length < 0.6) continue; // set khác
      boards.push({
        m: matchIds[i],
        p: p.placement,
        t: info.game_datetime ?? 0,
        v: info.game_version ?? '',
        u,
        tr: (p.traits ?? []).map((t: any) => [t.name, t.num_units ?? 0, t.style ?? 0, t.tier_current ?? 0]),
        a: p.augments ?? [],
      });
    }
  }
  onProgress('Xong', 1);
  return boards;
}

/* ---------- Chuẩn hoá id giữa Riot API và Data Dragon ---------- */
export function canon(id: string): string {
  let s = id.toLowerCase();
  for (let i = 0; i < 3; i++) s = s.replace(/^(tft\d*_|da_|set\d+_|item_|component_|augment_)/, '');
  return s.replace(/\d+/g, '').replace(/[^a-z]/g, '');
}

export function aliasMaps(lk: Lookup) {
  const mk = (ids: Iterable<string>) => {
    const m = new Map<string, string>();
    for (const id of ids) m.set(canon(id), id);
    return m;
  };
  return {
    champ: mk(lk.champ.keys()),
    trait: mk(lk.trait.keys()),
    item: mk(lk.item.keys()),
    augment: mk(lk.augment.keys()),
  };
}

/* ---------- Suy ra tộc hệ của từng tướng và mốc tộc hệ ---------- */
const STYLE_MAP: Record<number, number> = { 1: 1, 2: 3, 3: 5, 4: 6 };

export function inferData(boards: Board[], lk: Lookup): Inferred {
  const al = aliasMaps(lk);
  type B = { units: Set<string>; traits: Map<string, number> };
  const bs: B[] = [];
  const bp = new Map<string, Map<number, { min: number; styles: Map<number, number> }>>();
  for (const b of boards) {
    const units = new Set<string>();
    for (const [id] of b.u) {
      const c = al.champ.get(canon(id));
      if (c) units.add(c);
    }
    const traits = new Map<string, number>();
    for (const [id, num, style, tier] of b.tr) {
      const t = al.trait.get(canon(id));
      if (!t) continue;
      traits.set(t, num);
      if (tier > 0) {
        const m = bp.get(t) ?? new Map();
        const e = m.get(tier) ?? { min: Infinity, styles: new Map() };
        e.min = Math.min(e.min, num);
        e.styles.set(style, (e.styles.get(style) ?? 0) + 1);
        m.set(tier, e);
        bp.set(t, m);
      }
    }
    bs.push({ units, traits });
  }

  // Ứng viên: tộc hệ luôn xuất hiện khi có tướng đó
  const champCount = new Map<string, number>();
  const pair = new Map<string, Map<string, number>>();
  for (const b of bs)
    for (const c of b.units) {
      champCount.set(c, (champCount.get(c) ?? 0) + 1);
      const m = pair.get(c) ?? new Map();
      for (const [t, n] of b.traits) if (n > 0) m.set(t, (m.get(t) ?? 0) + 1);
      pair.set(c, m);
    }
  // Ứng viên cho từng tộc: tướng mà hễ có mặt thì tộc đó luôn có mặt
  const candByTrait = new Map<string, string[]>();
  for (const [c, n] of champCount) {
    if (n < 3) continue;
    for (const [t, k] of pair.get(c) ?? []) if (k / n >= 0.97) candByTrait.set(t, [...(candByTrait.get(t) ?? []), c]);
  }
  // Với mỗi tộc, chọn tập tướng sao cho số tướng mang tộc khớp số đếm trên từng bàn.
  // Đếm thiếu (do Ấn) phạt nhẹ, đếm thừa (không thể xảy ra) phạt nặng.
  const champTraitsSet = new Map<string, Set<string>>();
  for (const [t, cands] of candByTrait) {
    const rel = bs.filter((b) => b.traits.has(t) || cands.some((c) => b.units.has(c)));
    const members = rel.map((b) => cands.map((c, i) => (b.units.has(c) ? i : -1)).filter((i) => i >= 0));
    const target = rel.map((b) => b.traits.get(t) ?? 0);
    const x = cands.map(() => 1);
    const cost = () => {
      let e = 0;
      for (let j = 0; j < rel.length; j++) {
        let sum = 0;
        for (const i of members[j]) sum += x[i];
        const d = target[j] - sum;
        e += d >= 0 ? d : -d * 6;
      }
      return e;
    };
    // Tìm kiếm cục bộ: lật từng tướng, rồi thử đổi cặp (bỏ một, thêm một)
    let cur = cost();
    for (let round = 0; round < 50; round++) {
      let best: number[] | null = null;
      let bestCost = cur;
      for (let i = 0; i < x.length; i++) {
        x[i] ^= 1;
        const c2 = cost();
        if (c2 < bestCost - 1e-9) [best, bestCost] = [[i], c2];
        x[i] ^= 1;
      }
      if (!best)
        for (let i = 0; i < x.length; i++)
          for (let k = 0; k < x.length; k++) {
            if (x[i] !== 1 || x[k] !== 0) continue;
            x[i] = 0;
            x[k] = 1;
            const c2 = cost();
            if (c2 < bestCost - 1e-9) [best, bestCost] = [[i, k], c2];
            x[i] = 1;
            x[k] = 0;
          }
      if (!best) break;
      for (const i of best) x[i] ^= 1;
      cur = bestCost;
    }
    cands.forEach((c, i) => {
      if (!x[i]) return;
      const set = champTraitsSet.get(c) ?? new Set<string>();
      set.add(t);
      champTraitsSet.set(c, set);
    });
  }
  const champTraits: Record<string, string[]> = {};
  for (const [c, ts] of champTraitsSet) champTraits[c] = [...ts];

  const traitBreakpoints: Record<string, { min: number; style: number }[]> = {};
  for (const [t, m] of bp) {
    traitBreakpoints[t] = [...m.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, e]) => {
        const style = [...e.styles.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 1;
        return { min: e.min, style: STYLE_MAP[style] ?? 1 };
      });
  }
  return { setNumber: lk.data.set.number, champTraits, traitBreakpoints, updatedAt: Date.now() };
}

/* ---------- Gom nhóm thành đội hình ---------- */
function mode<T>(xs: T[]): T | undefined {
  const m = new Map<T, number>();
  xs.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function buildMetaComps(boards: Board[], lk: Lookup, minGames = 4): Comp[] {
  const al = aliasMaps(lk);
  type NB = { p: number; units: { id: string; star: number; items: string[] }[]; traits: { id: string; num: number; tier: number }[]; aug: string[] };
  const nbs: NB[] = boards.map((b) => ({
    p: b.p,
    units: b.u
      .map(([id, star, items]) => ({
        id: al.champ.get(canon(id)) ?? '',
        star,
        items: items.map((i) => al.item.get(canon(i)) ?? '').filter(Boolean),
      }))
      .filter((u) => u.id),
    traits: b.tr
      .map(([id, num, , tier]) => ({ id: al.trait.get(canon(id)) ?? '', num, tier }))
      .filter((t) => t.id && t.tier > 0 && !/unique/i.test(t.id)),
    aug: b.a.map((a) => al.augment.get(canon(a)) ?? '').filter(Boolean),
  }));

  const groups = new Map<string, NB[]>();
  for (const b of nbs) {
    const carry = [...b.units].sort(
      (x, y) => y.items.length - x.items.length || (lk.champ.get(y.id)?.cost ?? 0) - (lk.champ.get(x.id)?.cost ?? 0) || y.star - x.star,
    )[0];
    const main = [...b.traits].sort((x, y) => y.num - x.num || y.tier - x.tier)[0];
    if (!carry || carry.items.length < 2) continue;
    const key = `${main?.id ?? 'none'}|${carry.id}`;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }

  const comps: Comp[] = [];
  for (const [key, list] of groups) {
    if (list.length < minGames) continue;
    const [mainTrait, carryId] = key.split('|');
    const n = list.length;
    const avg = list.reduce((s, b) => s + b.p, 0) / n;
    const top4 = list.filter((b) => b.p <= 4).length / n;
    const win = list.filter((b) => b.p === 1).length / n;

    const freq = new Map<string, number>();
    for (const b of list) new Set(b.units.map((u) => u.id)).forEach((id) => freq.set(id, (freq.get(id) ?? 0) + 1));
    const core = [...freq.entries()]
      .filter(([id, k]) => k / n >= 0.45 || id === carryId)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 9)
      .map(([id]) => id);

    const units: CompUnit[] = core.map((id) => {
      const occ = list.flatMap((b) => b.units.filter((u) => u.id === id));
      const itemCount = new Map<string, number>();
      occ.forEach((u) => u.items.forEach((i) => itemCount.set(i, (itemCount.get(i) ?? 0) + 1)));
      const items = [...itemCount.entries()]
        .filter(([, k]) => k / occ.length >= 0.2)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([i]) => i);
      const avgItems = occ.reduce((s, u) => s + u.items.length, 0) / Math.max(1, occ.length);
      return {
        id,
        items,
        star: (mode(occ.map((u) => u.star)) ?? 2) as 1 | 2 | 3,
        carry: id === carryId || avgItems >= 2.4,
        pos: null,
      };
    });

    const augCount = new Map<string, number>();
    list.forEach((b) => b.aug.forEach((a) => augCount.set(a, (augCount.get(a) ?? 0) + 1)));
    const augments = [...augCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a]) => a);

    const tier: Tier = avg <= 3.7 ? 'S' : avg <= 4.1 ? 'A' : avg <= 4.5 ? 'B' : 'C';
    const carryName = lk.champ.get(carryId)?.name ?? carryId;
    const traitName = lk.trait.get(mainTrait)?.name;
    comps.push({
      id: `auto-${key}`,
      name: traitName ? `${traitName} · ${carryName}` : carryName,
      tier,
      setMutator: lk.data.set.mutator,
      style: '',
      units,
      augments,
      early: '',
      guide: '',
      updatedAt: Date.now(),
      auto: true,
      stats: { games: n, avgPlace: Math.round(avg * 100) / 100, top4: Math.round(top4 * 100), win: Math.round(win * 100) },
    });
  }
  return comps.sort((a, b) => a.stats!.avgPlace - b.stats!.avgPlace).slice(0, 30);
}
