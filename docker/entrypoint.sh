#!/bin/bash
# NO set -e — individual process failures should not kill the container

echo "[nexus] ============================================"
echo "[nexus] Starting NEXUS container"
echo "[nexus] Resolution: ${SCREEN_WIDTH}x${SCREEN_HEIGHT}x${SCREEN_DEPTH}"
echo "[nexus] VNC raw port: ${VNC_PORT}"
echo "[nexus] VNC WebSocket port: ${VNC_WS_PORT}"
echo "[nexus] ============================================"

# 1. Start Xvfb virtual display
Xvfb :99 -screen 0 ${SCREEN_WIDTH}x${SCREEN_HEIGHT}x${SCREEN_DEPTH} -ac +extension GLX +render -noreset &
XVFB_PID=$!
echo "[nexus] Xvfb PID=$XVFB_PID"

# 2. Wait for Xvfb to be ready (up to 12 seconds)
echo "[nexus] Waiting for Xvfb..."
for i in $(seq 1 40); do
    if xdpyinfo -display :99 >/dev/null 2>&1; then
        echo "[nexus] Xvfb ready after ${i} attempts"
        break
    fi
    sleep 0.3
done

if ! xdpyinfo -display :99 >/dev/null 2>&1; then
    echo "[nexus] ERROR: Xvfb never became ready — aborting"
    exit 1
fi

# 3. Start window manager
fluxbox -display :99 >/dev/null 2>&1 &
sleep 0.5

# 4. Find and start Chromium
CHROMIUM_BIN=""
for bin in chromium-browser chromium google-chrome google-chrome-stable; do
    if command -v "$bin" >/dev/null 2>&1; then
        CHROMIUM_BIN="$bin"
        break
    fi
done

if [ -z "$CHROMIUM_BIN" ]; then
    echo "[nexus] ERROR: No Chromium binary found"
    exit 1
fi

echo "[nexus] Starting Chromium: $CHROMIUM_BIN -> ${START_URL}"
DISPLAY=:99 "$CHROMIUM_BIN" \
    --no-sandbox \
    --disable-dev-shm-usage \
    --disable-gpu \
    --disable-software-rasterizer \
    --disable-extensions \
    --no-first-run \
    --no-default-browser-check \
    --disable-infobars \
    --window-size=${SCREEN_WIDTH},${SCREEN_HEIGHT} \
    --window-position=0,0 \
    "${START_URL}" >/tmp/chromium.log 2>&1 &
CHROMIUM_PID=$!
echo "[nexus] Chromium PID=$CHROMIUM_PID"

# Give Chromium time to start and paint
sleep 3

# 5. Start x11vnc (raw VNC TCP on port 5900)
echo "[nexus] Starting x11vnc on port ${VNC_PORT}..."
x11vnc \
    -display :99 \
    -rfbport ${VNC_PORT} \
    -passwd ${VNC_PASSWORD} \
    -forever \
    -shared \
    -noxdamage \
    -noxfixes \
    -noncache \
    -bg \
    -o /tmp/x11vnc.log

sleep 1

# Verify x11vnc started
if ! grep -q "PORT=" /tmp/x11vnc.log 2>/dev/null; then
    echo "[nexus] x11vnc log:"
    cat /tmp/x11vnc.log 2>/dev/null
fi

# 6. Start websockify: bridges WebSocket (5901) -> raw VNC TCP (5900)
echo "[nexus] Starting websockify on port ${VNC_WS_PORT} -> localhost:${VNC_PORT}..."
python3 -m websockify ${VNC_WS_PORT} localhost:${VNC_PORT} >/tmp/websockify.log 2>&1 &
WEBSOCKIFY_PID=$!
echo "[nexus] websockify PID=$WEBSOCKIFY_PID"

sleep 1

# Verify websockify is running
if ! kill -0 $WEBSOCKIFY_PID 2>/dev/null; then
    echo "[nexus] ERROR: websockify failed to start"
    echo "[nexus] websockify log:"
    cat /tmp/websockify.log
    exit 1
fi

echo "[nexus] ============================================"
echo "[nexus] Container READY"
echo "[nexus]   VNC raw:       port ${VNC_PORT}"
echo "[nexus]   VNC WebSocket: port ${VNC_WS_PORT}"
echo "[nexus] ============================================"

# Keep alive — monitor critical processes, restart websockify if it dies
while true; do
    # Check Xvfb is alive
    if ! kill -0 $XVFB_PID 2>/dev/null; then
        echo "[nexus] Xvfb died — exiting"
        exit 1
    fi
    # Restart websockify if dead
    if ! kill -0 $WEBSOCKIFY_PID 2>/dev/null; then
        echo "[nexus] websockify died — restarting..."
        python3 -m websockify ${VNC_WS_PORT} localhost:${VNC_PORT} >/tmp/websockify.log 2>&1 &
        WEBSOCKIFY_PID=$!
    fi
    sleep 5
done
