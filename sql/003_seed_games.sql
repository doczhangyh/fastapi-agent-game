USE animal_arcade;

INSERT INTO games (code, name, enabled) VALUES
  ('tic_tac_toe', '井字棋', TRUE),
  ('snake', '贪吃蛇', TRUE),
  ('link_link', '连连看', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name), enabled = VALUES(enabled);
