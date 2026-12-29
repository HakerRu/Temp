#!/bin/bash
# Local development on a trusted Wi-Fi network. No changes to PostgreSQL networking.
set -eu
cd "$(dirname "$0")/.."
host=${TEMP_BIND:-}
if [[ -z "$host" ]]; then
  device=$(networksetup -listallhardwareports | awk '/Hardware Port: (Wi-Fi|AirPort)/ {getline; print $2; exit}')
  host=$(ipconfig getifaddr "${device:-en0}" 2>/dev/null || true)
fi
if ! node --input-type=module - "$host" <<'JS'
import { isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
const host = process.argv[2];
const local = Object.values(networkInterfaces()).flat().some(item => item.address === host);
if (!local || !isIPv4(host) || !/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)) process.exit(1);
JS
then
  echo 'Подключите Mac к домашней Wi-Fi сети или укажите локальный IPv4 в TEMP_BIND.' >&2
  exit 1
fi
export TEMP_BIND="$host"
export TEMP_PORT="${TEMP_PORT:-$(node --input-type=module -e 'import {config} from "./api/config.mjs"; console.log(config().apiPort)')}"
export REACT_NATIVE_PACKAGER_HOSTNAME="$host"
export EXPO_PUBLIC_MOBILE_API="http://$host:$TEMP_PORT/mobile"
if [[ ${1:-} == --check ]]; then
  echo 'Локальный адрес найден. Сетевые службы не запущены.'
  exit 0
fi
echo 'Тестовый доступ по локальной сети. Используйте только вымышленные данные. Для остановки нажмите Ctrl+C.'
node api/server.mjs &
api_pid=$!
cleanup() {
  kill "$api_pid" 2>/dev/null || true
  wait "$api_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM
for ((i=0;i<60;i++)); do
  kill -0 "$api_pid" 2>/dev/null || exit 1
  if [[ $(curl --noproxy '*' -s -o /dev/null -w '%{http_code}' --max-time 1 -H "Content-Type: application/json" -d '{"op":"read"}' "$EXPO_PUBLIC_MOBILE_API" || true) == 401 ]]; then
    EXPO_NO_DOTENV=1 node_modules/.bin/expo start --lan --port 8082
    exit 0
  fi
  sleep 0.25
done
echo 'Сервер ТЕМПа не запустился. Проверьте подключение к PostgreSQL.' >&2
exit 1
