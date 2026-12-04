import type { Augment, Champion, Channel, GameData, Item, ItemKind, Locale, SetInfo, Trait } from '../types';

/* Chuyển dữ liệu thô của Community Dragon (cdragon/tft/<locale>.json) thành dữ liệu gọn cho app. */

type Raw = any; // dữ liệu thô từ CDragon, cấu trúc có thể đổi theo bản vá

export function assetUrl(path: string | null | undefined, channel: Channel): string {
  if (!path || path.startsWith('{') || path === 'None') return '';
  const p = path.toLowerCase().replace(/\.(tex|dds)$/, '.png');
  return `https://raw.communitydragon.org/${channel}/game/${p}`;
}

export function listStandardSets(raw: Raw): SetInfo[] {
  const out: SetInfo[] = [];
  for (const s of raw.setData ?? []) {
    if (typeof s.mutator === 'string' && /^TFTSet\d+$/.test(s.mutator)) {
      out.push({ number: s.number, mutator: s.mutator, name: s.name });
    }
  }
  return out.sort((a, b) => b.number - a.number);
}

function augmentTier(icon: string): Augment['tier'] {
  const m = /[-_](i{1,3})(?:_[a-z0-9]+)?\.(tex|png|dds)$/i.exec(icon || '');
  if (!m) return 0;
  return m[1].length as 1 | 2 | 3;
}

const COMPONENT_HINT = /^TFT_Item_(BFSword|ChainVest|GiantsBelt|NeedlesslyLargeRod|NegatronCloak|RecurveBow|SparringGloves|TearOfTheGoddess|Spatula|FryingPan)$/;

export function normalize(raw: Raw, opts: { locale: Locale; channel: Channel; mutator?: string }): GameData {
  const sets = listStandardSets(raw);
  if (!sets.length) throw new Error('Không tìm thấy set TFT nào trong dữ liệu.');
  const chosen = sets.find((s) => s.mutator === opts.mutator) ?? sets[0];
  const sd = raw.setData.find((s: Raw) => s.mutator === chosen.mutator);
  const ch = opts.channel;

  const traits: Trait[] = (sd.traits ?? []).map((t: Raw) => ({
    id: t.apiName,
    name: t.name,
    desc: t.desc ?? '',
    icon: assetUrl(t.icon, ch),
    breakpoints: (t.effects ?? []).map((e: Raw) => ({
      min: e.minUnits,
      max: e.maxUnits,
      style: e.style,
      vars: e.variables ?? {},
    })),
  }));
  const traitByName = new Map<string, Trait>();
  for (const t of traits) traitByName.set(t.name, t);
  const traitIds = new Set(traits.map((t) => t.id));

  const champions: Champion[] = [];
  for (const c of sd.champions ?? []) {
    if (!c.traits?.length || !(c.cost >= 1 && c.cost <= 5)) continue;
    const cTraits = (c.traits as string[])
      .map((n) => traitByName.get(n)?.id ?? (traitIds.has(n) ? n : undefined))
      .filter((x): x is string => !!x);
    const vars: Record<string, number[]> = {};
    for (const v of c.ability?.variables ?? []) if (v?.name) vars[v.name] = v.value ?? [];
    champions.push({
      id: c.apiName,
      name: c.name,
      cost: c.cost,
      traits: cTraits,
      ability: { name: c.ability?.name ?? '', desc: c.ability?.desc ?? '', vars },
      stats: c.stats ?? {},
      icon: assetUrl(c.tileIcon, ch) || assetUrl(c.squareIcon, ch),
      splash: assetUrl(c.squareIcon, ch) || assetUrl(c.tileIcon, ch),
    });
  }
  // Bỏ tộc hệ không có tướng nào (tộc ẩn, đồ ghép...)
  const usedTraits = new Set(champions.flatMap((c) => c.traits));
  const visibleTraits = traits.filter((t) => usedTraits.has(t.id));

  const byApi = new Map<string, Raw>();
  for (const it of raw.items ?? []) byApi.set(it.apiName, it);

  const setItemIds = new Set<string>(sd.items ?? []);
  const items: Item[] = [];
  const componentIds = new Set<string>();
  const seen = new Set<string>();

  const pushItem = (r: Raw, kind: ItemKind, from: [string, string] | null) => {
    if (seen.has(r.apiName) || !r.name) return;
    seen.add(r.apiName);
    items.push({ id: r.apiName, name: r.name, desc: r.desc ?? '', icon: assetUrl(r.icon, ch), effects: r.effects ?? {}, from, kind });
  };

  // Đồ ghép: có công thức 2 thành phần chuẩn
  const crafted: Raw[] = [];
  for (const id of setItemIds) {
    const r = byApi.get(id);
    if (!r || r.isAugment) continue;
    const comp = r.composition ?? [];
    if (comp.length === 2 && comp.every((x: string) => COMPONENT_HINT.test(x))) crafted.push(r);
  }
  for (const r of crafted) for (const x of r.composition) componentIds.add(x);
  for (const id of componentIds) {
    const r = byApi.get(id);
    if (r) pushItem(r, 'component', null);
  }
  for (const r of crafted) {
    const isEmblem = r.composition.some((x: string) => /Spatula|FryingPan/.test(x)) && !/TFT_Item_(ForceOfNature|TacticiansCrown|TacticiansCape|TacticiansScepter)/.test(r.apiName);
    pushItem(r, isEmblem ? 'emblem' : 'completed', [r.composition[0], r.composition[1]]);
  }
  for (const id of setItemIds) {
    const r = byApi.get(id);
    if (!r || r.isAugment || seen.has(id) || !r.icon) continue;
    if (/Radiant/i.test(id)) pushItem(r, 'radiant', null);
    else if (/Artifact|Ornn/i.test(id)) pushItem(r, 'artifact', null);
  }

  const augments: Augment[] = [];
  const augSeen = new Set<string>();
  for (const id of sd.augments ?? []) {
    const r = byApi.get(id);
    if (!r || !r.name || augSeen.has(id)) continue;
    augSeen.add(id);
    augments.push({ id, name: r.name, desc: r.desc ?? '', icon: assetUrl(r.icon, ch), effects: r.effects ?? {}, tier: augmentTier(r.icon) });
  }
  augments.sort((a, b) => a.name.localeCompare(b.name));

  champions.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  visibleTraits.sort((a, b) => a.name.localeCompare(b.name));

  return {
    source: 'cdragon',
    version: '',
    locale: opts.locale,
    channel: ch,
    set: chosen,
    availableSets: sets,
    champions,
    traits: visibleTraits,
    items,
    augments,
    fetchedAt: Date.now(),
  };
}
