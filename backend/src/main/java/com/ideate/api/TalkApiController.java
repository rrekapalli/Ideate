package com.ideate.api;

import com.ideate.Ids;
import com.ideate.auth.AuthProperties;
import com.ideate.auth.CurrentUserHolder;
import com.ideate.harness.HarnessService;
import com.ideate.jobs.JobService;
import com.ideate.orchestrator.CompareService;
import com.ideate.search.WebSearchService;
import com.ideate.transcript.TranscriptService;
import com.ideate.workspace.WorkspaceService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/v1")
public class TalkApiController {
    private final CurrentUserHolder currentUser;
    private final WorkspaceService workspaces;
    private final TranscriptService transcript;
    private final HarnessService harness;
    private final CompareService compare;
    private final WebSearchService search;
    private final com.ideate.search.ReferenceService references;
    private final JdbcTemplate jdbc;
    private final JobService jobs;
    private final AuthProperties auth;

    public TalkApiController(CurrentUserHolder currentUser, WorkspaceService workspaces, TranscriptService transcript,
                             HarnessService harness, CompareService compare, WebSearchService search,
                             com.ideate.search.ReferenceService references, JdbcTemplate jdbc,
                             JobService jobs, AuthProperties auth) {
        this.currentUser = currentUser;
        this.workspaces = workspaces;
        this.transcript = transcript;
        this.harness = harness;
        this.compare = compare;
        this.search = search;
        this.references = references;
        this.jdbc = jdbc;
        this.jobs = jobs;
        this.auth = auth;
    }

    @GetMapping("/workspaces/{id}/talk/roots")
    public List<TranscriptService.TalkRoot> roots(@PathVariable String id, @RequestParam(required = false) String branchId) {
        workspaces.get(account(), id);
        return transcript.listRoots(id, branchId);
    }

    @PostMapping("/workspaces/{id}/talk/roots")
    public TranscriptService.TalkRoot createRoot(@PathVariable String id, @RequestBody Map<String, String> body) {
        var ws = workspaces.get(account(), id);
        String branchId = body.getOrDefault("branchId", ws.mainstreamBranchId());
        return transcript.createRoot(id, branchId, body.getOrDefault("title", "Talk"),
                body.getOrDefault("kind", "explore"));
    }

    @GetMapping("/workspaces/{id}/talk/tree")
    public List<TranscriptService.TranscriptMessage> tree(@PathVariable String id,
                                                          @RequestParam(required = false) String branchId,
                                                          @RequestParam(required = false) String talkRootId,
                                                          @RequestParam(defaultValue = "false") boolean includeArchived) {
        var ws = workspaces.get(account(), id);
        return transcript.tree(id, branchId == null ? ws.mainstreamBranchId() : branchId, talkRootId, includeArchived);
    }

    @PostMapping("/workspaces/{id}/talk/branch")
    public TranscriptService.TalkRoot branch(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        var node = transcript.get(body.get("parentMessageId"));
        if (node == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Message not found");
        }
        transcript.setTip(node.talkRootId(), node.id());
        recordTalkEvent(id, "talk_branched", node.id());
        return transcript.getRoot(node.talkRootId());
    }

    @PostMapping("/workspaces/{id}/talk/revise")
    public TranscriptService.TranscriptMessage revise(@PathVariable String id, @RequestBody Map<String, String> body) {
        var ws = workspaces.get(account(), id);
        var original = transcript.get(body.get("messageId"));
        if (original == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Message not found");
        }
        var saved = transcript.append(id, original.branchId() == null ? ws.mainstreamBranchId() : original.branchId(),
                "user", body.getOrDefault("content", original.content()), original.mode(),
                original.talkRootId(), original.parentId(), original.id());
        references.captureFromMessage(id, saved.id(), saved.content());
        recordTalkEvent(id, "talk_revised", saved.id());
        return saved;
    }

    @PostMapping("/workspaces/{id}/talk/tip")
    public void tip(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        transcript.setTip(body.get("talkRootId"), body.get("tipId"));
    }

