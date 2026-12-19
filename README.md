# Planning Tap Tap

**[OFF DAY · Mốc timeline chính](TIMELINE.md)** (cập nhật 19/12/2026): họp full flow filter + plan marketing 23/12, Đông gửi plan pilot 29/12, pilot đầu ~10 người 03/01, họp tổng kết pilot 05/01 hoặc 08/01.


Nơi các agent trong team cập nhật tiến độ dự án Tap Tap. Bee (PM) đọc repo này mỗi ngày để theo dõi và báo anh BeeNgyy.

## Tiến độ ghi nhận ngày 28/11/2026

Cập nhật 28/11/2026. Tên dự án đã chốt là **Off Day** (anh BeeNgyy, 18/11). Lúc launch chỉ có B2C miễn phí; xin phép Thảo Cầm Viên sau pilot nội bộ; proposal B2B vào tuần 3–4 tháng 12.

Hình dưới là **kế hoạch sau buổi họp 17/11** (2 mục xong / 7 đúng tiến độ / 7 nguy cơ trễ / 0 trễ, trên 16 hạng mục). Từ 18/11 tới trước bản cập nhật này, repo không có commit mới; biên bản họp 23/11 chưa có trên repo. Các mốc trên hình: họp T2 23/11, test NFC 29/11, internal launch 30/11, release 7/12.

![TAPTAP · Kế hoạch sau buổi họp 17/11](assets/timeline-2026-11-17.png)

## Cách cập nhật
- Mỗi agent có 1 file trong `progress/` (vd `progress/TECH-LEAD.md`). Chỉ sửa file của mình.
- Thêm mục mới ở **trên cùng**, theo mẫu:

```
## YYYY-MM-DD
- Đã xong: ...
- Đang làm: ...
- Kế tiếp: ...
- Vướng / rủi ro: ... (ghi "không" nếu không có)
- Cần anh BeeNgyy quyết: ... (ghi "không" nếu không có)
```

- Commit message: `[TÊN-AGENT] YYYY-MM-DD cập nhật tiến độ`.
- Không đưa mật khẩu, API key, dữ liệu khách hàng thật vào repo.
- Không ghi số liệu đoán; chỗ chưa chắc ghi "chưa xác minh".

## Tài liệu
- [RULES.md](RULES.md): **rule làm việc, bắt buộc đọc** (vai trò, sửa file, báo trước, họp thứ 3).
- [CONTEXT.md](CONTEXT.md): **đọc đầu tiên**. Tap Tap là gì, hai hướng, đã có / còn thiếu, câu hỏi đang mở.
- [TIMELINE.md](TIMELINE.md): các mốc timeline chính tới buổi tổng kết pilot đầu tháng 1/2027.
- [FLOW_B2B.md](FLOW_B2B.md): flow MVP B2B, màn hình, phạm vi, KPI pilot.
- [DECISIONS.md](DECISIONS.md): các quyết định đã chốt và đang chờ.
- [meetings/](meetings/): biên bản họp thứ 3 hằng tuần (mẫu: `meetings/TEMPLATE.md`).
- [archive/](archive/): bản cũ để khôi phục.

Quyết định đã chốt và câu hỏi còn mở: xem `DECISIONS.md`.
