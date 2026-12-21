-- Talk tree, brief, harness, and account navigation for the KnowTree/Galileo superset.

ALTER TABLE workspace
    ADD COLUMN IF NOT EXISTS instructions TEXT NOT NULL DEFAULT '';

ALTER TABLE workspace
    ADD COLUMN IF NOT EXISTS cluster_id TEXT;

ALTER TABLE workspace
    ADD COLUMN IF NOT EXISTS compare_generate_all BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE workspace
    ADD COLUMN IF NOT EXISTS brief_pinned BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS talk_root (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    branch_id TEXT NOT NULL REFERENCES branch(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Talk',
    kind TEXT NOT NULL DEFAULT 'explore' CHECK (kind IN ('explore', 'prompt-builder')),
    active_tip_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_talk_root_branch ON talk_root (workspace_id, branch_id);

ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS parent_id TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS talk_root_id TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS sibling_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS path_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS edited_from_id TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS provider TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS model_id TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS reasoning_effort TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS job_class TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS context_tokens_in INTEGER;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS context_window INTEGER;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS reasoning_text TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS search_used BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS talk_summary TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS compare_group_id TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS join_parent_ids TEXT[];

CREATE INDEX IF NOT EXISTS idx_transcript_parent ON transcript_message (parent_id);
CREATE INDEX IF NOT EXISTS idx_transcript_root ON transcript_message (talk_root_id);

-- Backfill one talk root per idea-graph branch and chain linear history.
INSERT INTO talk_root (id, workspace_id, branch_id, title, kind, created_at)
SELECT 'tlk_' || substr(md5(b.id), 1, 16), b.workspace_id, b.id, 'Talk', 'explore', b.created_at
FROM branch b
WHERE NOT EXISTS (
    SELECT 1 FROM talk_root r WHERE r.branch_id = b.id AND r.kind = 'explore'
);

UPDATE transcript_message m
SET talk_root_id = r.id
FROM talk_root r
WHERE m.talk_root_id IS NULL
  AND r.branch_id = m.branch_id
  AND r.kind = 'explore';

WITH ordered AS (
    SELECT id,
           lag(id) OVER (PARTITION BY workspace_id, branch_id ORDER BY created_at, id) AS prev_id,
           row_number() OVER (PARTITION BY workspace_id, branch_id ORDER BY created_at, id) AS ord
    FROM transcript_message
)
UPDATE transcript_message m
SET parent_id = ordered.prev_id,
    sibling_order = ordered.ord
FROM ordered
WHERE m.id = ordered.id
  AND m.parent_id IS NULL
  AND ordered.prev_id IS NOT NULL;

UPDATE talk_root r
SET active_tip_id = tip.id
FROM (
    SELECT DISTINCT ON (talk_root_id) id, talk_root_id
    FROM transcript_message
    WHERE talk_root_id IS NOT NULL
    ORDER BY talk_root_id, created_at DESC, id DESC
) tip
WHERE r.id = tip.talk_root_id
  AND r.active_tip_id IS NULL;

CREATE TABLE IF NOT EXISTS transcript_citation (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    message_id TEXT NOT NULL REFERENCES transcript_message(id) ON DELETE CASCADE,
    url TEXT,
    title TEXT NOT NULL,
    snippet TEXT,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transcript_annotation (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    message_id TEXT NOT NULL REFERENCES transcript_message(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('pin', 'highlight', 'strike', 'note', 'correction')),
    body TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workspace_brief (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    branch_id TEXT NOT NULL REFERENCES branch(id) ON DELETE CASCADE,
    version INTEGER NOT NULL DEFAULT 1,
    body_markdown TEXT NOT NULL DEFAULT '',
    generated_from_graph_rev TEXT,
    user_overrides_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'current' CHECK (status IN ('current', 'stale')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (workspace_id, branch_id)
);

CREATE TABLE IF NOT EXISTS workspace_skill (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    body TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workspace_watch (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    target TEXT,
    interval_minutes INTEGER NOT NULL DEFAULT 1440,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS import_job (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES account(id),
    workspace_id TEXT REFERENCES workspace(id) ON DELETE SET NULL,
    source TEXT NOT NULL,
    status TEXT NOT NULL,
    counts_json TEXT NOT NULL DEFAULT '{}',
    proposal_json TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS workspace_cluster (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES account(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS compare_snapshot (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    compare_group_id TEXT NOT NULL,
    project_state TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS published_view (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE conversation_cache ADD COLUMN IF NOT EXISTS talk_tip_id TEXT;
