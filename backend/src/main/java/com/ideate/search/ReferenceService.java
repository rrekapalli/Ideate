package com.ideate.search;

import com.ideate.Ids;
import com.ideate.transcript.TranscriptService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;

@Service
public class ReferenceService {
    private final JdbcTemplate jdbc;
    private final TranscriptService transcript;

    public ReferenceService(JdbcTemplate jdbc, TranscriptService transcript) {
        this.jdbc = jdbc;
        this.transcript = transcript;
    }

    public void captureFromMessage(String workspaceId, String messageId, String content) {
        if (workspaceId == null || messageId == null) {
            return;
        }
        for (ReferenceExtractor.Extracted hit : ReferenceExtractor.extract(content)) {
            insertIfAbsent(workspaceId, messageId, hit.url(), hit.title(), hit.snippet(), hit.kind());
        }
    }

    public List<WebSearchService.Citation> listWorkspace(String workspaceId) {
        backfill(workspaceId);
        List<WebSearchService.Citation> rows = jdbc.query("""
                SELECT id, message_id, url, title, snippet, retrieved_at, kind
                FROM transcript_citation
                WHERE workspace_id = ?
                ORDER BY retrieved_at DESC, id DESC
                """, (rs, i) -> new WebSearchService.Citation(
                rs.getString("id"), rs.getString("message_id"), rs.getString("url"),
                rs.getString("title"), rs.getString("snippet"),
                rs.getTimestamp("retrieved_at").toInstant(),
                rs.getString("kind")), workspaceId);
        LinkedHashMap<String, WebSearchService.Citation> unique = new LinkedHashMap<>();
        for (WebSearchService.Citation row : rows) {
            unique.putIfAbsent(dedupeKey(row), row);
        }
        List<WebSearchService.Citation> cards = citationCards(workspaceId);
        for (WebSearchService.Citation card : cards) {
            unique.putIfAbsent(dedupeKey(card), card);
        }
        return new ArrayList<>(unique.values());
    }

    private void backfill(String workspaceId) {
        List<TranscriptService.TranscriptMessage> messages = transcript.list(workspaceId, null);
        for (TranscriptService.TranscriptMessage message : messages) {
            if ("user".equals(message.role()) || "assistant".equals(message.role())) {
                captureFromMessage(workspaceId, message.id(), message.content());
            }
        }
    }

    private List<WebSearchService.Citation> citationCards(String workspaceId) {
        return jdbc.query("""
                SELECT id, source_assistant_message_id, title, summary, body, created_at
                FROM idea_object
                WHERE workspace_id = ? AND type = 'citation'
                ORDER BY created_at DESC
                """, (rs, i) -> {
            String body = rs.getString("body");
            String summary = rs.getString("summary");
            List<ReferenceExtractor.Extracted> extracted = ReferenceExtractor.extract(
                    (body == null ? "" : body) + "\n" + (summary == null ? "" : summary));
            String url = extracted.isEmpty() ? firstUrl(body) : extracted.getFirst().url();
            String messageId = rs.getString("source_assistant_message_id");
            Instant created = rs.getTimestamp("created_at").toInstant();
            return new WebSearchService.Citation(
                    rs.getString("id"),
                    messageId == null ? "" : messageId,
                    url,
                    rs.getString("title"),
                    summary,
                    created,
                    url == null ? "paper" : ReferenceExtractor.kindOf(url));
        }, workspaceId);
    }

    private void insertIfAbsent(String workspaceId, String messageId, String url, String title, String snippet, String kind) {
        Integer existing;
        if (url == null || url.isBlank()) {
            existing = jdbc.queryForObject("""
                    SELECT COUNT(*) FROM transcript_citation
                    WHERE message_id = ? AND title = ? AND (url IS NULL OR url = '')
                    """, Integer.class, messageId, title);
        } else {
            existing = jdbc.query("""
                    SELECT url FROM transcript_citation WHERE message_id = ?
                    """, (rs, i) -> rs.getString("url"), messageId).stream()
                    .map(ReferenceExtractor::normalizeUrl)
                    .anyMatch(url::equals) ? 1 : 0;
        }
        if (existing != null && existing > 0) {
            return;
        }
        jdbc.update("""
                INSERT INTO transcript_citation (id, workspace_id, message_id, url, title, snippet, retrieved_at, kind)
                VALUES (?,?,?,?,?,?,?,?)
                """, Ids.id("cit_"), workspaceId, messageId, url, title == null || title.isBlank() ? "Reference" : title,
                snippet, Timestamp.from(Instant.now()), kind == null ? "web" : kind);
    }

    private static String dedupeKey(WebSearchService.Citation row) {
        if (row.url() != null && !row.url().isBlank()) {
            String normalized = ReferenceExtractor.normalizeUrl(row.url());
            return "url:" + (normalized == null ? row.url() : normalized);
        }
        return "title:" + (row.title() == null ? row.id() : row.title().toLowerCase(Locale.ROOT));
    }

    private static String firstUrl(String text) {
        List<ReferenceExtractor.Extracted> hits = ReferenceExtractor.extract(text);
        return hits.isEmpty() ? null : hits.getFirst().url();
    }
}
