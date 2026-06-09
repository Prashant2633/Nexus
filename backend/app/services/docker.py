import sys
import asyncio
import time
import socket as _socket
import aiodocker
from aiodocker.exceptions import DockerError
from app.config import settings


# ── Singleton Docker client ──────────────────────────────────
_docker_client: aiodocker.Docker | None = None


async def get_docker() -> aiodocker.Docker:
    global _docker_client
    if _docker_client is None:
        import sys
        if sys.platform == "win32":
            _docker_client = aiodocker.Docker(url="tcp://localhost:2375")
        else:
            _docker_client = aiodocker.Docker()
    return _docker_client


async def close_docker() -> None:
    global _docker_client
    if _docker_client is not None:
        await _docker_client.close()
        _docker_client = None


# ── Session registry ─────────────────────────────────────────
# { session_id: { "container_id": str, "vnc_ws_port": int } }
sessions: dict[str, dict] = {}


# ── Port helpers ─────────────────────────────────────────────
def _check_port_free(port: int) -> bool:
    """
    Strict bind check — NO SO_REUSEADDR.
    SO_REUSEADDR can return True for ports in TIME_WAIT state
    causing Docker port binding to fail. We want a strict check.
    """
    with _socket.socket(_socket.AF_INET, _socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


async def get_free_port(start: int) -> int:
    loop = asyncio.get_running_loop()
    port = start
    while True:
        free = await loop.run_in_executor(None, _check_port_free, port)
        if free:
            return port
        port += 1


# ── VNC readiness poll ───────────────────────────────────────
async def wait_for_vnc(port: int, timeout: int) -> bool:
    """
    Poll until the websockify WS port accepts TCP connections.
    Uses time.monotonic() — NOT get_event_loop().time() which
    is deprecated in Python 3.10+ and broken in 3.12.
    Also adds 1.5s grace period after port opens so the
    WebSocket handshake is fully ready before noVNC connects.
    """
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            _, writer = await asyncio.wait_for(
                asyncio.open_connection("127.0.0.1", port),
                timeout=1.0,
            )
            writer.close()
            await writer.wait_closed()
            # Port is open — wait for websockify handshake to be ready
            await asyncio.sleep(1.5)
            return True
        except (ConnectionRefusedError, asyncio.TimeoutError, OSError):
            await asyncio.sleep(0.5)
    return False


# ── Container lifecycle ──────────────────────────────────────
async def start_container(session_id: str, url: str) -> int:
    """
    Create and start container.
    Returns the host-side WebSocket port (mapped from VNC_WS_PORT).
    """
    docker = await get_docker()
    ws_port = await get_free_port(settings.PROXY_PORT_START)

    config = {
        "Image": settings.DOCKER_IMAGE,
        "Env": [
            "DISPLAY=:99",
            f"SCREEN_WIDTH={settings.SCREEN_WIDTH}",
            f"SCREEN_HEIGHT={settings.SCREEN_HEIGHT}",
            f"VNC_PASSWORD={settings.VNC_PASSWORD}",
            f"VNC_PORT={settings.VNC_PORT}",
            f"VNC_WS_PORT={settings.VNC_WS_PORT}",
            f"START_URL={url}",
        ],
        "ExposedPorts": {
            f"{settings.VNC_PORT}/tcp": {},
            f"{settings.VNC_WS_PORT}/tcp": {},
        },
        "HostConfig": {
            "PortBindings": {
                f"{settings.VNC_WS_PORT}/tcp": [
                    {"HostIp": "127.0.0.1", "HostPort": str(ws_port)}
                ]
            },
            "ShmSize": 268435456,   # 256MB — Chromium needs this
            "AutoRemove": False,
        },
    }

    container = await docker.containers.create(config=config)
    await container.start()

    sessions[session_id] = {
        "container_id": container.id,
        "vnc_ws_port": ws_port,
    }
    return ws_port


async def stop_container(session_id: str) -> None:
    docker = await get_docker()
    entry = sessions.pop(session_id, None)
    if not entry:
        return
    try:
        container = await docker.containers.get(entry["container_id"])
        await container.stop()
        await container.delete(force=True)
    except DockerError:
        pass  # already removed or never fully started


async def exec_in_container(session_id: str, cmd: list[str]) -> None:
    """
    Run an xdotool command inside the running container.
    Uses the singleton Docker client — no new connection per call.
    """
    entry = sessions.get(session_id)
    if not entry:
        # Session gone — silently skip rather than raise
        return

    docker = await get_docker()
    try:
        container = await docker.containers.get(entry["container_id"])
        exec_obj = await container.exec(
            cmd,
            environment={"DISPLAY": ":99"},
        )
        async with exec_obj.start(detach=True):
            pass
    except DockerError:
        # Container may have stopped mid-session — ignore
        pass


# ── Startup cleanup — orphan container removal ───────────────
async def cleanup_orphans() -> None:
    import sys
    if sys.platform == "win32":
        return
    """
    On backend startup, find and remove any containers from a
    previous run that were left running (e.g. backend crashed).
    Looks for containers using our DOCKER_IMAGE.
    """
    try:
        docker = await get_docker()
        containers = await docker.containers.list()
        for c in containers:
            info = await c.show()
            image = info.get("Config", {}).get("Image", "")
            if image == settings.DOCKER_IMAGE:
                print(f"[nexus] removing orphan container {c.id[:12]}")
                try:
                    await c.stop()
                    await c.delete(force=True)
                except DockerError:
                    pass
    except Exception as e:
        print(f"[nexus] orphan cleanup error (non-fatal): {e}")
