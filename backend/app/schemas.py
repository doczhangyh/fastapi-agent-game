from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

GameCode = Literal["tic_tac_toe", "snake", "link_link"]
SessionResult = Literal["win", "loss", "draw", "finished", "timeout"]


class Envelope(BaseModel):
    code: int = 0
    message: str = "success"
    data: Any = None


class GuestUserCreate(BaseModel):
    nickname: str = Field(min_length=1, max_length=32)

    @field_validator("nickname")
    @classmethod
    def strip_nickname(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("nickname must not be blank")
        return value


class GameSessionCreate(BaseModel):
    user_id: int = Field(gt=0)
    game_code: GameCode


class GameSessionFinish(BaseModel):
    score: int = Field(ge=0, le=1_000_000)
    result: SessionResult
    duration_seconds: int = Field(ge=0, le=86_400)
    details: dict[str, Any] | None = None


class UserResponse(BaseModel):
    id: int
    nickname: str


class SessionResponse(BaseModel):
    public_id: str
    user_id: int
    game_code: str
    status: str
    started_at: datetime


class LeaderboardEntry(BaseModel):
    rank: int
    user_id: int
    nickname: str
    score: int
