package com.coe.entity;

import jakarta.persistence.*;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.*;

@Entity
@Table(name = "user_name")
public class UserName {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "userid")
    private Long userid;

    @Column(name = "username", length = 150)
    private String username;

    @Column(name = "email_id", nullable = false, unique = true)
    private String emailId;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "user_type")
    private Integer userType;

    @Column(name = "location_id")
    private Long locationId;

    @Column(name = "created_by")
    private String createdBy;

    @Column(name = "created_datetime")
    private LocalDateTime createdDatetime;

    @Column(name = "updated_by")
    private String updatedBy;

    @Column(name = "updated_datetime")
    private LocalDateTime updatedDatetime;

    @Column(name = "is_active")
    private Integer isActive = 1;

    @Column(name = "is_deleted")
    private Integer isDeleted = 0;

    public UserName() {
    }

    // ---------- Plain SQL JDBC Methods ----------

    public static List findUsernameReportRowsSql(JdbcTemplate jdbcTemplate) {
        String sql = """
                SELECT
                    u.userid AS userId,
                    u.username AS username,
                    u.email_id AS emailId,
                    u.user_type AS userType,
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
                    COALESCE(
                        NULLIF(TRIM(u.created_by), ''),
                        'N/A'
                    ) AS createdBy,
                    COALESCE(
                        DATE_FORMAT(u.created_datetime, '%Y-%m-%d %H:%i:%s'),
                        'N/A'
                    ) AS createdTime,
                    COALESCE(
                        NULLIF(TRIM(u.updated_by), ''),
                        'N/A'
                    ) AS updatedBy,
                    COALESCE(
                        DATE_FORMAT(u.updated_datetime, '%Y-%m-%d %H:%i:%s'),
                        'N/A'
                    ) AS updatedTime
                FROM user_name u
                LEFT JOIN location l ON u.location_id = l.location_id
                WHERE COALESCE(u.is_deleted, 0) = 0
                ORDER BY u.userid DESC
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", rs.getObject("userId"));
            row.put("username", rs.getString("username"));
            row.put("emailId", rs.getString("emailId"));
            row.put("userType", rs.getObject("userType"));
            row.put("locationId", rs.getObject("locationId"));
            row.put("location", rs.getString("location"));
            row.put("status", rs.getString("status"));
            row.put("createdBy", rs.getString("createdBy"));
            row.put("createdTime", rs.getString("createdTime"));
            row.put("updatedBy", rs.getString("updatedBy"));
            row.put("updatedTime", rs.getString("updatedTime"));
            return row;
        });
    }

    public static UserName findByIdSql(JdbcTemplate jdbcTemplate, Long id) {
        if (id == null) return null;
        String sql = """
                SELECT userid, username, email_id, password_hash, user_type, location_id,
                       created_by, created_datetime, updated_by, updated_datetime,
                       is_active, is_deleted
                FROM user_name
                WHERE userid = ?
                """;
        List<UserName> list = jdbcTemplate.query(sql, (rs, rowNum) -> mapRow(rs), id);
        return list.isEmpty() ? null : list.get(0);
    }

    public static boolean existsByUsernameOrEmailSql(JdbcTemplate jdbcTemplate, String username, String emailId) {
        String sql = """
                SELECT COUNT(1)
                FROM user_name
                WHERE COALESCE(is_deleted, 0) = 0
                  AND (LOWER(TRIM(username)) = LOWER(TRIM(?)) OR LOWER(TRIM(email_id)) = LOWER(TRIM(?)))
                """;
        Integer count = jdbcTemplate.queryForObject(sql, Integer.class, username, emailId);
        return count != null && count > 0;
    }

    public UserName insertSql(JdbcTemplate jdbcTemplate, String actorName) {
        String sql = """
                INSERT INTO user_name (
                    username, email_id, password_hash, user_type, location_id,
                    created_by, created_datetime, is_active, is_deleted
                ) VALUES (?, ?, ?, ?, ?, ?, NOW(), ?, ?)
                """;

        jdbcTemplate.update(
                sql,
                this.username,
                this.emailId,
                this.passwordHash,
                this.userType != null ? this.userType : 1,
                this.locationId,
                actorName != null ? actorName : this.createdBy,
                this.isActive != null ? this.isActive : 1,
                this.isDeleted != null ? this.isDeleted : 0
        );

        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        this.userid = id;
        return id != null ? findByIdSql(jdbcTemplate, id) : this;
    }

    public UserName updateSql(JdbcTemplate jdbcTemplate, String actorName) {
        if (this.userid == null) {
            throw new IllegalArgumentException("userid is required for updateSql");
        }
        String sql = """
                UPDATE user_name
                SET username = ?,
                    email_id = ?,
                    user_type = ?,
                    location_id = ?,
                    is_active = ?,
                    updated_by = ?,
                    updated_datetime = NOW()
                WHERE userid = ?
                """;

        jdbcTemplate.update(
                sql,
                this.username,
                this.emailId,
                this.userType,
                this.locationId,
                this.isActive != null ? this.isActive : 1,
                actorName != null ? actorName : this.updatedBy,
                this.userid
        );
        return findByIdSql(jdbcTemplate, this.userid);
    }

    public boolean softDeleteSql(JdbcTemplate jdbcTemplate, Long id, String actorName) {
        if (id == null) return false;
        String sql = """
                UPDATE user_name
                SET is_deleted = 1, is_active = 0, updated_by = ?, updated_datetime = NOW()
                WHERE userid = ?
                """;
        return jdbcTemplate.update(sql, actorName, id) > 0;
    }

    private static UserName mapRow(ResultSet rs) throws SQLException {
        UserName u = new UserName();
        u.setUserid(rs.getLong("userid"));
        u.setUsername(rs.getString("username"));
        u.setEmailId(rs.getString("email_id"));
        u.setPasswordHash(rs.getString("password_hash"));
        u.setUserType((Integer) rs.getObject("user_type"));
        u.setLocationId((Long) rs.getObject("location_id"));
        u.setCreatedBy(rs.getString("created_by"));

        Timestamp createdTs = rs.getTimestamp("created_datetime");
        if (createdTs != null) u.setCreatedDatetime(createdTs.toLocalDateTime());

        u.setUpdatedBy(rs.getString("updated_by"));

        Timestamp updatedTs = rs.getTimestamp("updated_datetime");
        if (updatedTs != null) u.setUpdatedDatetime(updatedTs.toLocalDateTime());

        u.setIsActive((Integer) rs.getObject("is_active"));
        u.setIsDeleted((Integer) rs.getObject("is_deleted"));
        return u;
    }

    public Long getUserid() { return userid; }
    public void setUserid(Long userid) { this.userid = userid; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getEmailId() { return emailId; }
    public void setEmailId(String emailId) { this.emailId = emailId; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public Integer getUserType() { return userType; }
    public void setUserType(Integer userType) { this.userType = userType; }

    public Long getLocationId() { return locationId; }
    public void setLocationId(Long locationId) { this.locationId = locationId; }

    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedDatetime() { return createdDatetime; }
    public void setCreatedDatetime(LocalDateTime createdDatetime) { this.createdDatetime = createdDatetime; }

    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }

    public LocalDateTime getUpdatedDatetime() { return updatedDatetime; }
    public void setUpdatedDatetime(LocalDateTime updatedDatetime) { this.updatedDatetime = updatedDatetime; }

    public Integer getIsActive() { return isActive; }
    public void setIsActive(Integer isActive) { this.isActive = isActive; }

    public Integer getIsDeleted() { return isDeleted; }
    public void setIsDeleted(Integer isDeleted) { this.isDeleted = isDeleted; }

}
