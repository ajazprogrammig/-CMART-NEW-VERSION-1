package com.coe.service;

import com.coe.entity.UserName;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class UserService {

    private final JdbcTemplate jdbcTemplate;

    public UserService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List getAll() {
        String sql = """
                SELECT
                    u.userid AS userid,
                    u.username AS username,
                    u.email_id AS emailId,
                    u.user_type AS userTypeId,
                    COALESCE(ut.user_type, CAST(u.user_type AS CHAR)) AS userType,
                    u.location_id AS locationId,
                    COALESCE(
                        NULLIF(TRIM(CONCAT(
                            COALESCE(l.local_area, ''), ' ',
                            COALESCE(l.city, ''), ' ',
                            COALESCE(l.district, ''), ' ',
                            COALESCE(l.state, ''), ' ',
                            COALESCE(l.country, ''),
                            CASE
                                WHEN COALESCE(l.pincode, '') <> '' THEN CONCAT('-', l.pincode)
                                ELSE ''
                            END
                        )), ''),
                        'N/A'
                    ) AS location,
                    CASE
                        WHEN COALESCE(u.is_active, 0) = 1 THEN 'Active'
                        ELSE 'Inactive'
                    END AS status,
                    u.is_active AS isActive,
                    COALESCE(NULLIF(TRIM(u.created_by), ''), 'N/A') AS createdBy,
                    COALESCE(DATE_FORMAT(u.created_datetime, '%Y-%m-%d %H:%i:%s'), 'N/A') AS createdTime,
                    COALESCE(NULLIF(TRIM(u.updated_by), ''), 'N/A') AS updatedBy,
                    COALESCE(DATE_FORMAT(u.updated_datetime, '%Y-%m-%d %H:%i:%s'), 'N/A') AS updatedTime
                FROM user_name u
                LEFT JOIN usertype ut ON ut.id = u.user_type
                LEFT JOIN location l ON l.location_id = u.location_id
                WHERE COALESCE(u.is_deleted, 0) = 0
                ORDER BY u.userid DESC
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> rowMap = new LinkedHashMap<>();
            rowMap.put("userid", rs.getObject("userid"));
            rowMap.put("username", rs.getString("username"));
            rowMap.put("emailId", rs.getString("emailId"));
            rowMap.put("userTypeId", rs.getObject("userTypeId"));
            rowMap.put("userType", rs.getString("userType"));
            rowMap.put("locationId", rs.getObject("locationId"));
            rowMap.put("location", rs.getString("location"));
            rowMap.put("status", rs.getString("status"));
            rowMap.put("isActive", rs.getObject("isActive"));
            rowMap.put("createdBy", rs.getString("createdBy"));
            rowMap.put("createdTime", rs.getString("createdTime"));
            rowMap.put("updatedBy", rs.getString("updatedBy"));
            rowMap.put("updatedTime", rs.getString("updatedTime"));
            return rowMap;
        });
    }

    public List getUsernameReportRows() {
        return UserName.findUsernameReportRowsSql(jdbcTemplate);
    }

    public List getAdminUsernames() {
        String sql = """
                SELECT username
                FROM user_name
                WHERE user_type = 1
                  AND COALESCE(is_active, 1) = 1
                  AND COALESCE(is_deleted, 0) = 0
                ORDER BY username ASC
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("username", rs.getString("username"));
            return map;
        });
    }

    public List getScreenAccessList() {
        String sql = """
                SELECT
                    sa.id AS id,
                    sa.user_type AS userType,
                    COALESCE(ut.user_type, CAST(sa.user_type AS CHAR)) AS roleName,
                    sa.screen_key AS screenKey,
                    sa.screen_name AS screenName,
                    sa.screen_uri AS screenUri,
                    sa.api_prefix AS apiPrefix,
                    sa.is_allowed AS isAllowed,
                    sa.created_datetime AS createdDatetime
                FROM screen_access sa
                LEFT JOIN usertype ut ON ut.id = sa.user_type
                ORDER BY sa.user_type ASC, sa.id ASC
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getObject("id"));
            m.put("userType", rs.getObject("userType"));
            m.put("roleName", rs.getString("roleName"));
            m.put("screenKey", rs.getString("screenKey"));
            m.put("screenName", rs.getString("screenName"));
            m.put("screenUri", rs.getString("screenUri"));
            m.put("apiPrefix", rs.getString("apiPrefix"));
            m.put("isAllowed", rs.getObject("isAllowed"));
            m.put("createdDatetime", rs.getObject("createdDatetime"));
            return m;
        });
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse saveScreenAccess(Map body) {
        Map safe = body != null ? body : Map.of();
        Object rawUt = safe.get("userType") != null ? safe.get("userType") : safe.get("user_type");
        String screenKey = toStringOrNull(safe.get("screenKey") != null ? safe.get("screenKey") : safe.get("screen_key"));
        String screenName = toStringOrNull(safe.get("screenName") != null ? safe.get("screenName") : safe.get("screen_name"));
        String screenUri = toStringOrNull(safe.get("screenUri") != null ? safe.get("screenUri") : safe.get("screen_uri"));
        String apiPrefix = toStringOrNull(safe.get("apiPrefix") != null ? safe.get("apiPrefix") : safe.get("api_prefix"));

        if (rawUt == null || screenKey == null || screenName == null || screenUri == null) {
            return new ServiceResponse(400, "User Type, Screen Key, Screen Name, and Screen URI are required.");
        }

        long userTypeId;
        try {
            userTypeId = Long.parseLong(rawUt.toString().trim());
        } catch (NumberFormatException ex) {
            return new ServiceResponse(400, "Invalid User Type ID.");
        }

        List<Long> validType = jdbcTemplate.queryForList(
                "SELECT id FROM usertype WHERE id = ? LIMIT 1",
                Long.class,
                userTypeId
        );
        if (validType.isEmpty()) {
            return new ServiceResponse(400, "User type does not exist: " + userTypeId);
        }

        int isAllowed = 1;
        Object rawAllowed = safe.get("isAllowed") != null ? safe.get("isAllowed") : safe.get("is_allowed");
        if (rawAllowed != null) {
            String s = rawAllowed.toString().trim().toLowerCase();
            isAllowed = ("0".equals(s) || "false".equals(s)) ? 0 : 1;
        }

        String upsertSql = """
                INSERT INTO screen_access (user_type, screen_key, screen_name, screen_uri, api_prefix, is_allowed)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    screen_name = VALUES(screen_name),
                    screen_uri = VALUES(screen_uri),
                    api_prefix = VALUES(api_prefix),
                    is_allowed = VALUES(is_allowed)
                """;

        jdbcTemplate.update(upsertSql, userTypeId, screenKey, screenName, screenUri, apiPrefix, isAllowed);

        return new ServiceResponse(200, Map.of(
                "saved", true,
                "userType", userTypeId,
                "screenKey", screenKey,
                "isAllowed", isAllowed
        ));
    }

    public ServiceResponse deleteScreenAccess(Long id) {
        int deleted = jdbcTemplate.update("DELETE FROM screen_access WHERE id = ?", id);
        if (deleted == 0) {
            return new ServiceResponse(404, "Screen access rule not found: " + id);
        }
        return new ServiceResponse(200, Map.of("deleted", true, "id", id));
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse create(Map body, Integer actor) {
        Map safe = body != null ? body : Map.of();
        String username = toStringOrNull(safe.get("username"));
        String emailId = toStringOrNull(safe.get("emailId") != null ? safe.get("emailId") : safe.get("email_id"));
        String rawPassword = safe.get("password") != null ? safe.get("password").toString()
                : (safe.get("passwordHash") != null ? safe.get("passwordHash").toString() : "");

        if (username == null || emailId == null || rawPassword.isBlank()) {
            return new ServiceResponse(400, "Username, Email ID, and Password are required.");
        }

        Object rawTypeId = safe.get("user_type") != null ? safe.get("user_type") : safe.get("userTypeId");
        long userTypeId = 1L;
        if (rawTypeId != null && !rawTypeId.toString().trim().isEmpty()) {
            try {
                userTypeId = Long.parseLong(rawTypeId.toString().trim());
            } catch (NumberFormatException ex) {
                return new ServiceResponse(400, "Invalid user type id.");
            }
            List<Long> validType = jdbcTemplate.queryForList(
                    "SELECT id FROM usertype WHERE id = ? AND status = 1 LIMIT 1",
                    Long.class,
                    userTypeId
            );
            if (validType.isEmpty()) {
                return new ServiceResponse(400, "User type ID not found in usertype table: " + userTypeId);
            }
        }

        Long locationId = parseLongOrNull(safe.get("locationId") != null ? safe.get("locationId") : safe.get("location_id"));
        if (locationId == null || locationId <= 0) {
            return new ServiceResponse(400, "Location is required.");
        }

        int isActive = 1;
        if (safe.get("isActive") != null) {
            try {
                isActive = Integer.parseInt(safe.get("isActive").toString().trim()) == 0 ? 0 : 1;
            } catch (Exception ignored) {
            }
        }

        String passwordHash = sha256(rawPassword);
        String actorName = resolveActorName(actor);
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        try {
            String insertSql = """
                    INSERT INTO user_name (
                        username, email_id, password_hash, location_id,
                        created_by, created_datetime, is_active, is_deleted, user_type
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """;
            jdbcTemplate.update(
                    insertSql,
                    username,
                    emailId,
                    passwordHash,
                    locationId,
                    actorName,
                    now,
                    isActive,
                    0,
                    userTypeId
            );

            Long idObj = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("userid", idObj);
            response.put("username", username);
            response.put("emailId", emailId);
            response.put("userTypeId", userTypeId);
            response.put("locationId", locationId);
            response.put("isActive", isActive);
            response.put("createdBy", actorName);
            return new ServiceResponse(200, response);
        } catch (Exception ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Could not save user";
            if (msg.toLowerCase().contains("duplicate") || msg.toLowerCase().contains("unique")) {
                return new ServiceResponse(400, "Username or Email ID already exists.");
            }
            return new ServiceResponse(500, "Database error: " + msg);
        }
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse update(Long id, Map body, Integer actor) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid user ID.");
        }
        Map safe = body != null ? body : Map.of();
        String actorName = resolveActorName(actor);
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        String username = toStringOrNull(safe.get("username"));
        String emailId = toStringOrNull(safe.get("emailId") != null ? safe.get("emailId") : safe.get("email_id"));
        String rawPassword = safe.get("password") != null ? safe.get("password").toString() : "";
        Object rawTypeId = safe.get("user_type") != null ? safe.get("user_type") : safe.get("userTypeId");
        Long locationId = safe.containsKey("locationId") || safe.containsKey("location_id")
                ? parseLongOrNull(safe.get("locationId") != null ? safe.get("locationId") : safe.get("location_id"))
                : null;

        Long userTypeId = null;
        if (rawTypeId != null && !rawTypeId.toString().trim().isEmpty()) {
            try {
                userTypeId = Long.parseLong(rawTypeId.toString().trim());
                List<Long> validType = jdbcTemplate.queryForList(
                        "SELECT id FROM usertype WHERE id = ? AND status = 1 LIMIT 1",
                        Long.class,
                        userTypeId
                );
                if (validType.isEmpty()) {
                    return new ServiceResponse(400, "User type ID not found in usertype table: " + userTypeId);
                }
            } catch (NumberFormatException ex) {
                return new ServiceResponse(400, "Invalid user type id.");
            }
        }

        StringBuilder sql = new StringBuilder("UPDATE user_name SET updated_by = ?, updated_datetime = ?");
        List<Object> params = new ArrayList<>();
        params.add(actorName);
        params.add(now);

        if (username != null) {
            sql.append(", username = ?");
            params.add(username);
        }
        if (emailId != null) {
            sql.append(", email_id = ?");
            params.add(emailId);
        }
        if (!rawPassword.isBlank()) {
            sql.append(", password_hash = ?");
            params.add(sha256(rawPassword));
        }
        if (userTypeId != null) {
            sql.append(", user_type = ?");
            params.add(userTypeId);
        }
        if (safe.containsKey("locationId") || safe.containsKey("location_id")) {
            sql.append(", location_id = ?");
            params.add(locationId);
        }
        if (safe.get("isActive") != null) {
            int act = 1;
            try {
                act = Integer.parseInt(safe.get("isActive").toString().trim()) == 0 ? 0 : 1;
            } catch (Exception ignored) {
            }
            sql.append(", is_active = ?");
            params.add(act);
        }

        sql.append(" WHERE userid = ?");
        params.add(id);

        int updated = jdbcTemplate.update(sql.toString(), params.toArray());
        if (updated == 0) {
            return new ServiceResponse(404, "User not found: " + id);
        }
        return new ServiceResponse(200, Map.of("userid", id, "status", "updated"));
    }

    public ServiceResponse delete(Long id, Integer actor) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid user ID.");
        }
        String actorName = resolveActorName(actor);
        int updated = jdbcTemplate.update(
                "UPDATE user_name SET is_deleted = 1, is_active = 0, updated_by = ?, updated_datetime = ? WHERE userid = ?",
                actorName,
                Timestamp.valueOf(LocalDateTime.now()),
                id
        );
        if (updated == 0) {
            return new ServiceResponse(404, "User not found: " + id);
        }
        return new ServiceResponse(200, "Deleted");
    }

    public List getUserTypes() {
        List result = new ArrayList<>();
        try {
            String sql = """
                    SELECT id, user_type, COALESCE(status, 1) AS st
                    FROM usertype
                    WHERE COALESCE(status, 1) = 1
                    ORDER BY id ASC
                    """;
            jdbcTemplate.query(sql, (rs) -> {
                Object idObj = rs.getObject("id");
                if (idObj == null) return;
                Object stObj = rs.getObject("st");
                int st = 1;
                if (stObj != null) {
                    if (stObj instanceof Boolean b) st = b ? 1 : 0;
                    else if (stObj instanceof Number n) st = n.intValue();
                    else st = ("1".equals(stObj.toString().trim()) || "true".equalsIgnoreCase(stObj.toString().trim())) ? 1 : 0;
                }
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("id", ((Number) idObj).longValue());
                map.put("userType", rs.getString("user_type") != null ? rs.getString("user_type").trim() : "");
                map.put("status", st);
                result.add(map);
            });
        } catch (Exception ex) {
            ex.printStackTrace();
        }
        return result;
    }

    private String resolveActorName(Integer actorId) {
        if (actorId == null) return null;
        try {
            List<String> names = jdbcTemplate.queryForList(
                    "SELECT username FROM user_name WHERE userid = ? LIMIT 1",
                    String.class,
                    actorId
            );
            if (!names.isEmpty() && names.get(0) != null && !names.get(0).isBlank()) {
                return names.get(0).trim();
            }
        } catch (Exception ignored) {
        }
        return String.valueOf(actorId);
    }

    private Long parseLongOrNull(Object val) {
        if (val == null) return null;
        try {
            String s = val.toString().trim();
            return s.isEmpty() ? null : Long.valueOf(s);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return input;
        }
    }

    private String toStringOrNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }
}