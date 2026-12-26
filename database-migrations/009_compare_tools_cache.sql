-- Store compare-column tool calls for Keep, and keep cache rows path-scoped.

ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS tool_calls_json TEXT;
ALTER TABLE transcript_message ADD COLUMN IF NOT EXISTS proposed_cards_json TEXT;

CREATE INDEX IF NOT EXISTS idx_conversation_cache_tip
    ON conversation_cache (workspace_id, branch_id, talk_tip_id, status);
