package com.ideate.context;

import java.util.Collection;

/** Keep a conversation cache only when its talk tip still sits on the active path. */
public final class CachePath {
    private CachePath() {}

    public static boolean accepts(String cacheTipId, Collection<String> pathIds) {
        if (cacheTipId == null || cacheTipId.isBlank()) {
            return true;
        }
        return pathIds != null && pathIds.contains(cacheTipId);
    }
}
