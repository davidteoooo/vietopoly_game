#!/usr/bin/env bash
set -euo pipefail

# Chạy trên Ubuntu Server để chuẩn bị môi trường demo/production nhỏ.
sudo apt update
sudo apt install -y ca-certificates curl gnupg git ufw unattended-upgrades openssh-server

# Docker official convenience script cho đồ án local. Production nên pin version rõ ràng.
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
fi

sudo systemctl enable --now ssh
sudo systemctl enable --now docker
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

sudo dpkg-reconfigure -f noninteractive unattended-upgrades || true

echo "Ubuntu server đã sẵn sàng. Copy project vào /opt/vietopoly rồi chạy: cd /opt/vietopoly/infra && sudo docker compose up -d --build"
