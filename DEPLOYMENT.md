# Deployment Guide

## Prerequisites

- Docker and Docker Compose installed
- A UniFi controller with OS v4.2.8+ and Network v9.1.119+
- A Google Cloud project with OAuth2 credentials
- A domain name (for reverse proxy / HTTPS)

## Google OAuth2 Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Create a new project (or select an existing one).
3. Navigate to **APIs & Services > Credentials**.
4. Click **Create Credentials > OAuth 2.0 Client IDs**.
5. Set the application type to **Web application**.
6. Add your application URL as an **Authorized JavaScript origin**: `https://vouchers.yourdomain.com`
7. Add the callback URL as an **Authorized redirect URI**: `https://vouchers.yourdomain.com/api/auth/callback`
8. Copy the **Client ID** and **Client Secret** into your `.env` file.

> **Important**: The callback URL must match exactly. If you change `APP_BASE_URL`, update the redirect URI in Google Cloud Console.

## UniFi API Key Setup

1. Log in to your UniFi console.
2. Navigate to **Settings > Control Plane > Integration**.
3. Create a new API key with an appropriate name and expiration.
4. Copy the key into `UNIFI_API_KEY` in your `.env` file.

## Docker Compose Deployment

### 1. Clone the repository

```bash
git clone https://github.com/your-username/unifi-voucher-manager.git
cd unifi-voucher-manager
```

### 2. Create environment file

```bash
cp .env.example .env
# Edit .env with your actual values
```

### 3. Start the application

```bash
docker compose up -d --build
```

The application will be accessible at `http://localhost:3000`.

### 4. Verify

```bash
docker compose logs -f unifi-voucher-manager
```

Look for `Successfully connected to Unifi controller` in the logs.

## Reverse Proxy Configuration

The application must be served over HTTPS for Google OAuth2 to work correctly. Below are example configurations for common reverse proxies.

### Traefik (with Docker labels)

Add these labels to the service in `compose.yaml`:

```yaml
services:
  unifi-voucher-manager:
    # ... existing config ...
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.uvm.rule=Host(`vouchers.yourdomain.com`)"
      - "traefik.http.routers.uvm.entrypoints=websecure"
      - "traefik.http.routers.uvm.tls.certresolver=letsencrypt"
      - "traefik.http.services.uvm.loadbalancer.server.port=3000"
    networks:
      - proxy

networks:
  proxy:
    external: true
```

### Nginx Proxy Manager

1. Add a new Proxy Host.
2. Set the **Domain** to `vouchers.yourdomain.com`.
3. Set the **Forward Hostname** to the Docker container name: `unifi-voucher-manager`.
4. Set the **Forward Port** to `3000`.
5. Enable **Websockets Support**.
6. Under the **SSL** tab, request a Let's Encrypt certificate.

### Caddy

```
vouchers.yourdomain.com {
    reverse_proxy unifi-voucher-manager:3000
}
```

Caddy handles TLS automatically via Let's Encrypt.

### Nginx (manual)

```nginx
server {
    listen 443 ssl http2;
    server_name vouchers.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/vouchers.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/vouchers.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SSE support
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400;
    }
}

server {
    listen 80;
    server_name vouchers.yourdomain.com;
    return 301 https://$host$request_uri;
}
```

## Security Considerations

### Network Architecture

```
Internet -> Reverse Proxy (HTTPS) -> Docker Network -> UVM Container (:3000)
                                                    -> UniFi Controller
```

- The application container should **not** be exposed directly to the internet.
- Always use a reverse proxy with TLS termination.
- The `GUEST_SUBNETWORK` variable restricts guest WiFi clients to only the `/welcome` and `/kiosk` pages.

### Session Security

- JWT tokens are stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- Tokens are signed with `JWT_SECRET` -- rotate this if you suspect compromise.
- Sessions expire after `JWT_EXPIRY_DAYS` (default: 7 days).

### Headers

The backend sets these security headers on all responses:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

### CORS

CORS is restricted to the `APP_BASE_URL` origin with credentials support.

## Updating

```bash
cd unifi-voucher-manager
git pull
docker compose up -d --build --force-recreate
```

The `config.json` file is persisted in a Docker volume and survives container rebuilds.
