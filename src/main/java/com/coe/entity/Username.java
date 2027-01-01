package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import static com.coe.util.Common.*;


public class Username {

    private Long userid;
    private String username;
    private String emailId;
    private Long userType;
    private Long locationId;
    private Integer isActive;
    private Integer isDeleted;
    private Integer createdBy;
    private LocalDateTime createdAt;
    private Integer updatedBy;
    private LocalDateTime updatedAt;
    private String passwordHash;

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }


    public Long getUserid() { return userid; }
    public void setUserid(Long userid) { this.userid = userid; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getEmailId() { return emailId; }
    public void setEmailId(String emailId) { this.emailId = emailId; }

    public Long getUserType() { return userType; }
    public void setUserType(Long userType) { this.userType = userType; }

    public Long getLocationId() { return locationId; }
    public void setLocationId(Long locationId) { this.locationId = locationId; }

    public Integer getIsActive() { return isActive; }
    public void setIsActive(Integer isActive) { this.isActive = isActive; }

    public Integer getIsDeleted() { return isDeleted; }
    public void setIsDeleted(Integer isDeleted) { this.isDeleted = isDeleted; }

    public Integer getCreatedBy() { return createdBy; }
    public void setCreatedBy(Integer createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public Integer getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Integer updatedBy) { this.updatedBy = updatedBy; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public static Username mapRow(ResultSet rs) throws SQLException {
        Username u = new Username();
        u.setUserid(rs.getLong("userid"));
        u.setUsername(rs.getString("username"));
        u.setEmailId(rs.getString("email_id"));
        u.setUserType(rs.getLong("user_type"));
        u.setLocationId(rs.getLong("location_id"));
        u.setIsActive(rs.getInt("is_active"));
        u.setIsDeleted(rs.getInt("is_deleted"));
        u.setCreatedBy(rs.getInt("created_by"));
        Timestamp cAt = rs.getTimestamp("created_at");
        if (cAt != null) u.setCreatedAt(cAt.toLocalDateTime());
        int uBy = rs.getInt("updated_by");
        u.setUpdatedBy(rs.wasNull() ? null : uBy);
        Timestamp uAt = rs.getTimestamp("updated_at");
        if (uAt != null) u.setUpdatedAt(uAt.toLocalDateTime());
        return u;
    }

    public static String sha256(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.trim().getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return raw;
        }
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map<String, Object> findAllUsersJdbc(JdbcTemplate jdbcTemplate,
                                                       String userTypeParam,
                                                       String usernameFilter,
                                                       String emailFilter,
                                                       String status,
                                                       String fromDate,
                                                       String toDate) {
        final int MAX_ROWS = GetMaxRow();
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        StringBuilder whereSql = new StringBuilder(" WHERE COALESCE(u.is_deleted, 0) = 0");
        List<Object> params = new ArrayList<>();
        boolean hasFilter = false;

        if (userTypeParam != null && !userTypeParam.isBlank()) {
            try {
                long ut = Long.parseLong(userTypeParam.trim());
                whereSql.append(" AND u.user_type = ?");
                params.add(ut);
                hasFilter = true;
            } catch (NumberFormatException ignored) {
            }
        }
        if (usernameFilter != null && !usernameFilter.isBlank()) {
            whereSql.append(" AND LOWER(u.username) LIKE LOWER(?)");
            params.add("%" + usernameFilter.trim() + "%");
            hasFilter = true;
        }
        if (emailFilter != null && !emailFilter.isBlank()) {
            whereSql.append(" AND LOWER(u.email_id) LIKE LOWER(?)");
            params.add("%" + emailFilter.trim() + "%");
            hasFilter = true;
        }
        if ("active".equalsIgnoreCase(status)) {
            whereSql.append(" AND u.is_active = 1");
            hasFilter = true;
        } else if ("inactive".equalsIgnoreCase(status)) {
            whereSql.append(" AND u.is_active = 0");
            hasFilter = true;
        }
        if (fromDate != null && !fromDate.isBlank()) {
            whereSql.append(" AND DATE(u.created_at) >= ?");
            params.add(fromDate.trim());
            hasFilter = true;
        }
        if (toDate != null && !toDate.isBlank()) {
            whereSql.append(" AND DATE(u.created_at) <= ?");
            params.add(toDate.trim());
            hasFilter = true;
        }

        long totalCount = -1L;
        boolean truncated = false;
        List<Object> queryParams = new ArrayList<>(params);

        StringBuilder sql = new StringBuilder("""
                SELECT u.userid,
                       u.username,
                       u.email_id,
                       u.user_type,
                       ut.user_type AS user_type_name,
                       u.location_id,
                       TRIM(CONCAT_WS(', ',
                           NULLIF(l.local_area, ''),
                           NULLIF(l.city, ''),
                           NULLIF(l.district, ''),
                           NULLIF(l.state, ''),
                           NULLIF(l.pincode, '')
                       )) AS location_label,
                       u.is_active,
                       u.is_deleted,
                       u.created_by,
                       u.created_at,
                       u.updated_by,
                       u.updated_at,
                       COALESCE(uc.username, CAST(u.created_by AS CHAR)) AS created_by_name,
                       COALESCE(uu.username, CAST(u.updated_by AS CHAR)) AS updated_by_name
                FROM user_name u
                LEFT JOIN usertype ut ON ut.id = u.user_type
                LEFT JOIN location l ON l.location_id = u.location_id
                LEFT JOIN user_name uc ON uc.userid = u.created_by
                LEFT JOIN user_name uu ON uu.userid = u.updated_by
                """);
        sql.append(whereSql);
        sql.append(" ORDER BY u.userid DESC");

        if (!hasFilter) {
            sql.append(" LIMIT ?");
            queryParams.add(MAX_ROWS);
        } else {
            String countSql = "SELECT COUNT(*) FROM user_name u" + whereSql;
            Long totalCountObj = jdbcTemplate.queryForObject(countSql, Long.class, params.toArray());
            totalCount = totalCountObj != null ? totalCountObj : 0L;
            if (totalCount > MAX_ROWS) {
                truncated = true;
                sql.append(" LIMIT ?");
                queryParams.add(MAX_ROWS);
            }
        }

        List rows = new ArrayList();
        jdbcTemplate.query(sql.toString(), rs -> {
            Map m = new LinkedHashMap();
            long uid = rs.getLong("userid");
            int active = rs.getInt("is_active");
            long utId = rs.getLong("user_type");
            long locId = rs.getLong("location_id");
            String locLabel = rs.getString("location_label");
            if (locLabel == null || locLabel.isBlank()) {
                locLabel = "Location #" + locId;
            }
            m.put("userid", uid);
            m.put("userId", uid);
            m.put("username", rs.getString("username"));
            m.put("emailId", rs.getString("email_id"));
            m.put("email_id", rs.getString("email_id"));
            m.put("userType", utId);
            m.put("userTypeId", utId);
            m.put("userTypeName", rs.getString("user_type_name"));
            m.put("locationId", locId);
            m.put("location_id", locId);
            m.put("locationLabel", locLabel);
            m.put("isActive", active);
            m.put("is_active", active);
            m.put("status", active == 1 ? "Active" : "Inactive");
            m.put("createdBy", rs.getInt("created_by"));
            m.put("createdByName", rs.getString("created_by_name"));
            m.put("createdAt", rs.getTimestamp("created_at"));
            m.put("created_at", rs.getTimestamp("created_at"));
            m.put("updatedBy", rs.getObject("updated_by"));
            m.put("updatedByName", rs.getString("updated_by_name"));
            m.put("updatedAt", rs.getTimestamp("updated_at"));
            m.put("updated_at", rs.getTimestamp("updated_at"));
            rows.add(m);
        }, queryParams.toArray());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalCount", hasFilter ? totalCount : rows.size());
        resp.put("maxRows", MAX_ROWS);
        resp.put("truncated", truncated);
        if (truncated) {
            resp.put("message", "Showing first " + MAX_ROWS + " of " + totalCount + " matching records. Refine your filters to view specific entries.");
        }
        resp.put("data", rows);
        return resp;

    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List findUserTypesJdbc(JdbcTemplate jdbcTemplate) {
        List rows = new ArrayList();
        jdbcTemplate.query("""
                SELECT id, user_type, is_active
                FROM usertype
                WHERE COALESCE(is_deleted, 0) = 0
                ORDER BY id ASC
                """, rs -> {
            Map m = new LinkedHashMap();
            m.put("id", rs.getLong("id"));
            m.put("userType", rs.getString("user_type"));
            m.put("isActive", rs.getInt("is_active"));
            rows.add(m);
        });
        return rows;
    }

    public static int insertUserJdbc(JdbcTemplate jdbcTemplate,
                                     String username,
                                     String emailId,
                                     String passwordHash,
                                     long userType,
                                     long locationId,
                                     int isActive,
                                     int actorId) {
        return jdbcTemplate.update("""
                INSERT INTO user_name (username, email_id, password_hash, user_type, location_id,
                                         is_active, is_deleted, created_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?, NOW())
                """, username, emailId, passwordHash, userType, locationId, isActive, actorId);
    }

    public static int updateUserJdbc(JdbcTemplate jdbcTemplate,
                                     long userid,
                                     String username,
                                     String emailId,
                                     String passwordHashOrNull,
                                     long userType,
                                     long locationId,
                                     int isActive,
                                     int actorId) {
        if (passwordHashOrNull != null && !passwordHashOrNull.isBlank()) {
            return jdbcTemplate.update("""
                    UPDATE user_name
                    SET username = ?,
                        email_id = ?,
                        password_hash = ?,
                        user_type = ?,
                        location_id = ?,
                        is_active = ?,
                        updated_by = ?,
                        updated_at = NOW()
                    WHERE userid = ? AND COALESCE(is_deleted, 0) = 0
                    """, username, emailId, passwordHashOrNull, userType, locationId, isActive, actorId, userid);
        }
        return jdbcTemplate.update("""
                UPDATE user_name
                SET username = ?,
                    email_id = ?,
                    user_type = ?,
                    location_id = ?,
                    is_active = ?,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE userid = ? AND COALESCE(is_deleted, 0) = 0
                """, username, emailId, userType, locationId, isActive, actorId, userid);
    }

    public static int softDeleteUserJdbc(JdbcTemplate jdbcTemplate, long userid, int actorId) {
        return jdbcTemplate.update("""
                UPDATE user_name
                SET is_deleted = 1,
                    is_active = 0,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE userid = ? AND COALESCE(is_deleted, 0) = 0
                """, actorId, userid);
    }
}
