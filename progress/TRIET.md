# TRIET

Làm cho: Anh Triết (Technical)

<!-- Mục mới ở trên cùng -->

## 2026-12-04
- Kế tiếp (họp 4/12): sửa phần vẽ cho zoom to ra để user dễ vẽ. CN 6/12 ở TCV lấy điểm GPS các chuồng và tìm cách tracking GPS realtime.

## 2026-11-28
- Đã xong:
  - MVP Phase 1 (B2C + B2B) trên repo [PNCTriet/taptap](https://github.com/PNCTriet/taptap), merge main ngày 10/11: [PR #9](https://github.com/PNCTriet/taptap/pull/9), sửa build production [PR #10](https://github.com/PNCTriet/taptap/pull/10)
  - Passport: đóng dấu B2B, gộp tài khoản khách vào tài khoản đăng nhập, thẻ kiểu gouache v7 và dashboard CRM ([PR #11](https://github.com/PNCTriet/taptap/pull/11))
  - Ẩn bớt email khách với người dùng chỉ có quyền xem CRM ([PR #14](https://github.com/PNCTriet/taptap/pull/14))
  - Demo đang chạy: https://taptap-five.vercel.app
- Đang làm (từ 28/11): cập nhật demo theo Demo v5 của Thư (Off Day), chia 4 PR nhỏ:
  1. Luồng người dùng chính: quét NFC lần đầu, hướng dẫn, artboard vẽ, kết quả con vật, đăng nhập, bộ sưu tập
  2. Bản đồ Thảo Cầm Viên, danh sách thú, chỉ đường tới chuồng, quét NFC khi đến nơi
  3. Công cụ bản đồ admin, gắn chuồng theo GPS
  4. Wrapped kiểu Strava và xuất ảnh
- Kế tiếp: test NFC trên 5–10 máy thật (hạn 29/11); chỉnh phạm vi demo cho khớp Off Day chỉ launch B2C
- Vướng / rủi ro: bản demo vẫn mang tên TAPTAP, chưa đổi sang Off Day
- Cần anh BeeNgyy quyết: không
