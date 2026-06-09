import sys
import asyncio

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from socketio import ASGIApp
from app.routers.session import router as session_router
from app.socket.events import sio
from app.services.docker import close_docker, cleanup_orphans
from app.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    await cleanup_orphans()
    yield
    await close_docker()


app = FastAPI(title="Nexus Backend", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(session_router)
app.mount("/ws", ASGIApp(sio))