package com.ideate.search;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ReferenceExtractorTest {

    @Test
    void extractsMarkdownYoutubeAndBareLinks() {
        String reply = """
                Watch [the snail video](https://www.youtube.com/watch?v=0ca7oEA1WsA).
                Also see https://en.wikipedia.org/wiki/Escape_velocity.
                """;
        List<ReferenceExtractor.Extracted> hits = ReferenceExtractor.extract(reply);
        assertEquals(2, hits.size());
        assertEquals("youtube", hits.get(0).kind());
        assertEquals("the snail video", hits.get(0).title());
        assertTrue(hits.get(0).url().contains("youtube.com/watch?v=0ca7oEA1WsA"));
        assertEquals("web", hits.get(1).kind());
        assertTrue(hits.get(1).url().contains("wikipedia.org/wiki/Escape_velocity"));
    }

    @Test
    void extractsDoiAndCitationSectionPapers() {
        String reply = """
                Density follows the crystal argument.

                ### Citations
                1. Young et al. (2004). University Physics. Pearson. DOI: 10.1234/ice.float
                2. Halliday, Resnick. Fundamentals of Physics.
                """;
        List<ReferenceExtractor.Extracted> hits = ReferenceExtractor.extract(reply);
        assertTrue(hits.stream().anyMatch((h) -> "paper".equals(h.kind()) && h.url() != null && h.url().contains("doi.org/10.1234/ice.float")));
        assertTrue(hits.stream().anyMatch((h) -> "paper".equals(h.kind()) && h.url() == null && h.title().contains("Halliday")));
    }

    @Test
    void skipsLocalWorkspaceHosts() {
        List<ReferenceExtractor.Extracted> hits = ReferenceExtractor.extract(
                "See https://ideate.tailce422e.ts.net/workspaces/ws_1 and http://localhost:8080/health");
        assertTrue(hits.isEmpty());
    }
}
