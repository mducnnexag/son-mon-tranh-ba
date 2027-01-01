# Sơn Môn Tranh Bá

Game chiến thuật kiếm hiệp online chạy trên trình duyệt, dựng hình bằng Three.js.

- [Tài liệu thiết kế](docs/Son_Mon_Tranh_Ba.md)
- [Spec kỹ thuật](docs/Spec_Ky_Thuat.md)
- [Kiểm tra model 3D](docs/Kiem_Tra_Model.md)

Tám phái, bốn mươi hiệp khách, một bản đồ chung: dựng sơn môn, luyện đệ tử, hành quân theo thời gian thực, cướp tàn quyển của phái khác để học võ công. Có nhiệm vụ chính tuyến tám chương, nhiệm vụ ngày, bang hội và tám hoạt động. Model và âm thanh đều dựng bằng mã.

## Chạy trên máy

Cần Node.js 26 (tối thiểu 22.18).

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Điện thoại cùng mạng Wi-Fi thì mở địa chỉ "Network" mà Vite in ra. Thêm `?debug` vào địa chỉ để xem fps, số lượt vẽ và độ trễ; lúc đứng yên game cố ý chỉ vẽ 15 fps. Thêm `?mock` để xem giao diện với dữ liệu giả, không cần máy chủ.

Không có `DATABASE_URL` thì máy chủ giữ dữ liệu trong bộ nhớ và mất khi tắt. Muốn lưu thật:

```bash
DATABASE_URL=postgres://tai_khoan:mat_khau@localhost:5432/smtb npm run dev
```

## Chơi thử một mình, không cần máy chủ

```bash
npm run build:solo
```

Thư mục `apps/client/dist-solo` là một trang tĩnh, đặt ở đâu cũng chạy. Máy chủ thật nằm luôn trong trang, tiến độ lưu trong trình duyệt, mười hai hàng xóm do máy chơi. Phần Cài đặt có thêm nút tua nhanh, thông số máy và nút chép nhật ký chơi để gửi cho người làm game. Muốn vừa sửa vừa xem thì chạy `npm run dev:solo -w @smtb/client`.

## Kiểm thử

| Lệnh | Việc |
| --- | --- |
| `npm run typecheck` | Kiểm tra kiểu |
| `npm test` | Kiểm thử luật chơi, giao thức, máy chủ. Đặt `TEST_DATABASE_URL` để chạy thêm bài tắt ngang máy chủ |
| `npm run build && npm run build:solo && npm run e2e` | Mở game bằng trình duyệt thật. Lần đầu cần `npx playwright install chromium` |
| `node packages/sim/balance/run.ts` | Tỷ lệ thắng của tám phái và bốn nhánh đệ tử |
| `node packages/sim/balance/pacing.ts 3` | Nhịp chơi ba ngày đầu. Thêm `--crowd 100` để thử 100 người chung một thế giới |
| `node tools/bots.ts --count 100 --minutes 1` | Thử tải. Bật máy chủ với `RELAX_LIMITS=1` trước, và đừng bật biến này trên máy thật |
| `node tools/browser-check/run.ts webkit` | Người mới chơi tới trận đầu trên WebKit, nhân của Safari. Đổi thành `firefox` để thử Firefox. Cách cài ghi ở đầu file |
| [`tools/model-check`](tools/model-check/README.md) | Đo model 3D bằng OpenCV |

## Triển khai

Cần một máy có Docker và một tên miền đã trỏ về máy đó.

```bash
cp deploy/.env.example deploy/.env
```

Điền `DB_PASSWORD` và `SITE_ADDRESS` trong `deploy/.env`, rồi chạy lệnh dưới. Cập nhật bản mới cũng dùng lệnh này.

```bash
docker compose -f deploy/compose.yaml up -d --build
```

**Nhớ đặt mã mời.** Để trống `INVITE_CODES` và chưa tạo mã nào thì ai có đường dẫn cũng vào được.

Caddy tự lấy chứng chỉ HTTPS. Kiểm tra máy chủ ở `/healthz`: trả về 200 là giờ giang hồ đang chạy, 503 là đang dừng vì không ghi được dữ liệu.

### Quản trị

Tạo 20 mã mời, mỗi mã dùng một lần:

```bash
docker compose -f deploy/compose.yaml exec server node apps/server/src/admin.ts invite --uses 1 --count 20
```

| Lệnh | Việc |
| --- | --- |
| `invites`, `revoke <mã>` | Xem và thu hồi mã mời |
| `players` | Liệt kê người chơi |
| `recovery <người chơi>` | Cấp lại mã khôi phục cho người bị mất |
| `mute <người chơi> <phút>` | Cấm chat |
| `ban <người chơi> <ngày>` | Khóa tài khoản và ngắt kết nối, `0` là mở khóa |
| `gift <người chơi hoặc all> <thứ> <số> ["lời"]` | Tặng tài nguyên, vật phẩm. Gõ `gift` để xem danh sách |
| `report [--hours 72]` | Đọc số liệu: có vui không, vướng ở đâu, tám phái cân bằng chưa, máy chạy nổi không |
| `reset --yes` | Dựng lại thế giới, **xóa mọi sơn môn**, giữ tài khoản và mã mời |
| `say "<lời nhắn>"` | Báo cho mọi người đang chơi |

## Cấu trúc

```
apps/client       Trình duyệt: Three.js, Preact
apps/server       Máy chủ: Fastify, WebSocket, PostgreSQL
packages/sim      Luật chơi thuần, dùng chung hai phía
packages/protocol Tin nhắn giữa trình duyệt và máy chủ
packages/config   Các con số cân bằng
packages/text     Lời văn: cốt truyện, nhiệm vụ, tên gọi
tools             Bot thử tải, kiểm tra model, chạy thử trên Safari và Firefox
e2e               Kiểm thử bằng trình duyệt
deploy            Docker và Caddy
```
