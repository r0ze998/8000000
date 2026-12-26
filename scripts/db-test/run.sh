#!/bin/bash
# 表の決まり（supabase/migrations）を、使い捨ての PostgreSQL で確かめる。終わると跡を残さない。
# PostgreSQL 16 以上が要る。root なら postgres の権限で動かす
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
[ -n "$BIN" ] || BIN=$(dirname "$(command -v initdb)")
DIR=$(mktemp -d)
if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; AS=(runuser -u postgres --); else AS=(); fi
trap '"${AS[@]}" "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT

(cd "$DIR" && "${AS[@]}" "$BIN/initdb" -D data -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null)
(cd "$DIR" && "${AS[@]}" "$BIN/pg_ctl" -D data -o "-k $DIR -c listen_addresses=" -l "$DIR/log" -w start >/dev/null)
export LEDGER="$PWD/scripts/db-test/ledger.json" PGOPTIONS='-c client_min_messages=notice'
run() { "$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$DIR" -U postgres -d postgres "$@"; }
run -f scripts/db-test/supabase.sql
for file in supabase/migrations/*.sql; do run -1 -f "$file"; done
run -t -A -f scripts/db-test/checks.sql 2>&1 | sed -E 's/^psql:[^ ]+ (NOTICE:  )?//' | grep -v '^$'
echo '表の決まりは、すべて確かめられました'
