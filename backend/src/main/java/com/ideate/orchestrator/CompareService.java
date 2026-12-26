package com.ideate.orchestrator;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideate.Ids;
import com.ideate.context.ProjectStateAssembler;
import com.ideate.credits.CreditService;
import com.ideate.jobs.JobService;
import com.ideate.providers.ChatClient;
import com.ideate.providers.OpenAiCompatibleChatClient;
import com.ideate.transcript.TranscriptService;
import com.ideate.usage.UsageService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

@Service
public class CompareService {
    private final TranscriptService transcript;
    private final ProjectStateAssembler assembler;
    private final TurnOrchestrator turns;
    private final CreditService credits;
    private final JobService jobs;
    private final UsageService usage;
    private final OpenAiCompatibleChatClient chatClient;
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final com.ideate.search.ReferenceService references;
    private final Executor pool = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "ideate-compare");
        t.setDaemon(true);
        return t;
    });

    public CompareService(TranscriptService transcript, ProjectStateAssembler assembler, TurnOrchestrator turns,
                          CreditService credits, JobService jobs, UsageService usage,
                          OpenAiCompatibleChatClient chatClient, JdbcTemplate jdbc, ObjectMapper mapper,
                          com.ideate.search.ReferenceService references) {
        this.transcript = transcript;
        this.assembler = assembler;
        this.turns = turns;
        this.credits = credits;
        this.jobs = jobs;
        this.usage = usage;
        this.chatClient = chatClient;
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.references = references;
    }

    public CompareStart start(String accountId, String workspaceId, String branchId, String talkRootId,
                              String tipMessageId, String content, String mode, List<ModelPick> models) {
        if (models == null || models.size() < 2) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Compare needs at least two models");
        }
        if (!generateAll(workspaceId) && models.size() > 3) {
            models = models.subList(0, 3);
        }
        credits.requireAmount(accountId, credits.costFor("NORMAL") * models.size(), "compare");
        String groupId = Ids.id("cmp_");
        var user = transcript.append(workspaceId, branchId, "user", content, mode, talkRootId, tipMessageId, null);
        references.captureFromMessage(workspaceId, user.id(), content);
        transcript.setCompareGroup(user.id(), groupId);
        String state = assembler.assemble(workspaceId, branchId, content, List.of(), List.of(), mode, user.id());
        jdbc.update("""
                INSERT INTO compare_snapshot (id, workspace_id, compare_group_id, project_state, created_at)
                VALUES (?,?,?,?,?)
                """, Ids.id("snp_"), workspaceId, groupId, state, java.sql.Timestamp.from(java.time.Instant.now()));
        List<String> jobIds = new ArrayList<>();
        for (ModelPick pick : models) {
            var target = turns.resolveTarget(accountId, workspaceId, "NORMAL", pick.provider(), pick.model());
            ModelPick resolved = new ModelPick(target.provider(), target.model(), target.baseUrl(), target.apiKey(), pick.effort());
            var job = jobs.enqueue(workspaceId, accountId, "NORMAL", mode, "compare", List.of());
            jobs.markRunning(job.id());
            jobIds.add(job.id());
            pool.execute(() -> runOne(accountId, workspaceId, branchId, mode, user.id(), groupId, state, resolved, job.id()));
        }
        return new CompareStart(groupId, user.id(), jobIds);
    }

    public List<String> keep(String accountId, String workspaceId, String assistantMessageId) {
        var assistant = transcript.get(assistantMessageId);
        if (assistant == null) {
            return List.of();
        }
        var user = assistant.parentId() == null ? null : transcript.get(assistant.parentId());
        String snapshot = "";
        if (assistant.compareGroupId() != null) {
            List<String> rows = jdbc.query("""
                    SELECT project_state FROM compare_snapshot WHERE compare_group_id = ? ORDER BY created_at DESC LIMIT 1
                    """, (rs, i) -> rs.getString(1), assistant.compareGroupId());
            if (!rows.isEmpty() && rows.getFirst() != null) {
                snapshot = rows.getFirst();
            }
        }
        String generatedBy = (assistant.provider() == null ? "model" : assistant.provider()) + ":"
                + (assistant.modelId() == null ? "" : assistant.modelId());
        List<String> created = new ArrayList<>();
        List<ChatClient.ToolCall> stored = parseToolCalls(assistant.toolCallsJson());
        if (generateAll(workspaceId)) {
            if (assistant.talkRootId() != null) {
                transcript.setTip(assistant.talkRootId(), assistant.id());
            }
            return created;
        }
        if (!stored.isEmpty()) {
            created.addAll(turns.applyTools(accountId, workspaceId, stored,
                    user == null ? null : user.id(), assistant.id(), generatedBy));
        } else {
            var target = turns.resolveTarget(accountId, workspaceId, "NORMAL", assistant.provider(), assistant.modelId());
            ChatClient.ChatResult tools = chatClient.complete(new ChatClient.ChatRequest(
                    target.model(), target.baseUrl(), target.apiKey(),
                    List.of(
                            new ChatClient.Message("system",
                                    "Keep this compare column. Call tools to capture the thinking graph from the kept answer. Do not rewrite the answer."),
                            new ChatClient.Message("user", (snapshot == null ? "" : snapshot)
                                    + "\n\nKept answer:\n" + assistant.content())
                    ),
                    1600, true, assistant.reasoningEffort()));
            if (tools != null && tools.error() == null) {
                created.addAll(turns.applyTools(accountId, workspaceId, tools.toolCalls(),
                        user == null ? null : user.id(), assistant.id(), generatedBy));
            }
        }
        created.addAll(turns.hydrateGraph(workspaceId, created,
                user == null ? "" : user.content(), assistant.content(),
                user == null ? null : user.id(), assistant.id(), generatedBy, List.of()));
        if (assistant.talkRootId() != null) {
            transcript.setTip(assistant.talkRootId(), assistant.id());
        }
        return created;
    }

    private boolean generateAll(String workspaceId) {
        try {
            Boolean value = jdbc.queryForObject(
                    "SELECT compare_generate_all FROM workspace WHERE id = ?", Boolean.class, workspaceId);
            return Boolean.TRUE.equals(value);
        } catch (Exception ex) {
            return false;
        }
    }

    private void runOne(String accountId, String workspaceId, String branchId, String mode, String userMsgId,
                        String groupId, String state, ModelPick pick, String jobId) {
        try {
            ChatClient.ChatResult completion = chatClient.complete(new ChatClient.ChatRequest(
                    pick.model(), pick.baseUrl(), pick.apiKey(),
                    List.of(new ChatClient.Message("system",
                                    "Answer the latest user question clearly. You may call tools to propose cards; writes stay held until Keep."),
                            new ChatClient.Message("user", state)),
                    1600, true, pick.effort()));
            usage.record(workspaceId, accountId, jobId, pick.provider(), pick.model(), "NORMAL",
                    completion.inputTokens(), completion.outputTokens(), 0);
            if (completion.error() != null) {
                jobs.markFailed(jobId, completion.error());
                return;
            }
            var assistant = transcript.append(workspaceId, branchId, "assistant", completion.text(), mode,
                    transcript.get(userMsgId).talkRootId(), userMsgId, null);
            transcript.stampAssistant(assistant.id(), pick.provider(), pick.model(), pick.effort(), "NORMAL",
                    completion.inputTokens(), null, completion.reasoning(), false);
            references.captureFromMessage(workspaceId, assistant.id(), completion.text());
            transcript.setCompareGroup(assistant.id(), groupId);
            transcript.setToolCalls(assistant.id(), writeJson(completion.toolCalls()), writeJson(previewCards(completion.toolCalls())));
            if (generateAll(workspaceId)) {
                turns.applyTools(accountId, workspaceId, completion.toolCalls(), userMsgId, assistant.id(),
                        pick.provider() + ":" + pick.model(), List.of("compare-candidate"));
            }
            jobs.markApplied(jobId, List.of());
            credits.debit(accountId, workspaceId, jobId, "NORMAL");
        } catch (Exception ex) {
            jobs.markFailed(jobId, ex.getMessage());
        }
    }

    private List<ChatClient.ToolCall> parseToolCalls(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            JsonNode node = mapper.readTree(json);
            List<ChatClient.ToolCall> calls = new ArrayList<>();
            if (node.isArray()) {
                for (JsonNode row : node) {
                    calls.add(new ChatClient.ToolCall(row.path("name").asText(), row.path("argumentsJson").asText("{}")));
                }
            }
            return calls;
        } catch (Exception ex) {
            return List.of();
        }
    }

    private List<String> previewCards(List<ChatClient.ToolCall> calls) {
        List<String> titles = new ArrayList<>();
        if (calls == null) {
            return titles;
        }
        for (ChatClient.ToolCall call : calls) {
            if (!"create_node".equals(call.name()) && !"capture".equals(call.name()) && !"attach_citation".equals(call.name())) {
                continue;
            }
            try {
                JsonNode args = mapper.readTree(call.argumentsJson() == null ? "{}" : call.argumentsJson());
                String title = args.path("title").asText(args.path("body").asText("Proposed card"));
                titles.add(title);
            } catch (Exception ignored) {
                titles.add("Proposed card");
            }
        }
        return titles;
    }

    private String writeJson(Object value) {
        try {
            return mapper.writeValueAsString(value == null ? List.of() : value);
        } catch (Exception ex) {
            return "[]";
        }
    }

    public record ModelPick(String provider, String model, String baseUrl, String apiKey, String effort) {}
    public record CompareStart(String compareGroupId, String userMessageId, List<String> jobIds) {}
}
