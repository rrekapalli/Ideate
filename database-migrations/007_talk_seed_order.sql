-- Repair same-timestamp user/assistant pairs that 005 chained by id, which put the seed reply before the question.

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
)
UPDATE transcript_message m
SET parent_id = inverted.asst_id
FROM inverted
WHERE m.parent_id = inverted.user_id
  AND m.id <> inverted.asst_id;

WITH inverted AS (
    SELECT a.id AS asst_id,
           u.id AS user_id,
           a.parent_id AS old_asst_parent,
           a.sibling_order AS asst_ord,
           u.sibling_order AS user_ord
    FROM transcript_message a
    JOIN transcript_message u
      ON u.id = a.parent_id
     AND u.workspace_id = a.workspace_id
     AND u.branch_id = a.branch_id
    WHERE a.role = 'assistant'
      AND u.role = 'user'
      AND a.created_at = u.created_at
      AND u.parent_id IS NOT DISTINCT FROM a.id
)
UPDATE transcript_message u
SET parent_id = inverted.old_asst_parent,
    sibling_order = inverted.asst_ord
FROM inverted
WHERE u.id = inverted.user_id;

WITH inverted AS (
    SELECT a.id AS asst_id,
           u.id AS user_id,
           u.sibling_order AS user_ord
    FROM transcript_message a
    JOIN transcript_message u
      ON u.workspace_id = a.workspace_id
     AND u.branch_id = a.branch_id
    WHERE a.role = 'assistant'
      AND u.role = 'user'
      AND a.created_at = u.created_at
      AND a.parent_id IS NULL
      AND u.parent_id IS NULL
)
UPDATE transcript_message a
SET parent_id = inverted.user_id,
    sibling_order = inverted.user_ord
FROM inverted
WHERE a.id = inverted.asst_id;
