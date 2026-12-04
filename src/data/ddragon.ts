import type { Augment, Champion, GameData, Inferred, Item, ItemKind, Locale, Trait } from '../types';
import { assetUrl } from './normalize';


/*
 * Dữ liệu chính lấy từ Riot Data Dragon (luôn có set đang chạy, có tiếng Việt).
 * Data Dragon chỉ có tên, giá, ảnh, nên phần công thức đồ, kỹ năng, mốc tộc hệ
 * được bù từ Community Dragon (nếu có cùng id) và từ dữ liệu suy ra qua trận đấu.
 */

type Raw = any;

export const DD = 'https://ddragon.leagueoflegends.com';
export const ddLocale = (l: Locale) => (l === 'vi_vn' ? 'vi_VN' : 'en_US');

export function ddUrls(version: string, locale: Locale) {
  const b = `${DD}/cdn/${version}/data/${ddLocale(locale)}/`;
  return {
    champions: b + 'tft-champion.json',
    traits: b + 'tft-trait.json',
    items: b + 'tft-item.json',
    augments: b + 'tft-augments.json',
  };
}

const img = (version: string, group: string, file?: string) => (file ? `${DD}/cdn/${version}/img/${group}/${file}` : '');

/** Số set trong id, ví dụ DA_19_Ahri -> 19, DA_Sona19 -> 19, TFT17_Jinx -> 17 */
export function setNumberOf(id: string): number | null {
  const m = /(?:^|_|[A-Za-z])(\d{1,2})(?:_|$)/.exec(id) ?? /(\d{1,2})$/.exec(id);
  return m ? Number(m[1]) : null;
}

