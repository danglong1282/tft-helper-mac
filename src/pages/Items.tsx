import { useMemo, useState } from 'react';
import { useLookup } from '../data/context';
import { renderDesc } from '../data/text';
import { Empty, Img, ItemIcon } from '../components/ui';
import type { Item, ItemKind } from '../types';

const TABS: [ItemKind | 'matrix', string][] = [
  ['matrix', 'Bảng ghép đồ'],
  ['completed', 'Đồ hoàn chỉnh'],
  ['emblem', 'Ấn'],
  ['radiant', 'Ánh sáng'],
  ['artifact', 'Tạo tác'],
];

/** Chọn 2 mảnh đồ để xem ra món gì. Dùng chung với cửa sổ mini. */
export function RecipePicker({ compact }: { compact?: boolean }) {
  const lk = useLookup();
  const comps = lk.data.items.filter((i) => i.kind === 'component');
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) =>
    setPicked((p) => (p.length >= 2 ? [id] : [...p, id]));
  const result = picked.length === 2 ? lk.recipe.get([...picked].sort().join('|')) : undefined;
  const withFirst = picked.length === 1 ? lk.data.items.filter((i) => i.from?.includes(picked[0])) : [];
  return (
    <div className={`recipe ${compact ? 'compact' : ''}`}>
      <div className="recipe-comps">
        {comps.map((c) => (
          <button key={c.id} className={`comp-btn ${picked.includes(c.id) ? 'on' : ''}`} onClick={() => toggle(c.id)} title={c.name}>
            <Img src={c.icon} alt={c.name} size={compact ? 30 : 36} />
          </button>
        ))}
        {picked.length > 0 && (
          <button className="ghost small" onClick={() => setPicked([])}>
            Xóa
          </button>
        )}
      </div>
      {result ? (
        <div className="recipe-result">
          <ItemIcon it={result} size={40} />
          <div>
            <b>{result.name}</b>
            <p className="pre small">{renderDesc(result.desc, result.effects)}</p>
          </div>
        </div>
      ) : picked.length === 1 ? (
        <div className="recipe-options">
          {withFirst.map((it) => {
            const other = it.from!.find((x) => x !== picked[0]) ?? picked[0];
            const o = lk.item.get(other);
            return (
              <div key={it.id} className="recipe-opt">
                {o && <Img src={o.icon} alt={o.name} size={20} />} <span className="muted">→</span> <ItemIcon it={it} size={26} />
                {!compact && <span className="small">{it.name}</span>}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="muted small">Bấm 2 mảnh đồ để xem ghép ra gì, hoặc 1 mảnh để xem mọi món dùng nó.</p>
      )}
    </div>
  );
}

function Matrix() {
  const lk = useLookup();
  const comps = lk.data.items.filter((i) => i.kind === 'component');
  if (!comps.length) return <Empty>Set này không có dữ liệu ghép đồ.</Empty>;
  return (
    <div className="matrix-wrap">
      <table className="matrix">
        <thead>
          <tr>
            <th />
            {comps.map((c) => (
              <th key={c.id}>
                <ItemIcon it={c} size={30} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comps.map((a) => (
            <tr key={a.id}>
              <th>
                <ItemIcon it={a} size={30} />
              </th>
              {comps.map((b) => {
                const r = lk.recipe.get([a.id, b.id].sort().join('|'));
                return <td key={b.id}>{r ? <ItemIcon it={r} size={34} /> : null}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ItemList({ items }: { items: Item[] }) {
  const lk = useLookup();
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  const list = items.filter((i) => !s || i.name.toLowerCase().includes(s));
  return (
    <>
      <div className="toolbar">
        <input className="search" placeholder="Tìm trang bị…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.length === 0 ? (
        <Empty>Không có trang bị nào ở mục này.</Empty>
      ) : (
        <div className="card-grid">
          {list.map((it) => (
            <div key={it.id} className="card item-card">
              <header>
                <Img src={it.icon} alt="" size={36} />
                <div>
                  <b>{it.name}</b>
                  {it.from && (
                    <div className="from">
                      {it.from.map((f, i) => {
                        const c = lk.item.get(f);
                        return c ? <Img key={i} src={c.icon} alt={c.name} size={18} /> : null;
                      })}
                    </div>
                  )}
                </div>
              </header>
              <p className="pre small">{renderDesc(it.desc, it.effects)}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function Items() {
  const lk = useLookup();
  const [tab, setTab] = useState<ItemKind | 'matrix'>('matrix');
  const byKind = useMemo(() => {
    const m: Record<string, Item[]> = {};
    for (const i of lk.data.items) (m[i.kind] ??= []).push(i);
    return m;
  }, [lk]);
  return (
    <div>
      <div className="tabs">
        {TABS.map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'matrix' ? (
        <div className="items-matrix-page">
          <Matrix />
          <div className="card">
            <h3>Thử ghép nhanh</h3>
            <RecipePicker />
          </div>
        </div>
      ) : (
        <ItemList key={tab} items={byKind[tab] ?? []} />
      )}
    </div>
  );
}
