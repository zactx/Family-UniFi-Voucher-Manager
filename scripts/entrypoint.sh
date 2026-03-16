#!/usr/bin/env sh

set -e

# Build runtime-config.js for the frontend with env vars that need client-side access
mkdir -p /app/frontend/public

node - <<'NODE'
const fs = require('fs');
const outPath = '/app/frontend/public/runtime-config.js';
const keys = ['WIFI_SSID','WIFI_PASSWORD','WIFI_TYPE','WIFI_HIDDEN','APP_BASE_URL'];
const cfg = {};
for (const k of keys) {
  const v = process.env[k];
  if (v !== undefined) {
    cfg[k] = v;
  }
}
fs.writeFileSync(outPath, 'window.__RUNTIME_CONFIG__ = ' + JSON.stringify(cfg) + ';', 'utf8');
console.log('WROTE', outPath, 'keys=', Object.keys(cfg));
NODE

# Ensure data directory exists for config persistence
mkdir -p /data 2>/dev/null || true

exec "$@"
