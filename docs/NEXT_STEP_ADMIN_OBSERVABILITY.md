# Bước tiếp theo sau core game: Admin + Observability

Core game đã có offline, online, bot, animation và luật chính. Theo lộ trình ban đầu, phần cần làm tiếp là đưa game từ “demo gameplay” thành “dịch vụ có thể host và quản lý trên Ubuntu Server”.

## Mục tiêu v1.5

1. Người quản trị xem được server đang có bao nhiêu room.
2. Xem room lobby/running, số người chơi, bot, lượt hiện tại.
3. Có thể kết thúc hoặc xóa room lỗi.
4. Có lịch sử trận đã kết thúc để phục vụ báo cáo.
5. Có `/metrics` cho Prometheus/Grafana.
6. Có `ADMIN_TOKEN` để không để admin API public khi host thật.

## API mới

| API | Mục đích |
|---|---|
| `GET /api/admin/summary` | Tổng quan server, rooms, recent matches |
| `GET /api/admin/rooms` | Danh sách room chi tiết |
| `GET /api/admin/rooms/:roomId` | Chi tiết một room |
| `POST /api/admin/rooms/:roomId/end` | Kết thúc room và lưu history |
| `DELETE /api/admin/rooms/:roomId` | Xóa room và lưu history |
| `GET /api/admin/matches` | Lịch sử trận |
| `GET /metrics` | Metrics dạng Prometheus text |

## File dữ liệu

Server lưu lịch sử trận ở:

```text
apps/server/data/match-history.json
```

Khi chạy Docker, volume `serverdata` giữ file này sau khi container restart.

## Test nhanh

```bash
npm run dev
curl http://localhost:3000/health
curl http://localhost:3000/api/admin/summary
curl http://localhost:3000/metrics
```

Nếu bật token:

```bash
ADMIN_TOKEN=demo npm run dev:server
curl -H "x-admin-token: demo" http://localhost:3000/api/admin/summary
```
