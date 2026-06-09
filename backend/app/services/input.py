import time
import math
from app.services.docker import exec_in_container, sessions
from app.models import MouseInput, KeyboardInput


KEY_MAP: dict[str, str] = {
    "Enter": "Return",
    "Backspace": "BackSpace",
    "Tab": "Tab",
    "Escape": "Escape",
    "ArrowUp": "Up",
    "ArrowDown": "Down",
    "ArrowLeft": "Left",
    "ArrowRight": "Right",
    "Delete": "Delete",
    "Insert": "Insert",
    "Home": "Home",
    "End": "End",
    "PageUp": "Page_Up",
    "PageDown": "Page_Down",
    " ": "space",
    "Control": "ctrl",
    "Alt": "alt",
    "Shift": "shift",
    "Meta": "super",
    "CapsLock": "Caps_Lock",
    "F1":  "F1",  "F2":  "F2",  "F3":  "F3",  "F4":  "F4",
    "F5":  "F5",  "F6":  "F6",  "F7":  "F7",  "F8":  "F8",
    "F9":  "F9",  "F10": "F10", "F11": "F11", "F12": "F12",
}

# Per-session mousemove debounce (not global — avoids throttling all sessions)
_last_move: dict[str, float] = {}


def _map_key(key: str) -> str:
    """
    Map a browser key name to an xdotool key name.
    Handles plain keys, modifier combos like 'ctrl+l', and special keys.
    """
    # Check direct map first
    if key in KEY_MAP:
        return KEY_MAP[key]

    # Handle modifier combos: 'ctrl+l', 'ctrl+a', 'alt+F4', etc.
    if '+' in key:
        parts = key.split('+')
        mapped_parts = []
        for part in parts:
            mapped_parts.append(KEY_MAP.get(part, part.lower()))
        return '+'.join(mapped_parts)

    # Single char or already-valid xdotool key
    return key.lower() if len(key) > 1 else key


async def handle_mouse(session_id: str, data: MouseInput) -> None:
    if session_id not in sessions:
        return

    if data.type == "move":
        now = time.monotonic()
        last = _last_move.get(session_id, 0.0)
        if now - last < 0.016:   # 60fps cap
            return
        _last_move[session_id] = now
        await exec_in_container(session_id, [
            "xdotool", "mousemove", str(data.x), str(data.y)
        ])

    elif data.type == "click":
        await exec_in_container(session_id, [
            "xdotool", "mousemove", "--sync",
            str(data.x), str(data.y),
            "click", str(data.button)
        ])

    elif data.type == "scroll":
        btn = "5" if data.delta_y > 0 else "4"
        clicks = min(math.ceil(abs(data.delta_y) / 53), 5)
        for _ in range(clicks):
            await exec_in_container(session_id, ["xdotool", "click", btn])


async def handle_keyboard(session_id: str, data: KeyboardInput) -> None:
    if session_id not in sessions:
        return

    if data.type == "type" and data.text:
        # xdotool type handles unicode — use -- to prevent misinterpretation
        # of text starting with dash
        await exec_in_container(session_id, [
            "xdotool", "type", "--clearmodifiers", "--delay", "20", "--", data.text
        ])
    elif data.type == "keydown":
        xkey = _map_key(data.key)
        if xkey:
            await exec_in_container(session_id, ["xdotool", "key", "--", xkey])


def cleanup_session_state(session_id: str) -> None:
    """Remove per-session state when session ends."""
    _last_move.pop(session_id, None)
