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
import java.util.regex.Pattern;

public class Supplier {

    public static final int NAME_MIN = 2;
    public static final int NAME_MAX = 200;
    public static final int CONTACT_MIN = 2;
    public static final int CONTACT_MAX = 150;
    public static final int MOBILE_DIGITS = 10;
    public static final int EMAIL_MAX = 150;

    private static final Pattern CONTACT_PATTERN = Pattern.compile("^[A-Za-z .'-]+$");
    private static final Pattern MOBILE_PATTERN = Pattern.compile("^[6-9]\\d{9}$");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[A-Za-z]{2,}$");

    private Long supplierId;
    private String supplierName;
    private String supplierCode;
    private String contactPerson;
    private String mobile;
    private String email;
    private Integer active = 1;
    private Integer deleted = 0;
    private Integer createdBy;
    private LocalDateTime createdAt;
    private Integer updatedBy;
    private LocalDateTime updatedAt;
    private Long locationId;

    public Supplier() {
    }

    // ---------- Validation ----------

    public List<String> validate(boolean requireLocationId) {
        List<String> errors = new ArrayList<>();

        String name = trimToNull(this.supplierName);
        if (name == null) {
            errors.add("Supplier Name is required.");
        } else if (name.length() < NAME_MIN || name.length() > NAME_MAX) {
            errors.add("Supplier Name must be between " + NAME_MIN + " and " + NAME_MAX + " characters.");
        }

        String contact = trimToNull(this.contactPerson);
        if (contact != null) {
            if (contact.length() < CONTACT_MIN || contact.length() > CONTACT_MAX) {
                errors.add("Contact Person must be between " + CONTACT_MIN + " and " + CONTACT_MAX + " characters.");
            } else if (!CONTACT_PATTERN.matcher(contact).matches()) {
                errors.add("Contact Person allows only letters, spaces, dots (.), or hyphens (-).");
            }
        }

        String mob = trimToNull(this.mobile);
        if (mob != null) {
            String digitsOnly = mob.replaceAll("\\s+", "");
            if (!MOBILE_PATTERN.matcher(digitsOnly).matches()) {
                errors.add("Mobile number must be a valid " + MOBILE_DIGITS + "-digit number starting with 6-9.");
            }
        }

        String mail = trimToNull(this.email);
        if (mail != null) {
            if (mail.length() > EMAIL_MAX || !EMAIL_PATTERN.matcher(mail).matches()) {
                errors.add("Please enter a valid email address.");
            }
        }

        if (requireLocationId && (this.locationId == null || this.locationId <= 0)) {
            errors.add("Location is required.");
        } else if (this.locationId != null && this.locationId <= 0) {
            errors.add("Location ID must be a positive number.");
        }

        return errors;
    }

    public void normalizeFields() {
        this.supplierName = trimToNull(this.supplierName);
        this.supplierCode = trimToNull(this.supplierCode) != null ? trimToNull(this.supplierCode).toUpperCase() : null;
        this.contactPerson = trimToNull(this.contactPerson);
        String mob = trimToNull(this.mobile);
        this.mobile = mob != null ? mob.replaceAll("\\s+", "") : null;
        this.email = trimToNull(this.email);
        if (this.active == null) this.active = 1;
        if (this.deleted == null) this.deleted = 0;
    }

    // ---------- Plain SQL JDBC Methods ----------

