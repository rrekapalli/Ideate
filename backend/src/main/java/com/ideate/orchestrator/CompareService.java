package com.ideate.orchestrator;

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
    private final Executor pool = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "ideate-compare");
        t.setDaemon(true);
        return t;
    });

    public CompareService(TranscriptService transcript, ProjectStateAssembler assembler, TurnOrchestrator turns,
                          CreditService credits, JobService jobs, UsageService usage,
                          OpenAiCompatibleChatClient chatClient, JdbcTemplate jdbc) {
        this.transcript = transcript;
        this.assembler = assembler;
        this.turns = turns;
        this.credits = credits;
        this.jobs = jobs;
        this.usage = usage;
        this.chatClient = chatClient;
        this.jdbc = jdbc;
    }

    public CompareStart start(String accountId, String workspaceId, String branchId, String talkRootId,
                              String tipMessageId, String content, String mode, List<ModelPick> models) {
        if (models == null || models.size() < 2) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Compare needs at least two models");
        }
        credits.requireAmount(accountId, credits.costFor("NORMAL") * models.size(), "compare");
        String groupId = Ids.id("cmp_");
        var user = transcript.append(workspaceId, branchId, "user", content, mode, talkRootId, tipMessageId, null);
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
        return turns.hydrateGraph(workspaceId, List.of(),
                user == null ? "" : user.content(), assistant.content(),
                user == null ? null : user.id(), assistant.id(),
                (assistant.provider() == null ? "model" : assistant.provider()) + ":"
                        + (assistant.modelId() == null ? "" : assistant.modelId()),
                List.of());
    }

    private void runOne(String accountId, String workspaceId, String branchId, String mode, String userMsgId,
                        String groupId, String state, ModelPick pick, String jobId) {
        try {
            ChatClient.ChatResult completion = chatClient.complete(new ChatClient.ChatRequest(
                    pick.model(), pick.baseUrl(), pick.apiKey(),
                    List.of(new ChatClient.Message("system", "Answer the latest user question clearly."),
                            new ChatClient.Message("user", state)),
                    1600, false));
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
            transcript.setCompareGroup(assistant.id(), groupId);
            jobs.markApplied(jobId, List.of());
            credits.debit(accountId, workspaceId, jobId, "NORMAL");
        } catch (Exception ex) {
            jobs.markFailed(jobId, ex.getMessage());
        }
    }

    public record ModelPick(String provider, String model, String baseUrl, String apiKey, String effort) {}
    public record CompareStart(String compareGroupId, String userMessageId, List<String> jobIds) {}
}
