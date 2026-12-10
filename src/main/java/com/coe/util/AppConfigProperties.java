package com.coe.util;

import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Component
public class AppConfigProperties {

    private static volatile Map<String, Object> config = Collections.emptyMap();

    @PostConstruct
    public void loadConfig() throws Exception {
        JsonMapper mapper = new JsonMapper();
        TypeReference<LinkedHashMap<String, Object>> type = new TypeReference<>() {};
        Path path = Path.of("config", "config.json");

        Map<String, Object> parsed = mapper.readValue(Files.newInputStream(path), type);
        config = Optional.ofNullable(parsed)
                .map(Collections::unmodifiableMap)
                .orElseGet(Collections::emptyMap);
    }

    public static Object getConfig(String key) {
        return config.get(key);
    }
}