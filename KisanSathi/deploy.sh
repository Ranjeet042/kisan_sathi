#!/bin/bash
# ============================================================
# KisanSathi — One-Shot Deployment Script for Amazon Linux 2023
# ============================================================
# Usage:
#   chmod +x deploy.sh
#   sudo ./deploy.sh --domain kisansathi.yourdomain.com --email you@example.com
#
# Prerequisites:
#   - Amazon Linux 2023 EC2 instance (t3.medium+ recommended)
#   - Security group with ports 22, 80, 443 open
#   - Domain A record pointing to EC2 public IP
#   - SSH access to the instance
# ============================================================

set -euo pipefail

# ── Parse arguments ──
DOMAIN=""
EMAIL=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --domain) DOMAIN="$2"; shift 2 ;;
    --email)  EMAIL="$2"; shift 2 ;;
    *) echo "Unknown arg: $1"; exit 1 ;;
  esac
done

if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Usage: sudo ./deploy.sh --domain YOUR_DOMAIN --email YOUR_EMAIL"
  exit 1
fi

echo "============================================"
echo "  KisanSathi Deployment"
echo "  Domain: $DOMAIN"
echo "  Email:  $EMAIL"
echo "============================================"

# ── Step 1: System updates ──
echo "[1/7] Updating system packages..."
dnf update -y

# ── Step 2: Install Docker ──
echo "[2/7] Installing Docker..."
dnf install -y docker
systemctl start docker
systemctl enable docker
usermod -aG docker ec2-user

# Install Docker Compose plugin
echo "[2/7] Installing Docker Compose..."
DOCKER_COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep -oP '"tag_name": "\K(.*)(?=")')
mkdir -p /usr/local/lib/docker/cli-plugins
curl -SL "https://github.com/docker/compose/releases/download/${DOCKER_COMPOSE_VERSION}/docker-compose-linux-x86_64" \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

# Verify
docker compose version

# ── Step 3: Install Nginx ──
echo "[3/7] Installing Nginx..."
dnf install -y nginx
systemctl start nginx
systemctl enable nginx

# ── Step 4: Install Certbot ──
echo "[4/7] Installing Certbot..."
dnf install -y python3 python3-pip augeas-libs
pip3 install certbot certbot-nginx

# ── Step 5: Configure Nginx ──
echo "[5/7] Configuring Nginx reverse proxy..."

# Create certbot webroot
mkdir -p /var/www/certbot

# Write the Nginx config (HTTP-only first, Certbot will add SSL)
cat > /etc/nginx/conf.d/kisansathi.conf << NGINX_EOF
# Rate limiting zone
limit_req_zone \$binary_remote_addr zone=api:10m rate=30r/s;

# Upstream definitions
upstream client_upstream {
    server 127.0.0.1:3000;
}

upstream server_upstream {
    server 127.0.0.1:5000;
}

upstream ml_upstream {
    server 127.0.0.1:8000;
}

server {
    listen 80;
    server_name ${DOMAIN};

    # Certbot challenge
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    # Max upload size
    client_max_body_size 50M;

    # Gzip
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript image/svg+xml;

    # API routes → Node.js server
    location /api/ {
        limit_req zone=api burst=50 nodelay;
        proxy_pass http://server_upstream;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_connect_timeout 60s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
    }

    # Health check
    location /healthz {
        proxy_pass http://server_upstream;
        proxy_set_header Host \$host;
    }

    # Uploads
    location /uploads/ {
        proxy_pass http://server_upstream;
        proxy_set_header Host \$host;
    }

    # ML service (optional direct access)
    location /ml/ {
        proxy_pass http://ml_upstream/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_connect_timeout 60s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    # Everything else → React client
    location / {
        proxy_pass http://client_upstream;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX_EOF

# Remove default Nginx page
rm -f /etc/nginx/conf.d/default.conf 2>/dev/null || true

# Test and reload
nginx -t
systemctl reload nginx

# ── Step 6: Get SSL Certificate ──
echo "[6/7] Obtaining SSL certificate from Let's Encrypt..."
certbot --nginx \
  -d "$DOMAIN" \
  --non-interactive \
  --agree-tos \
  --email "$EMAIL" \
  --redirect

# Set up auto-renewal
echo "0 0,12 * * * root certbot renew --quiet --deploy-hook 'systemctl reload nginx'" > /etc/cron.d/certbot-renew

# ── Step 7: Start Docker containers ──
echo "[7/7] Building and starting Docker containers..."

# Navigate to project directory
cd "$(dirname "$0")"

# Set production environment variables for docker-compose
export CLIENT_ORIGIN="https://${DOMAIN}"
export GOOGLE_CALLBACK_URL="https://${DOMAIN}/api/auth/google/callback"

# Build and start all services
docker compose build --no-cache
docker compose up -d

# Wait for containers to be ready
echo ""
echo "Waiting for services to start..."
sleep 10

# ── Health checks ──
echo ""
echo "============================================"
echo "  Running health checks..."
echo "============================================"

check_health() {
  local name=$1
  local url=$2
  if curl -sf "$url" > /dev/null 2>&1; then
    echo "  ✅ $name is UP"
  else
    echo "  ❌ $name is DOWN — check logs with: docker compose logs $name"
  fi
}

check_health "Client"  "http://localhost:3000/health"
check_health "Server"  "http://localhost:5000/healthz"
check_health "ML"      "http://localhost:8000/healthz"

echo ""
echo "============================================"
echo "  🎉 Deployment Complete!"
echo "============================================"
echo ""
echo "  Your app is live at: https://${DOMAIN}"
echo ""
echo "  Useful commands:"
echo "    docker compose ps          # Check container status"
echo "    docker compose logs -f     # Follow all logs"
echo "    docker compose logs server # Server logs only"
echo "    docker compose restart     # Restart all services"
echo "    docker compose down        # Stop all services"
echo "    docker compose up -d       # Start all services"
echo ""
echo "  SSL auto-renewal is configured via cron."
echo ""
