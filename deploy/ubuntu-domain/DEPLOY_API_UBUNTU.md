# Deploy API realtime lên Ubuntu để dùng với Vercel

## 1. Chuẩn bị server

```bash
sudo apt update
sudo apt install -y git curl ufw nginx
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```

Cài Docker theo tài liệu Docker hoặc dùng script sẵn trong `infra/ubuntu/setup-server.sh`.

## 2. Copy source lên server

```bash
sudo mkdir -p /opt/vietopoly
sudo chown $USER:$USER /opt/vietopoly
cd /opt/vietopoly
git clone <repo-cua-ban> .
```

Hoặc copy folder `vietopoly-full-source` lên `/opt/vietopoly`.

## 3. Tạo env production

```bash
cd /opt/vietopoly/infra
cp ../deploy/ubuntu-domain/.env.production.example .env
nano .env
```

Sửa tối thiểu:

```env
CLIENT_ORIGIN=https://domain-game-vercel-cua-ban.vercel.app
ADMIN_ORIGIN=https://domain-admin-vercel-cua-ban.vercel.app
ADMIN_TOKEN=token-bi-mat
POSTGRES_PASSWORD=mat-khau-db
```

## 4. Chạy stack API

Nếu chỉ muốn API public, vẫn có thể chạy toàn bộ compose. Vercel sẽ dùng server container qua cổng 3000/Nginx.

```bash
cd /opt/vietopoly/infra
sudo docker compose up -d --build server postgres redis prometheus grafana
```

Test local trên server:

```bash
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/leaderboard
```

## 5. Gắn domain API

Trỏ DNS:

```text
api.example.com A <IP_PUBLIC_SERVER>
```

Sau đó copy Nginx config:

```bash
sudo cp /opt/vietopoly/infra/nginx/api-domain.conf /etc/nginx/sites-available/vietopoly-api.conf
sudo sed -i 's/api.example.com/api-domain-that-cua-ban/g' /etc/nginx/sites-available/vietopoly-api.conf
sudo ln -sf /etc/nginx/sites-available/vietopoly-api.conf /etc/nginx/sites-enabled/vietopoly-api.conf
sudo nginx -t
sudo systemctl reload nginx
```

Cài HTTPS miễn phí bằng certbot:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api-domain-that-cua-ban
```

Kiểm tra public:

```bash
curl https://api-domain-that-cua-ban/health
```

## 6. Cấu hình Vercel

Game client:

```env
VITE_API_URL=https://api-domain-that-cua-ban
VITE_SOCKET_URL=https://api-domain-that-cua-ban
```

Admin:

```env
VITE_API_URL=https://api-domain-that-cua-ban
VITE_GAME_URL=https://domain-game-vercel-cua-ban.vercel.app
```
