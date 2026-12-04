import { computeTraits, useLookup } from '../data/context';
import type { Comp } from '../types';
import { AugmentTip, ChampIcon, Img, ItemIcon, Tip, TraitChip } from './ui';
import { Board } from './Board';

/** Hiển thị một đội hình: tướng + đồ, tộc hệ, lõi, ghi chú. */
export function CompView({ comp, compact, showBoard }: { comp: Comp; compact?: boolean; showBoard?: boolean }) {
  const lk = useLookup();
  const traits = computeTraits(comp.units, lk).filter((t) => t.style > 0);
  const units = [...comp.units].sort((a, b) => (lk.champ.get(a.id)?.cost ?? 0) - (lk.champ.get(b.id)?.cost ?? 0));
  const otherSet = comp.setMutator && comp.setMutator !== lk.data.set.mutator;
  return (
    <div className={`comp-view ${compact ? 'compact' : ''}`}>
      {otherSet && <p className="warn small">Đội hình này tạo cho {comp.setMutator}, khác set đang xem.</p>}
      {comp.stats && (
        <div className="stat-row small">
          <span>
            Hạng TB <b>{comp.stats.avgPlace.toFixed(2)}</b>
          </span>
          <span>
            Top 4 <b>{comp.stats.top4}%</b>
          </span>
          <span>
            Top 1 <b>{comp.stats.win}%</b>
          </span>
          <span className="muted">{comp.stats.games} lần chơi</span>
        </div>
      )}
      <div className="trait-row wrap">{traits.map((t) => <TraitChip key={t.trait.id} at={t} />)}</div>
      <div className="unit-row">
        {units.map((u, i) => {
          const c = lk.champ.get(u.id);
          if (!c) return null;
          return (
            <div key={i} className={`unit ${u.carry ? 'carry' : ''}`}>
              <ChampIcon c={c} size={compact ? 40 : 50} stars={u.star} />
              <div className="unit-items">
                {u.items.map((id, k) => {
                  const it = lk.item.get(id);
                  return it ? <ItemIcon key={k} it={it} size={compact ? 14 : 17} /> : null;
                })}
              </div>
              {!compact && <span className="unit-name">{c.name}</span>}
            </div>
          );
        })}
      </div>
      {showBoard && comp.units.some((u) => u.pos) && <Board units={comp.units} size={compact ? 38 : 48} />}
      {comp.augments.length > 0 && (
        <div className="aug-chips">
          {comp.augments.map((id) => {
            const a = lk.augment.get(id);
            return a ? (
              <Tip key={id} content={<AugmentTip a={a} />}>
                <span className={`aug-chip tier-${a.tier}`}>
                  <Img src={a.icon} alt="" size={18} /> {a.name}
                </span>
              </Tip>
            ) : null;
          })}
        </div>
      )}
      {comp.early && (
        <div className="note">
          <b>Đầu trận:</b> <span className="pre">{comp.early}</span>
        </div>
      )}
      {comp.guide && (
        <div className="note">
          <b>Hướng dẫn:</b> <span className="pre">{comp.guide}</span>
        </div>
      )}
    </div>
  );
}
