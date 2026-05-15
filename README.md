# Vietopoly - Full Source MVP

## v1.9 - Big board, ownership color, takeover, doubles rule

Bản v1.9 cập nhật theo yêu cầu mới:

- Bàn cờ lớn hơn đáng kể, panel người chơi và nhật ký được thu nhỏ và dời sang phải.
- Modal mua/nâng cấp/mua lại bị khóa trong lúc animation online đang chạy; popup chỉ hiện sau khi xúc xắc 3D và token di chuyển xong.
- Tất cả ô công trình chưa có chủ dùng cùng một màu trung tính. Khi có người mua, toàn bộ ô đổi sang màu sáng của player sở hữu.
- Mỗi ô công trình có mô hình landmark pseudo-3D vẽ bằng code; cấp nhà hiển thị bằng các chấm/vạch ở dưới ô.
- Thêm cơ chế tung 2 xúc xắc giống nhau thì được đi tiếp.
- Nếu tung đôi 3 lần liên tiếp thì bị đưa vào Nhà tù Cali.
- Khi giẫm lên công trình đối thủ: vẫn trả tiền thuê trước, sau đó có thể mua lại công trình với giá bằng 130% tổng vốn chủ cũ đã đầu tư: `giá mua gốc + cấp nhà * chi phí nâng cấp`.
- Bot AI biết cân nhắc mua lại công trình đối thủ.
- Giá đất, phí thuê và phí nâng cấp vẫn tăng dần theo thứ tự ô từ 0 đến 27.

Kiểm tra đúng bản ở đầu màn chơi:

```text
VIETOPOLY v1.9 • BIG BOARD + PROPERTY TAKEOVER
```

## v1.8 - popup mua nhà hiện sau animation

Bản này sửa phần online: server gửi kèm `action` metadata cho mỗi state update, client xếp hàng các state online và phát animation lần lượt thay vì render đè ngay. Nhờ vậy chế độ Online cũng có hiệu ứng tung xúc xắc 3D, token di chuyển từng ô, âm thanh xúc xắc/di chuyển, và bot online không còn bị tua nhanh làm mất animation.

Các điểm chính:

- `match:state` có thêm `action: { type, actorId, actorName, source, seq }`.
- Client dùng queue `remoteStateQueue` để xử lý từng action online theo thứ tự.
- Bot server được delay thêm để người chơi nhìn kịp hiệu ứng.
- `lastRoll` trong rules engine có thêm `actorId` và `turn` để client suy luận animation chính xác hơn.

Kiểm tra đúng bản ở đầu màn chơi:

```text
VIETOPOLY v1.8 • MODAL AFTER ANIMATION
```


Đây là bộ source game web **Cờ Tỷ Phú Việt Nam** theo kiểu Business Tour/Monopoly-like nhưng không sao chép asset hay thương hiệu. Bản này tập trung vào **core game chạy được** trước: chọn nhân vật, chọn mode, offline với 3 bot AI heuristic, online room tối đa 4 người, bàn cờ 2D cute, mua đất, trả thuê, nâng cấp, sự kiện, thuế, Nhà tù Cali, phá sản, winner screen, server realtime và khung deploy Ubuntu.

## 1. Công nghệ chính

- Frontend game: **Phaser 3 + Vite**
- Admin monitoring riêng: **Vite vanilla dashboard** ở `apps/admin`
- Realtime online: **Node.js + Express + Socket.IO**
- Core rules: package dùng chung `@vietopoly/rules-engine`
- Offline bot: heuristic AI chạy trong client, dùng cùng rules engine
- Deploy: Docker Compose + Nginx reverse proxy
- Mở rộng Ubuntu: PostgreSQL, Redis, monitoring, SSH users, UFW, systemd

## 2. Chạy local trên máy cá nhân

Cài Node.js 20+ rồi chạy:

```bash
npm install
npm run dev
```

Lệnh trên chạy 3 tiến trình: game client, admin dashboard và server.

Mở game:

```text
http://localhost:5173
```

Mở admin monitoring riêng:

```text
http://localhost:5174
```

Server Socket.IO chạy tại:

```text
http://localhost:3000
```

## 3. Test rules engine

```bash
npm test
npm run check
```

## 4. Chạy bằng Docker Compose trên Ubuntu hoặc máy local

