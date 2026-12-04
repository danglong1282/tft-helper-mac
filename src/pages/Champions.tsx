import { useMemo, useState } from 'react';
import { useLookup } from '../data/context';
import { renderDesc } from '../data/text';
import { ChampIcon, Img, Empty, TraitTip, Tip } from '../components/ui';
import type { Champion } from '../types';

const STAT_LABELS: [string, string][] = [
  ['hp', 'Máu'], ['damage', 'SMCK'], ['attackSpeed', 'Tốc đánh'], ['armor', 'Giáp'], ['magicResist', 'Kháng phép'],
  ['mana', 'Năng lượng'], ['initialMana', 'NL ban đầu'], ['range', 'Tầm đánh'],
];

export function ChampionDetail({ c }: { c: Champion }) {
  const lk = useLookup();
  return (
    <div className="detail">
      <div className="detail-head">
        <ChampIcon c={c} size={72} />
        <div>
          <h2>{c.name}</h2>
          <div className={`cost-label cost-${c.cost}`}>{c.cost} vàng</div>
          <div className="trait-row">
            {c.traits.map((t) => {
              const tr = lk.trait.get(t);
              return tr ? (
                <Tip key={t} content={<TraitTip t={tr} />}>
                  <span className="trait-chip inactive">
                    <Img src={tr.icon} alt="" size={16} className="trait-ico" /> {tr.name}
                  </span>
                </Tip>
              ) : null;
            })}
          </div>
        </div>
      </div>
      {c.ability.desc ? (
        <>
          <h3>{c.ability.name}</h3>
          <p className="pre">{renderDesc(c.ability.desc, c.ability.vars)}</p>
        </>
      ) : (
        <p className="muted small">Riot chưa công bố mô tả kỹ năng của set này trong dữ liệu công khai.</p>
      )}
      {!c.traits.length && <p className="muted small">Tộc hệ sẽ hiện sau khi bấm "Cập nhật meta" ở trang Đội hình.</p>}
      {Object.keys(c.stats).length > 0 && <h3>Chỉ số (1 sao)</h3>}
      <div className="stats">
        {STAT_LABELS.map(([k, label]) =>
          c.stats[k] != null ? (
            <div key={k}>
              <span className="muted">{label}</span> <b>{Math.round((c.stats[k] as number) * 100) / 100}</b>
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}

export function Champions() {
  const lk = useLookup();
  const [q, setQ] = useState('');
  const [cost, setCost] = useState(0);
  const [trait, setTrait] = useState('');
  const [sel, setSel] = useState<string | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return lk.data.champions.filter(
      (c) =>
        (!cost || c.cost === cost) &&
        (!trait || c.traits.includes(trait)) &&
        (!s || c.name.toLowerCase().includes(s) || c.traits.some((t) => lk.trait.get(t)?.name.toLowerCase().includes(s))),
    );
  }, [lk, q, cost, trait]);

  const selected = sel ? lk.champ.get(sel) : null;

  return (
    <div className="split">
      <div className="split-main">
        <div className="toolbar">
          <input className="search" placeholder="Tìm tướng hoặc tộc hệ…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={cost === n ? 'on' : ''} onClick={() => setCost(n)}>
                {n ? `${n}$` : 'Tất cả'}
              </button>
            ))}
          </div>
          <select value={trait} onChange={(e) => setTrait(e.target.value)}>
            <option value="">Mọi tộc hệ</option>
            {lk.data.traits.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        {list.length === 0 ? (
          <Empty>Không có tướng nào khớp.</Empty>
        ) : (
          <div className="champ-grid">
            {list.map((c) => (
              <div key={c.id} className="champ-card" onClick={() => setSel(c.id)}>
                <ChampIcon c={c} size={56} selected={sel === c.id} />
                <span className="champ-name">{c.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <aside className="split-side">{selected ? <ChampionDetail c={selected} /> : <Empty>Bấm vào một tướng để xem chi tiết.</Empty>}</aside>
    </div>
  );
}
