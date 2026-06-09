import asyncio
import websockets
import websockets.exceptions
from fastapi import WebSocket, WebSocketDisconnect


async def vnc_proxy(client_ws: WebSocket, vnc_ws_port: int) -> None:
    """
    Bidirectional relay:
      noVNC browser client
        ↕  FastAPI WebSocket (binary RFB frames)
      websockify WS server -> raw VNC TCP (x11vnc)

    websockify speaks RFC-6455 WebSocket with binary subprotocol.
    We connect to it using websockets.connect() and relay both directions.
    asyncio.gather(return_exceptions=True) lets one side close
    without raising unhandled exceptions on the other.
    """
    await client_ws.accept()
    vnc_uri = f"ws://localhost:{vnc_ws_port}"

    try:
        async with websockets.connect(
            vnc_uri,
            subprotocols=["binary"],
            max_size=10 * 1024 * 1024,   # 10 MB max frame
            ping_interval=None,           # noVNC manages keepalive
            open_timeout=10,
            close_timeout=5,
        ) as vnc_ws:

            async def browser_to_vnc() -> None:
                try:
                    while True:
                        data = await client_ws.receive_bytes()
                        await vnc_ws.send(data)
                except (WebSocketDisconnect, RuntimeError, Exception):
                    pass

            async def vnc_to_browser() -> None:
                try:
                    async for message in vnc_ws:
                        if isinstance(message, bytes):
                            await client_ws.send_bytes(message)
                        else:
                            await client_ws.send_text(message)
                except (WebSocketDisconnect, RuntimeError, Exception):
                    pass

            await asyncio.gather(
                browser_to_vnc(),
                vnc_to_browser(),
                return_exceptions=True,
            )

    except (
        WebSocketDisconnect,
        websockets.exceptions.ConnectionClosed,
        websockets.exceptions.WebSocketException,
        websockets.exceptions.InvalidHandshake,
        ConnectionRefusedError,
        OSError,
    ):
        pass
    finally:
        # Best-effort close the client WebSocket
        try:
            await client_ws.close()
        except Exception:
            pass
