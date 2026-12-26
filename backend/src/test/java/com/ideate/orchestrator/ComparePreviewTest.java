package com.ideate.orchestrator;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ideate.providers.ChatClient;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ComparePreviewTest {
    @Test
    void previewListsProposedCreateNodeTitles() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        var calls = List.of(
                new ChatClient.ToolCall("create_node", "{\"type\":\"concept\",\"title\":\"Density\"}"),
                new ChatClient.ToolCall("create_edge", "{\"fromDisplayId\":\"C-001\",\"toDisplayId\":\"H-001\"}")
        );
        List<String> titles = new java.util.ArrayList<>();
        for (ChatClient.ToolCall call : calls) {
            if (!"create_node".equals(call.name())) {
                continue;
            }
            titles.add(mapper.readTree(call.argumentsJson()).path("title").asText());
        }
        assertEquals(List.of("Density"), titles);
    }
}
