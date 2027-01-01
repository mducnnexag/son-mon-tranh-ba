# Kiểm tra model 3D

Chụp mọi model từ 8 hướng ở đúng góc camera trong game, đo bằng OpenCV, rồi vẽ bảng ảnh để xem bằng mắt.

```bash
python3 -m venv .venv && .venv/bin/pip install -r tools/model-check/requirements.txt
```

```bash
node tools/model-check/shoot.ts model-check-out
```

```bash
.venv/bin/python tools/model-check/check.py model-check-out --report model-check-out/report.md
```

Thêm một chữ sau tên thư mục ở lệnh chụp để lọc, ví dụ `hero:`. Nếu Playwright chưa có trình duyệt, chạy `npx playwright install chromium` hoặc đặt `CHROMIUM_PATH`.

Mở các file `sheet-*.png` để xem. Viền đỏ là chỗ công cụ nghi ngờ. Cột cuối là model ở đúng cỡ trên điện thoại. Nếu chỗ bị nghi là cố ý, ghi lý do vào `allow.json`:

```json
{ "Mảnh lơ lửng": { "hero:da_vo_nguyet": "vầng trăng bay sau lưng" } }
```

Kết quả từng lượt nằm ở [docs/Kiem_Tra_Model.md](../../docs/Kiem_Tra_Model.md).
