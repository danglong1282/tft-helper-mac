import { useRef, useState } from 'react';
import { useLookup } from '../data/context';
import { DATA_KEY, INFERRED_KEY, readLS, useComps, useLS, writeLS } from '../data/store';
import { buildMetaComps, canon, collectBoards, DEFAULT_RIOT, inferData, PLATFORMS, type Board, type RiotSettings } from '../data/riot';
import { applyInferred } from '../data/ddragon';
import { isTauri } from '../platform';
import type { GameData } from '../types';

const BOARDS_KEY = 'boards-v1';
const KEEP_MS = 21 * 24 * 3600 * 1000;

export function RiotSettingsForm() {
  const [rs, setRs] = useLS<RiotSettings>('riot', DEFAULT_RIOT);
  return (
    <div className="riot-form">
      <label>
        API key
        <input type="password" value={rs.apiKey} placeholder="RGAPI-…" onChange={(e) => setRs({ ...rs, apiKey: e.target.value })} />
      </label>
      <label>
        Máy chủ
        <select value={rs.platform} onChange={(e) => setRs({ ...rs, platform: e.target.value })}>
          {PLATFORMS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Số người chơi top
        <select value={rs.players} onChange={(e) => setRs({ ...rs, players: Number(e.target.value) })}>
          <option value={20}>20 (nhanh, khoảng 2 phút)</option>
          <option value={30}>30 (khoảng 3 phút)</option>
          <option value={50}>50 (kỹ hơn, khoảng 5 phút)</option>
          <option value={80}>80 (rất kỹ, khoảng 8 phút)</option>
        </select>
      </label>
      <p className="small muted">
        Lấy key miễn phí ở developer.riotgames.com (đăng nhập tài khoản Riot). Key bản dev hết hạn sau 24 giờ, muốn dùng lâu thì đăng ký "Personal API Key". Key chỉ lưu trên máy này.
      </p>
    </div>
  );
}

export function MetaPanel() {
  const lk = useLookup();
  const [rs] = useLS<RiotSettings>('riot', DEFAULT_RIOT);
  const [, setComps] = useComps();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ msg: string; frac: number } | null>(null);
  const [result, setResult] = useState<string>('');
  const ctrl = useRef<AbortController | null>(null);
  const boardCount = readLS<Board[]>(BOARDS_KEY, []).length;

  const run = async () => {
    if (!rs.apiKey.trim()) {
      setOpen(true);
      setResult('Nhập API key trước đã.');
      return;
    }
    setBusy(true);
    setResult('');
    ctrl.current = new AbortController();
    try {
      const known = new Set(lk.data.champions.map((c) => canon(c.id)));
      const fresh = await collectBoards(rs, known, (msg, frac) => setProgress({ msg, frac }), ctrl.current.signal);
      // gộp với dữ liệu cũ, bỏ trận quá 21 ngày
      const old = readLS<Board[]>(BOARDS_KEY, []);
      const seen = new Set(fresh.map((b) => b.m + b.p));
      const now = Date.now();
      const all = [...fresh, ...old.filter((b) => !seen.has(b.m + b.p))].filter((b) => !b.t || now - b.t < KEEP_MS).slice(0, 3000);
      writeLS(BOARDS_KEY, all);

      const inf = inferData(all, lk);
      writeLS(INFERRED_KEY, inf);
      const gd = readLS<GameData | null>(DATA_KEY, null);
      if (gd) writeLS(DATA_KEY, applyInferred(gd, inf));

      const metas = buildMetaComps(all, lk, Math.max(4, Math.round(all.length / 250)));
      setComps((list) => [...metas, ...list.filter((c) => !c.auto)]);
      setResult(`Đã phân tích ${all.length} bàn cờ từ ${new Set(all.map((b) => b.m)).size} trận, ra ${metas.length} đội hình.`);
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="card meta-panel">
      <header>
        <h3>Đội hình meta tự tính</h3>
        <span className="small muted">
          {boardCount ? `${boardCount} bàn cờ đã lưu` : 'Lấy từ trận của người chơi top server qua Riot API'}
        </span>
        <div className="spacer" />
        <button className="ghost small" onClick={() => setOpen(!open)}>
          {open ? 'Ẩn cài đặt' : 'Cài đặt'}
        </button>
        {busy ? (
          <button className="danger small" onClick={() => ctrl.current?.abort()}>
            Dừng
          </button>
        ) : (
          <button className="primary small" onClick={run} disabled={!isTauri}>
            Cập nhật meta
          </button>
        )}
      </header>
      {!isTauri && <p className="small warn">Phần này chỉ chạy trong app Mac.</p>}
      {open && <RiotSettingsForm />}
      {progress && (
        <div className="progress">
          <div className="bar" style={{ width: `${Math.round(progress.frac * 100)}%` }} />
          <span className="small">{progress.msg}</span>
        </div>
      )}
      {result && <p className="small">{result}</p>}
    </div>
  );
}