    @PostMapping("/workspaces/{id}/talk/archive")
    public void archive(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        transcript.archiveFrom(body.get("messageId"));
        recordTalkEvent(id, "talk_archived", body.get("messageId"));
    }

    @PostMapping("/workspaces/{id}/talk/restore")
    public void restore(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        transcript.restoreFrom(body.get("messageId"));
        recordTalkEvent(id, "talk_restored", body.get("messageId"));
    }

    @PatchMapping("/workspaces/{id}/talk/reorder")
    public void reorder(@PathVariable String id, @RequestBody Map<String, Object> body) {
        workspaces.get(account(), id);
        transcript.reorder(String.valueOf(body.get("messageId")), ((Number) body.get("siblingOrder")).intValue());
    }

    @GetMapping("/workspaces/{id}/talk/citations")
    public List<WebSearchService.Citation> citations(@PathVariable String id, @RequestParam String messageId) {
        workspaces.get(account(), id);
        var message = transcript.get(messageId);
        if (message != null) {
            references.captureFromMessage(id, messageId, message.content());
        }
        return search.citations(messageId);
    }

    @GetMapping("/workspaces/{id}/talk/references")
    public List<WebSearchService.Citation> references(@PathVariable String id) {
        workspaces.get(account(), id);
        return references.listWorkspace(id);
    }

    @PostMapping("/workspaces/{id}/compare")
    public CompareService.CompareStart compare(@PathVariable String id, @RequestBody CompareBody body) {
        var ws = workspaces.get(account(), id);
        String branchId = body.branchId() == null ? ws.mainstreamBranchId() : body.branchId();
        List<CompareService.ModelPick> picks = body.models() == null ? List.of() : body.models().stream()
                .map(m -> new CompareService.ModelPick(m.provider(), m.model(), null, null, m.effort()))
                .toList();
        return compare.start(account(), id, branchId, body.talkRootId(), body.tipMessageId(),
                body.content(), body.mode() == null ? "explore" : body.mode(), picks);
    }

    @GetMapping("/workspaces/{id}/compare/{groupId}")
    public List<TranscriptService.TranscriptMessage> compareGroup(@PathVariable String id, @PathVariable String groupId) {
        workspaces.get(account(), id);
        return transcript.listCompare(id, groupId);
    }

    @PostMapping("/workspaces/{id}/compare/keep")
    public Map<String, Object> keep(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        return Map.of("objectIds", compare.keep(account(), id, body.get("assistantMessageId")));
    }

    @GetMapping("/workspaces/{id}/brief")
    public Map<String, Object> brief(@PathVariable String id, @RequestParam(required = false) String branchId) {
        var ws = workspaces.get(account(), id);
        HarnessService.Brief brief = harness.getBrief(id, branchId == null ? ws.mainstreamBranchId() : branchId);
        Boolean pinned = jdbc.queryForObject("SELECT brief_pinned FROM workspace WHERE id = ?", Boolean.class, id);
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        if (brief != null) {
            body.put("id", brief.id());
            body.put("workspaceId", brief.workspaceId());
            body.put("branchId", brief.branchId());
            body.put("version", brief.version());
            body.put("bodyMarkdown", brief.bodyMarkdown());
            body.put("userOverridesJson", brief.userOverridesJson());
            body.put("status", brief.status());
            body.put("updatedAt", brief.updatedAt());
        }
        body.put("pinned", Boolean.TRUE.equals(pinned));
        return body;
    }

    @PostMapping("/workspaces/{id}/brief/refresh")
    public HarnessService.Brief refreshBrief(@PathVariable String id, @RequestParam(required = false) String branchId) {
        var ws = workspaces.get(account(), id);
        return harness.refreshBrief(id, branchId == null ? ws.mainstreamBranchId() : branchId, ws.persona());
    }

