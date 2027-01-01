package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import static com.coe.util.Common.*;


public class Supplier {

    private Long supplierId;
    private String supplierName;
    private String supplierCode;
    private String contactPerson;
    private String mobile;
    private String email;
    private Long locationId;
    private Integer isActive;
    private Integer isDeleted;
    private Long createdBy;
    private LocalDateTime createdAt;
    private Long updatedBy;
    private LocalDateTime updatedAt;

    public Long getSupplierId() { return supplierId; }
    public void setSupplierId(Long supplierId) { this.supplierId = supplierId; }

    public String getSupplierName() { return supplierName; }
    public void setSupplierName(String supplierName) { this.supplierName = supplierName; }

    public String getSupplierCode() { return supplierCode; }
    public void setSupplierCode(String supplierCode) { this.supplierCode = supplierCode; }

    public String getContactPerson() { return contactPerson; }
    public void setContactPerson(String contactPerson) { this.contactPerson = contactPerson; }

    public String getMobile() { return mobile; }
    public void setMobile(String mobile) { this.mobile = mobile; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public Long getLocationId() { return locationId; }
    public void setLocationId(Long locationId) { this.locationId = locationId; }

    public Integer getIsActive() { return isActive; }
    public void setIsActive(Integer isActive) { this.isActive = isActive; }

    public Integer getIsDeleted() { return isDeleted; }
    public void setIsDeleted(Integer isDeleted) { this.isDeleted = isDeleted; }

    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public Long getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Long updatedBy) { this.updatedBy = updatedBy; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public static Supplier mapRow(ResultSet rs) throws SQLException {
        Supplier s = new Supplier();
        s.setSupplierId(rs.getLong("supplier_id"));
        s.setSupplierName(rs.getString("supplier_name"));
        s.setSupplierCode(rs.getString("supplier_code"));
        s.setContactPerson(rs.getString("contact_person"));
        s.setMobile(rs.getString("mobile"));
        s.setEmail(rs.getString("email"));
        s.setLocationId(rs.getLong("location_id"));
        int active = rs.getInt("is_active");
        s.setIsActive(rs.wasNull() ? 1 : active);
        int deleted = rs.getInt("is_deleted");
        s.setIsDeleted(rs.wasNull() ? 0 : deleted);
        s.setCreatedBy(rs.getLong("created_by"));
        Timestamp cAt = rs.getTimestamp("created_at");
        if (cAt != null) s.setCreatedAt(cAt.toLocalDateTime());
        long uBy = rs.getLong("updated_by");
        s.setUpdatedBy(rs.wasNull() ? null : uBy);
        Timestamp uAt = rs.getTimestamp("updated_at");
        if (uAt != null) s.setUpdatedAt(uAt.toLocalDateTime());
        return s;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map<String, Object> findAllSuppliersJdbc(JdbcTemplate jdbcTemplate,
                                                           String supplierName,
                                                           String supplierCode,
                                                           String mobile,
                                                           String email,
                                                           String status,
                                                           String fromDate,
                                                           String toDate) {
        final int MAX_ROWS = GetMaxRow();
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        StringBuilder whereSql = new StringBuilder(" WHERE COALESCE(s.is_deleted, 0) = 0");
        List<Object> params = new ArrayList<>();
        boolean hasFilter = false;

        if (supplierName != null && !supplierName.isBlank()) {
            whereSql.append(" AND LOWER(s.supplier_name) LIKE LOWER(?)");
            params.add("%" + supplierName.trim() + "%");
            hasFilter = true;
        }
        if (supplierCode != null && !supplierCode.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(s.supplier_code, '')) LIKE LOWER(?)");
            params.add("%" + supplierCode.trim() + "%");
            hasFilter = true;
        }
        if (mobile != null && !mobile.isBlank()) {
            whereSql.append(" AND COALESCE(s.mobile, '') LIKE ?");
            params.add("%" + mobile.trim() + "%");
            hasFilter = true;
        }
        if (email != null && !email.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(s.email, '')) LIKE LOWER(?)");
            params.add("%" + email.trim() + "%");
            hasFilter = true;
        }
        if ("active".equalsIgnoreCase(status)) {
            whereSql.append(" AND COALESCE(s.is_active, 1) = 1");
            hasFilter = true;
        } else if ("inactive".equalsIgnoreCase(status)) {
            whereSql.append(" AND COALESCE(s.is_active, 1) = 0");
            hasFilter = true;
        }
        if (fromDate != null && !fromDate.isBlank()) {
            whereSql.append(" AND DATE(s.created_at) >= ?");
            params.add(fromDate.trim());
            hasFilter = true;
        }
        if (toDate != null && !toDate.isBlank()) {
            whereSql.append(" AND DATE(s.created_at) <= ?");
            params.add(toDate.trim());
            hasFilter = true;
        }

        long totalCount = -1L;
        boolean truncated = false;
        List<Object> queryParams = new ArrayList<>(params);

        StringBuilder sql = new StringBuilder("""
                SELECT s.supplier_id,
                       s.supplier_name,
                       s.supplier_code,
                       s.contact_person,
                       s.mobile,
                       s.email,
                       s.location_id,
                       TRIM(CONCAT_WS(', ',
                           NULLIF(l.local_area, ''),
                           NULLIF(l.city, ''),
                           NULLIF(l.district, ''),
                           NULLIF(l.state, ''),
                           NULLIF(l.pincode, '')
                       )) AS location_label,
                       COALESCE(s.is_active, 1) AS is_active,
                       COALESCE(s.is_deleted, 0) AS is_deleted,
                       s.created_by,
                       s.created_at,
                       s.updated_by,
                       s.updated_at,
                       COALESCE(u1.username, CAST(s.created_by AS CHAR)) AS created_by_name,
                       COALESCE(u2.username, CAST(s.updated_by AS CHAR)) AS updated_by_name
                FROM supplier s
                LEFT JOIN location l ON l.location_id = s.location_id
                LEFT JOIN user_name u1 ON u1.userid = s.created_by
                LEFT JOIN user_name u2 ON u2.userid = s.updated_by
                """);
        sql.append(whereSql);
        sql.append(" ORDER BY s.supplier_id DESC");

        if (!hasFilter) {
            sql.append(" LIMIT ?");
            queryParams.add(MAX_ROWS);
        } else {
            String countSql = "SELECT COUNT(*) FROM supplier s" + whereSql;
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
            long id = rs.getLong("supplier_id");
            int active = rs.getInt("is_active");
            long locId = rs.getLong("location_id");
            String locLabel = rs.getString("location_label");
            if (locLabel == null || locLabel.isBlank()) {
                locLabel = "Location #" + locId;
            }
            m.put("supplierId", id);
            m.put("supplier_id", id);
            m.put("supplierCode", rs.getString("supplier_code"));
            m.put("supplierName", rs.getString("supplier_name"));
            m.put("contactPerson", rs.getString("contact_person"));
            m.put("mobile", rs.getString("mobile"));
            m.put("email", rs.getString("email"));
            m.put("locationId", locId);
            m.put("location_id", locId);
            m.put("locationLabel", locLabel);
            m.put("isActive", active);
            m.put("is_active", active);
            m.put("status", active == 1 ? "Active" : "Inactive");
            m.put("createdBy", rs.getLong("created_by"));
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

    public static String nextSupplierCode(JdbcTemplate jdbcTemplate) {
        Long maxId = jdbcTemplate.queryForObject(
                "SELECT COALESCE(MAX(supplier_id), 0) FROM supplier", Long.class);
        long next = (maxId != null ? maxId : 0L) + 1L;
        return String.format("SUP-%03d", next);
    }

    public static int insertSupplierJdbc(JdbcTemplate jdbcTemplate,
                                         String supplierName,
                                         String supplierCode,
                                         String contactPerson,
                                         String mobile,
                                         String email,
                                         long locationId,
                                         int isActive,
                                         long actorId) {
        return jdbcTemplate.update("""
                INSERT INTO supplier (supplier_name, supplier_code, contact_person, mobile, email,
                                      location_id, is_active, is_deleted, created_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, NOW())
                """, supplierName, supplierCode, contactPerson, mobile, email, locationId, isActive, actorId);
    }

    public static int updateSupplierJdbc(JdbcTemplate jdbcTemplate,
                                         long id,
                                         String supplierName,
                                         String supplierCode,
                                         String contactPerson,
                                         String mobile,
                                         String email,
                                         long locationId,
                                         int isActive,
                                         long actorId) {
        return jdbcTemplate.update("""
                UPDATE supplier
                SET supplier_name = ?,
                    supplier_code = COALESCE(NULLIF(?, ''), supplier_code),
                    contact_person = ?,
                    mobile = ?,
                    email = ?,
                    location_id = ?,
                    is_active = ?,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE supplier_id = ? AND COALESCE(is_deleted, 0) = 0
                """, supplierName, supplierCode, contactPerson, mobile, email, locationId, isActive, actorId, id);
    }

    public static int softDeleteSupplierJdbc(JdbcTemplate jdbcTemplate, long id, long actorId) {
        return jdbcTemplate.update("""
                UPDATE supplier
                SET is_deleted = 1,
                    is_active = 0,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE supplier_id = ? AND COALESCE(is_deleted, 0) = 0
                """, actorId, id);
    }
}
