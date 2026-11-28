# Off Day — demo v6

Demo web tĩnh (mở bằng `file://`, không server, không build). UI theo Figma "OFFDAY DEMO UXUI" (WIREFRAME), khung điện thoại 402×874, font Quicksand Bold (SIL OFL, nhúng sẵn trong `fonts.css`), logo "offday" bản draft.

## Chạy
1. Giải nén, mở `index.html` bằng Chrome/Edge.
2. **Enter = quét NFC** (giả lập). Trên điện thoại/chuột: chạm ô "Đã đến nơi!" thay cho Enter.
3. `index.html?reset` — xóa dữ liệu và chạy lại từ đầu. (Lưu ở localStorage key `offday_v6`.)
4. Dev: `?seed=N` (N=1..12) tạo sẵn N chuồng đã vẽ để xem nhanh Thư viện / Hành trình / Bộ sưu tập / Huy hiệu.

## Chạy trên điện thoại / máy tính
- **Máy tính (cửa sổ rộng):** demo nằm trong mockup iPhone (viền, dynamic island, thanh home), nền trung tính. Enter = quét NFC.
- **Điện thoại (cạnh ngắn ≤ 520px):** tự bỏ mockup, chạy toàn màn hình (100dvh, safe-area, không cuộn/bounce trang, không zoom trang; map vẫn pinch-zoom, vẽ bằng pointer events cảm ứng). Ô "Đã đến nơi!" chuyển nền tối + nhấp nháy, ghi "Chạm để quét NFC".
- Có meta viewport-fit=cover, apple-mobile-web-app-capable, theme-color. Có thể "Thêm vào Màn hình chính" trên iOS để chạy không thanh địa chỉ.
- **Lưu ý iOS:** mở `index.html` từ Files/AirDrop bằng Safari thường KHÔNG chạy đúng (Safari trên iOS không hỗ trợ file:// tốt: bị chặn/không lưu localStorage). Cần mở qua link http(s) (xem ghi chú hosting của người giao việc). Android Chrome mở file local qua trình quản lý file cũng hay bị hạn chế.
- Test: `scripts/test-phone.mjs` (giả lập iPhone 15 Pro / Pixel 7 / iPhone SE có cảm ứng).

## Flow
Quét mã lần 1 (popup + 6 bước hướng dẫn; Enter/Bỏ qua → vào bảng vẽ) → Bảng vẽ 60s (bút, hoàn tác, tẩy, Gợi ý 30%, nút ✓) → Kết quả (vẽ lại nét → chuyển động → "Tin tức lớn" + fact) → Đăng nhập Google (giả lập, lần đầu) → Map (zoom/pan) → Thư viện → Dẫn đường → Đến nơi → Enter → Bảng vẽ… → Hoàn thành hành trình → Hành trình (kiểu Strava) → Bộ sưu tập (carousel) → Huy hiệu. Nút ↺ ở 3 màn recap = chơi lại (về Map, giữ dữ liệu). Bộ sưu tập: tự chuyển mỗi 2s, kéo/vuốt hoặc ←/→ để lướt tay. Mỗi màn recap có nút tải: Video.mp4 / Ảnh.jpeg.

## 12 con vật (hình của Thư, Drive › Assets › Thú)
Hươu cao cổ, Voi, Tê giác, Ngựa vằn, Đà điểu, Hà mã, Vượn má trắng, Gấu mèo, Hươu, Linh dương, Kỳ đà, Nhím. Bộ đếm hiển thị x/45. Map = bản vẽ của Hai (`assets/map/tcv-map-lineart-final.png`, nhúng trong `map-data.js`). Đồ thị đường được dò theo dải xám trên map (`tools/build-graph.py` → `path-graph.js`); 6 con đặt ở 6 ngôi nhà, 6 con ở chỗ trống cạnh đường. Thuật toán dẫn đường giữ nguyên từ demo 5.

## Bản quyền tài sản
Hình 12 con vật + map (Hai) + logo draft: do team Off Day vẽ. Font Quicksand: SIL OFL 1.1 (`assets/fonts/OFL.txt`). Icon UI: bộ Material Symbols xuất từ Figma (Apache-2.0). Không có tài sản trả phí/stock nào trong thư mục.

## Tuỳ chọn / đơn giản hoá
- Không có màn Mimi, Chọn chuồng, lưới bộ sưu tập.
- Tải video dùng `MediaRecorder` (mp4 nếu Chrome hỗ trợ, không thì webm). Ảnh xuất JPEG.
- Map art, huy hiệu, fact còn thiếu (dummy 2 dòng) là tạm.
- Quãng đường/thời gian trong recap tính từ đồ thị v5 (ước lượng), không phải GPS.

## Scripts (cần `npm i puppeteer-core` + Google Chrome)
`scripts/shot-flow.mjs`, `scripts/shot-recap.mjs`, `scripts/test-enter.mjs` — chụp ảnh `screenshots/` và kiểm tra nhanh.