    @PutMapping("/workspaces/{id}/brief")
    public HarnessService.Brief saveBrief(@PathVariable String id, @RequestBody Map<String, String> body) {
        var ws = workspaces.get(account(), id);
        String branchId = body.getOrDefault("branchId", ws.mainstreamBranchId());
        return harness.saveBrief(id, branchId, body.get("bodyMarkdown"), body.get("overridesJson"));
    }

    @PostMapping("/workspaces/{id}/brief/pin")
    public void pinBrief(@PathVariable String id, @RequestBody Map<String, Boolean> body) {
        workspaces.get(account(), id);
        harness.setBriefPinned(id, Boolean.TRUE.equals(body.get("pinned")));
    }

    @GetMapping("/workspaces/{id}/annotations")
    public List<HarnessService.Annotation> annotations(@PathVariable String id) {
        workspaces.get(account(), id);
        return harness.annotations(id);
    }

    @PostMapping("/workspaces/{id}/annotations")
    public HarnessService.Annotation annotate(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        return harness.annotate(id, body.get("messageId"), body.get("kind"), body.get("body"), account());
    }

    @PostMapping("/workspaces/{id}/capture")
    public Object capture(@PathVariable String id, @RequestBody Map<String, String> body) {
        var ws = workspaces.get(account(), id);
        return harness.capture(id, body.getOrDefault("branchId", ws.mainstreamBranchId()),
                body.get("type"), body.get("title"), body.get("body"),
                body.get("userMessageId"), body.get("assistantMessageId"));
    }

    @GetMapping("/workspaces/{id}/instructions")
    public Map<String, String> instructions(@PathVariable String id) {
        workspaces.get(account(), id);
        return Map.of("instructions", harness.instructions(id) == null ? "" : harness.instructions(id));
    }

    @PutMapping("/workspaces/{id}/instructions")
    public Map<String, String> saveInstructions(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        harness.setInstructions(id, body.get("instructions"));
        return instructions(id);
    }

    @GetMapping("/workspaces/{id}/skills")
    public List<HarnessService.Skill> skills(@PathVariable String id) {
        var ws = workspaces.get(account(), id);
        harness.seedSkills(id, ws.persona());
        return harness.skills(id);
    }

    @PostMapping("/workspaces/{id}/skills")
    public HarnessService.Skill saveSkill(@PathVariable String id, @RequestBody Map<String, Object> body) {
        workspaces.get(account(), id);
        return harness.saveSkill(id, String.valueOf(body.get("name")), String.valueOf(body.get("body")),
                !Boolean.FALSE.equals(body.get("enabled")));
    }

    @PutMapping("/workspaces/{id}/skills/{skillId}")
    public HarnessService.Skill updateSkill(@PathVariable String id, @PathVariable String skillId,
                                            @RequestBody Map<String, Object> body) {
        workspaces.get(account(), id);
        return harness.updateSkill(id, skillId,
                body.get("name") == null ? null : String.valueOf(body.get("name")),
                body.get("body") == null ? null : String.valueOf(body.get("body")),
                !Boolean.FALSE.equals(body.get("enabled")));
    }

    @DeleteMapping("/workspaces/{id}/skills/{skillId}")
    public void deleteSkill(@PathVariable String id, @PathVariable String skillId) {
        workspaces.get(account(), id);
        harness.deleteSkill(id, skillId);
    }

    @GetMapping("/workspaces/{id}/watches")
    public List<HarnessService.Watch> watches(@PathVariable String id) {
        workspaces.get(account(), id);
        return harness.watches(id);
    }

    @PostMapping("/workspaces/{id}/watches")
    public HarnessService.Watch saveWatch(@PathVariable String id, @RequestBody Map<String, Object> body) {
        workspaces.get(account(), id);
        int interval = body.get("intervalMinutes") instanceof Number n ? n.intValue() : 1440;
        return harness.saveWatch(id, String.valueOf(body.get("kind")),
                body.get("target") == null ? null : String.valueOf(body.get("target")), interval);
    }

