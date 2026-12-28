package com.coe.util;

import static com.coe.util.AppConfigProperties.getConfig;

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
}