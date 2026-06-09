# NEXUS — Remote Browser Control System

A local-only mini-TeamViewer for a browser tab. Spin up an isolated Chromium instance in Docker and control it in real time from your browser — zero cloud, zero deployment.

## Prerequisites

- **Docker Desktop** (running)
- **Node.js 20+**
- **Python 3.12+** with pip

## Quick Start

```bash
# 1. Clone
git clone <repo-url> && cd nexus

# 2. Install all dependencies
npm run setup

# 3. Build Docker image (one-time)
npm run docker:build

# 4. Start everything
npm run dev
```

Open http://localhost:3000, click **Start Session**, and control a remote Chromium tab from your browser.

## Architecture

```
[Browser UI :3000]
     │
     ├── WebSocket (noVNC RFB frames)
     │        ↓
     │   [FastAPI :8000]  /api/session/{id}/stream
     │        │
     │        ├── Proxy ──► [websockify :6080] ──► [x11vnc :5900] ──► Xvfb → Chromium
     │        │
     │        └── REST  ──► [Docker SDK] ──► Container lifecycle
     │
     └── Socket.io (input events)
              ↓
         [FastAPI :8000] /ws
              │
              └── exec xdotool inside container
```

## How It Works

1. **Start Session** → FastAPI creates a Docker container running Xvfb + Chromium + x11vnc + websockify
2. **Stream** → noVNC connects via WebSocket, FastAPI proxies frames from websockify
3. **Input** → Mouse/keyboard events go via Socket.io → xdotool exec inside container → Chromium

## File Structure

```
nexus/
├── docker/          Dockerfile + entrypoint.sh
├── backend/         FastAPI (Python 3.12)
│   └── app/
│       ├── routers/ REST + WebSocket endpoints
│       ├── services/ Docker management, VNC proxy, input handling
│       └── socket/  Socket.io event handlers
└── frontend/        Next.js 14 + Three.js + GSAP
    └── src/
        ├── app/     Page layout and globals
        ├── components/ StreamView, StartButton, Scene, StatusBar
        ├── hooks/   useSession, useSocket
        └── lib/     Three.js particles, GSAP animations
```

## Configuration

Edit `backend/.env` to change defaults:

| Variable | Default | Description |
|---|---|---|
| `MAX_SESSIONS` | 5 | Max concurrent browser sessions |
| `BOOT_TIMEOUT` | 35 | Seconds to wait for VNC to be ready |
| `SCREEN_WIDTH` | 1280 | Browser viewport width |
| `SCREEN_HEIGHT` | 720 | Browser viewport height |
| `VNC_PASSWORD` | nexus | VNC authentication password |

## Known Limitations

- Local only — single machine, no HTTPS, no authentication
- Max 5 concurrent sessions (configurable in `.env`)
- Requires Docker Desktop to be running before starting

## What's Next

- Multi-tab session support
- Session recording (FFmpeg)
- Clipboard sync (xclip)
- Mobile touch input support
- Session sharing via WebRTC
