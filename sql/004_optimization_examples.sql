USE animal_arcade;

-- Personal game history. The idx_sessions_user_started index supports this path.
EXPLAIN ANALYZE
SELECT s.public_id, g.code, s.result, s.duration_seconds, s.started_at, s.ended_at, sc.score
FROM game_sessions AS s
JOIN games AS g ON g.id = s.game_id
LEFT JOIN game_scores AS sc ON sc.session_id = s.id
WHERE s.user_id = 1
ORDER BY s.started_at DESC
LIMIT 20 OFFSET 0;

-- Cold-cache leaderboard query. Redis stores the resulting top list for five minutes.
EXPLAIN ANALYZE
SELECT u.id, u.nickname, MAX(sc.score) AS score
FROM users AS u
JOIN game_sessions AS s ON s.user_id = u.id AND s.status = 'finished'
JOIN games AS g ON g.id = s.game_id AND g.code = 'snake'
JOIN game_scores AS sc ON sc.session_id = s.id
GROUP BY u.id, u.nickname
ORDER BY score DESC, MIN(s.duration_seconds) ASC
LIMIT 100;
