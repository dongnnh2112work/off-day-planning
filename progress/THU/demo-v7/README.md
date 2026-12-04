# Off Day — demo 7

Demo web tĩnh (mở bằng `file://`, không server, không build). UI theo Figma "WIREFRAME v2" (đen/trắng, nét vẽ tay). Một bản tự nhận máy: toàn màn hình trên điện thoại, mockup iPhone trên máy tính. Font Quicksand Bold (SIL OFL, nhúng trong `fonts.css`), logo "offday" bản draft.

localStorage: `offday_v7`.

## Chạy
1. Giải nén, mở `index.html` bằng Chrome/Edge.
2. **Enter = quét NFC** (giả lập). Trên điện thoại/chuột: chạm ô "Đã đến nơi!" thay cho Enter.
3. `index.html?reset` — xóa dữ liệu và chạy lại từ đầu.
4. Dev: `?seed=N` (N=1..12) tạo sẵn N con đã vẽ (dùng hình của Thư, hiện đủ nét) để xem nhanh Thư viện / Hành trình / Bộ sưu tập / Huy hiệu.

## Chạy trên điện thoại / máy tính
- **Máy tính (cạnh ngắn > 520px):** demo nằm trong mockup iPhone (viền, dynamic island, thanh home). Enter = quét NFC.
- **Điện thoại (cạnh ngắn ≤ 520px):** tự bỏ mockup, chạy toàn màn hình. Cả khung Figma 402×874 (phần nhìn thấy y 48..874) được phóng **đều theo tỉ lệ** cho vừa màn hình và căn giữa (`fit-mode`), không dàn lại bố cục → giữ đúng vị trí, tỉ lệ của v2, không có dải trắng lớn. Nền dim và map tràn ra hết màn hình. Xoay ngang: khung thu nhỏ theo chiều cao, map vẫn phủ cả chiều ngang.
- Có meta viewport-fit=cover, apple-mobile-web-app-capable, theme-color. Có thể "Thêm vào Màn hình chính" trên iOS.
- **Lưu ý iOS:** mở `index.html` từ Files/AirDrop bằng Safari thường không chạy đúng (Safari iOS hạn chế `file://` / localStorage). Cần mở qua link http(s). Android Chrome mở file local cũng hay bị hạn chế.

## Flow
Quét lần 1 → 6 bước hướng dẫn (bước cuối: nút "Bắt đầu", ẩn "Bỏ qua") → Bảng vẽ 60 giây (bút, tẩy, hoàn tác, gợi ý 15%, nét 8px, nút "Hoàn thành") → Kết quả (vẽ lại nét → 3 kiểu chuyển động + pháo hoa bung ra từ nét vẽ → "Tin tức lớn") → Đăng nhập Google (giả lập, lần đầu) → Map (pinch/pan, phủ kín màn hình) → Thư viện (cuộn dọc trong thẻ, 1/12) → chạm chuồng trên map → thẻ Map 2 (khoảng cách, thời gian, Dẫn đường) → Đến nơi → Enter → Bảng vẽ… → Hoàn thành hành trình → Hành trình kiểu Strava (phát lại đường đi) → Bộ sưu tập (carousel: vào từ trái, phóng giữa, thu nhỏ thoát phải; mỗi con khoảng 2 giây) → Huy hiệu.

Nút ↺ ở các màn recap = về Map, giữ dữ liệu. Bộ sưu tập: kéo/vuốt hoặc ←/→. Mỗi màn recap có nút tải: Video.mp4 / Ảnh.jpeg.

Chỉ 12 ô chuồng bấm được; các oval xám trang trí không tương tác.

## 12 con vật (hình của Thư, Drive › Assets › Thú)
Hươu cao cổ, Voi, Tê giác, Ngựa vằn, Đà điểu, Hà mã, Vượn má trắng, Gấu mèo, Hươu, Linh dương, Kỳ đà, Nhím. Bộ đếm luôn là x/12.

Map = bản vẽ của Thư (lớp không có con vật), **cắt sát theo nét vẽ** (bỏ viền trong suốt), nhúng trong `map-data.js`, 1715×1085. Vùng map bắt đầu ngay dưới logo và phủ kín tới đáy/2 cạnh màn hình (cover, không contain); giới hạn kéo/zoom theo nét vẽ trong các cột đang nhìn thấy nên không lộ khoảng trắng dưới header. Kích thước vùng map được đo lại mỗi lần mở map, khi resize, khi `visualViewport` đổi (thanh URL ẩn/hiện) và khi xoay máy. Không có nhãn tên con vật trên map (đúng v2).

