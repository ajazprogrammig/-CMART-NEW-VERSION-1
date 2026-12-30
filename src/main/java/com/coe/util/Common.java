package com.coe.util;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import java.util.Map;
import java.util.LinkedHashMap;

import static com.coe.util.AppConfigProperties.*;

public class Common {

    private Common() {
    }

    public static void printLog(String message) {
        Object printLogFlag = getConfig("is_print_log");
        boolean enabled = Boolean.parseBoolean(printLogFlag.toString().trim());
        if (enabled && message != null) {
            System.out.println(message);
        }
    }

    public static Integer resolveMaxInactiveInterval() {
        Object setMaxInactiveInterval = getConfig("set_max_inactive_interval");
        System.out.println("Integer.parseInt(setMaxInactiveInterval.toString().trim())");
        System.out.println(Integer.parseInt(setMaxInactiveInterval.toString().trim()));
        return Integer.parseInt(setMaxInactiveInterval.toString().trim());
    }

    public static Integer GetMaxRow() {
        Object maxRows = getConfig("max_rows");
        System.out.println("Integer.parseInt(maxRows.toString().trim())");
        System.out.println(Integer.parseInt(maxRows.toString().trim()));
        return Integer.parseInt(maxRows.toString().trim());
    }

    public static Integer GetMaxBatchSize() {
        Object MaxBatchSize = getConfig("max_batch_size");
        System.out.println("Integer.parseInt(MaxBatchSize.toString().trim())");
        System.out.println(Integer.parseInt(MaxBatchSize.toString().trim()));
        return Integer.parseInt(MaxBatchSize.toString().trim());
    }

    public static List<String> findMissingParams(Function<String, String> getter, List<String> requiredKeys) {
        List<String> missing = new ArrayList<>();
        if (getter == null || requiredKeys == null || requiredKeys.isEmpty()) {
            return missing;
        }
        for (String key : requiredKeys) {
            String val = getter.apply(key);
            if (val == null || val.isBlank()) {
                missing.add(key);
            }
        }
        return missing;
    }

    public static String sanitizeDigitsCsvOrNull(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String[] parts = raw.split(",");
        List<String> clean = new ArrayList<>(parts.length);
        for (String p : parts) {
            String t = p.trim();
            if (!t.matches("\\d+")) return null;
            clean.add(t);
        }
        return String.join(",", clean);
    }

    public static String sanitizeStatusCsvOrNull(String raw) {
        String csv = sanitizeDigitsCsvOrNull(raw);
        if (csv == null) return null;
        for (String t : csv.split(",")) {
            if (!"0".equals(t) && !"1".equals(t)) return null;
        }
        return csv;
    }

    public static String sanitizeDateOrEpochOrNull(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String t = raw.trim();
        if (t.matches("\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?")) return "'" + t + "'";
        return null;
    }

    public static Map<String, Object> infoPayload(String notice) {
        int maxRows = GetMaxRow();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rows", new ArrayList<>());
        out.put("totalCount", 0L);
        out.put("maxRows", maxRows);
        out.put("truncated", false);
        out.put("alertType", "info");
        out.put("notice", notice);
        return out;
    }

    public static Map<String, Object> reportPayload(List<?> rows, long totalCount) {
        int maxRows = GetMaxRow();
        List<?> safeRows = rows != null ? rows : new ArrayList<>();
        boolean truncated = totalCount > maxRows;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rows", safeRows);
        out.put("totalCount", totalCount);
        out.put("maxRows", maxRows);
        out.put("truncated", truncated);
        out.put("alertType", truncated ? "info" : null);
        out.put("notice", truncated
                ? "Showing first " + maxRows + " of " + totalCount + " product records. Apply filters to narrow results."
                : null);
        return out;
    }

    public static Map<String, Object> reportPayload(Map<String, Object> rows) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("rows", rows);
        return out;
    }

    public static int toInt(Map<String, Object> cfg, String key) {
        if (cfg == null || !cfg.containsKey(key) || cfg.get(key) == null) {
            throw new IllegalStateException("Missing required config key: " + key);
        }
        Object val = cfg.get(key);
        if (val instanceof Number n) {
            return n.intValue();
        }
        try {
            return Integer.parseInt(val.toString().trim());
        } catch (NumberFormatException e) {
            throw new IllegalStateException("Invalid integer config value for " + key + ": " + val, e);
        }
    }


}