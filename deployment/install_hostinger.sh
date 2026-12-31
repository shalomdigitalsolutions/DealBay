#!/usr/bin/env bash
# DealBay India — Hostinger Ubuntu 24.04 VPS Initial Server Preparation
# Safe to rerun (idempotent). Does NOT touch application databases or print secrets.
# Usage: sudo bash /var/www/dealbay/deployment/install_hostinger.sh
set -euo pipefail

APP_ROOT="/var/www/dealbay"
APP_USER="dealbay"

if [ "${EUID}" -ne 0 ]; then
  echo "ERROR: Please run as root (sudo bash $0)." >&2
  exit 1
fi

echo "[1/7] Installing system packages (Nginx, Python 3, MySQL client, Redis, Certbot, UFW, fail2ban) ..."
apt-get update && apt-get upgrade -y
apt-get install -y \
  ca-certificates curl gnupg git jq htop ufw fail2ban certbot python3-certbot-nginx \
  python3 python3-venv python3-pip \
  default-mysql-client libjpeg-dev zlib1g-dev libwebp-dev \
  nginx

echo "[2/7] Installing Node.js 20 LTS (if missing) ..."
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

echo "[3/7] Installing Docker Engine + Compose v2 (if missing) ..."
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update && apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi

echo "[4/7] Creating non-root user and /var/www/dealbay directory layout ..."
id -u "${APP_USER}" >/dev/null 2>&1 || adduser --system --group --home "${APP_ROOT}" --shell /bin/bash "${APP_USER}"
mkdir -p "${APP_ROOT}"/{frontend,backend/media,backend/staticfiles,deployment,backups,logs} /var/www/certbot
chown -R "${APP_USER}:www-data" "${APP_ROOT}"
chmod 750 "${APP_ROOT}/backups" "${APP_ROOT}/logs"

echo "[5/7] Configuring UFW firewall (SSH 22, HTTP 80, HTTPS 443 ONLY) ..."
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "[6/7] Applying Linux TCP tuning + 2 GB swap safety buffer ..."
cat >/etc/sysctl.d/99-dealbay.conf <<'EOF'
net.core.somaxconn = 4096
net.ipv4.tcp_max_syn_backlog = 4096
net.ipv4.ip_local_port_range = 10240 65535
net.ipv4.tcp_tw_reuse = 1
vm.swappiness = 10
EOF
sysctl --system >/dev/null

if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
fi

echo "[7/7] Hostinger VPS base setup complete."
echo "Next steps:"
echo "  1. Copy deployment/.env.production.example -> deployment/.env.production (chmod 600)."
echo "  2. Configure DNS A records for FRONTEND_DOMAIN and API_DOMAIN."
echo "  3. Issue TLS certificate via Certbot (see deployment/README_HOSTINGER.md)."
echo "  4. Run: bash /var/www/dealbay/deployment/deploy.sh"
