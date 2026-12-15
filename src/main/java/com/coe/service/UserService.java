package com.coe.service;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    @PersistenceContext
    private EntityManager entityManager;

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getAll() {
        String sql = "SELECT u.userid, u.username, u.email_id, u.user_type, ut.user_type AS user_type_name, " +
                "u.is_active, u.created_by, u.created_datetime " +
                "FROM user_name u " +
                "LEFT JOIN usertype ut ON ut.id = u.user_type " +
                "WHERE COALESCE(u.is_deleted, 0) = 0 ORDER BY u.userid DESC";
        List<Object[]> rows = entityManager.createNativeQuery(sql).getResultList();
        List result = new ArrayList<>();
        for (Object[] r : rows) {
            Map rowMap = new LinkedHashMap();
            rowMap.put("userid", r[0]);
            rowMap.put("username", r[1]);
            rowMap.put("emailId", r[2]);
            rowMap.put("userTypeId", r[3]);
            rowMap.put("userType", r[4]);
            rowMap.put("isActive", r[5]);
            rowMap.put("createdBy", r[6]);
            rowMap.put("createdDatetime", r[7]);
            result.add(rowMap);
        }
        return result;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getScreenAccessList() {
        String sql = "SELECT sa.id, sa.user_type, COALESCE(ut.user_type, CAST(sa.user_type AS CHAR)) AS role_name, " +
                "sa.screen_key, sa.screen_name, sa.screen_uri, sa.api_prefix, sa.is_allowed, sa.created_datetime " +
                "FROM screen_access sa " +
                "LEFT JOIN usertype ut ON ut.id = sa.user_type " +
                "ORDER BY sa.user_type ASC, sa.id ASC";
        List<Object[]> rows = entityManager.createNativeQuery(sql).getResultList();
        List result = new ArrayList();
        for (Object[] r : rows) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r[0]);
            m.put("userType", r[1]);
            m.put("roleName", r[2]);
            m.put("screenKey", r[3]);
            m.put("screenName", r[4]);
            m.put("screenUri", r[5]);
            m.put("apiPrefix", r[6]);
            m.put("isAllowed", r[7]);
            m.put("createdDatetime", r[8]);
            result.add(m);
        }
        return result;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse saveScreenAccess(Map body) {
        Object rawUt = body.get("userType") != null ? body.get("userType") : body.get("user_type");
        String screenKey = toStringOrNull(body.get("screenKey") != null ? body.get("screenKey") : body.get("screen_key"));
        String screenName = toStringOrNull(body.get("screenName") != null ? body.get("screenName") : body.get("screen_name"));
        String screenUri = toStringOrNull(body.get("screenUri") != null ? body.get("screenUri") : body.get("screen_uri"));
        String apiPrefix = toStringOrNull(body.get("apiPrefix") != null ? body.get("apiPrefix") : body.get("api_prefix"));

        if (rawUt == null || screenKey == null || screenName == null || screenUri == null) {
            return new ServiceResponse(400, "User Type, Screen Key, Screen Name, and Screen URI are required.");
        }

        long userTypeId;
        try {
            userTypeId = Long.parseLong(rawUt.toString().trim());
        } catch (NumberFormatException ex) {
            return new ServiceResponse(400, "Invalid User Type ID.");
        }

        List<?> validType = entityManager.createNativeQuery(
                        "SELECT id FROM usertype WHERE id = :id LIMIT 1")
                .setParameter("id", userTypeId)
                .getResultList();
        if (validType.isEmpty()) {
            return new ServiceResponse(400, "User type does not exist: " + userTypeId);
        }

        int isAllowed = 1;
        Object rawAllowed = body.get("isAllowed") != null ? body.get("isAllowed") : body.get("is_allowed");
        if (rawAllowed != null) {
            String s = rawAllowed.toString().trim().toLowerCase();
            isAllowed = ("0".equals(s) || "false".equals(s)) ? 0 : 1;
        }

        String upsertSql = "INSERT INTO screen_access (user_type, screen_key, screen_name, screen_uri, api_prefix, is_allowed) " +
                "VALUES (:ut, :sKey, :sName, :sUri, :apiPre, :allowed) " +
                "ON DUPLICATE KEY UPDATE " +
                "screen_name = VALUES(screen_name), " +
                "screen_uri = VALUES(screen_uri), " +
                "api_prefix = VALUES(api_prefix), " +
                "is_allowed = VALUES(is_allowed)";

        entityManager.createNativeQuery(upsertSql)
                .setParameter("ut", userTypeId)
                .setParameter("sKey", screenKey)
                .setParameter("sName", screenName)
                .setParameter("sUri", screenUri)
                .setParameter("apiPre", apiPrefix)
                .setParameter("allowed", isAllowed)
                .executeUpdate();

        return new ServiceResponse(200, Map.of(
                "saved", true,
                "userType", userTypeId,
                "screenKey", screenKey,
                "isAllowed", isAllowed
        ));
    }

    @Transactional
    public ServiceResponse deleteScreenAccess(Long id) {
        int deleted = entityManager.createNativeQuery("DELETE FROM screen_access WHERE id = :id")
                .setParameter("id", id)
                .executeUpdate();
        if (deleted == 0) {
            return new ServiceResponse(404, "Screen access rule not found: " + id);
        }
        return new ServiceResponse(200, Map.of("deleted", true, "id", id));
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse create(Map body, String actor) {
        String safeActor = (actor == null || actor.isBlank()) ? "SYSTEM" : actor;
        String username = toStringOrNull(body.get("username"));
        String emailId = toStringOrNull(body.get("emailId") != null ? body.get("emailId") : body.get("email_id"));
        String rawPassword = body.get("password") != null ? body.get("password").toString()
                : (body.get("passwordHash") != null ? body.get("passwordHash").toString() : "");

        if (username == null || emailId == null || rawPassword.isBlank()) {
            return new ServiceResponse(400, "Username, Email ID, and Password are required.");
        }

        Object rawTypeId = body.get("user_type") != null ? body.get("user_type") : body.get("userTypeId");
        if (rawTypeId == null || rawTypeId.toString().trim().isEmpty()) {
            return new ServiceResponse(400, "User type is required.");
        }

        long userTypeId;
        try {
            userTypeId = Long.parseLong(rawTypeId.toString().trim());
        } catch (NumberFormatException ex) {
            return new ServiceResponse(400, "Invalid user type id.");
        }

        List<?> validType = entityManager.createNativeQuery(
                        "SELECT id FROM usertype WHERE id = :id AND status = 1 LIMIT 1")
                .setParameter("id", userTypeId)
                .getResultList();
        if (validType.isEmpty()) {
            return new ServiceResponse(400, "User type ID not found in usertype table: " + userTypeId);
        }

        int isActive = 1;
        if (body.get("isActive") != null) {
            try {
                isActive = Integer.parseInt(body.get("isActive").toString().trim()) == 0 ? 0 : 1;
            } catch (Exception ignored) {
            }
        }

        String passwordHash = sha256(rawPassword);
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        try {
            Query insertQuery = entityManager.createNativeQuery(
                    "INSERT INTO user_name (username, email_id, password_hash, created_by, created_datetime, is_active, is_deleted, user_type) " +
                            "VALUES (:username, :emailId, :passwordHash, :createdBy, :createdDatetime, :isActive, 0, :userType)");
            insertQuery.setParameter("username", username);
            insertQuery.setParameter("emailId", emailId);
            insertQuery.setParameter("passwordHash", passwordHash);
            insertQuery.setParameter("createdBy", safeActor);
            insertQuery.setParameter("createdDatetime", now);
            insertQuery.setParameter("isActive", isActive);
            insertQuery.setParameter("userType", userTypeId);
            insertQuery.executeUpdate();

            Object idObj = entityManager.createNativeQuery("SELECT LAST_INSERT_ID()").getSingleResult();
            Map response = new LinkedHashMap();
            response.put("userid", idObj);
            response.put("username", username);
            response.put("emailId", emailId);
            response.put("userTypeId", userTypeId);
            response.put("isActive", isActive);
            response.put("createdBy", safeActor);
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
    @Transactional
    public ServiceResponse update(Long id, Map body, String actor) {
        String safeActor = (actor == null || actor.isBlank()) ? "SYSTEM" : actor;
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        String username = toStringOrNull(body.get("username"));
        String emailId = toStringOrNull(body.get("emailId") != null ? body.get("emailId") : body.get("email_id"));
        String rawPassword = body.get("password") != null ? body.get("password").toString() : "";
        Object rawTypeId = body.get("user_type") != null ? body.get("user_type") : body.get("userTypeId");

        Long userTypeId = null;
        if (rawTypeId != null && !rawTypeId.toString().trim().isEmpty()) {
            try {
                userTypeId = Long.parseLong(rawTypeId.toString().trim());
                List<?> validType = entityManager.createNativeQuery(
                                "SELECT id FROM usertype WHERE id = :id AND status = 1 LIMIT 1")
                        .setParameter("id", userTypeId)
                        .getResultList();
                if (validType.isEmpty()) {
                    return new ServiceResponse(400, "User type ID not found in usertype table: " + userTypeId);
                }
            } catch (NumberFormatException ex) {
                return new ServiceResponse(400, "Invalid user type id.");
            }
        }

        StringBuilder sql = new StringBuilder("UPDATE user_name SET updated_by = :updatedBy, updated_datetime = :updatedDatetime");
        if (username != null) sql.append(", username = :username");
        if (emailId != null) sql.append(", email_id = :emailId");
        if (!rawPassword.isBlank()) sql.append(", password_hash = :passwordHash");
        if (userTypeId != null) sql.append(", user_type = :userType");
        if (body.get("isActive") != null) sql.append(", is_active = :isActive");
        sql.append(" WHERE userid = :id");

        Query q = entityManager.createNativeQuery(sql.toString());
        q.setParameter("updatedBy", safeActor);
        q.setParameter("updatedDatetime", now);
        q.setParameter("id", id);
        if (username != null) q.setParameter("username", username);
        if (emailId != null) q.setParameter("emailId", emailId);
        if (!rawPassword.isBlank()) q.setParameter("passwordHash", sha256(rawPassword));
        if (userTypeId != null) q.setParameter("userType", userTypeId);
        if (body.get("isActive") != null) {
            int act = 1;
            try {
                act = Integer.parseInt(body.get("isActive").toString().trim()) == 0 ? 0 : 1;
            } catch (Exception ignored) {
            }
            q.setParameter("isActive", act);
        }

        int updated = q.executeUpdate();
        if (updated == 0) {
            return new ServiceResponse(404, "User not found: " + id);
        }
        return new ServiceResponse(200, Map.of("userid", id, "status", "updated"));
    }

    @Transactional
    public ServiceResponse delete(Long id, String actor) {
        String safeActor = (actor == null || actor.isBlank()) ? "SYSTEM" : actor;
        Query q = entityManager.createNativeQuery(
                "UPDATE user_name SET is_deleted = 1, is_active = 0, updated_by = :updatedBy, updated_datetime = :updatedDatetime WHERE userid = :id");
        q.setParameter("updatedBy", safeActor);
        q.setParameter("updatedDatetime", Timestamp.valueOf(LocalDateTime.now()));
        q.setParameter("id", id);
        int updated = q.executeUpdate();
        if (updated == 0) {
            return new ServiceResponse(404, "User not found: " + id);
        }
        return new ServiceResponse(200, "Deleted");
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getUserTypes() {
        List result = new ArrayList<>();
        try {
            List<Object[]> rows = entityManager.createNativeQuery(
                            "SELECT id, user_type, COALESCE(status, 1) FROM usertype WHERE COALESCE(status, 1) = 1 ORDER BY id ASC")
                    .getResultList();
            for (Object[] r : rows) {
                if (r == null || r[0] == null) continue;
                int st = 1;
                if (r.length > 2 && r[2] != null) {
                    if (r[2] instanceof Boolean b) st = b ? 1 : 0;
                    else if (r[2] instanceof Number n) st = n.intValue();
                    else
                        st = "1".equals(r[2].toString().trim()) || "true".equalsIgnoreCase(r[2].toString().trim()) ? 1 : 0;
                }
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("id", ((Number) r[0]).longValue());
                map.put("userType", r[1] != null ? String.valueOf(r[1]).trim() : "");
                map.put("status", st);
                result.add(map);
            }
        } catch (Exception ex) {
            ex.printStackTrace();
        }
        return result;
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) sb.append(String.format("%02x", b));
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