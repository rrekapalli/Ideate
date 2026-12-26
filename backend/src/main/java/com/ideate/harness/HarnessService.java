package com.ideate.harness;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideate.Ids;
import com.ideate.graph.GraphService;
import com.ideate.graph.IdeaObject;
import com.ideate.jobs.JobService;
import com.ideate.transcript.TranscriptService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

@Service
public class HarnessService {
    private final JdbcTemplate jdbc;
    private final GraphService graph;
    private final TranscriptService transcript;
    private final ObjectMapper mapper;
    private final JobService jobs;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();

    public HarnessService(JdbcTemplate jdbc, GraphService graph, TranscriptService transcript, ObjectMapper mapper,
                          JobService jobs) {
        this.jdbc = jdbc;
        this.graph = graph;
        this.transcript = transcript;
        this.mapper = mapper;
        this.jobs = jobs;
    }

    public Brief getBrief(String workspaceId, String branchId) {
        List<Brief> rows = jdbc.query("""
                SELECT * FROM workspace_brief WHERE workspace_id = ? AND branch_id = ?
                """, (rs, i) -> mapBrief(rs), workspaceId, branchId);
        return rows.isEmpty() ? null : rows.getFirst();
    }

    public Brief refreshBrief(String workspaceId, String branchId, String persona) {
        GraphService.GraphSnapshot snapshot = graph.graph(workspaceId, branchId);
        String body = renderBrief(persona, snapshot.nodes());
        Brief existing = getBrief(workspaceId, branchId);
        if (existing == null) {
            jdbc.update("""
                    INSERT INTO workspace_brief (id, workspace_id, branch_id, version, body_markdown, status, updated_at)
                    VALUES (?,?,?,1,?, 'current', ?)
                    """, Ids.id("brf_"), workspaceId, branchId, body, java.sql.Timestamp.from(Instant.now()));
        } else {
            String merged = applyOverrides(body, existing.userOverridesJson());
            jdbc.update("""
                    UPDATE workspace_brief
                    SET version = version + 1, body_markdown = ?, status = 'current', updated_at = ?
                    WHERE id = ?
                    """, merged, java.sql.Timestamp.from(Instant.now()), existing.id());
        }
        return getBrief(workspaceId, branchId);
    }

    public Brief saveBrief(String workspaceId, String branchId, String body, String overridesJson) {
        Brief existing = getBrief(workspaceId, branchId);
        if (existing == null) {
            refreshBrief(workspaceId, branchId, "researcher");
            existing = getBrief(workspaceId, branchId);
        }
        jdbc.update("""
                UPDATE workspace_brief SET body_markdown = ?, user_overrides_json = ?, updated_at = ? WHERE id = ?
                """, body, overridesJson == null ? "{}" : overridesJson, java.sql.Timestamp.from(Instant.now()), existing.id());
        return getBrief(workspaceId, branchId);
    }

    public void markBriefStale(String workspaceId, String branchId) {
        jdbc.update("UPDATE workspace_brief SET status = 'stale' WHERE workspace_id = ? AND branch_id = ?",
                workspaceId, branchId);
    }

    public Annotation annotate(String workspaceId, String messageId, String kind, String body, String createdBy) {
        String id = Ids.id("ann_");
        jdbc.update("""
                INSERT INTO transcript_annotation (id, workspace_id, message_id, kind, body, created_by, created_at)
                VALUES (?,?,?,?,?,?,?)
                """, id, workspaceId, messageId, kind, body == null ? "" : body, createdBy,
                java.sql.Timestamp.from(Instant.now()));
        return new Annotation(id, messageId, kind, body, createdBy, Instant.now());
    }

    public List<Annotation> annotations(String workspaceId) {
        return jdbc.query("""
                SELECT * FROM transcript_annotation WHERE workspace_id = ? ORDER BY created_at
                """, (rs, i) -> new Annotation(
                rs.getString("id"), rs.getString("message_id"), rs.getString("kind"),
                rs.getString("body"), rs.getString("created_by"),
                rs.getTimestamp("created_at").toInstant()), workspaceId);
    }

