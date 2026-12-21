#!/usr/bin/env bash
# End-to-end API test against a running app + real PostgreSQL (used by CI).
# Usage: BASE_URL=http://localhost:3000 bash scripts/e2e.sh
set -euo pipefail

BASE="${BASE_URL:-http://localhost:3000}"
JAR="$(mktemp)"
EMAIL="e2e-$(date +%s)@example.com"
pass=0

check() { # check <name> <expected-status> <actual-status>
  if [ "$2" = "$3" ]; then echo "ok   $1 ($3)"; pass=$((pass + 1)); else echo "FAIL $1: expected $2, got $3"; exit 1; fi
}
req() { # req <method> <path> [json] -> prints status, body in /tmp-ish file
  curl -s -o "$JAR.body" -w "%{http_code}" -b "$JAR" -c "$JAR" -X "$1" "$BASE$2" \
    -H "Content-Type: application/json" ${3:+-d "$3"}
}

check "trades need a session" 401 "$(req GET /api/trades)"
check "register" 201 "$(req POST /api/auth/register "{\"name\":\"E2E\",\"email\":\"$EMAIL\",\"password\":\"long-enough-pw\"}")"
check "duplicate email rejected" 409 "$(req POST /api/auth/register "{\"name\":\"E2E\",\"email\":\"$EMAIL\",\"password\":\"long-enough-pw\"}")"
check "dashboard loads when signed in" 200 "$(req GET /dashboard)"
check "buy" 201 "$(req POST /api/trades '{"symbol":"AAPL","side":"BUY","quantity":10,"price":100,"fee":1,"executedAt":"2026-01-02T10:00:00Z"}')"
BUY_ID=$(sed -E 's/.*"id":"([^"]+)".*/\1/' "$JAR.body")
check "sell part" 201 "$(req POST /api/trades '{"symbol":"AAPL","side":"SELL","quantity":4,"price":120,"executedAt":"2026-01-05T10:00:00Z"}')"
check "oversell rejected" 422 "$(req POST /api/trades '{"symbol":"AAPL","side":"SELL","quantity":100,"price":120,"executedAt":"2026-01-06T10:00:00Z"}')"
check "unknown symbol rejected" 400 "$(req POST /api/trades '{"symbol":"FAKE","side":"BUY","quantity":1,"price":1,"executedAt":"2026-01-06T10:00:00Z"}')"
check "list trades" 200 "$(req GET /api/trades)"
grep -q '"side":"SELL"' "$JAR.body" || { echo "FAIL list did not contain the sell"; exit 1; }
check "deleting the buy a sell depends on is refused" 422 "$(req DELETE "/api/trades/$BUY_ID")"
check "logout" 200 "$(req POST /api/auth/logout)"
check "signed out again" 401 "$(req GET /api/trades)"
check "login" 200 "$(req POST /api/auth/login "{\"email\":\"$EMAIL\",\"password\":\"long-enough-pw\"}")"
check "wrong password" 401 "$(req POST /api/auth/login "{\"email\":\"$EMAIL\",\"password\":\"wrong-password\"}")"

FIRST=$(curl -sN --max-time 5 "$BASE/api/prices/stream" | head -c 400 || true)
echo "$FIRST" | grep -q '"AAPL"' && { echo "ok   live price stream"; pass=$((pass + 1)); } || { echo "FAIL price stream"; exit 1; }

rm -f "$JAR" "$JAR.body"
echo "All $pass end-to-end checks passed."
