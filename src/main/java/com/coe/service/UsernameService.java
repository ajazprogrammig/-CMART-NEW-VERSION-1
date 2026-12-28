package com.coe.service;

import com.coe.entity.Username;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.coe.util.Common.printLog;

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
    public ServiceResponse create(Map body, Integer actor) {
        if (body == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Request body is required."));
        }
        if (!body.containsKey("username")) {
            return new ServiceResponse(400, Map.of("message", "Alert: Missing required field 'username'."));
        }
        if (!body.containsKey("emailId")) {
            return new ServiceResponse(400, Map.of("message", "Alert: Missing required field 'emailId'."));
        }
        if (!body.containsKey("password")) {
            return new ServiceResponse(400, Map.of("message", "Alert: Missing required field 'password'."));
        }
        if (!body.containsKey("userType")) {
            return new ServiceResponse(400, Map.of("message", "Alert: Missing required field 'userType'."));
        }
        if (!body.containsKey("locationId")) {
            return new ServiceResponse(400, Map.of("message", "Alert: Missing required field 'locationId'."));
        }

        Object rawUsername = body.get("username");
        Object rawEmailId = body.get("emailId");
        Object rawPassword = body.get("password");
        Object rawUserType = body.get("userType");
        Object rawLocationId = body.get("locationId");

        if (rawUsername == null || String.valueOf(rawUsername).trim().isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Alert: Username is required."));
        }
        if (rawEmailId == null || String.valueOf(rawEmailId).trim().isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Alert: Email ID is required."));
        }
        if (rawPassword == null || String.valueOf(rawPassword).trim().isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Alert: Password is required."));
        }
        if (rawUserType == null || String.valueOf(rawUserType).trim().isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Alert: userType is required."));
        }
        if (rawLocationId == null || String.valueOf(rawLocationId).trim().isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Alert: locationId is required."));
        }

        String username = String.valueOf(rawUsername).trim();
        String emailId = String.valueOf(rawEmailId).trim();
        String password = String.valueOf(rawPassword);

        long userType;
        long locationId;
        try {
            userType = Long.parseLong(String.valueOf(rawUserType).trim());
            locationId = Long.parseLong(String.valueOf(rawLocationId).trim());
        } catch (NumberFormatException ex) {
            return new ServiceResponse(400, Map.of("message", "Alert: Invalid userType or locationId."));
        }

        if (userType <= 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: userType must be greater than 0."));
        }
        if (locationId <= 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: locationId must be greater than 0."));
        }

        int isActive = parseActive(body, 1);
        String passwordHash = Username.sha256(password);

        Integer userTypeExists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM usertype WHERE id = ?",
                Integer.class,
                userType
        );
        if (userTypeExists == null || userTypeExists == 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: User type does not exist: " + userType));
        }

        Integer locationExists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM location WHERE location_id = ? AND COALESCE(is_deleted, 0) = 0",
                Integer.class,
                locationId
        );
        if (locationExists == null || locationExists == 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: Location does not exist: " + locationId));
        }

        if (actor != null && actor > 0) {
            Integer actorExists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM user_name WHERE userid = ? AND COALESCE(is_deleted, 0) = 0",
                    Integer.class,
                    actor
            );
            if (actorExists == null || actorExists == 0) {
                return new ServiceResponse(400, Map.of("message", "Alert: Created-by user does not exist: " + actor));
            }
        }

        try {
            Username.insertUserJdbc(jdbcTemplate, username, emailId, passwordHash, userType, locationId, isActive, actor);
        } catch (DuplicateKeyException ex) {
            return new ServiceResponse(409, Map.of("message", "Alert: Username or Email already exists."));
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