    public IdeaObject capture(String workspaceId, String branchId, String type, String title, String body,
                              String userMsgId, String assistantMsgId) {
        String safeType = type == null || type.isBlank() ? "thought" : type;
        return graph.createObject(workspaceId, null, new GraphService.CreateObjectRequest(
                safeType, title == null || title.isBlank() ? trim(body, 80) : title,
                trim(body, 240), body, branchId, "original", null, "active",
                "user:capture", userMsgId, assistantMsgId, null, null, List.of(), List.of(), null));
    }

    public List<Skill> skills(String workspaceId) {
        return jdbc.query("SELECT * FROM workspace_skill WHERE workspace_id = ? ORDER BY name",
                (rs, i) -> new Skill(rs.getString("id"), rs.getString("name"), rs.getString("body"),
                        rs.getBoolean("enabled")), workspaceId);
    }

    public Skill saveSkill(String workspaceId, String name, String body, boolean enabled) {
        String id = Ids.id("skl_");
        jdbc.update("""
                INSERT INTO workspace_skill (id, workspace_id, name, body, enabled, created_at)
                VALUES (?,?,?,?,?,?)
                """, id, workspaceId, name, body, enabled, java.sql.Timestamp.from(Instant.now()));
        return new Skill(id, name, body, enabled);
    }

    public Skill updateSkill(String workspaceId, String skillId, String name, String body, boolean enabled) {
        jdbc.update("""
                UPDATE workspace_skill SET name = COALESCE(?, name), body = COALESCE(?, body), enabled = ?
                WHERE id = ? AND workspace_id = ?
                """, name, body, enabled, skillId, workspaceId);
        return skills(workspaceId).stream().filter(s -> s.id().equals(skillId)).findFirst().orElse(null);
    }

    public void deleteSkill(String workspaceId, String skillId) {
        jdbc.update("DELETE FROM workspace_skill WHERE id = ? AND workspace_id = ?", skillId, workspaceId);
    }

    public void seedSkills(String workspaceId, String persona) {
        if (!skills(workspaceId).isEmpty()) {
            return;
        }
        saveSkill(workspaceId, "Claim check", "Before a report, list unsupported claims and missing citations.", true);
        String lens = persona == null ? "" : persona.toLowerCase();
        switch (lens) {
            case "student" -> saveSkill(workspaceId, "Misconception write-up",
                    "Name the prior belief, the challenge, and the revised concept.", true);
            case "researcher" -> saveSkill(workspaceId, "Evidence trail",
                    "For each claim, name the source, the confidence, and what would falsify it.", true);
            case "inventor" -> saveSkill(workspaceId, "Failure modes",
                    "List how the design can fail, the test that would catch it, and the fallback.", true);
            case "analyst" -> saveSkill(workspaceId, "Decision replay",
                    "Restate the decision, the alternatives, and the reasons that still hold.", true);
            case "explorer" -> saveSkill(workspaceId, "Open questions",
                    "Keep speculation tagged. List unknowns and the next observation that would shrink them.", true);
            default -> {
            }
        }
    }

    public List<Watch> watches(String workspaceId) {
        return jdbc.query("SELECT * FROM workspace_watch WHERE workspace_id = ? ORDER BY created_at",
                (rs, i) -> new Watch(rs.getString("id"), rs.getString("kind"), rs.getString("target"),
                        rs.getInt("interval_minutes"), rs.getBoolean("enabled")), workspaceId);
    }

    public Watch saveWatch(String workspaceId, String kind, String target, int interval) {
        String id = Ids.id("wch_");
        jdbc.update("""
                INSERT INTO workspace_watch (id, workspace_id, kind, target, interval_minutes, enabled, created_at)
                VALUES (?,?,?,?,?, TRUE, ?)
                """, id, workspaceId, kind, target, interval, java.sql.Timestamp.from(Instant.now()));
        return new Watch(id, kind, target, interval, true);
    }

