#!/usr/bin/env bash
# Ubuntu 24.04 LTS Staging Bootstrap Script for DealBay India
# Run as root/sudo on a FRESH Ubuntu staging server ONLY (never run on production blindly!).
set -euo pipefail

echo "[1/6] Updating system packages and installing Docker, Certbot, UFW, fail2ban ..."
apt-get update && apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg ufw fail2ban certbot jq htop sysstat

if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update && apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi

echo "[2/6] Configuring firewall (SSH, HTTP, HTTPS only — DB/Redis stay internal) ..."
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "[3/6] Applying Linux kernel tuning for high-concurrency HTTP ..."
cat >/etc/sysctl.d/99-dealbay.conf <<'EOF'
net.core.somaxconn = 4096
net.ipv4.tcp_max_syn_backlog = 4096
net.ipv4.ip_local_port_range = 10240 65535
net.ipv4.tcp_tw_reuse = 1
vm.swappiness = 10
EOF
sysctl --system

echo "[4/6] Ensuring 2 GB swapfile exists as OOM safety buffer ..."
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
fi

echo "[5/6] Preparing Certbot webroot and backup directory ..."
mkdir -p /var/www/certbot /var/backups/dealbay
chmod 700 /var/backups/dealbay

echo "[6/6] Ready! Next manual steps:"
echo "  1. Copy DealBay repo + populate deploy/.env.staging, backend/.env.staging, frontend/.env.staging."
echo "  2. Update domains in deploy/nginx/dealbay.staging.conf and issue TLS cert via certbot."
echo "  3. Start stack: docker compose -f deploy/docker-compose.staging.yml --env-file deploy/.env.staging up -d --build"
echo "  4. Install daily backup cron (02:00 UTC) and weekly restore verification cron."
echo "  5. Run k6 load tests: k6 run -e BASE_URL=https://api-staging.your-domain.com/api/v1 deploy/loadtest/dealbay_k6.js"
