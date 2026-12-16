#!/bin/sh
set -eu

TEMPLATE=/etc/nginx/default.conf.template
CONF=/etc/nginx/conf.d/default.conf
HOST=app.iverif.fr

resolve_servers() {
  nslookup "$HOST" 2>/dev/null | awk '
    $1 == "Address:" || $1 == "Address" {
      ip = $NF
      if (ip ~ /:/) next
      n = split(ip, octets, ".")
      if (n != 4) next
      valid = 1
      for (i = 1; i <= 4; i++) {
        if (octets[i] !~ /^[0-9]+$/ || octets[i] + 0 > 255) valid = 0
      }
      if (valid) print "    server " ip ":443;"
    }
  ' | awk '!seen[$0]++'
}

write_config() {
  servers_file=$(mktemp)
  resolve_servers > "$servers_file"
  if [ ! -s "$servers_file" ]; then
    rm -f "$servers_file"
    echo "No IPv4 address found for ${HOST}" >&2
    return 1
  fi
  awk -v servers_file="$servers_file" '
    $0 == "__IVERIF_SERVERS__" {
      while ((getline line < servers_file) > 0) print line
      close(servers_file)
      next
    }
    { print }
  ' "$TEMPLATE" > "$CONF.tmp"
  mv "$CONF.tmp" "$CONF"
  rm -f "$servers_file"
}

write_config
(
  while true; do
    sleep 300
    write_config && nginx -s reload || true
  done
) &
exec nginx -g 'daemon off;'