    public void setWatchEnabled(String workspaceId, String watchId, boolean enabled) {
        jdbc.update("UPDATE workspace_watch SET enabled = ? WHERE id = ? AND workspace_id = ?",
                enabled, watchId, workspaceId);
    }

    public void deleteWatch(String workspaceId, String watchId) {
        jdbc.update("DELETE FROM workspace_watch WHERE id = ? AND workspace_id = ?", watchId, workspaceId);
    }

    public List<String> runWatches(String workspaceId) {
        List<String> notes = new ArrayList<>();
        Brief brief = null;
        for (Watch watch : watches(workspaceId)) {
            if (!watch.enabled()) {
                continue;
            }
            if ("brief-stale".equals(watch.kind())) {
                Integer stale = jdbc.queryForObject(
                        "SELECT COUNT(*) FROM workspace_brief WHERE workspace_id = ? AND status = 'stale'",
                        Integer.class, workspaceId);
                if (stale != null && stale > 0) {
                    notes.add("Brief watch: refresh if cards changed.");
                    jdbc.update("""
                            INSERT INTO graph_problem (id, workspace_id, kind, message, object_ids)
                            VALUES (?, ?, 'watch', ?, '{}')
                            """, Ids.id("prb_"), workspaceId, "Brief is stale. Refresh from cards.");
                }
            } else if ("graph-review".equals(watch.kind())) {
                String accountId = jdbc.queryForObject("SELECT account_id FROM workspace WHERE id = ?", String.class, workspaceId);
                jobs.enqueue(workspaceId, accountId, "BATCH", "explore", "watch", List.of());
                notes.add("Graph review watch queued.");
            } else if ("credit".equals(watch.kind())) {
                int threshold = 20;
                try {
                    if (watch.target() != null && !watch.target().isBlank()) {
                        threshold = Integer.parseInt(watch.target().trim());
                    }
                } catch (NumberFormatException ignored) {
                    threshold = 20;
                }
                Integer balance = jdbc.queryForObject("""
                        SELECT c.balance FROM credit_account c
                        JOIN workspace w ON w.account_id = c.account_id WHERE w.id = ?
                        """, Integer.class, workspaceId);
                if (balance != null && balance < threshold) {
                    notes.add("Credit watch: balance " + balance + " is below " + threshold);
                    jdbc.update("""
                            INSERT INTO graph_problem (id, workspace_id, kind, message, object_ids)
                            VALUES (?, ?, 'watch', ?, '{}')
                            """, Ids.id("prb_"), workspaceId, "Credits " + balance + " are below " + threshold);
                }
            } else if ("url".equals(watch.kind()) && watch.target() != null) {
                notes.add("URL watch: " + watch.target());
                String hash = fetchHash(watch.target());
                String previous = jdbc.queryForObject("SELECT last_hash FROM workspace_watch WHERE id = ?", String.class, watch.id());
                if (hash != null && previous != null && !previous.equals(hash)) {
                    jdbc.update("""
                            INSERT INTO graph_problem (id, workspace_id, kind, message, object_ids)
                            VALUES (?, ?, 'watch', ?, '{}')
                            """, Ids.id("prb_"), workspaceId, "Watched source changed: " + watch.target());
                }
                if (hash != null) {
                    jdbc.update("UPDATE workspace_watch SET last_hash = ? WHERE id = ?", hash, watch.id());
                }
            }
            jdbc.update("UPDATE workspace_watch SET last_run_at = ? WHERE id = ?",
                    java.sql.Timestamp.from(Instant.now()), watch.id());
        }
        return notes;
    }

