import logging
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Game, GameScore, GameSession, User
from app.schemas import Envelope, GameSessionCreate, GameSessionFinish, GuestUserCreate
from app.services.cache import cache_active_session, delete_active_session, invalidate_leaderboard, read_leaderboard, write_leaderboard

router = APIRouter(prefix="/api/v1")
logger = logging.getLogger(__name__)


def get_game(db: Session, code: str) -> Game:
    game = db.scalar(select(Game).where(Game.code == code, Game.enabled.is_(True)))
    if not game:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="game not found")
    return game


def get_session(db: Session, public_id: str) -> GameSession:
    session = db.scalar(select(GameSession).where(GameSession.public_id == public_id))
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="game session not found")
    return session


@router.post("/users/guest", response_model=Envelope, status_code=status.HTTP_201_CREATED)
def create_guest_user(payload: GuestUserCreate, db: Session = Depends(get_db)) -> Envelope:
    user = db.scalar(select(User).where(User.nickname == payload.nickname))
    if not user:
        user = User(nickname=payload.nickname)
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            user = db.scalar(select(User).where(User.nickname == payload.nickname))
        if not user:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="nickname creation conflict")
        db.refresh(user)
    return Envelope(data={"id": user.id, "nickname": user.nickname})


@router.post("/game-sessions", response_model=Envelope, status_code=status.HTTP_201_CREATED)
def create_game_session(payload: GameSessionCreate, db: Session = Depends(get_db)) -> Envelope:
    user = db.get(User, payload.user_id)
    if not user or user.status != "active":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="active user not found")
    game = get_game(db, payload.game_code)
    session = GameSession(public_id=str(uuid4()), user_id=user.id, game_id=game.id)
    db.add(session)
    db.commit()
    db.refresh(session)
    cache_active_session(session.public_id, {"user_id": str(user.id), "game_code": game.code, "status": "active"})
    logger.info("game session created public_id=%s user_id=%s game=%s", session.public_id, user.id, game.code)
    return Envelope(data={"public_id": session.public_id, "user_id": user.id, "game_code": game.code, "status": session.status, "started_at": session.started_at})


@router.get("/game-sessions/{public_id}", response_model=Envelope)
def read_game_session(public_id: str, db: Session = Depends(get_db)) -> Envelope:
    session = get_session(db, public_id)
    return Envelope(data={"public_id": session.public_id, "user_id": session.user_id, "game_code": session.game.code, "status": session.status, "result": session.result, "duration_seconds": session.duration_seconds, "started_at": session.started_at, "ended_at": session.ended_at})


@router.post("/game-sessions/{public_id}/finish", response_model=Envelope)
def finish_game_session(public_id: str, payload: GameSessionFinish, db: Session = Depends(get_db)) -> Envelope:
    session = get_session(db, public_id)
    if session.status != "active":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="game session is already finished")
    game_code = session.game.code
    session.status = "finished"
    session.result = payload.result
    session.duration_seconds = payload.duration_seconds
    session.ended_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.add(GameScore(session_id=session.id, score=payload.score, details=payload.details))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        logger.warning("score submission conflict for session %s", public_id)
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="score has already been submitted") from exc
    delete_active_session(public_id)
    invalidate_leaderboard(game_code)
    logger.info("game session finished public_id=%s game=%s score=%s", public_id, game_code, payload.score)
    return Envelope(data={"public_id": public_id, "status": "finished", "score": payload.score})


def build_leaderboard(db: Session, game_code: str) -> list[dict]:
    score_metric = func.sum(GameScore.score) if game_code == "tic_tac_toe" else func.max(GameScore.score)
    query = (
        select(User.id, User.nickname, score_metric.label("score"))
        .join(GameSession, GameSession.user_id == User.id)
        .join(Game, Game.id == GameSession.game_id)
        .join(GameScore, GameScore.session_id == GameSession.id)
        .where(Game.code == game_code, GameSession.status == "finished")
        .group_by(User.id, User.nickname)
        .order_by(score_metric.desc(), func.min(GameSession.duration_seconds).asc(), User.id.asc())
        .limit(100)
    )
    rows = db.execute(query).all()
    return [{"rank": index + 1, "user_id": row.id, "nickname": row.nickname, "score": int(row.score)} for index, row in enumerate(rows)]


@router.get("/leaderboards/{game_code}", response_model=Envelope)
def get_leaderboard(game_code: str, limit: int = Query(default=20, ge=1, le=100), db: Session = Depends(get_db)) -> Envelope:
    get_game(db, game_code)
    entries = read_leaderboard(game_code, limit)
    if entries is None:
        entries = build_leaderboard(db, game_code)
        write_leaderboard(game_code, entries)
    return Envelope(data={"game_code": game_code, "entries": entries[:limit]})


@router.get("/users/{user_id}/game-history", response_model=Envelope)
def get_game_history(user_id: int, limit: int = Query(default=20, ge=1, le=100), offset: int = Query(default=0, ge=0), db: Session = Depends(get_db)) -> Envelope:
    if not db.get(User, user_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")
    query = (
        select(GameSession.public_id, Game.code, GameSession.result, GameSession.duration_seconds, GameSession.started_at, GameSession.ended_at, GameScore.score)
        .join(Game, Game.id == GameSession.game_id)
        .outerjoin(GameScore, GameScore.session_id == GameSession.id)
        .where(GameSession.user_id == user_id)
        .order_by(GameSession.started_at.desc())
        .offset(offset)
        .limit(limit)
    )
    rows = db.execute(query).all()
    history = [{"public_id": row.public_id, "game_code": row.code, "result": row.result, "score": row.score, "duration_seconds": row.duration_seconds, "started_at": row.started_at, "ended_at": row.ended_at} for row in rows]
    return Envelope(data={"items": history, "limit": limit, "offset": offset})
