package com.ideate.transcript;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Pure talk-tree walks used by assemble, cache, and tests. */
public final class TalkPath {
    private TalkPath() {}

    public record Node(String id, String parentId, String role, String content, String pathStatus, boolean struck) {}

    public static List<Node> ancestorsInclusive(Map<String, Node> byId, String tipId) {
        List<Node> chain = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        String cursor = tipId;
        while (cursor != null && !cursor.isBlank() && seen.add(cursor)) {
            Node node = byId.get(cursor);
            if (node == null) {
                break;
            }
            chain.add(node);
            cursor = node.parentId();
        }
        List<Node> ordered = new ArrayList<>();
        for (int i = chain.size() - 1; i >= 0; i--) {
            ordered.add(chain.get(i));
        }
        return ordered;
    }

    public static List<Node> assemblePath(Map<String, Node> byId, String tipId) {
        List<Node> path = new ArrayList<>();
        for (Node node : ancestorsInclusive(byId, tipId)) {
            if ("archived".equals(node.pathStatus()) || node.struck()) {
                continue;
            }
            path.add(node);
        }
        return path;
    }

    public static Map<String, Node> index(List<Node> nodes) {
        Map<String, Node> byId = new HashMap<>();
        for (Node node : nodes) {
            byId.put(node.id(), node);
        }
        return byId;
    }
}
