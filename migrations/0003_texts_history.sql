ALTER TABLE Texts ADD COLUMN title TEXT;
ALTER TABLE Texts ADD COLUMN html TEXT;
ALTER TABLE Texts ADD COLUMN read_at DATETIME;

UPDATE Texts SET title = substr(trim(body), 1, 80), read_at = created_at;