    public Map<String, Object> proposeImport(String accountId, String source, String payload) {
        if ("gemini".equalsIgnoreCase(source) && (payload == null || payload.isBlank())) {
            throw new IllegalArgumentException("Gemini import needs a file.");
        }
        String id = Ids.id("imp_");
        List<Map<String, String>> threads = parseImport(source, payload);
        Map<String, Object> proposal = new LinkedHashMap<>();
        proposal.put("threads", threads);
        proposal.put("workspaceHint", threads.isEmpty() ? "Imported talks" : threads.getFirst().get("title"));
        try {
            jdbc.update("""
                    INSERT INTO import_job (id, account_id, source, status, counts_json, proposal_json, created_at)
                    VALUES (?,?,?, 'proposed', ?, ?, ?)
                    """, id, accountId, source, "{\"threads\":" + threads.size() + "}",
                    mapper.writeValueAsString(proposal), java.sql.Timestamp.from(Instant.now()));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
        proposal.put("importJobId", id);
        return proposal;
    }

    public Map<String, Object> applyImport(String accountId, String importJobId, String workspaceId, String branchId) {
        return applyImport(accountId, importJobId, workspaceId, branchId, List.of());
    }

    public Map<String, Object> applyImport(String accountId, String importJobId, String workspaceId, String branchId,
                                           List<String> selectedTitles) {
        String json = jdbc.queryForObject("SELECT proposal_json FROM import_job WHERE id = ?", String.class, importJobId);
        int roots = 0;
        try {
            JsonNode root = mapper.readTree(json == null ? "{}" : json);
            for (JsonNode thread : root.path("threads")) {
                String title = thread.path("title").asText("Imported");
                if (selectedTitles != null && !selectedTitles.isEmpty() && !selectedTitles.contains(title)) {
                    continue;
                }
                var talk = transcript.createRoot(workspaceId, branchId, title, "explore");
                String parent = null;
                JsonNode messages = thread.path("messages");
                if (!messages.isArray() && thread.hasNonNull("messagesJson")) {
                    messages = mapper.readTree(thread.path("messagesJson").asText("[]"));
                }
                if (!messages.isArray() && thread.hasNonNull("messagesJson") == false && thread.path("messagesJson").isMissingNode()) {
                    messages = mapper.readTree("[]");
                }
                for (JsonNode msg : messages) {
                    var saved = transcript.append(workspaceId, branchId,
                            msg.path("role").asText("user"),
                            msg.path("content").asText(""),
                            "explore", talk.id(), parent, null);
                    parent = saved.id();
                }
                roots++;
            }
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
        jdbc.update("UPDATE import_job SET status = 'applied', workspace_id = ?, finished_at = ? WHERE id = ?",
                workspaceId, java.sql.Timestamp.from(Instant.now()), importJobId);
        return Map.of("roots", roots, "workspaceId", workspaceId);
    }

    public byte[] exportWorkspace(String workspaceId, String branchId) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (ZipOutputStream zip = new ZipOutputStream(out)) {
                put(zip, "graph.json", mapper.writeValueAsString(graph.graph(workspaceId, branchId)));
                put(zip, "talk.json", mapper.writeValueAsString(transcript.tree(workspaceId, branchId, null, true)));
                put(zip, "transcript.md", pathMarkdown(workspaceId, branchId, null));
                Brief brief = getBrief(workspaceId, branchId);
                put(zip, "brief.md", brief == null ? "" : brief.bodyMarkdown());
                put(zip, "reports.json", mapper.writeValueAsString(reportManifest(workspaceId)));
                put(zip, "attachments.json", mapper.writeValueAsString(attachmentManifest(workspaceId)));
            }
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    public byte[] exportAccount(String accountId, java.util.List<String> workspaceIds) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (ZipOutputStream zip = new ZipOutputStream(out)) {
                for (String workspaceId : workspaceIds) {
                    String prefix = workspaceId + "/";
                    put(zip, prefix + "graph.json", mapper.writeValueAsString(graph.graph(workspaceId, null)));
                    put(zip, prefix + "talk.json", mapper.writeValueAsString(transcript.tree(workspaceId, null, null, true)));
                    put(zip, prefix + "transcript.md", pathMarkdown(workspaceId, null, null));
                    Brief brief = getBrief(workspaceId, graph.graph(workspaceId, null).nodes().isEmpty()
                            ? null
                            : graph.graph(workspaceId, null).nodes().getFirst().branchId());
                    put(zip, prefix + "brief.md", brief == null ? "" : brief.bodyMarkdown());
                    put(zip, prefix + "reports.json", mapper.writeValueAsString(reportManifest(workspaceId)));
                    put(zip, prefix + "attachments.json", mapper.writeValueAsString(attachmentManifest(workspaceId)));
                }
            }
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    public String pathMarkdown(String workspaceId, String branchId, String tipId) {
        StringBuilder sb = new StringBuilder("# Talk path\n\n");
        List<TranscriptService.TranscriptMessage> path = transcript.assemblePath(workspaceId, branchId, tipId);
        for (var msg : path) {
            sb.append("## ").append(msg.role()).append(" · ").append(msg.createdAt()).append("\n\n");
            sb.append(msg.content()).append("\n\n");
        }
        return sb.toString();
    }

    public String mergeMarkdown(String workspaceId, List<String> tipIds) {
        StringBuilder sb = new StringBuilder("# Merged talk paths\n\n");
        java.util.LinkedHashSet<String> seen = new java.util.LinkedHashSet<>();
        List<String> joinParents = new ArrayList<>();
        String lastShared = null;
        for (String tip : tipIds) {
            for (var msg : transcript.assemblePath(workspaceId, null, tip)) {
                if (seen.add(msg.id())) {
                    sb.append("## ").append(msg.role()).append("\n\n").append(msg.content()).append("\n\n");
                    lastShared = msg.id();
                }
            }
            if (tip != null) {
                joinParents.add(tip);
            }
        }
        if (joinParents.size() >= 2 && lastShared != null) {
            var join = transcript.append(workspaceId, transcript.get(lastShared).branchId(), "system",
                    "Merged talk paths", "explore", transcript.get(lastShared).talkRootId(), lastShared, null);
            transcript.setJoinParents(join.id(), joinParents);
            sb.append("## join\n\nMerged ").append(joinParents.size()).append(" paths.\n");
        }
        return sb.toString();
    }

    public List<Cluster> clusters(String accountId) {
        return jdbc.query("SELECT * FROM workspace_cluster WHERE account_id = ? ORDER BY name",
                (rs, i) -> new Cluster(rs.getString("id"), rs.getString("name")), accountId);
    }

    public Cluster saveCluster(String accountId, String name) {
        String id = Ids.id("clu_");
        jdbc.update("INSERT INTO workspace_cluster (id, account_id, name, created_at) VALUES (?,?,?,?)",
                id, accountId, name, java.sql.Timestamp.from(Instant.now()));
        return new Cluster(id, name);
    }

    public void assignCluster(String workspaceId, String clusterId) {
        String next = clusterId == null || clusterId.isBlank() ? null : clusterId;
        jdbc.update("UPDATE workspace SET cluster_id = ? WHERE id = ?", next, workspaceId);
    }

    public Cluster renameCluster(String accountId, String clusterId, String name) {
        jdbc.update("UPDATE workspace_cluster SET name = ? WHERE id = ? AND account_id = ?", name, clusterId, accountId);
        return clusters(accountId).stream().filter(c -> c.id().equals(clusterId)).findFirst().orElse(null);
    }

    public void deleteCluster(String accountId, String clusterId) {
        jdbc.update("UPDATE workspace SET cluster_id = NULL WHERE cluster_id = ?", clusterId);
        jdbc.update("DELETE FROM workspace_cluster WHERE id = ? AND account_id = ?", clusterId, accountId);
    }

    public Map<String, Object> publish(String workspaceId, String kind, String body) {
        String id = Ids.id("pub_");
        jdbc.update("INSERT INTO published_view (id, workspace_id, kind, body, created_at) VALUES (?,?,?,?,?)",
                id, workspaceId, kind, body, java.sql.Timestamp.from(Instant.now()));
        return Map.of("id", id, "kind", kind);
    }

    public Map<String, Object> mcpRead(String workspaceId, String branchId) {
        Brief brief = getBrief(workspaceId, branchId);
        return Map.of(
                "brief", brief == null ? "" : brief.bodyMarkdown(),
                "objects", graph.graph(workspaceId, branchId).nodes().stream()
                        .map(n -> Map.of("id", n.displayId(), "title", n.title(), "type", n.type()))
                        .toList()
        );
    }

    public void setInstructions(String workspaceId, String instructions) {
        jdbc.update("UPDATE workspace SET instructions = ? WHERE id = ?",
                instructions == null ? "" : instructions, workspaceId);
    }

    public String instructions(String workspaceId) {
        return jdbc.queryForObject("SELECT instructions FROM workspace WHERE id = ?", String.class, workspaceId);
    }

    public void setBriefPinned(String workspaceId, boolean pinned) {
        jdbc.update("UPDATE workspace SET brief_pinned = ? WHERE id = ?", pinned, workspaceId);
    }

    public boolean compareGenerateAll(String workspaceId) {
        Boolean value = jdbc.queryForObject("SELECT compare_generate_all FROM workspace WHERE id = ?", Boolean.class, workspaceId);
        return Boolean.TRUE.equals(value);
    }

    public void setCompareGenerateAll(String workspaceId, boolean generateAll) {
        jdbc.update("UPDATE workspace SET compare_generate_all = ? WHERE id = ?", generateAll, workspaceId);
    }

    private List<Map<String, Object>> reportManifest(String workspaceId) {
        return jdbc.query("""
                SELECT r.id, r.title, r.current_version, v.body
                FROM workspace_report r
                LEFT JOIN workspace_report_version v ON v.report_id = r.id AND v.version = r.current_version
                WHERE r.workspace_id = ?
                """, (rs, i) -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", rs.getString("id"));
            row.put("title", rs.getString("title"));
            row.put("version", rs.getInt("current_version"));
            row.put("body", rs.getString("body") == null ? "" : rs.getString("body"));
            return row;
        }, workspaceId);
    }

    private List<Map<String, Object>> attachmentManifest(String workspaceId) {
        return jdbc.query("""
                SELECT id, original_name, content_type, byte_size, object_id, message_id
                FROM attachment WHERE workspace_id = ? ORDER BY created_at
                """, (rs, i) -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", rs.getString("id"));
            row.put("name", rs.getString("original_name"));
            row.put("contentType", rs.getString("content_type"));
            row.put("bytes", rs.getLong("byte_size"));
            row.put("objectId", rs.getString("object_id"));
            row.put("messageId", rs.getString("message_id"));
            return row;
        }, workspaceId);
    }