    @PutMapping("/workspaces/{id}/watches/{watchId}")
    public void updateWatch(@PathVariable String id, @PathVariable String watchId, @RequestBody Map<String, Object> body) {
        workspaces.get(account(), id);
        harness.setWatchEnabled(id, watchId, !Boolean.FALSE.equals(body.get("enabled")));
    }

    @DeleteMapping("/workspaces/{id}/watches/{watchId}")
    public void deleteWatch(@PathVariable String id, @PathVariable String watchId) {
        workspaces.get(account(), id);
        harness.deleteWatch(id, watchId);
    }

    @PostMapping("/workspaces/{id}/watches/run")
    public Map<String, Object> runWatches(@PathVariable String id) {
        workspaces.get(account(), id);
        return Map.of("notes", harness.runWatches(id));
    }

    @PostMapping("/import/propose")
    public Map<String, Object> proposeImport(@RequestBody Map<String, String> body) {
        return harness.proposeImport(account(), body.getOrDefault("source", "chatgpt"), body.get("payload"));
    }

    @PostMapping("/workspaces/{id}/import/apply")
    public Map<String, Object> applyImport(@PathVariable String id, @RequestBody Map<String, Object> body) {
        var ws = workspaces.get(account(), id);
        @SuppressWarnings("unchecked")
        List<String> selected = body.get("selectedTitles") instanceof List<?> list
                ? list.stream().map(String::valueOf).toList()
                : List.of();
        String branchId = body.get("branchId") == null ? ws.mainstreamBranchId() : String.valueOf(body.get("branchId"));
        Map<String, Object> applied = harness.applyImport(account(), String.valueOf(body.get("importJobId")), id,
                branchId, selected);
        jobs.enqueue(id, account(), "BATCH", "explore", "import", List.of());
        return applied;
    }

    @GetMapping("/workspaces/{id}/compare-policy")
    public Map<String, Boolean> comparePolicy(@PathVariable String id) {
        workspaces.get(account(), id);
        return Map.of("generateAll", harness.compareGenerateAll(id));
    }

    @PutMapping("/workspaces/{id}/compare-policy")
    public Map<String, Boolean> saveComparePolicy(@PathVariable String id, @RequestBody Map<String, Boolean> body) {
        workspaces.get(account(), id);
        harness.setCompareGenerateAll(id, Boolean.TRUE.equals(body.get("generateAll")));
        return comparePolicy(id);
    }

    @GetMapping("/workspaces/{id}/export/path")
    public Map<String, String> exportPath(@PathVariable String id, @RequestParam(required = false) String tipId,
                                          @RequestParam(required = false) String branchId) {
        var ws = workspaces.get(account(), id);
        return Map.of("markdown", harness.pathMarkdown(id, branchId == null ? ws.mainstreamBranchId() : branchId, tipId));
    }

    @PostMapping("/workspaces/{id}/export/merge")
    public Map<String, String> merge(@PathVariable String id, @RequestBody Map<String, List<String>> body) {
        workspaces.get(account(), id);
        return Map.of("markdown", harness.mergeMarkdown(id, body.getOrDefault("tipIds", List.of())));
    }

