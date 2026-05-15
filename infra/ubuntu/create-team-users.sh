#!/usr/bin/env bash
set -euo pipefail

# Tạo 4 user SSH cho team. Sau đó thêm SSH public key vào /home/<user>/.ssh/authorized_keys.
USERS=(frontend backend ai-bot devops)
for u in "${USERS[@]}"; do
  if ! id "$u" >/dev/null 2>&1; then
    sudo adduser --disabled-password --gecos "" "$u"
    sudo usermod -aG docker "$u"
  fi
  sudo mkdir -p "/home/$u/.ssh"
  sudo chown "$u:$u" "/home/$u/.ssh"
  sudo chmod 700 "/home/$u/.ssh"
done

echo "Đã tạo user: ${USERS[*]}"
