-- URL watches remember the last fetched body hash so a change can queue Review.

ALTER TABLE workspace_watch
    ADD COLUMN IF NOT EXISTS last_hash TEXT;
