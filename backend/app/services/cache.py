import json
import logging
from functools import lru_cache

from redis import Redis
from redis.exceptions import RedisError

from app.core.config import get_settings

logger = logging.getLogger(__name__)
LEADERBOARD_TTL_SECONDS = 300
SESSION_TTL_SECONDS = 1800


@lru_cache
def get_redis() -> Redis:
    return Redis.from_url(get_settings().redis_url, decode_responses=True, socket_connect_timeout=1, socket_timeout=1)


def cache_active_session(public_id: str, payload: dict[str, str]) -> None:
    try:
        client = get_redis()
        key = f"game_session:{public_id}"
        client.hset(key, mapping=payload)
        client.expire(key, SESSION_TTL_SECONDS)
    except RedisError:
        logger.warning("redis unavailable while caching active session", exc_info=True)


def delete_active_session(public_id: str) -> None:
    try:
        get_redis().delete(f"game_session:{public_id}")
    except RedisError:
        logger.warning("redis unavailable while deleting active session", exc_info=True)


def read_leaderboard(game_code: str, limit: int) -> list[dict] | None:
    try:
        value = get_redis().get(f"leaderboard:{game_code}:all")
        return json.loads(value)[:limit] if value else None
    except (RedisError, json.JSONDecodeError):
        logger.warning("redis unavailable while reading leaderboard", exc_info=True)
        return None


def write_leaderboard(game_code: str, entries: list[dict]) -> None:
    try:
        get_redis().setex(f"leaderboard:{game_code}:all", LEADERBOARD_TTL_SECONDS, json.dumps(entries, ensure_ascii=False))
    except RedisError:
        logger.warning("redis unavailable while writing leaderboard", exc_info=True)


def invalidate_leaderboard(game_code: str) -> None:
    try:
        get_redis().delete(f"leaderboard:{game_code}:all")
    except RedisError:
        logger.warning("redis unavailable while invalidating leaderboard", exc_info=True)
