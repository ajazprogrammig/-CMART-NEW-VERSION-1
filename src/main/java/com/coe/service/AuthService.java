package com.coe.service;

import com.coe.dto.LoginRequest;
import com.coe.entity.Username;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AuthService {

    private final JdbcTemplate jdbcTemplate;
    private final JsonMapper jsonMapper;

    public AuthService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
        this.jsonMapper = JsonMapper.builder()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build();
    }

    public AuthOutcome authenticate(String rawJson) throws Exception {
        LoginRequest req = jsonMapper.readValue(rawJson, LoginRequest.class);
        Map<String, Object> body = new LinkedHashMap<>();

        if (req.getEmailId() == null || req.getEmailId().isBlank()
                || req.getPassword() == null || req.getPassword().isBlank()) {
            body.put("success", false);
            body.put("message", "Email ID and password are required");
            return new AuthOutcome(400, body, null);
        }

        String loginId = req.getEmailId().trim();
        String rawPwd = req.getPassword().trim();
        String hashedPwd = rawPwd.matches("^[0-9a-fA-F]{64}$") ? rawPwd.toLowerCase() : sha256(rawPwd);

        List<Username> users = jdbcTemplate.query("""
                SELECT userid, username, email_id, password_hash, created_by, created_at,
                       updated_by, updated_at, is_active, is_deleted, user_type, location_id
                FROM user_name
                WHERE (email_id = ? OR username = ?)
                  AND is_active = 1
                  AND is_deleted = 0
                LIMIT 1
                """, (rs, rowNum) -> {
            Username u = new Username();
            u.setUserid(rs.getLong("userid"));
            u.setUsername(rs.getString("username"));
            u.setEmailId(rs.getString("email_id"));
            u.setPasswordHash(rs.getString("password_hash"));
            int cBy = rs.getInt("created_by");
            u.setCreatedBy(rs.wasNull() ? null : cBy);
            Timestamp created = rs.getTimestamp("created_at");
            if (created != null) u.setCreatedAt(created.toLocalDateTime());
            int uBy = rs.getInt("updated_by");
            u.setUpdatedBy(rs.wasNull() ? null : uBy);
            Timestamp updated = rs.getTimestamp("updated_at");
            if (updated != null) u.setUpdatedAt(updated.toLocalDateTime());
            u.setIsActive(rs.getInt("is_active"));
            u.setIsDeleted(rs.getInt("is_deleted"));
            u.setUserType(rs.getLong("user_type"));
            u.setLocationId(rs.getLong("location_id"));
            return u;
        }, loginId, loginId);

        if (users.isEmpty()) {
            body.put("success", false);
            body.put("message", "Invalid email ID or password");
            return new AuthOutcome(401, body, null);
        }

        Username user = users.get(0);
        String dbHash = user.getPasswordHash() == null ? "" : user.getPasswordHash().trim();
        boolean matches = dbHash.equalsIgnoreCase(hashedPwd) || dbHash.equals(rawPwd);
        if (!matches) {
            body.put("success", false);
            body.put("message", "Invalid email ID or password");
            return new AuthOutcome(401, body, null);
        }

        body.put("success", true);
        body.put("message", "Login successful");
        body.put("userid", user.getUserid());
        body.put("emailId", user.getEmailId());
        body.put("redirectUrl", "/welcome");
        return new AuthOutcome(200, body, user);
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception ex) {
            return input;
        }
    }

    public record AuthOutcome(int statusCode, Map<String, Object> body, Username authenticatedUser) {}
}
