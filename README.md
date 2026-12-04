# TFT Helper (macOS)

App tra cứu Đấu Trường Chân Lý / Teamfight Tactics chạy riêng trên Mac, viết bằng Tauri 2 + React.

## Tính năng

- **Đội hình**: tự tạo và xếp hạng S/A/B/C, xếp vị trí trên bàn cờ, gắn đồ, chủ lực, lõi gợi ý, ghi chú đầu trận và hướng dẫn. Chia sẻ/nhập bằng cách sao chép JSON.
- **Tướng, Tộc/Hệ, Trang bị, Lõi nâng cấp**: tra cứu theo set, có tìm kiếm và lọc.
- **Bảng ghép đồ** và công cụ "bấm 2 mảnh xem ra món gì".
- **Cửa sổ mini** luôn nổi: xem đội hình đang ghim và ghép đồ khi đang chơi. TFT cần để chế độ cửa sổ hoặc không viền.
- **Đội hình meta tự tính**: nhập Riot API key trong Cài đặt, bấm "Cập nhật meta" để app lấy trận của người chơi top server, gom thành đội hình kèm hạng trung bình, tỉ lệ top 4, đồ và lõi hay dùng.
- **Mở TFT Academy** (hoặc trang khác) trong cửa sổ riêng luôn nổi.
- Dữ liệu lấy từ Riot Data Dragon (luôn có set đang chạy), bổ sung công thức đồ và mô tả từ [Community Dragon](https://communitydragon.org). Tự tải lại mỗi 6 tiếng.

App không đọc bộ nhớ game, không can thiệp hay tự động thao tác trong game.

## Cài đặt

Tải file `.dmg` ở mục Releases (hoặc Artifacts của lượt chạy GitHub Actions), kéo app vào Applications.
App chưa được Apple ký, nên lần đầu mở macOS sẽ chặn. Bấm Xong, vào **Cài đặt hệ thống > Quyền riêng tư & Bảo mật**, kéo xuống bấm **Vẫn mở** ở dòng nói về TFT Helper. Hoặc chạy trong Terminal:

```sh
xattr -cr "/Applications/TFT Helper.app"
```

## Phát triển

Cần Node 20+ và Rust (https://rustup.rs).

```sh
npm install
npm run tauri dev      # chạy app
npm run tauri build    # đóng gói .app và .dmg
npm run dev            # chỉ chạy giao diện trên trình duyệt
```

Build tự động: đẩy tag `v*` (ví dụ `git tag v0.1.0 && git push --tags`) hoặc chạy tay workflow "Build macOS app" trên GitHub.

---

TFT Helper không được Riot Games xác nhận và không phản ánh quan điểm của Riot Games. Teamfight Tactics và League of Legends là thương hiệu của Riot Games, Inc.
