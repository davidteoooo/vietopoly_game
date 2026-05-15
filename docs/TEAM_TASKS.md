# Phân chia công việc cho team 4 người

## 1. Frontend / UI Game

Thư mục chính:

```text
apps/client/src/scenes
```

Việc cần làm:

- Polish màn chọn nhân vật.
- Thay emoji placeholder bằng sprite 2D.
- Thêm animation token di chuyển.
- Thêm âm thanh, hiệu ứng xúc xắc.
- Làm responsive tốt hơn cho mobile.

## 2. Backend / Online

Thư mục chính:

```text
apps/server/src
infra/postgres/schema.sql
```

Việc cần làm:

- Thêm auth đăng ký/đăng nhập.
- Lưu match history vào PostgreSQL.
- Thêm reconnect theo user id thay vì socket id.
- Thêm API leaderboard.

## 3. AI Bot / Rules

Thư mục chính:

```text
packages/rules-engine/src
```

Việc cần làm:

- Cân bằng rent/price.
- Thêm độ khó bot.
- Thêm trade/mortgage/auction nếu còn thời gian.
- Viết test cho rules.

## 4. DevOps / Ubuntu

Thư mục chính:

```text
infra
```

Việc cần làm:

- Deploy Docker Compose trên Ubuntu.
- Cấu hình Nginx + HTTPS nếu có domain.
- Tạo user SSH riêng cho từng thành viên.
- Bật UFW, unattended-upgrades.
- Thêm Grafana dashboard.
