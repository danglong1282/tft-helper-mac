import { useState } from 'react';
import { useLookup } from '../data/context';
import { newId, useComps, usePinned } from '../data/store';
import { CompView } from '../components/CompView';
import { CompEditor } from './CompEditor';
import { Empty } from '../components/ui';
import type { Comp, Tier } from '../types';
import { openMiniWindow } from '../platform';

const TIERS: Tier[] = ['S', 'A', 'B', 'C'];

function isComp(x: unknown): x is Comp {
  const c = x as Comp;
  return !!c && typeof c.name === 'string' && Array.isArray(c.units);
}

function ImportExport({ comps, onImport, onClose }: { comps: Comp[]; onImport: (c: Comp[]) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const exportText = JSON.stringify({ app: 'tft-helper', version: 1, comps }, null, 2);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Chia sẻ đội hình</h2>
        <p className="small muted">Sao chép đoạn này gửi bạn bè, hoặc dán đoạn người khác gửi vào ô bên dưới để nhập.</p>
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(exportText);
              setMsg(`Đã sao chép ${comps.length} đội hình.`);
            } catch {
              setText(exportText);
              setMsg('Không sao chép tự động được, mày tự copy trong ô bên dưới.');
            }
          }}
        >
          Sao chép tất cả đội hình
        </button>
        <textarea rows={10} value={text} placeholder="Dán dữ liệu đội hình vào đây…" onChange={(e) => setText(e.target.value)} />
        <div className="row">
          <button
            onClick={() => {
              try {
                const parsed = JSON.parse(text);
                const list: unknown[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.comps) ? parsed.comps : [parsed];
                const ok = list.filter(isComp).map((c) => ({ ...c, id: newId(), updatedAt: Date.now() }));
                if (!ok.length) throw new Error('Không có đội hình hợp lệ');
                onImport(ok);
                setMsg(`Đã nhập ${ok.length} đội hình.`);
                setText('');
              } catch (e) {
                setMsg(`Không đọc được: ${e instanceof Error ? e.message : e}`);
              }
            }}
          >
            Nhập
          </button>
          <span className="small">{msg}</span>
          <div className="spacer" />
          <button className="ghost" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

export function Comps() {
  const lk = useLookup();
  const [comps, setComps] = useComps();
  const [pinned, setPinned] = usePinned();
  const [editing, setEditing] = useState<Comp | null>(null);
  const [share, setShare] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [onlyThisSet, setOnlyThisSet] = useState(true);

  if (editing)
    return (
      <CompEditor
        initial={editing}
        onCancel={() => setEditing(null)}
        onSave={(c) => {
          setComps((list) => (list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [c, ...list]));
          setEditing(null);
        }}
      />
    );

  const blank = (): Comp => ({
    id: newId(),
    name: '',
    tier: 'A',
    setMutator: lk.data.set.mutator,
    style: '',
    units: [],
    augments: [],
    early: '',
    guide: '',
    updatedAt: Date.now(),
  });

  const visible = comps.filter((c) => !onlyThisSet || !c.setMutator || c.setMutator === lk.data.set.mutator);

  return (
    <div>
      <div className="toolbar">
        <button className="primary" onClick={() => setEditing(blank())}>
          + Đội hình mới
        </button>
        <button onClick={() => setShare(true)}>Chia sẻ / Nhập</button>
        <label className="check small">
          <input type="checkbox" checked={onlyThisSet} onChange={(e) => setOnlyThisSet(e.target.checked)} /> Chỉ set hiện tại
        </label>
      </div>
      {visible.length === 0 ? (
        <Empty>
          <p>Chưa có đội hình nào.</p>
          <p className="small muted">
            Tạo đội hình bạn hay chơi hoặc chép từ nguồn meta bạn tin, xếp hạng S/A/B/C, gắn đồ, lõi và ghi chú. Ghim một đội hình để xem nhanh trong cửa sổ mini khi đang chơi.
          </p>
        </Empty>
      ) : (
        TIERS.map((t) => {
          const list = visible.filter((c) => c.tier === t).sort((a, b) => b.updatedAt - a.updatedAt);
          if (!list.length) return null;
          return (
            <section key={t} className="tier-section">
              <h2 className={`tier-head tier-${t}`}>{t}</h2>
              <div className="comp-list">
                {list.map((c) => (
                  <article key={c.id} className={`card comp-card ${pinned === c.id ? 'pinned' : ''}`}>
                    <header>
                      <h3>{c.name}</h3>
                      {c.style && <span className="pill">{c.style}</span>}
                      <div className="spacer" />
                      <button
                        className={pinned === c.id ? 'on small' : 'small'}
                        onClick={() => {
                          setPinned(pinned === c.id ? null : c.id);
                          if (pinned !== c.id) openMiniWindow();
                        }}
                        title="Hiện đội hình này trong cửa sổ mini"
                      >
                        {pinned === c.id ? 'Đang ghim' : 'Ghim lên mini'}
                      </button>
                      <button className="small" onClick={() => setEditing(c)}>
                        Sửa
                      </button>
                      <button className="small" onClick={() => setComps((l) => [{ ...c, id: newId(), name: `${c.name} (bản sao)`, updatedAt: Date.now() }, ...l])}>
                        Nhân bản
                      </button>
                      {confirmDel === c.id ? (
                        <button
                          className="danger small"
                          onClick={() => {
                            setComps((l) => l.filter((x) => x.id !== c.id));
                            if (pinned === c.id) setPinned(null);
                            setConfirmDel(null);
                          }}
                        >
                          Chắc chắn xóa?
                        </button>
                      ) : (
                        <button className="ghost small" onClick={() => setConfirmDel(c.id)} onBlur={() => setConfirmDel(null)}>
                          Xóa
                        </button>
                      )}
                    </header>
                    <CompView comp={c} />
                  </article>
                ))}
              </div>
            </section>
          );
        })
      )}
      {share && <ImportExport comps={comps} onImport={(n) => setComps((l) => [...n, ...l])} onClose={() => setShare(false)} />}
    </div>
  );
}
