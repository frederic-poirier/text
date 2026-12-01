-- Html too big for a D1 row (2 MB cap) lives in the text-html bucket; the row keeps its key.
ALTER TABLE Pages ADD COLUMN html_key TEXT;
ALTER TABLE Texts ADD COLUMN html_key TEXT;
