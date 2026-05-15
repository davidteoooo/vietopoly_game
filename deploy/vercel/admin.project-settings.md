# Vietopoly Admin Monitoring trên Vercel

Tạo **1 Vercel Project riêng cho dashboard admin**.

## Project Settings

- Framework Preset: `Vite`
- Root Directory: repository root, không chọn `apps/admin`
- Install Command: `npm install --no-audit --no-fund`
- Build Command: `npm run build:admin`
- Output Directory: `apps/admin/dist`

## Environment Variables

```env
VITE_API_URL=https://api.example.com
VITE_GAME_URL=https://vietopoly-client-xxx.vercel.app
```

Sau khi deploy, Vercel sẽ cấp domain dạng:

```text
https://vietopoly-admin-xxx.vercel.app
```

Copy domain này đưa vào backend:

```env
ADMIN_ORIGIN=https://vietopoly-admin-xxx.vercel.app
```

Nếu backend bật `ADMIN_TOKEN`, nhập token trong dashboard admin rồi bấm **Lưu cấu hình**.