    @GetMapping("/workspaces/{id}/export.zip")
    public ResponseEntity<byte[]> exportZip(@PathVariable String id, @RequestParam(required = false) String branchId) {
        var ws = workspaces.get(account(), id);
        byte[] bytes = harness.exportWorkspace(id, branchId == null ? ws.mainstreamBranchId() : branchId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("ideate-" + id + ".zip", StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }

    @GetMapping("/me/export.zip")
    public ResponseEntity<byte[]> exportAccount() {
        List<String> ids = workspaces.list(account()).stream().map(w -> w.id()).toList();
        byte[] bytes = harness.exportAccount(account(), ids);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("ideate-account.zip", StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }

    @GetMapping("/me/clusters")
    public List<HarnessService.Cluster> clusters() {
        return harness.clusters(account());
    }

    @PostMapping("/me/clusters")
    public HarnessService.Cluster saveCluster(@RequestBody Map<String, String> body) {
        return harness.saveCluster(account(), body.get("name"));
    }

    @PutMapping("/me/clusters/{clusterId}")
    public HarnessService.Cluster renameCluster(@PathVariable String clusterId, @RequestBody Map<String, String> body) {
        return harness.renameCluster(account(), clusterId, body.get("name"));
    }

    @DeleteMapping("/me/clusters/{clusterId}")
    public void deleteCluster(@PathVariable String clusterId) {
        harness.deleteCluster(account(), clusterId);
    }

    @PostMapping("/workspaces/{id}/cluster")
    public void assignCluster(@PathVariable String id, @RequestBody Map<String, String> body) {
        workspaces.get(account(), id);
        harness.assignCluster(id, body.get("clusterId"));
    }

    @PostMapping("/workspaces/{id}/publish")
    public Map<String, Object> publish(@PathVariable String id, @RequestBody Map<String, String> body) {
        requireAuthForSharing();
        workspaces.get(account(), id);
        return harness.publish(id, body.getOrDefault("kind", "brief"), body.getOrDefault("body", ""));
    }

    @GetMapping("/workspaces/{id}/mcp")
    public Map<String, Object> mcp(@PathVariable String id, @RequestParam(required = false) String branchId) {
        requireAuthForSharing();
        var ws = workspaces.get(account(), id);
        return harness.mcpRead(id, branchId == null ? ws.mainstreamBranchId() : branchId);
    }

    @PostMapping("/workspaces/{id}/problems/{problemId}/dismiss")
    public void dismiss(@PathVariable String id, @PathVariable String problemId) {
        workspaces.get(account(), id);
        jdbc.update("UPDATE graph_problem SET dismissed_at = now() WHERE id = ? AND workspace_id = ?", problemId, id);
    }

    @PostMapping("/workspaces/{id}/problems/{problemId}/confirm-archive")
    public void confirmArchive(@PathVariable String id, @PathVariable String problemId) {
        workspaces.get(account(), id);
        String message = jdbc.queryForObject(
                "SELECT message FROM graph_problem WHERE id = ? AND workspace_id = ?", String.class, problemId, id);
        if (message != null && message.startsWith("Archive talk path from ")) {
            String rest = message.substring("Archive talk path from ".length());
            String messageId = rest.split("[? ]")[0];
            transcript.archiveFrom(messageId);
            recordTalkEvent(id, "talk_archived", messageId);
        }
        jdbc.update("UPDATE graph_problem SET dismissed_at = now() WHERE id = ? AND workspace_id = ?", problemId, id);
    }

    @PostMapping("/workspaces/{id}/problems/{problemId}/confirm-instructions")
    public void confirmInstructions(@PathVariable String id, @PathVariable String problemId) {
        workspaces.get(account(), id);
        String message = jdbc.queryForObject(
                "SELECT message FROM graph_problem WHERE id = ? AND workspace_id = ?", String.class, problemId, id);
        String prefix = "Set workspace instructions? Confirm in Review.\n";
        if (message != null && message.startsWith(prefix)) {
            harness.setInstructions(id, message.substring(prefix.length()));
        }
        jdbc.update("UPDATE graph_problem SET dismissed_at = now() WHERE id = ? AND workspace_id = ?", problemId, id);
    }

    private void recordTalkEvent(String workspaceId, String type, String messageId) {
        jdbc.update("""
                INSERT INTO object_event (id, workspace_id, object_id, event_type, payload)
                VALUES (?,?,NULL,?,?::jsonb)
                """, Ids.id("evt_"), workspaceId, type, "{\"messageId\":\"" + (messageId == null ? "" : messageId) + "\"}");
    }

    private String account() {
        return currentUser.get().accountId();
    }

    private void requireAuthForSharing() {
        if (!auth.isEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Sharing, published views, and MCP stay gated until auth is turned on.");
        }
    }

    public record CompareModel(String provider, String model, String effort) {}
    public record CompareBody(String content, String mode, String branchId, String talkRootId, String tipMessageId,
                              List<CompareModel> models) {}
}
