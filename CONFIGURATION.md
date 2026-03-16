# Configuration Reference

All configuration is managed through environment variables. Use a `.env` file (see `.env.example`) for local development and Docker Compose deployments.

> **Security**: Never commit `.env` files to source control. The `.gitignore` is configured to exclude them.

## Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `UNIFI_CONTROLLER_URL` | URL to your UniFi controller with protocol | `https://192.168.1.1` |
| `UNIFI_API_KEY` | Integration API key from your UniFi controller | `abc123...` |
| `GOOGLE_CLIENT_ID` | Google OAuth2 client ID | `123456.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Google OAuth2 client secret | `GOCSPX-...` |
| `ALLOWED_EMAILS` | Comma-separated list of authorized Google account emails | `parent@gmail.com,spouse@gmail.com` |
| `APP_BASE_URL` | Public URL where this application is accessible | `https://vouchers.yourdomain.com` |
| `JWT_SECRET` | Secret key for signing session tokens (min 32 chars recommended) | `$(openssl rand -hex 32)` |

## Optional Variables

### UniFi Controller

| Variable | Default | Description |
|----------|---------|-------------|
| `UNIFI_HAS_VALID_CERT` | `true` | Set to `false` if connecting directly to controller IP with self-signed cert |
| `UNIFI_SITE_ID` | `default` | UniFi site ID; `default` triggers automatic lookup |

### Application Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `DEFAULT_VOUCHER_DURATION_MINUTES` | `120` | Default voucher duration for new presets |
| `TIMEZONE` | `UTC` | Timezone identifier (e.g., `America/New_York`, `Europe/London`) |
| `CONFIG_FILE_PATH` | `/data/config.json` | Path to the JSON config file for presets and templates |
| `ROLLING_VOUCHER_DURATION_MINUTES` | `480` | Duration for auto-generated rolling vouchers |

### WiFi QR Code

| Variable | Default | Description |
|----------|---------|-------------|
| `WIFI_SSID` | _(none)_ | Guest WiFi SSID (required for QR code generation) |
| `WIFI_PASSWORD` | _(none)_ | Guest WiFi password (required for QR code generation) |
| `WIFI_TYPE` | `WPA` | WiFi security type: `WPA`, `WEP`, or `nopass` |
| `WIFI_HIDDEN` | `false` | Whether the WiFi SSID is hidden |

### Authentication

| Variable | Default | Description |
|----------|---------|-------------|
| `JWT_EXPIRY_DAYS` | `7` | Number of days before session tokens expire |

### Guest Network

| Variable | Default | Description |
|----------|---------|-------------|
| `GUEST_SUBNETWORK` | _(none)_ | IPv4 CIDR subnet (e.g., `10.0.5.0/24`). Clients from this subnet can only access `/welcome` and `/kiosk` |

### Server Bind (Docker defaults are typically fine)

| Variable | Default | Description |
|----------|---------|-------------|
| `FRONTEND_BIND_HOST` | `0.0.0.0` | Address the frontend binds to |
| `FRONTEND_BIND_PORT` | `3000` | Port the frontend binds to |
| `FRONTEND_TO_BACKEND_URL` | `http://127.0.0.1` | Internal URL from frontend to backend |
| `BACKEND_BIND_HOST` | `127.0.0.1` | Address the backend binds to |
| `BACKEND_BIND_PORT` | `8080` | Port the backend binds to |
| `BACKEND_LOG_LEVEL` | `info` | Log level: `error`, `warn`, `info`, `debug`, `trace` |

## Config File (`config.json`)

The application persists user-defined child presets, voucher templates, and settings to a JSON file at `CONFIG_FILE_PATH`. This file is automatically created on first use.

In Docker, mount a volume to `/data` to persist this file across container restarts.

### Structure

```json
{
  "childPresets": [
    {
      "id": "uuid",
      "childName": "Johnny",
      "durationMinutes": 120,
      "dataLimitMB": null,
      "downloadLimitKbps": null,
      "uploadLimitKbps": null,
      "guestLimit": 1
    }
  ],
  "voucherTemplates": [
    {
      "id": "uuid",
      "templateName": "Weekday",
      "durationMinutes": 120,
      "dataLimitMB": null,
      "downloadLimitKbps": null,
      "uploadLimitKbps": null,
      "guestLimit": 1
    }
  ],
  "defaultDurationMinutes": 120
}
```

These can be managed via the **Settings** tab in the web UI.
