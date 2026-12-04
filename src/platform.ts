/* Lớp giao tiếp với Tauri. Khi chạy trên trình duyệt thường (npm run dev) thì tự bỏ qua phần native. */

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export async function fetchJson(url: string): Promise<unknown> {
  if (isTauri) {
    const { fetch: tfetch } = await import('@tauri-apps/plugin-http');
    const res = await tfetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} khi tải ${url}`);
    return res.json();
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} khi tải ${url}`);
  return res.json();
}

export async function openMiniWindow(): Promise<void> {
  if (!isTauri) {
    window.open(`${location.pathname}#mini`, 'tft-mini', 'width=380,height=640');
    return;
  }
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
  const existing = await WebviewWindow.getByLabel('mini');
  if (existing) {
    await existing.setFocus();
    return;
  }
  const w = new WebviewWindow('mini', {
    url: 'index.html#mini',
    title: 'TFT Helper mini',
    width: 380,
    height: 640,
    minWidth: 300,
    minHeight: 300,
    alwaysOnTop: true,
    visibleOnAllWorkspaces: true,
    resizable: true,
    dragDropEnabled: false,
  });
  w.once('tauri://error', (e) => console.error('Không mở được cửa sổ mini', e));
}

export async function setAlwaysOnTop(on: boolean): Promise<void> {
  if (!isTauri) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  const w = getCurrentWindow();
  await w.setAlwaysOnTop(on);
  try {
    await w.setVisibleOnAllWorkspaces(on);
  } catch {
    /* bản cũ có thể không hỗ trợ */
  }
}

/** Gọi Riot API. Phải chạy trong app (trình duyệt thường bị chặn CORS). */
export async function riotFetch(url: string, key: string): Promise<Response> {
  if (!isTauri) throw new Error('Phần Riot API chỉ chạy trong app Mac, không chạy trên trình duyệt.');
  const { fetch: tfetch } = await import('@tauri-apps/plugin-http');
  return tfetch(url, { headers: { 'X-Riot-Token': key } });
}

export const WEB_LINKS = [
  { label: 'TFT Academy: đội hình', url: 'https://tftacademy.com/tierlist/comps' },
  { label: 'TFT Academy: lõi', url: 'https://tftacademy.com/tierlist/augments' },
  { label: 'TFT Academy: trang bị', url: 'https://tftacademy.com/tierlist/items' },
];

/** Mở một trang web trong cửa sổ riêng, mặc định luôn nổi. */
export async function openWebWindow(url: string, title = 'Web'): Promise<void> {
  if (!isTauri) {
    window.open(url, 'tft-web', 'width=520,height=860');
    return;
  }
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
  const existing = await WebviewWindow.getByLabel('web');
  if (existing) await existing.close();
  // đợi cửa sổ cũ đóng hẳn để dùng lại nhãn
  await new Promise((r) => setTimeout(r, 150));
  new WebviewWindow('web', {
    url,
    title,
    width: 520,
    height: 860,
    minWidth: 360,
    minHeight: 400,
    alwaysOnTop: true,
    visibleOnAllWorkspaces: true,
    dragDropEnabled: false,
  });
}

export async function setWebOnTop(on: boolean): Promise<boolean> {
  if (!isTauri) return false;
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
  const w = await WebviewWindow.getByLabel('web');
  if (!w) return false;
  await w.setAlwaysOnTop(on);
  return true;
}
