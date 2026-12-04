import { useLookup } from '../data/context';
import { useSettings, useComps } from '../data/store';
import type { Locale } from '../types';
import { RiotSettingsForm } from '../components/MetaPanel';

export function Settings({ reload, loading }: { reload: () => void; loading: boolean }) {
  const lk = useLookup();
  const [s, setS] = useSettings();
  const [comps] = useComps();
  const d = lk.data;
  return (
    <div className="settings">
      <section className="card">
        <h3>Dữ liệu game</h3>
        <label>
          Ngôn ngữ
          <select value={s.locale} onChange={(e) => setS({ ...s, locale: e.target.value as Locale })}>
            <option value="vi_vn">Tiếng Việt</option>
            <option value="en_us">English</option>
          </select>
        </label>
        <p className="small muted">
          Đang xem {d.set.mutator}: {d.champions.length} tướng, {d.traits.length} tộc hệ, {d.items.length} trang bị, {d.augments.length} lõi. Tải lúc{' '}
          {new Date(d.fetchedAt).toLocaleString('vi-VN')}.
        </p>
        <p className="small muted">
          Nguồn: {d.source === 'ddragon' ? `Riot Data Dragon ${d.version}, bổ sung từ Community Dragon` : 'Community Dragon (dự phòng)'}.
          {d.champions.every((c) => !c.traits.length) && ' Tộc hệ của tướng sẽ có sau lần đầu bấm "Cập nhật meta".'}
        </p>
        <button onClick={reload} disabled={loading}>
          {loading ? 'Đang tải…' : 'Tải lại dữ liệu'}
        </button>
      </section>
      <section className="card">
        <h3>Riot API (tự tính meta)</h3>
        <RiotSettingsForm />
      </section>
      <section className="card">
        <h3>Đội hình</h3>
        <p className="small muted">Có {comps.length} đội hình được lưu trên máy này. Dùng nút "Chia sẻ / Nhập" ở trang Đội hình để sao lưu.</p>
      </section>
      <section className="card">
        <h3>Giới thiệu</h3>
        <p className="small">
          App tra cứu chạy riêng, không đọc bộ nhớ game, không can thiệp hay tự động thao tác trong game. Dữ liệu tướng, trang bị, lõi lấy từ Riot Data Dragon và Community Dragon. Đội hình tự tính lấy từ trận đấu công khai qua Riot API.
        </p>
        <p className="small muted">
          TFT Helper không được Riot Games xác nhận và không phản ánh quan điểm của Riot Games. Teamfight Tactics và League of Legends là thương hiệu của Riot Games, Inc.
        </p>
      </section>
    </div>
  );
}
