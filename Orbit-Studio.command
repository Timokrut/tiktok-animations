#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export PORT="${PORT:-4173}"
URL="http://127.0.0.1:$PORT"
if curl -fs --max-time 2 "$URL/" | grep -q '<title>Orbit Studio</title>'; then
  open "$URL/"
  exit 0
fi
if ! command -v node >/dev/null || ! command -v ffmpeg >/dev/null; then
  echo "Нужны Node.js и FFmpeg. Установите их через brew install node ffmpeg"
  read -k 1
  exit 1
fi
if [[ ! -d node_modules ]]; then npm ci; fi
echo "Оставьте это окно открытым во время работы. Для остановки нажмите Ctrl+C."
(
  for attempt in {1..50}; do
    if curl -fs --max-time 1 "$URL/" | grep -q '<title>Orbit Studio</title>'; then
      open "$URL/"
      exit 0
    fi
    sleep 0.2
  done
) &
exec node server.js
