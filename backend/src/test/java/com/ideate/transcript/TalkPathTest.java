package com.ideate.transcript;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class TalkPathTest {
    @Test
    void forkOmitsSiblingTail() {
        Map<String, TalkPath.Node> byId = TalkPath.index(List.of(
                node("u1", null, "user", "root"),
                node("a1", "u1", "assistant", "answer"),
                node("u2", "a1", "user", "continue"),
                node("a2", "u2", "assistant", "later"),
                node("u3", "a1", "user", "fork")
        ));
        List<TalkPath.Node> path = TalkPath.assemblePath(byId, "u3");
        assertEquals(List.of("u1", "a1", "u3"), path.stream().map(TalkPath.Node::id).toList());
        assertFalse(path.stream().anyMatch(n -> "a2".equals(n.id())));
    }

    @Test
    void userTurnComesBeforeAssistantWhenWalkingFromTip() {
        Map<String, TalkPath.Node> byId = TalkPath.index(List.of(
                node("u1", null, "user", "question"),
                node("a1", "u1", "assistant", "answer")
        ));
        List<TalkPath.Node> path = TalkPath.assemblePath(byId, "a1");
        assertEquals(List.of("u1", "a1"), path.stream().map(TalkPath.Node::id).toList());
    }

    @Test
    void strikeAndArchiveDropFromAssemble() {
        Map<String, TalkPath.Node> byId = TalkPath.index(List.of(
                node("u1", null, "user", "root"),
                new TalkPath.Node("a1", "u1", "assistant", "bad", "active", true),
                new TalkPath.Node("u2", "a1", "user", "archived turn", "archived", false),
                node("a2", "u2", "assistant", "tip")
        ));
        List<TalkPath.Node> path = TalkPath.assemblePath(byId, "a2");
        assertEquals(List.of("u1", "a2"), path.stream().map(TalkPath.Node::id).toList());
    }

    private static TalkPath.Node node(String id, String parent, String role, String content) {
        return new TalkPath.Node(id, parent, role, content, "active", false);
    }
}
