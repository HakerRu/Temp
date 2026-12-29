#!/usr/bin/env bash
set -eu
umask 077
mkdir -p .data
chmod 700 .data
bin="${PG_BIN:-/Library/PostgreSQL/18/bin}"
if [ ! -x "$bin/initdb" ]; then bin="$(pg_config --bindir)"; fi
if [ ! -f .data/db/PG_VERSION ]; then
 "$bin/initdb" -D .data/db -U temp --encoding=UTF8 --locale=C --auth-local=trust --auth-host=scram-sha-256
fi
exec "$bin/postgres" -D .data/db -h '' -k "$PWD/.data" -p 55572