Đường đi được **vẽ lại theo đúng lối đi trên map của Thư** (`tools/trace-graph.py` → `path-graph.js`, 337 điểm / 339 đoạn, bám tâm lối đi; ảnh kiểm tra: `review/graph-retraced.png`). Khoảng cách theo mét, thời gian ≈ khoảng cách / 80 m/phút — ước lượng, không phải GPS.

## Tài sản v2 (Figma WIREFRAME v2, xuất nguyên bản)
`assets/v2/*.svg`: khung bảng vẽ, thanh thời gian, bút/tẩy/hoàn tác ở cả trạng thái thường và đang chọn, bóng đèn tắt/bật, thẻ hướng dẫn + vệt highlight + icon highlight, thẻ đăng nhập, nút Thư viện / Vị trí, ô "Gần bạn nhất", thẻ Thư viện, thẻ Map 2, thẻ xác nhận, thẻ tải xuống, ô thống kê, khung Hành trình và các icon (đóng, phát lại, tải, video, ảnh, dẫn đường). Đặt đúng toạ độ Figma trong `v2.css`. Không còn viền vẽ tay tự sinh.

Pháo hoa ở màn Kết quả dùng **18 mảnh confetti của Thư** (Figma Showcase, Group 30 → `confetti-data.js`): bung ra từ nét vẽ của người chơi, vượt nhẹ rồi về đúng vị trí thiết kế; sau đó cứ ~1,7 giây lại có một chùm nhỏ bung ra theo kiểu "confetti burst" (bay ra, chậm dần, xoay, mờ dần).

Độ mờ: con đã vẽ 100%, chưa vẽ 15% ở mọi nơi (Thư viện, map).

Cổng vào: Cổng A. Con bắt đầu: Hươu cao cổ.

## Bản quyền tài sản
Hình 12 con vật + map + logo draft: do team Off Day vẽ. Font Quicksand: SIL OFL 1.1 (`assets/fonts/OFL.txt`). Icon UI: Material Symbols xuất từ Figma WIREFRAME v2 (Apache-2.0). Không dùng icon Colourbox (nội bộ). Không có tài sản trả phí/stock trong thư mục.

## Tuỳ chọn / đơn giản hoá
- Không có màn Profile (đã bỏ khỏi v2).
- Tải video dùng `MediaRecorder` (mp4 nếu Chrome hỗ trợ, không thì webm). Ảnh xuất JPEG.
- Một số fact còn thiếu (dùng câu dự phòng).
- Huy hiệu dùng khung xám placeholder theo wireframe ("Hình người dùng vẽ").
- Quãng đường/thời gian tính từ đồ thị vẽ tay, không phải GPS.
- Chưa test trên máy thật; chưa deploy hosting.

## Cấu trúc (bản deploy)
`index.html`, `styles.css`, `v2.css`, `fonts.css`, `app.js`, `config7.js`, `animals-data.js`, `map-data.js`, `path-graph.js`, `confetti-data.js`, `v2-data.js`, `assets/` (gồm `assets/v2/`).

Kiểm tra: `screenshots/` (390×844, kèm desktop-* và landscape-*), `review/after/contact-sheet-after-360x780.png` (Figma v2 ↔ demo 360×780), `review/after/map-fill/` (map ở 360×780, 390×844, 412×915, 360×700 có thanh URL, và resize sau khi mở).

Lưu ý: không chạy lại `tools/build-v7-data.py` (sẽ ghi đè map đã cắt và đồ thị mới).


## Vòng 2 (phản hồi của Thư)
- Nét vẽ 12px (ở bảng 361px); bóng đèn gợi ý bật = vector bóng đèn đặc của v2, 100% opacity.
- Map: có thêm khoảng trắng phía dưới để kéo map lên khỏi ô "Gần bạn nhất" và nút Hoàn thành; phía trên vẫn bắt đầu ngay dưới logo.
- Showcase: con vật người dùng vẽ lớn hơn 20%.
- Recap map: bản đồ + đường đi được cắt trong khung v2 (bo góc, có lề); luôn hiện đủ lộ trình.
- Hộp tải xuống: tiêu đề và 2 lựa chọn căn giữa theo v2.
- Ảnh/video tải xuống vẽ lại theo v2: logo 92×42, tiêu đề 24px, hộp thống kê + khung vẽ tay của Thư, chữ #1d1b20; bỏ chữ "offday" cuối ảnh, bỏ hộp tím. Mẫu: `review/after2/exports/`.
- Huy hiệu: nút Phát lại (129,786) và Tải xuống (225,786) đúng v2; v2 không có nút Tiếp tục ở màn này. Khung xám giữ làm chỗ cho hình người dùng (v2 để trống).
