# Vietopoly v2.0 - System Upgrade

Sau khi core game ổn, v2.0 nâng cấp hệ thống theo hướng có thể demo như một dịch vụ thật trên Ubuntu Server.

## 1. Mục tiêu nâng cấp

- Không chỉ chơi được, mà còn quản trị được.
- Debug online match bằng replay hành động.
- Theo dõi người chơi/room/action bằng dashboard riêng.
- Lưu lịch sử trận, leaderboard và audit events vào file JSON để phù hợp đồ án 100% free.
- Chuẩn bị đường lên PostgreSQL thật ở giai đoạn sau.

## 2. Thành phần mới

### Public API

```text
GET /api/leaderboard
```

Dùng để game client hiển thị top người chơi online ngay ở màn chọn chế độ.

### Admin API mới

```text
GET  /api/admin/leaderboard
GET  /api/admin/events
GET  /api/admin/rooms/:roomId/replay
POST /api/admin/leaderboard/reset
```

### File dữ liệu mới

```text
apps/server/data/match-history.json
apps/server/data/leaderboard.json
apps/server/data/audit-events.json
```

## 3. Replay inspector

Mỗi action online được server ghi lại:

```text
seq, thời gian, loại action, actor, source human/bot,
before compact state, after compact state, lastRoll, pendingDecision, log cuối
```

Dùng để debug lỗi như:

- popup mua nhà hiện sai thời điểm;
- bot chạy quá nhanh;
- sai lượt;
- state client/server lệch nhau;
- sai tiền thuê, mua lại, nâng cấp.

## 4. Leaderboard

Khi match được archive, server cập nhật leaderboard theo tên người chơi:

```text
games, wins, bankrupts, avgNetWorth, bestNetWorth, winRate
```

Vì đây là bản đồ án free, chưa bắt buộc login/account thật. Khi lên production hơn, có thể đổi khóa leaderboard từ `name` sang `user_id` trong PostgreSQL.

## 5. Audit events

Server ghi các sự kiện vận hành:

```text
server_boot
room_created
room_joined
match_started
match_action
match_archived
admin_fill_bots
admin_end_room
admin_delete_room
leaderboard_reset
```

## 6. Metrics mở rộng

Prometheus `/metrics` có thêm:

```text
vietopoly_memory_rss_bytes
vietopoly_leaderboard_rows
vietopoly_audit_events
```

## 7. Game client nâng cấp

- Màn chọn chế độ có preview leaderboard online.
- Click vào ô đất trên bàn cờ để xem thông tin nhanh: chủ sở hữu, giá, tiền thuê, giá mua lại.
- Version badge đổi thành `VIETOPOLY v2.0 • SYSTEM UPGRADE`.

## 8. Gợi ý bước tiếp theo

Sau v2.0, bước hợp lý tiếp theo là:

1. thêm auth/register/login thật;
2. đưa match-history/leaderboard/audit-events từ JSON sang PostgreSQL;
3. thêm trang admin quản lý user;
4. thêm backup/restore script định kỳ;
5. thêm deployment production với domain + Cloudflare Tunnel hoặc Nginx HTTPS.
