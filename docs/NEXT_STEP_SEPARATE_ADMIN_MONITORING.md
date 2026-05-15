# v1.6 - Separate Admin Monitoring

Mục tiêu của bước này là tách hoàn toàn phần quản trị khỏi game client Phaser.

## Thay đổi kiến trúc

Trước v1.6:

```text
apps/client
  └── Phaser scenes
      └── AdminScene.js
```

Từ v1.6:

```text
apps/client  -> game người chơi, chạy ở http://localhost:5173
apps/admin   -> dashboard admin riêng, chạy ở http://localhost:5174
apps/server  -> API + Socket.IO + metrics, chạy ở http://localhost:3000
```

Khi deploy Docker/Nginx:

```text
/          -> game client
/admin/    -> admin dashboard riêng
/api/      -> backend API
/socket.io -> realtime websocket
/metrics   -> Prometheus metrics
/health    -> health check
```

## Lý do tách riêng

- Người chơi không nhìn thấy hoặc truy cập admin từ UI game.
- Dashboard admin có layout web truyền thống, dễ mở rộng hơn Phaser scene.
- Có thể phân quyền bằng `ADMIN_TOKEN` khi host thật.
- Dễ báo cáo trong đồ án vì kiến trúc rõ: game client, admin app, server, monitoring.

## Chức năng admin hiện có

- Xem số room, player, bot, action, trận đã start/finished.
- Xem room lobby/running và danh sách người chơi.
- Fill bot, start, end, delete room.
- Xem match history gần đây.
- Xem link `/health` và `/metrics`.
- Realtime refresh 3 giây/lần.
- Biểu đồ nhỏ theo thời gian.

## Lệnh chạy

```bash
npm run dev
```

Game:

```text
http://localhost:5173
```

Admin:

```text
http://localhost:5174
```
