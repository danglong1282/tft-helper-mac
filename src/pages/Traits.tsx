import { useMemo, useState } from 'react';
import { useLookup } from '../data/context';
import { renderDesc, traitLines } from '../data/text';
import { ChampIcon, Img, styleClass } from '../components/ui';

export function Traits() {
  const lk = useLookup();
  const [q, setQ] = useState('');
  const champsByTrait = useMemo(() => {
    const m = new Map<string, typeof lk.data.champions>();
    for (const c of lk.data.champions) for (const t of c.traits) m.set(t, [...(m.get(t) ?? []), c]);
    return m;
  }, [lk]);
  const s = q.trim().toLowerCase();
  const list = lk.data.traits.filter((t) => !s || t.name.toLowerCase().includes(s));

  return (
    <div>
      <div className="toolbar">
        <input className="search" placeholder="Tìm tộc hệ…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="trait-list">
        {list.map((t) => {
          const { intro, rows } = traitLines(t.desc);
          const bps = [...t.breakpoints].sort((a, b) => a.min - b.min);
          return (
            <section key={t.id} className="card trait-card">
              <header>
                <Img src={t.icon} alt="" size={28} className="trait-ico big" />
                <h3>{t.name}</h3>
                <div className="bp-row">
                  {bps.map((b) => (
                    <span key={b.min} className={`bp ${styleClass(b.style)}`}>
                      {b.min}
                    </span>
                  ))}
                </div>
              </header>
              <p className="pre">{renderDesc(intro, bps[0]?.vars ?? {})}</p>
              {rows.length > 0 && (
                <ul className="bp-list">
                  {rows.map((r, i) => (
                    <li key={i}>
                      <span className={`bp ${styleClass(bps[i]?.style ?? 0)}`}>{bps[i]?.min ?? '?'}</span>
                      <span className="pre">{renderDesc(r, bps[i]?.vars ?? {})}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mini-champs">
                {(champsByTrait.get(t.id) ?? []).map((c) => (
                  <ChampIcon key={c.id} c={c} size={36} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
