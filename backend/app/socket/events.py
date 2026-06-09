import socketio
from app.services.input import handle_mouse, handle_keyboard
from app.services.docker import sessions
from app.models import MouseInput, KeyboardInput


sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins="*",
    logger=False,
    engineio_logger=False,
)


@sio.event
async def connect(sid, environ):
    print(f"[socket] connected: {sid}")


@sio.event
async def disconnect(sid):
    print(f"[socket] disconnected: {sid}")


@sio.event
async def input_mouse(sid, data: dict):
    session_id = data.get("session_id")
    if not session_id:
        return
    # Validate session exists — prevents crash if session already stopped
    if session_id not in sessions:
        return
    try:
        await handle_mouse(session_id, MouseInput(**data))
    except Exception as e:
        print(f"[socket] mouse error: {e}")


@sio.event
async def input_keyboard(sid, data: dict):
    session_id = data.get("session_id")
    if not session_id:
        return
    if session_id not in sessions:
        return
    try:
        await handle_keyboard(session_id, KeyboardInput(**data))
    except Exception as e:
        print(f"[socket] keyboard error: {e}")
