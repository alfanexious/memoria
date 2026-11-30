#!/bin/bash
set -e

DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

PID_FILE="$DIR/.memoria.pid"

# Stop existing dev server if stale PID is running
if [ -f "$PID_FILE" ]; then
  OLD_PID=$(cat "$PID_FILE" 2>/dev/null || true)
  if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" 2>/dev/null; then
    kill "$OLD_PID" 2>/dev/null || true
    sleep 0.5
  fi
  rm -f "$PID_FILE"
fi

# Start Vite dev server in background and record PID
nohup npm run dev >/tmp/memoria-dev.log 2>&1 &
DEV_PID=$!
echo "$DEV_PID" > "$PID_FILE"

# Wait for localhost:5173
for _ in $(seq 1 40); do
  if curl -s http://localhost:5173 >/dev/null 2>&1; then
    break
  fi
  sleep 0.25
done

# Launch desktop app binary if built, otherwise open browser tab
if [ -d "$DIR/src-tauri/target/release/bundle/macos/Memoria.app" ]; then
  open "$DIR/src-tauri/target/release/bundle/macos/Memoria.app"
else
  open "http://localhost:5173"
fi
