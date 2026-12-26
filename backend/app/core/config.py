import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List

class Settings(BaseSettings):
    model_config = SettingsConfigDict(case_sensitive=True)

    PROJECT_NAME: str = "SpotBatch Cloud Simulator"
    API_V1_STR: str = "/api"
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./spotbatch.db")
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]
    SIMULATION_DEFAULT_SPEED: float = 1.0
    SIMULATION_MAX_SPEED: float = 50.0
    DEFAULT_RANDOM_SEED: int = 42

settings = Settings()
