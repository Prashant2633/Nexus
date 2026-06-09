FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive \
    DISPLAY=:99 \
    SCREEN_WIDTH=1280 \
    SCREEN_HEIGHT=720 \
    SCREEN_DEPTH=24 \
    VNC_PORT=5900 \
    VNC_WS_PORT=5901 \
    VNC_PASSWORD=nexus \
    START_URL=about:blank

RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium-browser \
    xvfb \
    x11vnc \
    x11-utils \
    xdotool \
    fluxbox \
    procps \
    websockify \
    python3 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Ensure 'chromium' resolves to chromium-browser
RUN ln -sf /usr/bin/chromium-browser /usr/bin/chromium 2>/dev/null || true

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 5900
EXPOSE 5901

ENTRYPOINT ["/entrypoint.sh"]
