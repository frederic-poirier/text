-- Images of fetched pages: the page html points at /img/<hash>, the bytes live in R2 under the
-- same hash. The url is kept to fetch the image again, or to redirect to it until it is stored.
CREATE TABLE IF NOT EXISTS Images (
    hash TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