```bash
cd infra
cp .env.example .env
sudo docker compose up -d --build
```

Mở game:

```text
http://localhost
```

Mở admin monitoring riêng:

```text
http://localhost/admin/
```

## 5. Chức năng đã có

- Màn hình chọn nhân vật với 8 nhân vật placeholder.
- Màn hình chọn chế độ Offline / Online.
- Offline: 1 người chơi + 3 bot.
- Online: tạo phòng, join phòng bằng mã room, host start game, tự fill bot nếu thiếu người để demo được ngay.
- Board 28 ô theo vòng vuông, chủ đề địa danh Việt Nam.
- Luật: đi qua Start nhận tiền, mua tài sản, trả thuê, nâng cấp công trình, ô may rủi, ô thuế, phá sản, xác định người thắng.
- Nhà tù Cali: đi vào tù bị giữ 3 lượt; tới lượt có thể trả 200K để ra ngay hoặc tung đôi để thoát; thẻ Cơ Hội có thể cho thẻ ra tù miễn phí dùng tự động ở lần vào tù tiếp theo.
- Animation cải thiện: tung xúc xắc có hiệu ứng, token di chuyển theo từng ô, click button có bounce, bot thao tác chậm hơn để người chơi quan sát.
- Board đã thu nhỏ để không bị khuất ở canvas 1280x720.
- UI popup mua/nâng cấp tài sản tương tự game tham chiếu.
- Log sự kiện trận đấu.
- Source infra gồm Dockerfile, compose, Nginx config, PostgreSQL schema, systemd sample.

## 6. Phân vai team 4 người

- Thành viên 1: `packages/rules-engine` và bot AI.
- Thành viên 2: `apps/client/src/scenes` UI/UX, animation, art.
- Thành viên 3: `apps/server` online room, API, auth, DB.
- Thành viên 4: `infra` Ubuntu, Docker, Nginx, monitoring, security.

## 7. Ghi chú bản quyền

Bản này dùng đồ họa vẽ bằng code placeholder. Khi thay asset thật, ưu tiên tự vẽ hoặc dùng asset CC0/free rõ giấy phép. Không dùng ảnh, nhân vật, logo, UI gốc của Business Tour.

## v1.2 - UI balance, audio, and Cali Jail polish

Bản v1.2 cải thiện phần nhìn/nghe cho màn chơi chính:

- Cân lại bố cục màn GameScene: bàn cờ nhỏ hơn, panel người chơi và nhật ký rộng hơn, các nút thao tác nằm gọn dưới bàn cờ.
- Nhà tù Cali được chuyển vào đúng vị trí thay thế Kinh thành Huế cũ và hiển thị rõ chữ `NHÀ TÙ CALI` trên tile.
- Kinh thành Huế được chuyển sang vị trí thay thế Tháp Chăm Po Nagar.
- Ô trước Nhà tù Cali được đổi thành Cầu Vàng Bà Nà để không bị trùng jail.
- Thêm nhạc nền procedural/chiptune tự tạo bằng Web Audio API, không cần file mp3 và không vướng bản quyền.
- Thêm SFX click chuột, tung xúc xắc, di chuyển nhân vật, mua/nâng cấp/trả tiền, vào tù.
- Thêm nút bật/tắt âm thanh ở góc phải trên.
- Animation xúc xắc được đổi sang kiểu giả lập 3D cube, có mặt trước/mặt trên/mặt bên và pips.

Nếu không nghe thấy nhạc ngay khi vào game, hãy click một nút bất kỳ trong game. Trình duyệt thường chỉ cho phát âm thanh sau thao tác người dùng đầu tiên.


## v1.4 - Balanced board + louder music

- Sửa lỗi nền trắng/kem trong bàn cờ bị đè lên các ô ở cạnh phải và cạnh dưới.
- Thu nhỏ và đặt lại panel trung tâm để nằm gọn trong lòng bàn cờ.
- Tăng âm lượng nhạc nền procedural, thêm bass/melody rõ hơn và SFX lớn hơn.
- Giữ cơ chế audio 100% tự sinh bằng Web Audio API để không vướng bản quyền MP3.
- Nhãn kiểm tra phiên bản trên màn hình: `VIETOPOLY v1.4 • BALANCED BOARD + LOUDER MUSIC`.


## v1.4.1 hotfix

