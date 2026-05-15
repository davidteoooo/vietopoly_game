# Phân tích Core Game Vietopoly

## 1. Game loop chính

Một trận có tối đa 4 người. Mỗi lượt đi qua các trạng thái:

```text
ROLL -> MOVE -> RESOLVE_TILE -> DECISION -> END_TURN -> NEXT_PLAYER
```

Trong đó:

- `ROLL`: người chơi tung 2 xúc xắc.
- `MOVE`: token đi số bước bằng tổng 2 xúc xắc.
- `RESOLVE_TILE`: xử lý ô đang đứng.
- `DECISION`: nếu ô cần quyết định, người chơi chọn mua, nâng cấp, bỏ qua; nếu không, chỉ kết thúc lượt.
- `END_TURN`: chuyển sang người chơi còn sống tiếp theo.

## 2. State quan trọng

Rules engine dùng state thuần JSON để cả client và server có thể chạy cùng một luật:

```js
{
  id,
  mode,
  seed,
  turn,
  currentPlayerIndex,
  phase,
  board,
  players,
  properties,
  pendingDecision,
  lastRoll,
  log,
  winnerId
}
```

Không đưa Phaser, DOM, Socket.IO vào rules engine. Cách này giúp offline và online không bị lệch luật.

## 3. Board

Board hiện có 28 ô, gồm:

- `start`: ô xuất phát, đi qua nhận lương.
- `property`: địa danh Việt Nam có thể mua/nâng cấp.
- `chance`: may rủi, cộng/trừ tiền hoặc di chuyển.
- `tax`: nộp thuế.
- `rest`: ô nghỉ, không mất gì.
- `festival`: thưởng nhỏ.
- `airport`: vận chuyển/di chuyển nhanh trong bản sau.

## 4. Property model

Mỗi tài sản có:

```js
{
  id,
  name,
  city,
  group,
  price,
  baseRent,
  upgradeCost,
  level,
  ownerId
}
```

Rent tăng theo level:

```text
rent = baseRent * (level + 1) * groupMultiplier
```

Bản MVP chưa có trade/mortgage/auction để tránh quá phức tạp. Có thể thêm sau vì property ownership đã tách riêng.

## 5. Bot AI công bằng

Bot không gian lận xúc xắc. Bot dùng cùng state công khai như người chơi và quyết định theo heuristic:

- Mua nếu sau khi mua vẫn còn tiền dự phòng.
- Ưu tiên tài sản có rent/price tốt.
- Nâng cấp nếu tài sản đang sở hữu, cash còn đủ buffer.
- Bot khó hơn có buffer thấp hơn và mạo hiểm hơn.

Sau này có thể nâng cấp lên MCTS nhẹ, nhưng đồ án nên giữ heuristic để dễ giải thích trong báo cáo.

## 6. Online authority

Online dùng server authoritative:

- Client chỉ gửi action: roll, buy, upgrade, skip, end.
- Server kiểm tra tới lượt ai.
- Server áp dụng action bằng rules engine.
- Server broadcast state mới cho toàn room.

Cách này tránh việc client tự sửa tiền hoặc tự mua đất không hợp lệ.

## 7. Kiến trúc mở rộng

Giai đoạn hiện tại: room state lưu in-memory để demo nhanh.
Giai đoạn sau:

- PostgreSQL: users, matches, match_turns, match_snapshots, leaderboard.
- Redis: presence, rate limit, Socket.IO adapter nếu scale nhiều server.
- Nginx: reverse proxy + WebSocket.
- Grafana/Prometheus/Loki: monitoring.
- UFW/AppArmor/systemd: quản trị Ubuntu server.
