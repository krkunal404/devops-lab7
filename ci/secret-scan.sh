#!/usr/bin/env bash
# Fails if something that looks like a secret was committed to the app.
set -uo pipefail

PATTERN='AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{36}|(password|secret|api_key)[[:space:]]*[:=][[:space:]]*["'"'"'][^"'"'"']{6,}'

if grep -rnEi --exclude-dir=node_modules "$PATTERN" app/; then
  echo "✖ possible secret(s) found above. Remove them, and rotate the key: it is already leaked."
  exit 1
fi
echo "✔ no secrets found in app/"
