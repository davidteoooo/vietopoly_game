# Vietopoly client trên Vercel

Tạo **1 Vercel Project riêng cho game người chơi**.

## Project Settings

- Framework Preset: `Vite`
- Root Directory: repository root, không chọn `apps/client`
- Install Command: `npm install --no-audit --no-fund`
- Build Command: `npm run build:client`
- Output Directory: `apps/client/dist`

## Environment Variables

```env
VITE_API_URL=https://api.example.com
VITE_SOCKET_URL=https://api.example.com
```

Thay `api.example.com` bằng domain backend Ubuntu của bạn.
Không trỏ `VITE_SOCKET_URL` về domain Vercel, vì Socket.IO server chạy ở backend Node/Ubuntu.

## Sau khi deploy

Vercel sẽ cấp domain dạng:

```text
https://vietopoly-client-xxx.vercel.app
```

Copy domain này đưa vào backend:

```env
CLIENT_ORIGIN=https://vietopoly-client-xxx.vercel.app
```
