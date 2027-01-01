# Kiểm tra model 3D

Chụp model từ 8 hướng ở đúng góc camera trong game, đo bằng OpenCV, rồi vẽ bảng ảnh để xem bằng mắt.

```bash
python3 -m venv .venv && .venv/bin/pip install -r tools/model-check/requirements.txt
```

```bash
node tools/model-check/shoot.ts model-check-out
```

```bash
.venv/bin/python tools/model-check/check.py model-check-out --report model-check-out/report.md
```

Nếu Playwright chưa có trình duyệt, chạy `npx playwright install chromium` hoặc đặt `CHROMIUM_PATH`.

## Chỉ chụp phần đang làm

Thêm một hoặc nhiều mẫu sau tên thư mục. `*` là đoạn bất kỳ, và `hero:<phái>` là cả năm người của phái đó:

```bash
node tools/model-check/shoot.ts model-check-out/vo-dang hero:vo_dang "building:*:vo_dang" --size 320
```

- `--size` là bề rộng một ô ảnh, mặc định 160. Để 320 khi muốn soi mặt và tay. Số đo ở cỡ khác có thể lệch chút ít, nên chỗ sát ngưỡng phải lấy theo cỡ mặc định.
- Mỗi lần chạy tự tìm cổng trống và dùng bộ nhớ đệm riêng. Nhiều người chụp cùng lúc được, miễn là mỗi người một thư mục.

## Kiểm tra khuôn mặt

Thêm `--faces` vào cả hai lệnh. Chỉ hiệp khách và đầu lĩnh sơn tặc có bước này:

```bash
node tools/model-check/shoot.ts model-check-out/mat hero: --faces
```

```bash
.venv/bin/python tools/model-check/check.py model-check-out/mat --faces
```

Mở `sheet-face-*.png`: mỗi người có mặt chính diện, mặt nghiêng và cỡ nhỏ như trên thẻ. Trong từng ảnh `*.face.png`, hai ô cuối tô mắt màu đỏ, miệng màu lục: ô trước là khi không có gì che, ô sau là khi có tóc, râu, mũ. Ngưỡng nằm ở đầu `faces.py`.

Công cụ chỉ nhận ra mặt vẽ bằng `face()` trong `heroes/parts.ts`.

## Đọc bảng ảnh

Mở các file `sheet-*.png`. Viền đỏ là chỗ công cụ nghi ngờ. Từ trái sang phải:

1. Chân dung, chỉ hiệp khách mới có.
2. Bốn hướng ở cỡ lớn. Cạnh tên là số tam giác của bản gần và bản xa.
3. Bản xa ở cỡ lớn, nếu có.
4. Đúng cỡ trên điện thoại, kèm bóng đen. Hàng dưới là bản xa.

Khi bản xa chưa giống bản gần, xem thêm `far-diff.png`: đỏ là phần bản xa còn thiếu, lam là phần thừa.

Nếu chỗ bị nghi là cố ý, ghi lý do vào `allow.json`:

```json
{ "Mảnh lơ lửng": { "hero:da_vo_nguyet": "vầng trăng bay sau lưng" } }
```

Với bản xa, thêm ` (bản xa)` sau mã model. Ngưỡng nằm ở đầu `check.py`, ngân sách tam giác ở `apps/client/src/models/budget.ts`.

Kết quả từng lượt nằm ở [docs/Kiem_Tra_Model.md](../../docs/Kiem_Tra_Model.md).
