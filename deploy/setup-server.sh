#!/bin/bash
# Nexus Marketplace — Server Deployment Script
# Run this on 3.237.31.212 as root or sudo user
# Usage: bash deploy/setup-server.sh

set -e

SERVER_DIR="/var/www/nexus"
LOG_DIR="/var/log/nexus"

echo "=== [1/6] Installing system dependencies ==="
apt-get update -q
apt-get install -y nodejs npm redis-server nginx certbot python3-certbot-nginx

echo "=== [2/6] Installing PM2 globally ==="
npm install -g pm2

echo "=== [3/6] Starting Redis ==="
systemctl enable redis-server
systemctl start redis-server
echo "Redis status: $(systemctl is-active redis-server)"

echo "=== [4/6] Syncing project files ==="
mkdir -p "$SERVER_DIR" "$LOG_DIR"
# Files should be rsynced from local before running this script:
# rsync -avz --exclude node_modules ./ ubuntu@3.237.31.212:/var/www/nexus/

echo "=== [5/6] Installing Node dependencies ==="
cd "$SERVER_DIR"
npm install --omit=dev

echo "=== [6/6] Starting PM2 processes ==="
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup

echo ""
echo "=== DONE ==="
echo "API server running at:  http://127.0.0.1:3001"
echo "Chain listener running: pm2 list"
echo ""
echo "Next step (Atlas): Add DNS A record nexus-api.velinexlabs.com → 3.237.31.212"
echo "Then run: certbot --nginx -d nexus-api.velinexlabs.com"
echo "Then copy: cp deploy/nginx-nexus-api.conf /etc/nginx/sites-available/nexus-api"
echo "           ln -s /etc/nginx/sites-available/nexus-api /etc/nginx/sites-enabled/"
echo "           nginx -t && systemctl reload nginx"
