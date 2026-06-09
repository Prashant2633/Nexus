from fastapi import APIRouter, HTTPException, WebSocket
from app.models import StartSessionRequest, SessionResponse
from app.services.docker import (
    start_container, stop_container,
    wait_for_vnc, sessions,
)
from app.services.proxy import vnc_proxy
from app.services.input import cleanup_session_state
from app.config import settings
import uuid


router = APIRouter(prefix="/api/session")


@router.post("/start", response_model=SessionResponse)
async def start_session(body: StartSessionRequest):
    if len(sessions) >= settings.MAX_SESSIONS:
        raise HTTPException(503, "Max concurrent sessions reached")

    session_id = str(uuid.uuid4())

    try:
        ws_port = await start_container(session_id, body.url)
    except Exception as e:
        raise HTTPException(500, f"Docker error: {e}")

    ready = await wait_for_vnc(ws_port, settings.BOOT_TIMEOUT)
    if not ready:
        await stop_container(session_id)
        raise HTTPException(504, "VNC boot timeout — container took too long")

    return SessionResponse(
        session_id=session_id,
        ws_port=ws_port,
        status="live",
    )


@router.delete("/{session_id}", status_code=204)
async def stop_session(session_id: str):
    cleanup_session_state(session_id)
    await stop_container(session_id)


@router.websocket("/{session_id}/stream")
async def stream(websocket: WebSocket, session_id: str):
    entry = sessions.get(session_id)
    if not entry:
        await websocket.close(code=4004)
        return
    await vnc_proxy(websocket, entry["vnc_ws_port"])
