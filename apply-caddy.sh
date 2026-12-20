#!/bin/sh
set -e
B=$(base64 -w0 /opt/caddy/Caddyfile)
docker exec -e CFG="$B" caddy sh -c 'printf %s "$CFG" | base64 -d > /etc/caddy/Caddyfile'
docker exec caddy caddy validate --config /etc/caddy/Caddyfile >/dev/null
docker exec caddy caddy reload --config /etc/caddy/Caddyfile
sleep 2
curl -sS --max-time 15 -o /dev/null -w 'server-side %{http_code}\n' https://ai-hub.quantum-horizons.com/
