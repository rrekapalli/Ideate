package com.ideate.search;

import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class ReferenceExtractor {
    private static final Pattern MD_LINK = Pattern.compile("\\[([^\\]]+)]\\((https?://[^\\s)]+)\\)");
    private static final Pattern BARE_URL = Pattern.compile("https?://[^\\s<>\\]\"']+");
    private static final Pattern DOI = Pattern.compile("\\b(10\\.\\d{4,9}/[-._;()/:A-Z0-9]+)", Pattern.CASE_INSENSITIVE);
    private static final Pattern CITE_HEADING = Pattern.compile("(?im)^#{1,3}\\s*citations\\s*$");
    private static final Pattern CITE_ITEM = Pattern.compile("(?m)^\\s*(?:\\d+[.)]|[-*])\\s+(.+)$");

    private ReferenceExtractor() {}

    public static List<Extracted> extract(String markdown) {
        LinkedHashMap<String, Extracted> byKey = new LinkedHashMap<>();
        if (markdown == null || markdown.isBlank()) {
            return List.of();
        }
        Matcher links = MD_LINK.matcher(markdown);
        while (links.find()) {
            add(byKey, links.group(2), links.group(1), snippetAround(markdown, links.start()));
        }
        Matcher bare = BARE_URL.matcher(markdown);
        while (bare.find()) {
            add(byKey, bare.group(), null, snippetAround(markdown, bare.start()));
        }
        Matcher dois = DOI.matcher(markdown);
        while (dois.find()) {
            String doi = trimUrl(dois.group(1));
            add(byKey, "https://doi.org/" + doi, "DOI " + doi, snippetAround(markdown, dois.start()));
        }
        extractCitationSection(markdown, byKey);
        return new ArrayList<>(byKey.values());
    }

    public static String kindOf(String url) {
        if (url == null || url.isBlank()) {
            return "paper";
        }
        String host = hostOf(url);
        if (host.contains("youtube.com") || host.contains("youtu.be") || host.contains("youtube-nocookie.com")) {
            return "youtube";
        }
        if (host.contains("doi.org") || host.contains("dx.doi.org")) {
            return "paper";
        }
        return "web";
    }

    public static String normalizeUrl(String raw) {
        String url = trimUrl(raw);
        if (url == null) {
            return null;
        }
        try {
            URI uri = URI.create(url);
            String scheme = uri.getScheme() == null ? "https" : uri.getScheme().toLowerCase(Locale.ROOT);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            if (host.startsWith("www.")) {
                host = host.substring(4);
            }
            if (skipHost(host)) {
                return null;
            }
            String path = uri.getRawPath() == null ? "" : uri.getRawPath();
            if (path.endsWith("/") && path.length() > 1) {
                path = path.substring(0, path.length() - 1);
            }
            String query = uri.getRawQuery();
            StringBuilder sb = new StringBuilder();
            sb.append(scheme).append("://").append(host);
            if (uri.getPort() > 0) {
                sb.append(':').append(uri.getPort());
            }
            sb.append(path);
            if (query != null && !query.isBlank()) {
                sb.append('?').append(query);
            }
            return sb.toString();
        } catch (Exception ex) {
            return url;
        }
    }

    private static void extractCitationSection(String markdown, LinkedHashMap<String, Extracted> byKey) {
        Matcher heading = CITE_HEADING.matcher(markdown);
        if (!heading.find()) {
            return;
        }
        String section = markdown.substring(heading.end());
        int next = indexOfNextHeading(section);
        if (next >= 0) {
            section = section.substring(0, next);
        }
        Matcher items = CITE_ITEM.matcher(section);
        while (items.find()) {
            String line = items.group(1).trim();
            if (line.isBlank()) {
                continue;
            }
            Matcher doi = DOI.matcher(line);
            if (doi.find()) {
                String id = trimUrl(doi.group(1));
                add(byKey, "https://doi.org/" + id, clip(line, 180), line);
                continue;
            }
            Matcher url = BARE_URL.matcher(line);
            if (url.find()) {
                add(byKey, url.group(), clip(line, 180), line);
                continue;
            }
            String key = "paper:" + line.toLowerCase(Locale.ROOT);
            byKey.putIfAbsent(key, new Extracted(null, clip(line, 180), "paper", clip(line, 240)));
        }
    }

    private static int indexOfNextHeading(String section) {
        Matcher next = Pattern.compile("(?m)^#{1,3}\\s+\\S").matcher(section);
        return next.find() ? next.start() : -1;
    }

    private static void add(LinkedHashMap<String, Extracted> byKey, String rawUrl, String title, String snippet) {
        String url = normalizeUrl(rawUrl);
        if (url == null) {
            return;
        }
        String kind = kindOf(url);
        String label = title == null || title.isBlank() ? defaultTitle(url, kind) : clip(title.trim(), 180);
        byKey.putIfAbsent(url, new Extracted(url, label, kind, clip(snippet, 240)));
    }

    static String defaultTitle(String url, String kind) {
        if ("youtube".equals(kind)) {
            String id = youtubeId(url);
            return id == null ? "YouTube video" : "YouTube · " + id;
        }
        String host = hostOf(url);
        return host.isBlank() ? url : host;
    }

    static String youtubeId(String url) {
        try {
            URI uri = URI.create(url);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            if (host.contains("youtu.be")) {
                String path = uri.getPath() == null ? "" : uri.getPath();
                String id = path.startsWith("/") ? path.substring(1) : path;
                int slash = id.indexOf('/');
                return slash >= 0 ? id.substring(0, slash) : (id.isBlank() ? null : id);
            }
            String query = uri.getRawQuery();
            if (query != null) {
                for (String part : query.split("&")) {
                    if (part.startsWith("v=") && part.length() > 2) {
                        return part.substring(2);
                    }
                }
            }
            String path = uri.getPath() == null ? "" : uri.getPath();
            for (String prefix : List.of("/embed/", "/shorts/", "/live/")) {
                int at = path.indexOf(prefix);
                if (at >= 0) {
                    String id = path.substring(at + prefix.length());
                    int slash = id.indexOf('/');
                    return slash >= 0 ? id.substring(0, slash) : id;
                }
            }
        } catch (Exception ignored) {
            return null;
        }
        return null;
    }

    private static String hostOf(String url) {
        try {
            String host = URI.create(url).getHost();
            return host == null ? "" : host.toLowerCase(Locale.ROOT);
        } catch (Exception ex) {
            return "";
        }
    }

    private static boolean skipHost(String host) {
        return host.isBlank()
                || "localhost".equals(host)
                || "127.0.0.1".equals(host)
                || host.endsWith("tailce422e.ts.net");
    }

    private static String trimUrl(String raw) {
        if (raw == null) {
            return null;
        }
        String url = raw.trim();
        while (!url.isEmpty() && ".,;:!?)]}>\"'".indexOf(url.charAt(url.length() - 1)) >= 0) {
            url = url.substring(0, url.length() - 1);
        }
        if (!(url.startsWith("http://") || url.startsWith("https://") || url.startsWith("10."))) {
            return url.isBlank() ? null : url;
        }
        return url.isBlank() ? null : url;
    }

    private static String snippetAround(String text, int at) {
        int start = Math.max(0, at - 40);
        int end = Math.min(text.length(), at + 80);
        return text.substring(start, end).replaceAll("\\s+", " ").trim();
    }

    private static String clip(String value, int max) {
        if (value == null) {
            return "";
        }
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max - 1) + "…";
    }

    public record Extracted(String url, String title, String kind, String snippet) {}
}
