package com.ideate.context;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CachePathTest {
    @Test
    void abandonedTailCacheIsRejected() {
        assertFalse(CachePath.accepts("a2", List.of("u1", "a1", "u3")));
    }

    @Test
    void pathTipAndLegacyBranchCacheAreAccepted() {
        assertTrue(CachePath.accepts("u3", List.of("u1", "a1", "u3")));
        assertTrue(CachePath.accepts(null, List.of("u1", "a1")));
        assertTrue(CachePath.accepts("", List.of("u1")));
    }
}
