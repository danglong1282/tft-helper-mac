import { useState, type ReactNode } from 'react';
import type { Augment, Champion, Item, Trait } from '../types';
import { renderDesc } from '../data/text';
import type { ActiveTrait } from '../data/context';

export function Img({ src, alt, className, size }: { src: string; alt: string; className?: string; size?: number }) {
  const [bad, setBad] = useState(false);
  if (!src || bad)
    return (
      <span className={`img-fallback ${className ?? ''}`} style={size ? { width: size, height: size } : undefined} aria-label={alt}>
        {alt.slice(0, 2)}
      </span>
    );
  return <img src={src} alt={alt} className={className} width={size} height={size} loading="lazy" onError={() => setBad(true)} draggable={false} />;
}

/* Tooltip đơn giản bám theo chuột */
export function Tip({ content, children }: { content: ReactNode; children: ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  return (
    <span
      className="tip-anchor"
      onMouseMove={(e) => setPos({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => setPos(null)}
    >
      {children}
      {pos && (
        <span
          className="tip"
          style={{
            left: Math.min(pos.x + 14, window.innerWidth - 330),
            top: pos.y + 16 > window.innerHeight - 200 ? undefined : pos.y + 16,
            bottom: pos.y + 16 > window.innerHeight - 200 ? window.innerHeight - pos.y + 10 : undefined,
          }}
        >
          {content}
        </span>
      )}
    </span>
  );
}

export function ChampIcon({ c, size = 48, stars, onClick, selected }: { c: Champion; size?: number; stars?: number; onClick?: () => void; selected?: boolean }) {
  return (
    <button type="button" className={`champ cost-${c.cost} ${selected ? 'selected' : ''}`} onClick={onClick} style={{ width: size, height: size }} title={c.name}>
      <Img src={c.icon} alt={c.name} size={size} />
      {stars && stars > 1 ? <span className="stars">{'★'.repeat(stars)}</span> : null}
    </button>
  );
}

export function ItemTip({ it }: { it: Item }) {
  return (
    <>
      <b>{it.name}</b>
      <span className="tip-desc">{renderDesc(it.desc, it.effects)}</span>
    </>
  );
}

export function ItemIcon({ it, size = 28, onClick }: { it: Item; size?: number; onClick?: () => void }) {
  return (
    <Tip content={<ItemTip it={it} />}>
      <span className={`item-icon ${onClick ? 'clickable' : ''}`} onClick={onClick} style={{ width: size, height: size }}>
        <Img src={it.icon} alt={it.name} size={size} />
      </span>
    </Tip>
  );
}

export function AugmentTip({ a }: { a: Augment }) {
  return (
    <>
      <b>{a.name}</b>
      <span className="tip-desc">{renderDesc(a.desc, a.effects)}</span>
    </>
  );
}

const STYLE_CLASS: Record<number, string> = { 1: 'bronze', 2: 'bronze', 3: 'silver', 4: 'unique', 5: 'gold', 6: 'prismatic' };
export const styleClass = (s: number) => STYLE_CLASS[s] ?? 'inactive';

export function TraitChip({ at }: { at: ActiveTrait }) {
  return (
    <Tip content={<TraitTip t={at.trait} />}>
      <span className={`trait-chip ${styleClass(at.style)}`}>
        <Img src={at.trait.icon} alt="" size={16} className="trait-ico" />
        <span>{at.count}</span> {at.trait.name}
        {at.next ? <span className="muted"> /{at.next}</span> : null}
      </span>
    </Tip>
  );
}

export function TraitTip({ t }: { t: Trait }) {
  return (
    <>
      <b>{t.name}</b>
      <span className="tip-desc">{renderDesc(t.desc, t.breakpoints[0]?.vars ?? {})}</span>
      <span className="tip-bps">{t.breakpoints.map((b) => b.min).join(' / ')}</span>
    </>
  );
}

export const TIER_LABEL: Record<number, string> = { 0: 'Khác', 1: 'Bạc', 2: 'Vàng', 3: 'Kim cương' };

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
