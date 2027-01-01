# Sơn Môn Tranh Bá

Game chiến thuật kiếm hiệp online chạy trên trình duyệt, dựng hình bằng Three.js.

- [Tài liệu thiết kế](docs/Son_Mon_Tranh_Ba.md)
- [Spec kỹ thuật](docs/Spec_Ky_Thuat.md)

**Đang ở mốc M0:** mở trang thấy mặt đất 3D và giờ giang hồ chạy theo máy chủ. Chưa có lối chơi.

## Chạy trên máy

Cần Node.js 26 (tối thiểu 22.18).

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Điện thoại cùng mạng Wi-Fi thì mở địa chỉ "Network" mà Vite in ra. Thêm `?debug` vào địa chỉ để xem fps, số lượt vẽ và độ trễ; lúc đứng yên game cố ý chỉ vẽ 15 fps.

Không có `DATABASE_URL` thì máy chủ giữ dữ liệu trong bộ nhớ và mất khi tắt. Muốn lưu thật:

```bash
DATABASE_URL=postgres://tai_khoan:mat_khau@localhost:5432/smtb npm run dev
```

## Kiểm thử

| Lệnh | Việc |
| --- | --- |
| `npm run typecheck` | Kiểm tra kiểu |
| `npm test` | Kiểm thử luật chơi, giao thức, máy chủ. Đặt `TEST_DATABASE_URL` để chạy thêm bài tắt ngang máy chủ |
| `npm run build && npm run e2e` | Mở game bằng trình duyệt thật. Lần đầu cần `npx playwright install chromium` |

## Triển khai

Cần một máy có Docker và một tên miền đã trỏ về máy đó.

```bash
cp deploy/.env.example deploy/.env
```

Điền `DB_PASSWORD` và `SITE_ADDRESS` trong `deploy/.env`, rồi chạy lệnh dưới. Cập nhật bản mới cũng dùng lệnh này.

```bash
docker compose -f deploy/compose.yaml up -d --build
```

Caddy tự lấy chứng chỉ HTTPS. Kiểm tra máy chủ ở `/healthz`: trả về 200 là giờ giang hồ đang chạy, 503 là đang dừng vì không ghi được dữ liệu.

## Cấu trúc

```
apps/client       Trình duyệt: Three.js, Preact
apps/server       Máy chủ: Fastify, WebSocket, PostgreSQL
packages/sim      Luật chơi thuần, dùng chung hai phía
packages/protocol Tin nhắn giữa trình duyệt và máy chủ
packages/config   Các con số cân bằng
e2e               Kiểm thử bằng trình duyệt
deploy            Docker và Caddy
```