- Fix lỗi `gap is not defined` khi vào GameScene sau khi chọn chế độ.
- Giữ nguyên balanced board và louder music của v1.4.

## v1.5 - Bước tiếp theo sau core game: Admin + Observability

Sau khi core gameplay đã ổn, bước tiếp theo trong lộ trình là biến project thành một dịch vụ game có thể quản lý trên Ubuntu Server.
Bản v1.5 bổ sung:

- Màn hình **QUẢN TRỊ SERVER** ngay trong game.
- API admin: `/api/admin/summary`, `/api/admin/rooms`, `/api/admin/matches`.
- Admin action: kết thúc/xóa room online từ dashboard.
- Match history lưu tại `apps/server/data/match-history.json`.
- Prometheus metrics tại `/metrics` để Grafana/Prometheus scrape.
- Biến môi trường `ADMIN_TOKEN` để khóa admin API khi host thật.

Chạy local:

```bash
npm run dev
```

Mở game: `http://localhost:5173/?v=15`

Mở admin trong game: **Chọn chế độ → QUẢN TRỊ SERVER**.

Nếu bật token:

```bash
ADMIN_TOKEN=123456 npm run dev:server
```

Khi vào Admin, bấm nút **TOKEN** và nhập `123456`.

Health/metrics:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/metrics
curl http://localhost:3000/api/admin/summary
```


## v1.6 - Tách Admin Monitoring ra khỏi game

Bản v1.6 sửa đúng yêu cầu: **admin không còn nằm trong scene game Phaser**. Thay vào đó project có một web app riêng tại `apps/admin`.

### Chạy local

```bash
npm run dev
```

Mở game:

```text
http://localhost:5173
```

Mở dashboard admin riêng:

```text
http://localhost:5174
```

Nếu chỉ muốn chạy game + server, không chạy admin:

```bash
npm run dev:game
```

Nếu chỉ muốn chạy admin:

```bash
npm run dev:admin
```

### Dashboard admin riêng có gì?

- Không dùng Phaser, không nằm trong game.
- Trang quản trị kiểu web dashboard riêng.
- Xem room online, lobby/running, số người chơi, bot, actions, match history.
- Realtime refresh mỗi 3 giây.
- Biểu đồ nhỏ theo thời gian để nhìn server có activity hay không.
- Nút admin riêng: Fill bot, Start, End, Delete room.
- Cấu hình API server và ADMIN_TOKEN ngay trên dashboard.
- Link nhanh tới `/health` và `/metrics`.

### Khi host bằng Docker/Nginx

```bash
cd infra
cp .env.example .env
sudo docker compose up -d --build
```

Game:

```text
http://localhost/
```

Admin monitoring:

```text
http://localhost/admin/
```

Prometheus metrics:

```text
http://localhost/metrics
```

Nếu bật token trong `infra/.env`:

```env
ADMIN_TOKEN=123456
```

Vào admin dashboard, nhập `123456` vào ô `ADMIN_TOKEN`, sau đó bấm **Lưu cấu hình**.

### v1.8 hotfix

- Sửa lỗi online: popup mua/nâng cấp không hiện chồng lên animation tung xúc xắc và di chuyển nữa.
- Thứ tự hiển thị mới: tung xúc xắc → token di chuyển từng ô → nhật ký cập nhật → popup quyết định mua/nâng cấp mới xuất hiện.
- Áp dụng cho cả offline và online để hành vi UI đồng nhất.

## v2.0 - System Upgrade

Bản v2.0 nâng cấp hệ thống sau khi core game đã ổn:

- Admin dashboard riêng đổi thành **Vietopoly System Center**.
- Thêm leaderboard online lưu ở `apps/server/data/leaderboard.json`.
- Thêm audit events lưu ở `apps/server/data/audit-events.json`.
- Thêm replay inspector cho từng room online: `GET /api/admin/rooms/:roomId/replay`.
- Thêm public API `GET /api/leaderboard` để game client hiển thị top online.
- Mở rộng `/metrics` với memory, leaderboard rows và audit events.
- Game client cho phép click vào ô đất để xem nhanh chủ sở hữu/giá/tiền thuê/giá mua lại.

Chạy local:

```bash
npm test
npm run check
npm run dev
```

Mở:

```text
Game:  http://localhost:5173/?v=20
Admin: http://localhost:5174
API:   http://localhost:3000/health
```
