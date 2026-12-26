package com.ideate.transcript;

import com.ideate.Ids;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Array;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class TranscriptService {
    private final JdbcTemplate jdbc;

    public TranscriptService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public TranscriptMessage append(String workspaceId, String branchId, String role, String content, String mode) {
        return append(workspaceId, branchId, role, content, mode, null, null, null);
    }

    public TranscriptMessage append(String workspaceId, String branchId, String role, String content, String mode,
                                    String talkRootId, String parentId, String editedFromId) {
        String rootId = talkRootId == null || talkRootId.isBlank()
                ? ensureRoot(workspaceId, branchId, "explore").id()
                : talkRootId;
        String parent = parentId;
        if (parent == null || parent.isBlank()) {
            parent = tipOf(rootId);
        }
        int order = nextSiblingOrder(rootId, parent);
        String id = Ids.id("msg_");
        Instant now = Instant.now();
        jdbc.update("""
                INSERT INTO transcript_message (
                    id, workspace_id, branch_id, role, content, mode, created_at,
                    parent_id, talk_root_id, sibling_order, path_status, edited_from_id)
                VALUES (?,?,?,?,?,?,?,?,?,?, 'active', ?)
                """, id, workspaceId, branchId, role, content, mode, Timestamp.from(now),
                parent, rootId, order, editedFromId);
        jdbc.update("UPDATE talk_root SET active_tip_id = ? WHERE id = ?", id, rootId);
        return get(id);
    }

    public TalkRoot ensureRoot(String workspaceId, String branchId, String kind) {
        List<TalkRoot> existing = jdbc.query("""
                SELECT * FROM talk_root WHERE workspace_id = ? AND branch_id = ? AND kind = ?
                ORDER BY created_at ASC LIMIT 1
                """, (rs, i) -> mapRoot(rs), workspaceId, branchId, kind);
        if (!existing.isEmpty()) {
            return existing.getFirst();
        }
        return createRoot(workspaceId, branchId, "Talk", kind);
    }

    public TalkRoot createRoot(String workspaceId, String branchId, String title, String kind) {
        String id = Ids.id("tlk_");
        jdbc.update("""
                INSERT INTO talk_root (id, workspace_id, branch_id, title, kind, created_at)
                VALUES (?,?,?,?,?,?)
                """, id, workspaceId, branchId, title == null || title.isBlank() ? "Talk" : title.trim(),
                kind == null || kind.isBlank() ? "explore" : kind, Timestamp.from(Instant.now()));
        return getRoot(id);
    }

    public List<TalkRoot> listRoots(String workspaceId, String branchId) {
        if (branchId == null || branchId.isBlank()) {
            return jdbc.query("""
                    SELECT * FROM talk_root WHERE workspace_id = ? ORDER BY created_at ASC
                    """, (rs, i) -> mapRoot(rs), workspaceId);
        }
        ensureRoot(workspaceId, branchId, "explore");
        return jdbc.query("""
                SELECT * FROM talk_root WHERE workspace_id = ? AND branch_id = ? ORDER BY created_at ASC
                """, (rs, i) -> mapRoot(rs), workspaceId, branchId);
    }

    public TalkRoot getRoot(String id) {
        List<TalkRoot> found = jdbc.query("SELECT * FROM talk_root WHERE id = ?", (rs, i) -> mapRoot(rs), id);
        return found.isEmpty() ? null : found.getFirst();
    }

    public void setTip(String talkRootId, String tipId) {
        jdbc.update("UPDATE talk_root SET active_tip_id = ? WHERE id = ?", tipId, talkRootId);
    }

    public List<TranscriptMessage> list(String workspaceId, String branchId) {
        return list(workspaceId, branchId, null, null, false);
    }

    public List<TranscriptMessage> list(String workspaceId, String branchId, String talkRootId, String tipId,
                                        boolean includeArchived) {
        String rootId = talkRootId;
        if ((rootId == null || rootId.isBlank()) && branchId != null && !branchId.isBlank()) {
            rootId = ensureRoot(workspaceId, branchId, "explore").id();
        }
        List<TranscriptMessage> all;
        if (rootId != null && !rootId.isBlank()) {
            all = jdbc.query("""
                    SELECT * FROM transcript_message
                    WHERE workspace_id = ? AND talk_root_id = ?
                    ORDER BY created_at ASC, sibling_order ASC
                    """, (rs, i) -> map(rs), workspaceId, rootId);
        } else if (branchId == null || branchId.isBlank()) {
            all = jdbc.query("""
                    SELECT * FROM transcript_message WHERE workspace_id = ? ORDER BY created_at ASC
                    """, (rs, i) -> map(rs), workspaceId);
        } else {
            all = jdbc.query("""
                    SELECT * FROM transcript_message
                    WHERE workspace_id = ? AND branch_id = ?
                    ORDER BY created_at ASC
                    """, (rs, i) -> map(rs), workspaceId, branchId);
        }
        String tip = tipId;
        if ((tip == null || tip.isBlank()) && rootId != null) {
            TalkRoot root = getRoot(rootId);
            tip = root == null ? null : root.activeTipId();
        }
        if (tip == null || tip.isBlank()) {
            return includeArchived ? all : all.stream().filter(m -> !"archived".equals(m.pathStatus())).toList();
        }
        return path(all, tip, includeArchived);
    }

    public List<TranscriptMessage> tree(String workspaceId, String branchId, String talkRootId, boolean includeArchived) {
        String rootId = talkRootId;
        if ((rootId == null || rootId.isBlank()) && branchId != null && !branchId.isBlank()) {
            rootId = ensureRoot(workspaceId, branchId, "explore").id();
        }
        if (rootId == null || rootId.isBlank()) {
            List<TalkRoot> roots = listRoots(workspaceId, branchId);
            if (!roots.isEmpty()) {
                rootId = roots.getFirst().id();
            }
        }
        if (rootId == null || rootId.isBlank()) {
            return List.of();
        }
        List<TranscriptMessage> all = jdbc.query("""
                SELECT * FROM transcript_message
                WHERE workspace_id = ? AND talk_root_id = ?
                ORDER BY created_at ASC, sibling_order ASC
                """, (rs, i) -> map(rs), workspaceId, rootId);
        if (includeArchived) {
            return all;
        }
        return all.stream().filter(m -> !"archived".equals(m.pathStatus())).toList();
    }

    public List<TranscriptMessage> pathTo(String tipId, boolean includeArchived) {
        TranscriptMessage tip = get(tipId);
        if (tip == null) {
            return List.of();
        }
        List<TranscriptMessage> all = jdbc.query("""
                SELECT * FROM transcript_message WHERE talk_root_id = ? ORDER BY created_at ASC
                """, (rs, i) -> map(rs), tip.talkRootId());
        return path(all, tipId, includeArchived);
    }

    public List<TranscriptMessage> assemblePath(String workspaceId, String branchId, String tipId) {
        List<TranscriptMessage> all;
        String tip = tipId;
        if (tip != null && !tip.isBlank()) {
            TranscriptMessage node = get(tip);
            if (node == null) {
                return List.of();
            }
            all = tree(node.workspaceId(), node.branchId(), node.talkRootId(), true);
        } else {
            all = tree(workspaceId, branchId, null, true);
            if (!all.isEmpty()) {
                TalkRoot root = getRoot(all.getFirst().talkRootId());
                tip = root == null ? all.getLast().id() : root.activeTipId();
                if (tip == null || tip.isBlank()) {
                    tip = all.getLast().id();
                }
            }
        }
        if (tip == null || tip.isBlank() || all.isEmpty()) {
            return List.of();
        }
        Set<String> struck = struckIds(workspaceId);
        Map<String, TranscriptMessage> byMessage = new LinkedHashMap<>();
        List<TalkPath.Node> nodes = new ArrayList<>();
        for (TranscriptMessage message : all) {
            byMessage.put(message.id(), message);
            nodes.add(new TalkPath.Node(message.id(), message.parentId(), message.role(), message.content(),
                    message.pathStatus(), struck.contains(message.id())));
        }
        List<TranscriptMessage> path = new ArrayList<>();
        for (TalkPath.Node node : TalkPath.assemblePath(TalkPath.index(nodes), tip)) {
            TranscriptMessage message = byMessage.get(node.id());
            if (message != null) {
                path.add(message);
            }
        }
        return path;
    }

    public void setJoinParents(String messageId, List<String> parentIds) {
        jdbc.update("UPDATE transcript_message SET join_parent_ids = ? WHERE id = ?",
                parentIds == null ? new String[0] : parentIds.toArray(String[]::new), messageId);
    }

    public TranscriptMessage get(String messageId) {
        List<TranscriptMessage> found = jdbc.query(
                "SELECT * FROM transcript_message WHERE id = ?",
                (rs, i) -> map(rs),
                messageId);
        return found.isEmpty() ? null : found.getFirst();
    }

    public void stampAssistant(String messageId, String provider, String model, String effort, String jobClass,
                               Integer tokensIn, Integer contextWindow, String reasoning, boolean searchUsed) {
        jdbc.update("""
                UPDATE transcript_message
                SET provider = ?, model_id = ?, reasoning_effort = ?, job_class = ?,
                    context_tokens_in = ?, context_window = ?, reasoning_text = ?, search_used = ?
                WHERE id = ?
                """, provider, model, effort, jobClass, tokensIn, contextWindow, reasoning, searchUsed, messageId);
    }

    public void setSummary(String messageId, String summary) {
        jdbc.update("UPDATE transcript_message SET talk_summary = ? WHERE id = ?", summary, messageId);
    }

    public void setCompareGroup(String messageId, String groupId) {
        jdbc.update("UPDATE transcript_message SET compare_group_id = ? WHERE id = ?", groupId, messageId);
    }

    public void setToolCalls(String messageId, String toolCallsJson, String proposedCardsJson) {
        jdbc.update("""
                UPDATE transcript_message SET tool_calls_json = ?, proposed_cards_json = ? WHERE id = ?
                """, toolCallsJson, proposedCardsJson, messageId);
    }

    public List<TranscriptMessage> listCompare(String workspaceId, String groupId) {
        return jdbc.query("""
                SELECT * FROM transcript_message
                WHERE workspace_id = ? AND compare_group_id = ?
                ORDER BY created_at ASC, sibling_order ASC
                """, (rs, i) -> map(rs), workspaceId, groupId);
    }

    public void archiveFrom(String messageId) {
        TranscriptMessage start = get(messageId);
        if (start == null) {
            return;
        }
        List<TranscriptMessage> all = tree(start.workspaceId(), start.branchId(), start.talkRootId(), true);
        Set<String> ids = descendantsInclusive(all, messageId);
        for (String id : ids) {
            jdbc.update("UPDATE transcript_message SET path_status = 'archived' WHERE id = ?", id);
        }
        TalkRoot root = getRoot(start.talkRootId());
        if (root != null && root.activeTipId() != null && ids.contains(root.activeTipId())) {
            setTip(root.id(), start.parentId());
        }
    }

    public void restoreFrom(String messageId) {
        TranscriptMessage start = get(messageId);
        if (start == null) {
            return;
        }
        List<TranscriptMessage> all = tree(start.workspaceId(), start.branchId(), start.talkRootId(), true);
        for (String id : descendantsInclusive(all, messageId)) {
            jdbc.update("UPDATE transcript_message SET path_status = 'active' WHERE id = ?", id);
        }
    }

    public void reorder(String messageId, int siblingOrder) {
        jdbc.update("UPDATE transcript_message SET sibling_order = ? WHERE id = ?", siblingOrder, messageId);
    }

    public List<TranscriptMessage> search(String workspaceId, String query, int limit) {
        String q = "%" + query.toLowerCase() + "%";
        return jdbc.query("""
                SELECT * FROM transcript_message
                WHERE workspace_id = ? AND lower(content) LIKE ?
                ORDER BY created_at DESC
                LIMIT ?
                """, (rs, i) -> map(rs), workspaceId, q, limit);
    }

    private List<TranscriptMessage> path(List<TranscriptMessage> all, String tipId, boolean includeArchived) {
        var byId = new java.util.HashMap<String, TranscriptMessage>();
        for (TranscriptMessage m : all) {
            byId.put(m.id(), m);
        }
        List<TranscriptMessage> chain = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        String cursor = tipId;
        while (cursor != null && seen.add(cursor)) {
            TranscriptMessage node = byId.get(cursor);
            if (node == null) {
                break;
            }
            chain.add(node);
            cursor = node.parentId();
        }
        List<TranscriptMessage> ordered = new ArrayList<>();
        for (int i = chain.size() - 1; i >= 0; i--) {
            TranscriptMessage m = chain.get(i);
            if (!includeArchived && "archived".equals(m.pathStatus())) {
                continue;
            }
            ordered.add(m);
        }
        return ordered;
    }

    private Set<String> descendantsInclusive(List<TranscriptMessage> all, String startId) {
        Set<String> ids = new HashSet<>();
        ids.add(startId);
        boolean grew = true;
        while (grew) {
            grew = false;
            for (TranscriptMessage m : all) {
                if (m.parentId() != null && ids.contains(m.parentId()) && ids.add(m.id())) {
                    grew = true;
                }
            }
        }
        return ids;
    }

    private Set<String> struckIds(String workspaceId) {
        return new HashSet<>(jdbc.query("""
                SELECT message_id FROM transcript_annotation
                WHERE workspace_id = ? AND kind = 'strike'
                """, (rs, i) -> rs.getString(1), workspaceId));
    }

    private String tipOf(String talkRootId) {
        TalkRoot root = getRoot(talkRootId);
        return root == null ? null : root.activeTipId();
    }

    private int nextSiblingOrder(String talkRootId, String parentId) {
        Integer max = jdbc.queryForObject("""
                SELECT COALESCE(MAX(sibling_order), 0) FROM transcript_message
                WHERE talk_root_id = ? AND ((? IS NULL AND parent_id IS NULL) OR parent_id = ?)
                """, Integer.class, talkRootId, parentId, parentId);
        return (max == null ? 0 : max) + 1;
    }

    private static TranscriptMessage map(java.sql.ResultSet rs) throws java.sql.SQLException {
        Array joins = null;
        try {
            joins = rs.getArray("join_parent_ids");
        } catch (Exception ignored) {
            // column added in 005
        }
        List<String> joinIds = List.of();
        if (joins != null && joins.getArray() instanceof String[] strings) {
            joinIds = java.util.Arrays.asList(strings);
        }
        String toolCalls = null;
        String proposedCards = null;
        try {
            toolCalls = rs.getString("tool_calls_json");
            proposedCards = rs.getString("proposed_cards_json");
        } catch (Exception ignored) {
            // columns added in 009
        }
        return new TranscriptMessage(
                rs.getString("id"),
                rs.getString("workspace_id"),
                rs.getString("branch_id"),
                rs.getString("role"),
                rs.getString("content"),
                rs.getString("mode"),
                rs.getTimestamp("created_at").toInstant(),
                rs.getString("parent_id"),
                rs.getString("talk_root_id"),
                rs.getInt("sibling_order"),
                rs.getString("path_status"),
                rs.getString("edited_from_id"),
                rs.getString("provider"),
                rs.getString("model_id"),
                rs.getString("reasoning_effort"),
                rs.getString("job_class"),
                (Integer) rs.getObject("context_tokens_in"),
                (Integer) rs.getObject("context_window"),
                rs.getString("reasoning_text"),
                rs.getBoolean("search_used"),
                rs.getString("talk_summary"),
                rs.getString("compare_group_id"),
                joinIds,
                toolCalls,
                proposedCards
        );
    }

    private static TalkRoot mapRoot(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new TalkRoot(
                rs.getString("id"),
                rs.getString("workspace_id"),
                rs.getString("branch_id"),
                rs.getString("title"),
                rs.getString("kind"),
                rs.getString("active_tip_id"),
                rs.getTimestamp("created_at").toInstant()
        );
    }

    public record TalkRoot(String id, String workspaceId, String branchId, String title, String kind,
                           String activeTipId, Instant createdAt) {}

    public record TranscriptMessage(
            String id, String workspaceId, String branchId, String role, String content, String mode, Instant createdAt,
            String parentId, String talkRootId, int siblingOrder, String pathStatus, String editedFromId,
            String provider, String modelId, String reasoningEffort, String jobClass,
            Integer contextTokensIn, Integer contextWindow, String reasoningText, boolean searchUsed,
            String talkSummary, String compareGroupId, List<String> joinParentIds,
            String toolCallsJson, String proposedCardsJson
    ) {
        public TranscriptMessage(String id, String workspaceId, String branchId, String role, String content,
                                 String mode, Instant createdAt) {
            this(id, workspaceId, branchId, role, content, mode, createdAt,
                    null, null, 0, "active", null, null, null, null, null, null, null, null, false, null, null, List.of(),
                    null, null);
        }
    }
}
