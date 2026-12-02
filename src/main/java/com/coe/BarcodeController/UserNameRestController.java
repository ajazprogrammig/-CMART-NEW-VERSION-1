package com.coe.BarcodeController;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserNameRestController {

    @PersistenceContext
    private EntityManager entityManager;

    @SuppressWarnings({"rawtypes", "unchecked"})
    @GetMapping
    public List getAll() {
        String sql = "SELECT userid, username, email_id, is_active, created_by, created_datetime " +
                "FROM user_name WHERE COALESCE(is_deleted, 0) = 0 ORDER BY userid DESC";
        List<Object[]> rows = entityManager.createNativeQuery(sql).getResultList();

        List result = new ArrayList<>();
        for (Object[] r : rows) {
            Map rowMap = new LinkedHashMap();
            rowMap.put("userid", r[0]);
            rowMap.put("username", r[1]);
            rowMap.put("emailId", r[2]);
            rowMap.put("isActive", r[3]);
            rowMap.put("createdBy", r[4]);
            rowMap.put("createdDatetime", r[5]);
            result.add(rowMap);
        }
        return result;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @PostMapping
    @Transactional
    public ResponseEntity<?> create(@RequestBody Map body, HttpSession session) {
        String username = toStringOrNull(body.get("username"));
        String emailId = toStringOrNull(body.get("emailId") != null ? body.get("emailId") : body.get("email_id"));
        String rawPassword = body.get("password") != null ? body.get("password").toString()
                : (body.get("passwordHash") != null ? body.get("passwordHash").toString() : "");

        if (username == null || emailId == null || rawPassword.isBlank()) {
            return ResponseEntity.badRequest().body("Username, Email ID, and Password are required.");
        }

        int isActive = 1;
        if (body.get("isActive") != null) {
            try {
                isActive = Integer.parseInt(body.get("isActive").toString().trim()) == 0 ? 0 : 1;
            } catch (Exception ignored) {
            }
        }

        String actor = resolveActor(session);
        String passwordHash = sha256(rawPassword);
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        try {
            Query insertQuery = entityManager.createNativeQuery(
                    "INSERT INTO user_name (username, email_id, password_hash, created_by, created_datetime, is_active, is_deleted) " +
                            "VALUES (:username, :emailId, :passwordHash, :createdBy, :createdDatetime, :isActive, 0)");
            insertQuery.setParameter("username", username);
            insertQuery.setParameter("emailId", emailId);
            insertQuery.setParameter("passwordHash", passwordHash);
            insertQuery.setParameter("createdBy", actor);
            insertQuery.setParameter("createdDatetime", now);
            insertQuery.setParameter("isActive", isActive);
            insertQuery.executeUpdate();

            Object idObj = entityManager.createNativeQuery("SELECT LAST_INSERT_ID()").getSingleResult();
            Map response = new LinkedHashMap();
            response.put("userid", idObj);
            response.put("username", username);
            response.put("emailId", emailId);
            response.put("isActive", isActive);
            response.put("createdBy", actor);
            return ResponseEntity.ok(response);
        } catch (Exception ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Could not save user";
            if (msg.toLowerCase().contains("duplicate") || msg.toLowerCase().contains("unique")) {
                return ResponseEntity.badRequest().body("Username or Email ID already exists.");
            }
            return ResponseEntity.internalServerError().body("Database error: " + msg);
        }
    }

    @SuppressWarnings("rawtypes")
    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody Map body, HttpSession session) {
        String actor = resolveActor(session);
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        String username = toStringOrNull(body.get("username"));
        String emailId = toStringOrNull(body.get("emailId") != null ? body.get("emailId") : body.get("email_id"));
        String rawPassword = body.get("password") != null ? body.get("password").toString() : "";

        StringBuilder sql = new StringBuilder("UPDATE user_name SET updated_by = :updatedBy, updated_datetime = :updatedDatetime");
        if (username != null) sql.append(", username = :username");
        if (emailId != null) sql.append(", email_id = :emailId");
        if (!rawPassword.isBlank()) sql.append(", password_hash = :passwordHash");
        if (body.get("isActive") != null) sql.append(", is_active = :isActive");
        sql.append(" WHERE userid = :id");

        Query q = entityManager.createNativeQuery(sql.toString());
        q.setParameter("updatedBy", actor);
        q.setParameter("updatedDatetime", now);
        q.setParameter("id", id);

        if (username != null) q.setParameter("username", username);
        if (emailId != null) q.setParameter("emailId", emailId);
        if (!rawPassword.isBlank()) q.setParameter("passwordHash", sha256(rawPassword));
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
            return ResponseEntity.status(404).body("User not found: " + id);
        }
        return ResponseEntity.ok(Map.of("userid", id, "status", "updated"));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> delete(@PathVariable Long id, HttpSession session) {
        Query q = entityManager.createNativeQuery(
                "UPDATE user_name SET is_deleted = 1, is_active = 0, updated_by = :updatedBy, updated_datetime = :updatedDatetime WHERE userid = :id");
        q.setParameter("updatedBy", resolveActor(session));
        q.setParameter("updatedDatetime", Timestamp.valueOf(LocalDateTime.now()));
        q.setParameter("id", id);
        int updated = q.executeUpdate();

        if (updated == 0) {
            return ResponseEntity.status(404).body("User not found: " + id);
        }
        return ResponseEntity.ok("Deleted");
    }

    private String resolveActor(HttpSession session) {
        if (session == null) return "SYSTEM";
        for (String name : Collections.list(session.getAttributeNames())) {
            Object val = session.getAttribute(name);
            if (val != null && !val.toString().isBlank()) return val.toString();
        }
        return "SYSTEM";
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