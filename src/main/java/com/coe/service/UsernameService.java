package com.coe.service;

import com.coe.entity.Username;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class UsernameService {

    private final JdbcTemplate jdbcTemplate;

    public UsernameService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public Map<String, Object> getAll() {
        return getAll(null, null, null, null, null, null);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public Map<String, Object> getAll(String userTypeParam,
                                      String usernameFilter,
                                      String emailFilter,
                                      String status,
                                      String fromDate,
                                      String toDate) {
        return Username.findAllUsersJdbc(jdbcTemplate, userTypeParam, usernameFilter, emailFilter, status, fromDate, toDate);
    }

    @SuppressWarnings("rawtypes")
    public List getAdminUsernames() {
        Map<String, Object> result = Username.findAllUsersJdbc(jdbcTemplate, "1", null, null, null, null, null);
        Object data = result.get("data");
        return (data instanceof List list) ? list : new ArrayList();
    }

    @SuppressWarnings("rawtypes")
    public List getUserTypes() {
        return Username.findUserTypesJdbc(jdbcTemplate);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getScreenAccessList() {
        List rows = new ArrayList();
        jdbcTemplate.query("""
                SELECT id, user_type, screen_key, screen_name, screen_uri, api_prefix, is_allowed
                FROM screen_access
                ORDER BY id ASC
                """, rs -> {
            Map m = new LinkedHashMap();
            m.put("id", rs.getLong("id"));
            m.put("userType", rs.getLong("user_type"));
            m.put("screenKey", rs.getString("screen_key"));
            m.put("screenName", rs.getString("screen_name"));
            m.put("screenUri", rs.getString("screen_uri"));
            m.put("apiPrefix", rs.getString("api_prefix"));
            m.put("isAllowed", rs.getInt("is_allowed") == 1);
            rows.add(m);
        });
        return rows;
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse saveScreenAccess(Map body) {
        long userType = Long.parseLong(String.valueOf(body.getOrDefault("userType", 1)));
        String screenKey = String.valueOf(body.getOrDefault("screenKey", "")).trim();
        String screenName = String.valueOf(body.getOrDefault("screenName", screenKey)).trim();
        String screenUri = String.valueOf(body.getOrDefault("screenUri", "")).trim();
        Object apiPrefixObj = body.get("apiPrefix");
        String apiPrefix = apiPrefixObj == null ? null : apiPrefixObj.toString().trim();
        int isAllowed = Boolean.parseBoolean(String.valueOf(body.getOrDefault("isAllowed", true))) ? 1 : 0;

        jdbcTemplate.update("""
                INSERT INTO screen_access (user_type, screen_key, screen_name, screen_uri, api_prefix, is_allowed)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    screen_name = VALUES(screen_name),
                    screen_uri = VALUES(screen_uri),
                    api_prefix = VALUES(api_prefix),
                    is_allowed = VALUES(is_allowed)
                """, userType, screenKey, screenName, screenUri, apiPrefix, isAllowed);

        return new ServiceResponse(200, Map.of("saved", true));
    }

    public ServiceResponse deleteScreenAccess(long id) {
        int deleted = jdbcTemplate.update("DELETE FROM screen_access WHERE id = ?", id);
        if (deleted == 0) {
            return new ServiceResponse(404, Map.of("message", "Screen access not found: " + id));
        }
        return new ServiceResponse(200, Map.of("deleted", true, "id", id));
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse create(Map body, Integer actorId) {
        String username = str(body, "username", "userName");
        String emailId = str(body, "emailId", "email_id", "email");
        String password = str(body, "password");

        if (username.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Username is required."));
        }
        if (emailId.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Email ID is required."));
        }
        if (password.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Password is required."));
        }

        long userType = parseLong(body, 1L, "userTypeId", "userType", "user_type");
        long locationId = parseLong(body, 1L, "locationId", "location_id");
        int isActive = parseActive(body, 1);
        int actor = (actorId != null && actorId > 0) ? actorId : 1;
        String passwordHash = Username.sha256(password);

        try {
            Username.insertUserJdbc(jdbcTemplate, username, emailId, passwordHash, userType, locationId, isActive, actor);
        } catch (DuplicateKeyException ex) {
            return new ServiceResponse(409, Map.of("message", "Username or Email already exists."));
        }

        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        Map out = new LinkedHashMap();
        out.put("userid", id);
        out.put("username", username);
        out.put("emailId", emailId);
        out.put("userTypeId", userType);
        out.put("locationId", locationId);
        out.put("isActive", isActive);
        out.put("message", "User saved.");
        return new ServiceResponse(200, out);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse update(long userid, Map body, Integer actorId) {
        String username = str(body, "username", "userName");
        String emailId = str(body, "emailId", "email_id", "email");
        String password = str(body, "password");

        if (username.isEmpty() || emailId.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Username and Email ID are required."));
        }

        long userType = parseLong(body, 1L, "userTypeId", "userType", "user_type");
        long locationId = parseLong(body, 1L, "locationId", "location_id");
        int isActive = parseActive(body, 1);
        int actor = (actorId != null && actorId > 0) ? actorId : 1;
        String passwordHash = password.isEmpty() ? null : Username.sha256(password);

        int updated;
        try {
            updated = Username.updateUserJdbc(jdbcTemplate, userid, username, emailId, passwordHash,
                    userType, locationId, isActive, actor);
        } catch (DuplicateKeyException ex) {
            return new ServiceResponse(409, Map.of("message", "Username or Email already exists."));
        }

        if (updated == 0) {
            return new ServiceResponse(404, Map.of("message", "User not found: " + userid));
        }

        Map out = new LinkedHashMap();
        out.put("userid", userid);
        out.put("username", username);
        out.put("emailId", emailId);
        out.put("userTypeId", userType);
        out.put("locationId", locationId);
        out.put("isActive", isActive);
        out.put("message", "User updated.");
        return new ServiceResponse(200, out);
    }

    public ServiceResponse delete(long userid, Integer actorId) {
        int actor = (actorId != null && actorId > 0) ? actorId : 1;
        int deleted = Username.softDeleteUserJdbc(jdbcTemplate, userid, actor);
        if (deleted == 0) {
            return new ServiceResponse(404, Map.of("message", "User not found: " + userid));
        }
        return new ServiceResponse(200, Map.of("deleted", true, "userid", userid));
    }

    @SuppressWarnings("rawtypes")
    private String str(Map body, String... keys) {
        if (body == null) return "";
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null && !v.toString().trim().isEmpty()) {
                return v.toString().trim();
            }
        }
        return "";
    }

    @SuppressWarnings("rawtypes")
    private long parseLong(Map body, long fallback, String... keys) {
        if (body == null) return fallback;
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null && !v.toString().trim().isEmpty()) {
                try {
                    return Long.parseLong(v.toString().trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return fallback;
    }

    @SuppressWarnings("rawtypes")
    private int parseActive(Map body, int fallback) {
        if (body == null) return fallback;
        Object raw = body.containsKey("isActive") ? body.get("isActive")
                : (body.containsKey("is_active") ? body.get("is_active") : body.get("active"));
        if (raw == null) return fallback;
        if (raw instanceof Boolean b) return b ? 1 : 0;
        if (raw instanceof Number n) return n.intValue() == 0 ? 0 : 1;
        String s = raw.toString().trim().toLowerCase();
        if ("0".equals(s) || "false".equals(s) || "inactive".equals(s)) return 0;
        return 1;
    }
}