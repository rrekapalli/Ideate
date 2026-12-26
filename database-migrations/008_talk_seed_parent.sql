-- Repair same-timestamp user/assistant pairs that 005 chained assistant-first.
-- 007 only flipped cycles and both-null pairs; this ice seed stayed assistant-root with the question as a child.

WITH inverted AS (
    SELECT a.id AS asst_id,
           u.id AS user_id,
           a.parent_id AS old_asst_parent,
           a.sibling_order AS asst_ord,
           u.sibling_order AS user_ord
    FROM transcript_message a
    JOIN transcript_message u
      ON u.parent_id = a.id
     AND u.workspace_id = a.workspace_id
     AND u.branch_id = a.branch_id
    WHERE a.role = 'assistant'
      AND u.role = 'user'
      AND a.created_at = u.created_at
),
fix_user AS (
    UPDATE transcript_message u
    SET parent_id = inverted.old_asst_parent,
        sibling_order = LEAST(inverted.asst_ord, inverted.user_ord)
    FROM inverted
    WHERE u.id = inverted.user_id
    RETURNING u.id
)
UPDATE transcript_message a
SET parent_id = inverted.user_id,
    sibling_order = GREATEST(inverted.asst_ord, inverted.user_ord)
FROM inverted
WHERE a.id = inverted.asst_id;
