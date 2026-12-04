import { useMemo, useState } from 'react';
import { computeTraits, useLookup } from '../data/context';
import { renderDesc } from '../data/text';
import { Board } from '../components/Board';
import { AugmentTip, ChampIcon, Img, ItemIcon, Tip, TraitChip, TIER_LABEL } from '../components/ui';
import type { Comp, CompUnit, Tier } from '../types';

const MAX_UNITS = 12;
const PICKABLE_KINDS = new Set(['completed', 'emblem', 'radiant', 'artifact']);

export function CompEditor({ initial, onSave, onCancel }: { initial: Comp; onSave: (c: Comp) => void; onCancel: () => void }) {
  const lk = useLookup();
  const [comp, setComp] = useState<Comp>(initial);
  const [sel, setSel] = useState<number | null>(null);
  const [champQ, setChampQ] = useState('');
  const [cost, setCost] = useState(0);
  const [itemQ, setItemQ] = useState('');
  const [augQ, setAugQ] = useState('');

  const patch = (p: Partial<Comp>) => setComp((c) => ({ ...c, ...p }));
  const patchUnit = (i: number, p: Partial<CompUnit>) =>
    setComp((c) => ({ ...c, units: c.units.map((u, j) => (j === i ? { ...u, ...p } : u)) }));

  const traits = useMemo(() => computeTraits(comp.units, lk), [comp.units, lk]);

  const addUnit = (id: string) => {
    if (comp.units.length >= MAX_UNITS) return;
    const units = [...comp.units, { id, items: [], star: 2 as const, carry: false, pos: null }];
    patch({ units });
    setSel(units.length - 1);
  };
  const removeUnit = (i: number) => {
    patch({ units: comp.units.filter((_, j) => j !== i) });
    setSel(null);
  };
  const onHex = (row: number, col: number) => {
    const idx = comp.units.findIndex((u) => u.pos?.row === row && u.pos?.col === col);
    if (sel != null && idx !== sel) {
      // đặt tướng đang chọn vào ô; nếu ô có người thì đổi chỗ
      const from = comp.units[sel].pos;
      setComp((c) => ({
        ...c,
        units: c.units.map((u, j) => (j === sel ? { ...u, pos: { row, col } } : j === idx ? { ...u, pos: from } : u)),
      }));
      setSel(null);
    } else if (idx >= 0) {
      setSel(idx === sel ? null : idx);
    }
  };

  const champs = lk.data.champions.filter(
    (c) => (!cost || c.cost === cost) && (!champQ.trim() || c.name.toLowerCase().includes(champQ.trim().toLowerCase())),
  );
  const pickItems = lk.data.items.filter(
    (i) => PICKABLE_KINDS.has(i.kind) && (!itemQ.trim() || i.name.toLowerCase().includes(itemQ.trim().toLowerCase())),
  );
  const augResults = augQ.trim()
    ? lk.data.augments.filter((a) => a.name.toLowerCase().includes(augQ.trim().toLowerCase()) && !comp.augments.includes(a.id)).slice(0, 12)
    : [];
  const su = sel != null ? comp.units[sel] : null;
  const sc = su ? lk.champ.get(su.id) : null;

  return (
    <div className="editor">
      <div className="editor-top">
        <input className="title-input" value={comp.name} placeholder="Tên đội hình" onChange={(e) => patch({ name: e.target.value })} />
        <select value={comp.tier} onChange={(e) => patch({ tier: e.target.value as Tier })}>
          {(['S', 'A', 'B', 'C'] as Tier[]).map((t) => (
            <option key={t} value={t}>
              Hạng {t}
            </option>
          ))}
        </select>
        <input value={comp.style} placeholder="Lối chơi (vd: Lên 8 nhanh, Reroll 3 tiền)" onChange={(e) => patch({ style: e.target.value })} />
        <div className="spacer" />
        <button className="ghost" onClick={onCancel}>
          Hủy
        </button>
        <button className="primary" onClick={() => onSave({ ...comp, name: comp.name.trim() || 'Đội hình chưa đặt tên', updatedAt: Date.now() })}>
          Lưu
        </button>
      </div>

      <div className="editor-body">
        <div className="editor-col">
          <div className="trait-row wrap">{traits.length ? traits.map((t) => <TraitChip key={t.trait.id} at={t} />) : <span className="muted small">Chưa có tộc hệ nào.</span>}</div>
          <Board units={comp.units} selected={sel} onHex={onHex} />
          <p className="muted small">Chọn một tướng bên dưới rồi bấm vào ô trên bàn để xếp vị trí. Hàng dưới cùng là hàng gần bạn.</p>
          <div className="bench">
            {comp.units.map((u, i) => {
              const c = lk.champ.get(u.id);
              return c ? (
                <div key={i} className={`bench-unit ${u.carry ? 'carry' : ''}`}>
                  <ChampIcon c={c} size={44} stars={u.star} selected={sel === i} onClick={() => setSel(sel === i ? null : i)} />
                  {!u.pos && <span className="dot" title="Chưa xếp lên bàn" />}
                </div>
              ) : null;
            })}
            {comp.units.length === 0 && <span className="muted small">Thêm tướng từ danh sách bên phải.</span>}
          </div>

          {su && sc && sel != null && (
            <div className="card unit-panel">
              <header>
                <b>{sc.name}</b>
                <div className="seg">
                  {([1, 2, 3] as const).map((s) => (
                    <button key={s} className={su.star === s ? 'on' : ''} onClick={() => patchUnit(sel, { star: s })}>
                      {'★'.repeat(s)}
                    </button>
                  ))}
                </div>
                <label className="check">
                  <input type="checkbox" checked={su.carry} onChange={(e) => patchUnit(sel, { carry: e.target.checked })} /> Chủ lực
                </label>
                <div className="spacer" />
                {su.pos && (
                  <button className="ghost small" onClick={() => patchUnit(sel, { pos: null })}>
                    Cất khỏi bàn
                  </button>
                )}
                <button className="danger small" onClick={() => removeUnit(sel)}>
                  Bỏ tướng
                </button>
              </header>
              <div className="unit-items">
                {su.items.map((id, k) => {
                  const it = lk.item.get(id);
                  return it ? <ItemIcon key={k} it={it} size={34} onClick={() => patchUnit(sel, { items: su.items.filter((_, j) => j !== k) })} /> : null;
                })}
                <span className="muted small">{su.items.length < 3 ? `Chọn tối đa 3 món (${su.items.length}/3). Bấm vào đồ đã gắn để gỡ.` : 'Đủ 3 món. Bấm vào đồ để gỡ.'}</span>
              </div>
              {su.items.length < 3 && (
                <>
                  <input className="search small" placeholder="Tìm đồ…" value={itemQ} onChange={(e) => setItemQ(e.target.value)} />
                  <div className="item-pick">
                    {pickItems.map((it) => (
                      <ItemIcon key={it.id} it={it} size={30} onClick={() => patchUnit(sel, { items: [...su.items, it.id] })} />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="card">
            <h3>Lõi nâng cấp gợi ý</h3>
            <div className="aug-chips">
              {comp.augments.map((id) => {
                const a = lk.augment.get(id);
                return a ? (
                  <Tip key={id} content={<AugmentTip a={a} />}>
                    <span className={`aug-chip tier-${a.tier}`} onClick={() => patch({ augments: comp.augments.filter((x) => x !== id) })}>
                      <Img src={a.icon} alt="" size={20} /> {a.name} <span className="muted">✕</span>
                    </span>
                  </Tip>
                ) : null;
              })}
            </div>
            <input className="search small" placeholder="Gõ tên lõi để thêm…" value={augQ} onChange={(e) => setAugQ(e.target.value)} />
            {augResults.length > 0 && (
              <div className="aug-results">
                {augResults.map((a) => (
                  <button
                    key={a.id}
                    className="aug-result"
                    onClick={() => {
                      patch({ augments: [...comp.augments, a.id] });
                      setAugQ('');
                    }}
                  >
                    <Img src={a.icon} alt="" size={22} />
                    <span>
                      <b>{a.name}</b> <span className="muted small">{TIER_LABEL[a.tier]}</span>
                      <span className="small muted block">{renderDesc(a.desc, a.effects).slice(0, 110)}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3>Đầu trận</h3>
            <textarea rows={3} value={comp.early} placeholder="Đi đội hình đầu nào, giữ tướng nào, ưu tiên mảnh đồ gì…" onChange={(e) => patch({ early: e.target.value })} />
            <h3>Hướng dẫn</h3>
            <textarea rows={6} value={comp.guide} placeholder="Khi nào lên cấp, khi nào roll, chuyển đội hình ra sao, mẹo xếp vị trí…" onChange={(e) => patch({ guide: e.target.value })} />
          </div>
        </div>

        <aside className="editor-side">
          <input className="search" placeholder="Thêm tướng…" value={champQ} onChange={(e) => setChampQ(e.target.value)} />
          <div className="seg">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={cost === n ? 'on' : ''} onClick={() => setCost(n)}>
                {n ? `${n}$` : 'Tất cả'}
              </button>
            ))}
          </div>
          <div className="pick-grid">
            {champs.map((c) => (
              <div key={c.id} className="pick" onClick={() => addUnit(c.id)}>
                <ChampIcon c={c} size={44} />
                <span className="small">{c.name}</span>
              </div>
            ))}
          </div>
          <p className="muted small">
            {comp.units.length}/{MAX_UNITS} tướng
          </p>
        </aside>
      </div>
    </div>
  );
}