    public static List findSupplierRowsWithLocation(JdbcTemplate jdbcTemplate) {
        String sql = """
                SELECT
                    DISTINCT
                    supplier.supplier_code,
                    supplier.supplier_name,
                    supplier.contact_person,
                    supplier.mobile,
                    supplier.email,
                    TRIM(CONCAT(
                        COALESCE(location.local_area, ''), ' ',
                        COALESCE(location.city, ''), ' ',
                        COALESCE(location.district, ''), ' ',
                        COALESCE(location.state, ''), ' ',
                        COALESCE(location.country, ''),
                        CASE
                            WHEN COALESCE(location.pincode, '') <> '' THEN CONCAT('-', location.pincode)
                            ELSE ''
                        END
                    )) AS loc,
                    CASE
                        WHEN COALESCE(supplier.active, 0) = 1 THEN 'Active'
                        ELSE 'Inactive'
                    END AS STATUS,
                    user_name.username,
                    product_master.product_name,
                    categories.category_name,
                    categories.category_code,
                    brand.brand_name,
                    brand.brand_code
                     FROM supplier
                LEFT JOIN location ON supplier.location_id = location.location_id
                LEFT JOIN product_batch ON product_batch.supplier_id = supplier.supplier_id
                LEFT JOIN product ON product.product_id = product_batch.product_id
                LEFT JOIN product_master ON product_master.product_id = product.product_id
                LEFT JOIN scaned_qrcod ON scaned_qrcod.q_rcode = product.qr_code
                LEFT JOIN user_name ON user_name.userid = scaned_qrcod.userid
		LEFT JOIN categories ON categories.category_id = product.category_id
		LEFT JOIN brand ON brand.brand_id = product.brand_id
                WHERE COALESCE(supplier.deleted, 0) = 0
                ORDER BY supplier.supplier_name DESC
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("supplierId", rs.getObject("supplierId"));
            row.put("code", rs.getString("code"));
            row.put("supplierName", rs.getString("supplierName"));
            row.put("contactPerson", rs.getString("contactPerson"));
            row.put("mobile", rs.getString("mobile"));
            row.put("email", rs.getString("email"));
            row.put("location", rs.getString("location"));
            row.put("status", rs.getString("status"));
            row.put("createdBy", rs.getString("createdBy"));
            row.put("createdTime", rs.getString("createdTime"));
            row.put("updatedBy", rs.getString("updatedBy"));
            row.put("updatedTime", rs.getString("updatedTime"));
            return row;
        });
    }

    public static Supplier findByIdSql(JdbcTemplate jdbcTemplate, Long id) {
        if (id == null) return null;
        String sql = """
                SELECT supplier_id, supplier_name, supplier_code, contact_person,
                       mobile, email, active, deleted, created_by, created_at,
                       updated_by, updated_at, location_id
                FROM supplier
                WHERE supplier_id = ?
                """;
        List<Supplier> list = jdbcTemplate.query(sql, (rs, rowNum) -> mapRow(rs), id);
        return list.isEmpty() ? null : list.get(0);
    }

    public static Supplier findActiveByNameIgnoreCaseSql(JdbcTemplate jdbcTemplate, String supplierName) {
        String cleanName = trimToNull(supplierName);
        if (cleanName == null) return null;
        String sql = """
                SELECT supplier_id, supplier_name, supplier_code, contact_person,
                       mobile, email, active, deleted, created_by, created_at,
                       updated_by, updated_at, location_id
                FROM supplier
                WHERE LOWER(TRIM(supplier_name)) = LOWER(?) AND deleted = 0
                LIMIT 1
                """;
        List<Supplier> list = jdbcTemplate.query(sql, (rs, rowNum) -> mapRow(rs), cleanName);
        return list.isEmpty() ? null : list.get(0);
    }

    public static List<Supplier> findAllActiveSql(JdbcTemplate jdbcTemplate) {
        String sql = """
                SELECT supplier_id, supplier_name, supplier_code, contact_person,
                       mobile, email, active, deleted, created_by, created_at,
                       updated_by, updated_at, location_id
                FROM supplier
                WHERE deleted = 0
                ORDER BY supplier_id DESC
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> mapRow(rs));
    }

    public static String generateNextSupplierCodeSql(JdbcTemplate jdbcTemplate) {
        String sql = "SELECT supplier_code FROM supplier WHERE supplier_code LIKE 'SUP-%'";
        List<String> codes = jdbcTemplate.queryForList(sql, String.class);
        long maxNum = 0;

        for (String code : codes) {
            if (code == null) continue;
            String trimmed = code.trim().toUpperCase();
            if (trimmed.startsWith("SUP-")) {
                String suffix = trimmed.substring(4).trim();
                try {
                    long num = Long.parseLong(suffix);
                    if (num > maxNum) {
                        maxNum = num;
                    }
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return String.format("SUP-%03d", maxNum + 1);
    }

    public Supplier insertSql(JdbcTemplate jdbcTemplate, Integer actorUserId) {
        normalizeFields();
        if (this.supplierCode == null || this.supplierCode.isBlank()) {
            this.supplierCode = generateNextSupplierCodeSql(jdbcTemplate);
        }
        this.createdBy = actorUserId;

        String insertSql = """
                INSERT INTO supplier (
                    supplier_name, supplier_code, contact_person, mobile, email,
                    active, deleted, created_by, location_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """;

        jdbcTemplate.update(
                insertSql,
                this.supplierName,
                this.supplierCode,
                this.contactPerson,
                this.mobile,
                this.email,
                this.active,
                this.deleted,
                this.createdBy,
                this.locationId
        );

        Long lastId = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        this.supplierId = lastId;
        return this.supplierId != null ? findByIdSql(jdbcTemplate, this.supplierId) : this;
    }

    public Supplier updateSql(JdbcTemplate jdbcTemplate, Integer actorUserId) {
        normalizeFields();
        if (this.supplierId == null) {
            throw new IllegalArgumentException("supplierId is required for updateSql");
        }
        this.updatedBy = actorUserId;

        String updateSql = """
                UPDATE supplier
                SET supplier_name = ?,
                    supplier_code = ?,
                    contact_person = ?,
                    mobile = ?,
                    email = ?,
                    active = ?,
                    deleted = ?,
                    updated_by = ?,
                    location_id = ?
                WHERE supplier_id = ?
                """;

        jdbcTemplate.update(
                updateSql,
                this.supplierName,
                this.supplierCode,
                this.contactPerson,
                this.mobile,
                this.email,
                this.active,
                this.deleted,
                this.updatedBy,
                this.locationId,
                this.supplierId
        );

        return findByIdSql(jdbcTemplate, this.supplierId);
    }

    public boolean softDeleteSql(JdbcTemplate jdbcTemplate, Long id, Integer actorUserId) {
        if (id == null) return false;
        String sql = "UPDATE supplier SET deleted = 1, active = 0, updated_by = ? WHERE supplier_id = ?";
        return jdbcTemplate.update(sql, actorUserId, id) > 0;
    }

    private static Supplier mapRow(ResultSet rs) throws SQLException {
        Supplier s = new Supplier();
        s.setSupplierId(rs.getLong("supplier_id"));
        s.setSupplierName(rs.getString("supplier_name"));
        s.setSupplierCode(rs.getString("supplier_code"));
        s.setContactPerson(rs.getString("contact_person"));
        s.setMobile(rs.getString("mobile"));
        s.setEmail(rs.getString("email"));
        s.setActive((Integer) rs.getObject("active"));
        s.setDeleted((Integer) rs.getObject("deleted"));

        Object createdByObj = rs.getObject("created_by");
        if (createdByObj != null) s.setCreatedBy(((Number) createdByObj).intValue());

        Timestamp createdTs = rs.getTimestamp("created_at");
        if (createdTs != null) s.setCreatedAt(createdTs.toLocalDateTime());

        Object updatedByObj = rs.getObject("updated_by");
        if (updatedByObj != null) s.setUpdatedBy(((Number) updatedByObj).intValue());

        Timestamp updatedTs = rs.getTimestamp("updated_at");
        if (updatedTs != null) s.setUpdatedAt(updatedTs.toLocalDateTime());

        s.setLocationId((Long) rs.getObject("location_id"));
        return s;
    }

    private static String trimToNull(Object val) {
        if (val == null) return null;
        String str = val.toString().trim();
        return str.isEmpty() ? null : str;
    }

    // ---------- Getters & Setters ----------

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

    public Integer getActive() { return active; }
    public void setActive(Integer active) { this.active = active; }

    public Integer getDeleted() { return deleted; }
    public void setDeleted(Integer deleted) { this.deleted = deleted; }

    public Integer getCreatedBy() { return createdBy; }
    public void setCreatedBy(Integer createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public Integer getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Integer updatedBy) { this.updatedBy = updatedBy; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public Long getLocationId() { return locationId; }
    public void setLocationId(Long locationId) { this.locationId = locationId; }
}

