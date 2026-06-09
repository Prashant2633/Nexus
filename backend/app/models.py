from pydantic import BaseModel
from typing import Literal


class StartSessionRequest(BaseModel):
    url: str = "about:blank"


class SessionResponse(BaseModel):
    session_id: str
    ws_port: int
    status: Literal["booting", "live", "error"]


class StatusEvent(BaseModel):
    status: Literal["booting", "live", "error", "stopped"]
    message: str


class MouseInput(BaseModel):
    type: Literal["click", "move", "scroll"]
    x: int
    y: int
    button: int = 1
    delta_y: float = 0.0


class KeyboardInput(BaseModel):
    type: Literal["keydown", "keyup", "type"]
    key: str
    text: str = ""
