package com.ideate.search;

import com.ideate.documents.DocumentService;
import com.ideate.graph.IdeaObject;
import com.ideate.retrieval.RetrievalService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SearchService {
    private final RetrievalService retrievalService;
    private final DocumentService documentService;
    private final com.ideate.transcript.TranscriptService transcript;

    public SearchService(RetrievalService retrievalService, DocumentService documentService,
                         com.ideate.transcript.TranscriptService transcript) {
        this.retrievalService = retrievalService;
        this.documentService = documentService;
        this.transcript = transcript;
    }

    public SearchResult search(String workspaceId, String query) {
        return search(workspaceId, query, null, null);
    }

    public SearchResult search(String workspaceId, String query, String type, String category) {
        boolean hasText = query != null && !query.isBlank();
        boolean hasFilter = (type != null && !type.isBlank()) || (category != null && !category.isBlank());
        if (!hasText && !hasFilter) {
            return new SearchResult(List.of(), List.of(), List.of());
        }
        List<IdeaObject> objects = retrievalService.searchObjects(workspaceId, query == null ? "" : query.trim(), 20, type, category);
        String q = query == null ? "" : query.toLowerCase();
        List<DocumentService.Item> docs = !hasText ? List.of() : documentService.items(workspaceId).stream()
                .filter(i -> i.name().toLowerCase().contains(q) || i.url().toLowerCase().contains(q))
                .limit(20)
                .toList();
        List<com.ideate.transcript.TranscriptService.TranscriptMessage> messages = !hasText
                ? List.of()
                : transcript.search(workspaceId, query.trim(), 20);
        return new SearchResult(objects, docs, messages);
    }

    public record SearchResult(List<IdeaObject> objects, List<DocumentService.Item> documents,
                               List<com.ideate.transcript.TranscriptService.TranscriptMessage> messages) {}
}
