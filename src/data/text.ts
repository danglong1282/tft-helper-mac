/* Biến mô tả dạng template của Riot (@Var@, <br>, %i:scaleAP%) thành văn bản đọc được. */

const STAT_ICONS: Record<string, string> = {
  scaleAP: 'SMPT', scaleAD: 'SMCK', scaleAS: 'TĐĐ', scaleHealth: 'Máu', scaleArmor: 'Giáp', scaleMR: 'KP',
  scaleMana: 'Năng lượng', scaleCrit: 'Chí mạng', scaleCritMult: 'ST chí mạng', scaleDA: 'Giảm ST', scaleSV: 'Hút máu',
  scaleRange: 'Tầm', scaleDR: 'Giảm ST', scaleHeal: 'Hồi máu', scaleShield: 'Lá chắn', scaleLevel: 'Cấp',
};

function fmt(n: number): string {
  if (!isFinite(n)) return '?';
  const r = Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 100) / 100;
  return String(r);
}

function lookup(map: Record<string, unknown>, key: string): unknown {
  if (key in map) return map[key];
  const lk = key.toLowerCase();
  for (const k of Object.keys(map)) if (k.toLowerCase() === lk) return map[k];
  return undefined;
}

/**
 * vars: giá trị đơn (đồ, lõi, tộc) hoặc mảng theo cấp sao (tướng: phần tử 1..3).
 */
export function renderDesc(desc: string, vars: Record<string, unknown> = {}): string {
  if (!desc) return '';
  let s = desc;
  s = s.replace(/\{\{[^}]*\}\}/g, '');
  s = s.replace(/@TFTUnitProperty[^@]*@/g, '');
  s = s.replace(/@([A-Za-z0-9_{}.]+)(\*100)?@/g, (_m, key: string, mul?: string) => {
    const v = lookup(vars, key);
    const k = mul ? 100 : 1;
    if (typeof v === 'number') return fmt(v * k);
    if (Array.isArray(v)) {
      const stars = [v[1], v[2], v[3]].filter((x) => typeof x === 'number') as number[];
      if (!stars.length) return '?';
      if (stars.every((x) => x === stars[0])) return fmt(stars[0] * k);
      return stars.map((x) => fmt(x * k)).join('/');
    }
    if (key.toLowerCase() === 'minunits') return '';
    return '?';
  });
  s = s.replace(/%i:([A-Za-z]+)%/g, (_m, k: string) => (STAT_ICONS[k] ? ` ${STAT_ICONS[k]}` : ''));
  s = s.replace(/\\r|\r/g, '').replace(/\\n/g, '\n');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/?row>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  s = s.replace(/\(\s+/g, '(');
  s = s.replace(/\(\)\s*/g, '');
  s = s.replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n');
  return s.trim();
}

/** Mô tả tộc hệ: tách phần chung và từng mốc. */
export function traitLines(desc: string): { intro: string; rows: string[] } {
  const rows: string[] = [];
  const intro = desc.replace(/<row>([\s\S]*?)<\/row>/gi, (_m, r: string) => {
    rows.push(r);
    return '';
  });
  return { intro, rows };
}
