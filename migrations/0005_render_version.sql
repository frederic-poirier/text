-- Version of the processing that produced the stored html. Rows below the current version get
-- rendered again on their next read (Shiki highlighting, ...).
ALTER TABLE Pages ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE Texts ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
