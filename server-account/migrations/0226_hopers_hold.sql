ALTER TABLE players ADD COLUMN hold_earned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN hold_spent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN hold_rewards TEXT NOT NULL DEFAULT '';
CREATE TABLE hold_donations (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  receipt TEXT NOT NULL, character TEXT NOT NULL, material TEXT NOT NULL,
  origin TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty > 0), points INTEGER NOT NULL CHECK(points > 0),
  PRIMARY KEY(player, receipt)
);
CREATE TRIGGER hold_deliver AFTER INSERT ON hold_donations BEGIN
  UPDATE prof_stores SET qty = qty - NEW.qty WHERE player = NEW.player AND char_id = NEW.character
    AND material = NEW.material AND origin = NEW.origin AND qty >= NEW.qty;
  SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'short-stores') END;
  UPDATE players SET hold_earned = hold_earned + NEW.points WHERE id = NEW.player;
END;