    private String fetchHash(String url) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(8)).GET().build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(response.body().getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            return null;
        }
    }

    private List<Map<String, String>> parseImport(String source, String payload) {
        List<Map<String, String>> threads = new ArrayList<>();
        if (payload == null || payload.isBlank()) {
            return threads;
        }
        try {
            JsonNode root = mapper.readTree(payload);
            if (root.isArray()) {
                for (JsonNode conv : root) {
                    threads.add(threadFromChatGpt(conv));
                }
            } else if (root.has("conversations")) {
                for (JsonNode conv : root.path("conversations")) {
                    threads.add(threadFromChatGpt(conv));
                }
            } else {
                Map<String, String> one = new LinkedHashMap<>();
                one.put("title", source);
                one.put("messagesJson", payload);
                threads.add(one);
            }
        } catch (Exception ex) {
            Map<String, String> one = new LinkedHashMap<>();
            one.put("title", source + " import");
            one.put("messagesJson", payload);
            threads.add(one);
        }
        return threads;
    }

    private Map<String, String> threadFromChatGpt(JsonNode conv) throws Exception {
        Map<String, String> thread = new LinkedHashMap<>();
        thread.put("title", conv.path("title").asText("Imported conversation"));
        List<Map<String, String>> messages = new ArrayList<>();
        JsonNode mapping = conv.path("mapping");
        if (mapping.isObject()) {
            walkChatGptMapping(mapping, mappingRootId(mapping), messages, new java.util.HashSet<>());
        } else if (conv.path("messages").isArray()) {
            for (JsonNode msg : conv.path("messages")) {
                messages.add(Map.of(
                        "role", msg.path("role").asText("user"),
                        "content", msg.path("content").asText("")));
            }
        }
        thread.put("messagesJson", mapper.writeValueAsString(messages));
        return thread;
    }

    private static String mappingRootId(JsonNode mapping) {
        var ids = mapping.fieldNames();
        String fallback = null;
        while (ids.hasNext()) {
            String id = ids.next();
            fallback = fallback == null ? id : fallback;
            JsonNode parent = mapping.path(id).path("parent");
            if (parent.isMissingNode() || parent.isNull() || parent.asText("").isBlank()) {
                return id;
            }
        }
        return fallback;
    }

    private void walkChatGptMapping(JsonNode mapping, String id, List<Map<String, String>> messages, java.util.Set<String> seen) {
        if (id == null || !seen.add(id) || !mapping.has(id)) {
            return;
        }
        JsonNode node = mapping.path(id);
        JsonNode message = node.path("message");
        if (!message.isMissingNode() && !message.path("content").isMissingNode()) {
            String role = message.path("author").path("role").asText("user");
            String text = extractText(message.path("content"));
            if (!text.isBlank() && ("user".equals(role) || "assistant".equals(role))) {
                messages.add(Map.of("role", role, "content", text));
            }
        }
        for (JsonNode child : node.path("children")) {
            walkChatGptMapping(mapping, child.asText(), messages, seen);
        }
    }

    private static String extractText(JsonNode content) {
        if (content.has("parts") && content.path("parts").isArray()) {
            StringBuilder sb = new StringBuilder();
            for (JsonNode part : content.path("parts")) {
                if (part.isTextual()) {
                    sb.append(part.asText()).append('\n');
                }
            }
            return sb.toString().trim();
        }
        return content.asText("");
    }

    private String renderBrief(String persona, List<IdeaObject> nodes) {
        StringBuilder sb = new StringBuilder("# Workspace brief\n\n");
        sb.append("Lens: ").append(persona == null ? "workspace" : persona).append("\n\n");
        Map<String, List<IdeaObject>> byType = new LinkedHashMap<>();
        for (IdeaObject node : nodes) {
            byType.computeIfAbsent(node.type(), k -> new ArrayList<>()).add(node);
        }
        for (var entry : byType.entrySet()) {
            sb.append("## ").append(entry.getKey()).append("\n\n");
            for (IdeaObject node : entry.getValue()) {
                sb.append("- **").append(node.displayId()).append("** ").append(node.title());
                if (node.summary() != null && !node.summary().isBlank()) {
                    sb.append(" — ").append(node.summary());
                }
                sb.append('\n');
            }
            sb.append('\n');
        }
        return sb.toString();
    }

    private String applyOverrides(String generated, String overridesJson) {
        if (overridesJson == null || overridesJson.isBlank() || "{}".equals(overridesJson)) {
            return generated;
        }
        return generated + "\n\n<!-- user overrides preserved -->\n" + overridesJson;
    }

    private static void put(ZipOutputStream zip, String name, String body) throws Exception {
        zip.putNextEntry(new ZipEntry(name));
        zip.write(body.getBytes(StandardCharsets.UTF_8));
        zip.closeEntry();
    }

    private static String trim(String value, int max) {
        if (value == null) {
            return "";
        }
        String t = value.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }

    private static Brief mapBrief(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Brief(
                rs.getString("id"), rs.getString("workspace_id"), rs.getString("branch_id"),
                rs.getInt("version"), rs.getString("body_markdown"), rs.getString("user_overrides_json"),
                rs.getString("status"), rs.getTimestamp("updated_at").toInstant());
    }

    public record Brief(String id, String workspaceId, String branchId, int version, String bodyMarkdown,
                        String userOverridesJson, String status, Instant updatedAt) {}
    public record Annotation(String id, String messageId, String kind, String body, String createdBy, Instant createdAt) {}
    public record Skill(String id, String name, String body, boolean enabled) {}
    public record Watch(String id, String kind, String target, int intervalMinutes, boolean enabled) {}
    public record Cluster(String id, String name) {}
}
