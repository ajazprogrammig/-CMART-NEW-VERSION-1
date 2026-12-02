package com.coe.BarcodeService;

import com.coe.Entity.RequestLog;
import com.coe.ProductRepository.RequestLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class RequestLogService {

    private static final Logger log = LoggerFactory.getLogger(RequestLogService.class);
    private final RequestLogRepository requestLogRepository;
    private final JsonMapper jsonMapper;

    public RequestLogService(RequestLogRepository requestLogRepository) {
        this.requestLogRepository = requestLogRepository;
        this.jsonMapper = JsonMapper.builder().build();
    }

    public String logIncomingJson(String endpoint, String rawJson, String createdByHeader) {
        String formattedJson = formatAsJsonObject(rawJson);
        String resolvedCreatedBy = resolveCreatedBy(formattedJson, createdByHeader);
        LocalDateTime now = LocalDateTime.now();

        System.out.println("=== [" + endpoint + "] Incoming JSON (" + resolvedCreatedBy + ") ===");
        System.out.println(formattedJson);
        log.info("Endpoint={} | CreatedBy={} | Payload={}", endpoint, resolvedCreatedBy, formattedJson);

        try {
            RequestLog entry = new RequestLog();
            entry.setEndpoint(endpoint);
            entry.setRequestJson(formattedJson);
            entry.setCreatedBy(resolvedCreatedBy);
            entry.setCreatedDatetime(now);
            requestLogRepository.save(entry);
            System.out.println("Saved to request_log table for endpoint: " + endpoint);
        } catch (Exception ex) {
            System.err.println("DB log failed for [" + endpoint + "]: " + ex.getMessage());
            log.error("Failed to persist request log to MySQL for endpoint={}", endpoint, ex);
        }

        return formattedJson;
    }

    private String formatAsJsonObject(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return "{}";
        }
        try {
            Map<?, ?> map = jsonMapper.readValue(rawJson, Map.class);
            return jsonMapper.writeValueAsString(map);
        } catch (Exception ex) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("rawPayload", rawJson);
            try {
                return jsonMapper.writeValueAsString(fallback);
            } catch (Exception ignored) {
                return "{}";
            }
        }
    }

    private String resolveCreatedBy(String formattedJson, String createdByHeader) {
        if (createdByHeader != null && !createdByHeader.isBlank()) {
            return createdByHeader.trim();
        }
        try {
            Map<?, ?> map = jsonMapper.readValue(formattedJson, Map.class);
            Object fromJson = map.get("createdBy");
            if (fromJson != null && !fromJson.toString().isBlank()) {
                return fromJson.toString().trim();
            }
        } catch (Exception ignored) {
            // Fall back to default user
        }
        return "Azaj";
    }
}