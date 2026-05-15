# Deploy Vietopoly lên domain kiểu Vercel

Vietopoly có 3 phần:

1. **Game client**: static Vite/Phaser, deploy tốt trên Vercel.
2. **Admin monitoring**: static Vite dashboard, deploy tốt trên Vercel.
3. **Realtime API**: Node.js + Socket.IO, nên chạy trên Ubuntu/VPS/Docker vì cần process dài hạn và WebSocket ổn định.

## Kiến trúc khuyến nghị

```text
https://vietopoly-game.vercel.app   ---> static game client
https://vietopoly-admin.vercel.app  ---> static admin dashboard
https://api.example.com             ---> Ubuntu Node.js + Socket.IO + /api + /metrics
```

## Thứ tự triển khai

1. Deploy backend API lên Ubuntu trước.
2. Trỏ domain API, ví dụ `api.example.com`, về Ubuntu server.
3. Deploy game client lên Vercel với `VITE_API_URL` và `VITE_SOCKET_URL` trỏ về domain API.
4. Deploy admin dashboard lên Vercel với `VITE_API_URL` trỏ về domain API.
5. Cập nhật `CLIENT_ORIGIN` và `ADMIN_ORIGIN` ở backend để CORS cho phép đúng domain Vercel.

## Câu lệnh kiểm tra

```bash
curl https://api.example.com/health
curl https://api.example.com/api/leaderboard
curl https://api.example.com/metrics
```

Vào game online, tạo room, mở admin dashboard và kiểm tra room xuất hiện realtime.
