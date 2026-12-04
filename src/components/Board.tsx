import { useLookup } from '../data/context';
import type { CompUnit } from '../types';
import { Img } from './ui';

export const ROWS = 4;
export const COLS = 7;

/** Bàn cờ lục giác 4x7. Hàng 0 là hàng trên cùng (xa đối thủ nhất là hàng 3). */
export function Board({
  units,
  selected,
  onHex,
  size = 52,
}: {
  units: CompUnit[];
  selected?: number | null;
  onHex?: (row: number, col: number) => void;
  size?: number;
}) {
  const lk = useLookup();
  const at = (r: number, c: number) => units.findIndex((u) => u.pos?.row === r && u.pos?.col === c);
  return (
    <div className="board" style={{ ['--hex' as string]: `${size}px` }}>
      {Array.from({ length: ROWS }, (_, r) => (
        <div key={r} className={`board-row ${r % 2 ? 'odd' : ''}`}>
          {Array.from({ length: COLS }, (_, c) => {
            const idx = at(r, c);
            const u = idx >= 0 ? units[idx] : null;
            const ch = u ? lk.champ.get(u.id) : null;
            return (
              <button
                key={c}
                type="button"
                className={`hex ${ch ? `filled cost-${ch.cost}` : ''} ${idx >= 0 && idx === selected ? 'selected' : ''} ${onHex ? '' : 'static'}`}
                onClick={() => onHex?.(r, c)}
                title={ch?.name}
              >
                {ch && <Img src={ch.icon} alt={ch.name} />}
                {u && u.star > 1 && <span className="hex-stars">{'★'.repeat(u.star)}</span>}
                {u && u.items.length > 0 && (
                  <span className="hex-items">
                    {u.items.map((it, i) => {
                      const item = lk.item.get(it);
                      return item ? <Img key={i} src={item.icon} alt={item.name} size={Math.round(size / 3.6)} /> : null;
                    })}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
