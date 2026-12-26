package com.ideate.search;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideate.Ids;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class WebSearchService {
    private static final Logger log = LoggerFactory.getLogger(WebSearchService.class);

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final RestClient rest = RestClient.create();
    private final String apiUrl;
    private final String apiKey;
    private final Map<String, List<Hit>> pending = new ConcurrentHashMap<>();

    public WebSearchService(JdbcTemplate jdbc, ObjectMapper mapper,
                            @Value("${ideate.search.api-url:https://api.duckduckgo.com/}") String apiUrl,
                            @Value("${ideate.search.api-key:}") String apiKey) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.apiUrl = apiUrl;
        this.apiKey = apiKey;
    }

    public String searchForTurn(String workspaceId, String query) {
        List<Hit> hits = search(query);
        pending.put(workspaceId, hits);
        if (hits.isEmpty()) {
            return "Web search returned no sources for this turn.";
        }
        StringBuilder sb = new StringBuilder("Web sources for this turn (cite these; do not invent URLs):\n");
        int i = 1;
        for (Hit hit : hits) {
            sb.append(i++).append(". ").append(hit.title()).append(" — ").append(hit.url()).append('\n');
            if (hit.snippet() != null && !hit.snippet().isBlank()) {
                sb.append("   ").append(hit.snippet()).append('\n');
            }
        }
        return sb.toString();
    }

    public int lastHitCount(String workspaceId) {
        List<Hit> hits = pending.get(workspaceId);
        return hits == null ? 0 : hits.size();
    }

    public void persistCitations(String workspaceId, String messageId) {
        List<Hit> hits = pending.remove(workspaceId);
        if (hits == null) {
            return;
        }
        for (Hit hit : hits) {
            jdbc.update("""
                    INSERT INTO transcript_citation (id, workspace_id, message_id, url, title, snippet, retrieved_at, kind)
                    VALUES (?,?,?,?,?,?,?,?)
                    """, Ids.id("cit_"), workspaceId, messageId, hit.url(), hit.title(), hit.snippet(),
                    java.sql.Timestamp.from(Instant.now()), "search");
        }
    }

    public List<Citation> citations(String messageId) {
        return jdbc.query("""
                SELECT id, message_id, url, title, snippet, retrieved_at, kind
                FROM transcript_citation WHERE message_id = ? ORDER BY retrieved_at
                """, (rs, i) -> new Citation(
                rs.getString("id"), rs.getString("message_id"), rs.getString("url"),
                rs.getString("title"), rs.getString("snippet"),
                rs.getTimestamp("retrieved_at").toInstant(),
                rs.getString("kind")), messageId);
    }

    public List<Hit> search(String query) {
        List<Hit> hits = new ArrayList<>();
        if (query == null || query.isBlank()) {
            return hits;
        }
        try {
            String url = apiUrl + (apiUrl.contains("?") ? "&" : "?")
                    + "q=" + URLEncoder.encode(query, StandardCharsets.UTF_8)
                    + "&format=json&no_html=1&skip_disambig=1";
            var spec = rest.get().uri(url);
            if (apiKey != null && !apiKey.isBlank()) {
                spec = spec.header("Authorization", "Bearer " + apiKey);
            }
            String raw = spec.retrieve().body(String.class);
            if (raw == null || raw.isBlank()) {
                return hits;
            }
            JsonNode root = mapper.readTree(raw);
            if (root.hasNonNull("AbstractURL") && root.hasNonNull("Heading")) {
                hits.add(new Hit(root.path("Heading").asText(), root.path("AbstractURL").asText(),
                        root.path("AbstractText").asText("")));
            }
            for (JsonNode topic : root.path("RelatedTopics")) {
                if (hits.size() >= 5) {
                    break;
                }
                if (topic.hasNonNull("FirstURL")) {
                    hits.add(new Hit(topic.path("Text").asText("Source"), topic.path("FirstURL").asText(),
                            topic.path("Text").asText("")));
                }
            }
        } catch (Exception ex) {
            log.warn("Web search failed: {}", ex.getMessage());
        }
        return hits;
    }

    public record Hit(String title, String url, String snippet) {}

    public record Citation(String id, String messageId, String url, String title, String snippet, Instant retrievedAt, String kind) {}
}
