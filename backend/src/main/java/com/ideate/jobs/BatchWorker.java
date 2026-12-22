package com.ideate.jobs;

import com.ideate.credits.CreditService;
import com.ideate.harness.HarnessService;
import com.ideate.orchestrator.TurnOrchestrator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class BatchWorker {
    private static final Logger log = LoggerFactory.getLogger(BatchWorker.class);

    private final JobService jobs;
    private final TurnOrchestrator turns;
    private final CreditService credits;
    private final HarnessService harness;
    private final JdbcTemplate jdbc;

    public BatchWorker(JobService jobs, TurnOrchestrator turns, CreditService credits,
                       HarnessService harness, JdbcTemplate jdbc) {
        this.jobs = jobs;
        this.turns = turns;
        this.credits = credits;
        this.harness = harness;
        this.jdbc = jdbc;
    }

    @Scheduled(fixedDelay = 4000)
    public void drainBatch() {
        for (JobService.JobRecord job : jobs.listQueued("BATCH")) {
            try {
                String accountId = jdbc.queryForObject("SELECT account_id FROM ai_job WHERE id = ?", String.class, job.id());
                if ("import".equals(job.agent())) {
                    turns.runImportExtract(job.workspaceId(), job.id());
                } else {
                    turns.runGraphReview(job.workspaceId(), job.id());
                }
                credits.debit(accountId, job.workspaceId(), job.id(), "BATCH");
            } catch (Exception ex) {
                log.warn("BATCH job {} failed: {}", job.id(), ex.getMessage());
                jobs.markFailed(job.id(), ex.getMessage() == null ? "batch failed" : ex.getMessage());
            }
        }
    }

    @Scheduled(fixedDelay = 60000)
    public void runWatches() {
        jdbc.query("SELECT DISTINCT workspace_id FROM workspace_watch WHERE enabled = TRUE", (rs, i) -> rs.getString(1))
                .forEach(workspaceId -> {
                    try {
                        harness.runWatches(workspaceId);
                    } catch (Exception ex) {
                        log.warn("Watch run failed for {}: {}", workspaceId, ex.getMessage());
                    }
                });
    }
}
