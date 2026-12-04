import { useState } from 'react';
import { useLookup } from '../data/context';
import { renderDesc } from '../data/text';
import { Empty, Img, TIER_LABEL } from '../components/ui';

export function Augments() {
  const lk = useLookup();
  const [q, setQ] = useState('');
  const [tier, setTier] = useState(-1);
  const s = q.trim().toLowerCase();
  const list = lk.data.augments.filter(
    (a) => (tier < 0 || a.tier === tier) && (!s || a.name.toLowerCase().includes(s) || a.desc.toLowerCase().includes(s)),
  );
  const tiers = [...new Set(lk.data.augments.map((a) => a.tier))].sort();
  return (
    <div>
      <div className="toolbar">
        <input className="search" placeholder="Tìm lõi theo tên hoặc mô tả…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg">
          <button className={tier < 0 ? 'on' : ''} onClick={() => setTier(-1)}>
            Tất cả
          </button>
          {tiers.map((t) => (
            <button key={t} className={tier === t ? 'on' : ''} onClick={() => setTier(t)}>
              {TIER_LABEL[t]}
            </button>
          ))}
        </div>
        <span className="muted small">{list.length} lõi</span>
      </div>
      {list.length === 0 ? (
        <Empty>Không có lõi nào khớp.</Empty>
      ) : (
        <div className="card-grid">
          {list.map((a) => (
            <div key={a.id} className={`card aug-card tier-${a.tier}`}>
              <header>
                <Img src={a.icon} alt="" size={40} />
                <div>
                  <b>{a.name}</b>
                  <div className={`tier-label tier-${a.tier}`}>{TIER_LABEL[a.tier]}</div>
                </div>
              </header>
              <p className="pre small">{renderDesc(a.desc, a.effects)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
