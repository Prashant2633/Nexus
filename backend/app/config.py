from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DOCKER_IMAGE: str = "nexus-browser"
    SCREEN_WIDTH: int = 1280
    SCREEN_HEIGHT: int = 720
    VNC_PASSWORD: str = "nexus"
    VNC_PORT: int = 5900
    VNC_WS_PORT: int = 5901
    PROXY_PORT_START: int = 6080
    BOOT_TIMEOUT: int = 35
    MAX_SESSIONS: int = 5
    CORS_ORIGIN: str = "http://localhost:3000"

    class Config:
        env_file = ".env"


settings = Settings()
