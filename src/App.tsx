import { DataProvider } from './data/context';
import { useGameData, useLS } from './data/store';
import { Comps } from './pages/Comps';
import { Champions } from './pages/Champions';
import { Traits } from './pages/Traits';
import { Items } from './pages/Items';
import { Augments } from './pages/Augments';
import { Settings } from './pages/Settings';
import { Mini } from './Mini';
import { openMiniWindow, openWebWindow, WEB_LINKS } from './platform';

const PAGES = [
  ['comps', 'Đội hình', '⚔'],
  ['champions', 'Tướng', '♟'],
  ['traits', 'Tộc / Hệ', '◈'],
  ['items', 'Trang bị', '⚒'],
  ['augments', 'Lõi nâng cấp', '✦'],
  ['settings', 'Cài đặt', '⚙'],
] as const;
type Page = (typeof PAGES)[number][0];

export default function App() {
  const isMini = location.hash === '#mini';
  const { data, loading, error, reload } = useGameData();
  const [page, setPage] = useLS<Page>('page', 'comps');

  if (!data) {
    return (
      <div className="loading-screen">
        <div className="logo">TFT Helper</div>
        {error ? (
          <>
            <p className="warn">Không tải được dữ liệu: {error}</p>
            <button onClick={reload}>Thử lại</button>
          </>
        ) : (
          <p className="muted">Đang tải dữ liệu tướng, trang bị, lõi… (lần đầu hơi lâu)</p>
        )}
      </div>
    );
  }

  return (
    <DataProvider data={data}>
      {isMini ? (
        <Mini />
      ) : (
        <Shell page={page} setPage={setPage} loading={loading} error={error} reload={reload} setLabel={`${data.set.mutator}`} />
      )}
    </DataProvider>
  );
}

function Shell({
  page,
  setPage,
  loading,
  error,
  reload,
  setLabel,
}: {
  page: Page;
  setPage: (p: Page) => void;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setLabel: string;
}) {
  return (
    <div className="shell">
      <nav className="side">
        <div className="logo">TFT Helper</div>
        {PAGES.map(([k, label, icon]) => (
          <button key={k} className={`nav ${page === k ? 'on' : ''}`} onClick={() => setPage(k)}>
            <span className="nav-ico">{icon}</span> {label}
          </button>
        ))}
        <div className="spacer" />
        <div className="side-links">
          <div className="small muted">Mở web (cửa sổ luôn nổi)</div>
          {WEB_LINKS.map((l) => (
            <button key={l.url} className="link small" onClick={() => openWebWindow(l.url, l.label)}>
              ↗ {l.label}
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => openMiniWindow()}>
          Mở cửa sổ mini
        </button>
        <div className="side-foot small muted">
          {setLabel}
          {loading && ' · đang cập nhật…'}
          {error && <span className="warn"> · lỗi cập nhật</span>}
        </div>
      </nav>
      <main className="content">
        {page === 'comps' && <Comps />}
        {page === 'champions' && <Champions />}
        {page === 'traits' && <Traits />}
        {page === 'items' && <Items />}
        {page === 'augments' && <Augments />}
        {page === 'settings' && <Settings reload={reload} loading={loading} />}
      </main>
    </div>
  );
}
