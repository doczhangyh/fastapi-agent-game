USE animal_arcade;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_nickname ON users (nickname);
CREATE UNIQUE INDEX IF NOT EXISTS uq_games_code ON games (code);
CREATE UNIQUE INDEX IF NOT EXISTS uq_sessions_public_id ON game_sessions (public_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_scores_session_id ON game_scores (session_id);

CREATE INDEX IF NOT EXISTS idx_sessions_user_started ON game_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_game_status_started ON game_sessions (game_id, status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_scores_score_created ON game_scores (score DESC, created_at DESC);
