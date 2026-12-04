import { useEffect, useState } from 'react';
import { useComps, usePinned, useLS } from './data/store';
import { useLookup } from './data/context';
import { CompView } from './components/CompView';
import { RecipePicker } from './pages/Items';
import { isTauri, openWebWindow, setAlwaysOnTop, WEB_LINKS } from './platform';

export function Mini() {
  const lk = useLookup();
  const [comps] = useComps();
  const [pinned, setPinned] = usePinned();
  const [onTop, setOnTop] = useLS('mini-on-top', true);
  const [tab, setTab] = useState<'comp' | 'recipe'>('comp');
  const comp = comps.find((c) => c.id === pinned) ?? null;

  useEffect(() => {
    setAlwaysOnTop(onTop).catch(() => {});
  }, [onTop]);

  return (
    <div className="mini">
      <div className="mini-bar">
        <select value={pinned ?? ''} onChange={(e) => setPinned(e.target.value || null)}>
          <option value="">Chọn đội hình…</option>
          {comps
            .filter((c) => !c.setMutator || c.setMutator === lk.data.set.mutator)
            .map((c) => (
              <option key={c.id} value={c.id}>
                [{c.tier}] {c.name}
              </option>
            ))}
        </select>
        <button className="small" onClick={() => openWebWindow(WEB_LINKS[0].url, WEB_LINKS[0].label)} title="Mở TFT Academy">
          🌐
        </button>
        {isTauri && (
          <button className={onTop ? 'on small' : 'small'} onClick={() => setOnTop(!onTop)} title="Luôn nổi trên các cửa sổ khác">
            📌
          </button>
        )}
      </div>
      <div className="tabs small">
        <button className={tab === 'comp' ? 'on' : ''} onClick={() => setTab('comp')}>
          Đội hình
        </button>
        <button className={tab === 'recipe' ? 'on' : ''} onClick={() => setTab('recipe')}>
          Ghép đồ
        </button>
      </div>
      <div className="mini-body">
        {tab === 'comp' ? (
          comp ? (
            <>
              <h3 className="mini-title">
                <span className={`tier-badge tier-${comp.tier}`}>{comp.tier}</span> {comp.name}
              </h3>
              {comp.style && <span className="pill">{comp.style}</span>}
              <CompView comp={comp} compact showBoard />
            </>
          ) : (
            <p className="muted small">Chưa ghim đội hình nào. Chọn ở ô phía trên, hoặc bấm "Ghim lên mini" ở cửa sổ chính.</p>
          )
        ) : (
          <RecipePicker compact />
        )}
      </div>
    </div>
  );
}