function detectSet(champIds: string[]): number {
  const counts = new Map<number, number>();
  for (const id of champIds) {
    const n = setNumberOf(id);
    if (n) counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  let best = 0;
  let bestCount = -1;
  for (const [n, c] of counts) if (c > bestCount || (c === bestCount && n > best)) [best, bestCount] = [n, c];
  return best;
}

const COMPONENT_RE = /(^|_)(Component_|Item_)?(BFSword|ChainVest|GiantsBelt|NeedlesslyLargeRod|NegatronCloak|RecurveBow|SparringGloves|TearOfTheGoddess|Spatula|FryingPan)$/;

export function buildFromDDragon(
  dd: { version: string; champions: Raw; traits: Raw; items: Raw; augments: Raw },
  cd: Raw | null,
  inferred: Inferred | null,
  locale: Locale,
): GameData {
  const v = dd.version;
  const ddChamps: Raw[] = Object.values(dd.champions.data ?? {});
  const setNumber = detectSet(ddChamps.map((c) => c.id));
  const mutator = `TFTSet${setNumber}`;

  // tra cứu Community Dragon theo id
  const cdChamp = new Map<string, Raw>();
  const cdTrait = new Map<string, Raw>();
  const cdItem = new Map<string, Raw>();
  if (cd) {
    for (const s of cd.setData ?? []) {
      for (const c of s.champions ?? []) if (!cdChamp.has(c.apiName)) cdChamp.set(c.apiName, c);
      for (const t of s.traits ?? []) if (!cdTrait.has(t.apiName)) cdTrait.set(t.apiName, t);
    }
    for (const it of cd.items ?? []) cdItem.set(it.apiName, it);
  }
  const inf = inferred && inferred.setNumber === setNumber ? inferred : null;

  const ddTraits: Raw[] = Object.values(dd.traits.data ?? {});
  const traits: Trait[] = ddTraits.map((t) => {
    const c = cdTrait.get(t.id);
    const bps = c?.effects?.length
      ? c.effects.map((e: Raw) => ({ min: e.minUnits, max: e.maxUnits, style: e.style, vars: e.variables ?? {} }))
      : (inf?.traitBreakpoints[t.id] ?? []).map((b) => ({ min: b.min, max: 99, style: b.style, vars: {} }));
    return {
      id: t.id,
      name: t.name,
      desc: c?.desc ?? '',
      icon: img(v, 'tft-trait', t.image?.full) || assetUrl(c?.icon, 'latest'),
      breakpoints: bps,
    };
  });
  const traitIds = new Set(traits.map((t) => t.id));
  const traitByName = new Map(traits.map((t) => [t.name, t.id]));

  const champions: Champion[] = ddChamps.map((c) => {
    const x = cdChamp.get(c.id);
    let cTraits: string[] = [];
    if (x?.traits?.length) cTraits = (x.traits as string[]).map((n) => traitByName.get(n) ?? n).filter((n) => traitIds.has(n));
    if (!cTraits.length && inf?.champTraits[c.id]) cTraits = inf.champTraits[c.id].filter((n) => traitIds.has(n));
    const vars: Record<string, number[]> = {};
    for (const vv of x?.ability?.variables ?? []) if (vv?.name) vars[vv.name] = vv.value ?? [];
    return {
      id: c.id,
      name: c.name,
      cost: c.cost ?? c.tier ?? 0,
      traits: cTraits,
      ability: { name: x?.ability?.name ?? '', desc: x?.ability?.desc ?? '', vars },
      stats: x?.stats ?? {},
      icon: img(v, 'tft-champion', c.image?.icon ?? c.image?.full),
      splash: img(v, 'tft-champion', c.image?.full),
    };
  });
  champions.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));

  // Tộc hệ: chỉ giữ tộc có tướng (nếu đã biết), còn chưa biết thì giữ hết
  const used = new Set(champions.flatMap((c) => c.traits));
  const visibleTraits = (used.size ? traits.filter((t) => used.has(t.id)) : traits).sort((a, b) => a.name.localeCompare(b.name));

  // Trang bị
  const items: Item[] = [];
  const ddItems: Raw[] = Object.values(dd.items.data ?? {});
  const ddItemIds = new Set(ddItems.map((i) => i.id));
  for (const i of ddItems) {
    const x = cdItem.get(i.id);
    // mô tả: bản DA_ thường trống, lấy từ bản TFT_Item_ tương ứng
    const legacy = /Radiant/i.test(i.id) ? undefined : cdItem.get('TFT_Item_' + i.id.replace(/^DA_(Component_)?/, ''));
    const desc = x?.desc || legacy?.desc || '';
    const effects = x?.desc ? (x?.effects ?? {}) : (legacy?.effects ?? x?.effects ?? {});
    const comp: string[] = x?.composition ?? [];
    let kind: ItemKind | null = null;
    let from: [string, string] | null = null;
    if (COMPONENT_RE.test(i.id)) kind = 'component';
    else if (comp.length === 2 && comp.every((p) => ddItemIds.has(p) && COMPONENT_RE.test(p))) {
      from = [comp[0], comp[1]];
      kind = /Emblem/i.test(i.id) ? 'emblem' : 'completed';
    } else if (/Emblem/i.test(i.id)) kind = 'emblem';
    else if (/Radiant/i.test(i.id)) kind = 'radiant';
    else if (/Artifact/i.test(i.id)) kind = 'artifact';
    if (!kind) continue;
    items.push({
      id: i.id,
      name: i.name,
      desc,
      icon: img(v, 'tft-item', i.image?.full) || assetUrl(x?.icon, 'latest'),
      effects,
      from,
      kind,
    });
  }

  // Lõi: Data Dragon đã có mô tả. Lấy lõi của set hiện tại và lõi chung (không gắn set cũ).
  const augments: Augment[] = [];
  for (const a of Object.values(dd.augments.data ?? {}) as Raw[]) {
    const x = cdItem.get(a.id);
    const icon = img(v, 'tft-augment', a.image?.full);
    const tierFromName = /\+\+?$|III$/.test(a.id) ? (a.id.endsWith('++') || a.id.endsWith('III') ? 3 : 2) : 0;
    augments.push({
      id: a.id,
      name: a.name,
      desc: a.description ?? x?.desc ?? '',
      icon,
      effects: x?.effects ?? {},
      tier: (tierFromName || augmentTierFromIcon(x?.icon)) as Augment['tier'],
    });
  }
  augments.sort((a, b) => a.name.localeCompare(b.name));

  return {
    source: 'ddragon',
    version: v,
    locale,
    channel: 'latest',
    set: { number: setNumber, mutator, name: `Set ${setNumber}` },
    availableSets: [{ number: setNumber, mutator, name: `Set ${setNumber}` }],
    champions,
    traits: visibleTraits,
    items,
    augments,
    fetchedAt: Date.now(),
  };
}

function augmentTierFromIcon(icon?: string): number {
  const m = /[-_](i{1,3})(?:_[a-z0-9]+)?\.(tex|png|dds)$/i.exec(icon || '');
  return m ? m[1].length : 0;
}

/** Gắn dữ liệu suy ra (tộc hệ của tướng, mốc tộc hệ) vào dữ liệu đang có mà không cần tải lại. */
export function applyInferred(d: GameData, inf: Inferred): GameData {
  if (inf.setNumber !== d.set.number) return d;
  const champions = d.champions.map((c) => (c.traits.length || !inf.champTraits[c.id] ? c : { ...c, traits: inf.champTraits[c.id] }));
  const used = new Set(champions.flatMap((c) => c.traits));
  const traits = d.traits
    .map((t) =>
      t.breakpoints.length || !inf.traitBreakpoints[t.id]
        ? t
        : { ...t, breakpoints: inf.traitBreakpoints[t.id].map((b) => ({ min: b.min, max: 99, style: b.style, vars: {} })) },
    )
    .filter((t) => !used.size || used.has(t.id));
  return { ...d, champions, traits };
}
