package com.coe.entity;

import com.coe.util.AppConfigProperties;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.sql.Timestamp;


import static com.coe.util.Common.*;

@Repository
public class SaleUsername {

    private static final JsonMapper MAPPER = new JsonMapper();
    private static final TypeReference<LinkedHashMap<String, Object>> MAP_TYPE = new TypeReference<>() {
    };

    private final JdbcTemplate jdbcTemplate;

    public SaleUsername(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private static final String CTE_SALE_DETAILS =
            "WITH cte_sale_details AS (\n"
                    + "    SELECT DISTINCT product_id, batch_id, qr_code, created_by\n"
                    + "    FROM sale_details\n"
                    + "),\n";

    private static final String CTE_PRODUCT =
            "cte_product AS (\n"
                    + "    SELECT product_id, batch_id, qr_code, category_id, brand_id\n"
                    + "    FROM product\n"
                    + "    WHERE is_deleted = 0\n"
                    + "),\n";

    private static final String CTE_PRODUCT_MASTER_PREFIX =
            "cte_product_master AS (\n"
                    + "    SELECT product_id, product_name\n"
                    + "    FROM product_master\n"
                    + "    WHERE is_deleted = 0\n"
                    + "    ORDER BY product_id\n"
                    + "    LIMIT ";

    private static final String CTE_PRODUCT_BATCH =
            "cte_product_batch AS (\n"
                    + "    SELECT batch_id, supplier_id\n"
                    + "    FROM product_batch\n"
                    + "    WHERE is_deleted = 0\n"
                    + "),\n";

    private static final String CTE_SUPPLIER_PREFIX =
            "cte_supplier AS (\n"
                    + "    SELECT supplier_id, supplier_name\n"
                    + "    FROM supplier\n"
                    + "    WHERE is_deleted = 0\n"
                    + "    ORDER BY supplier_id\n"
                    + "    LIMIT ";

    private static final String CTE_CATEGORIES_PREFIX =
            "cte_categories AS (\n"
                    + "    SELECT category_id, category_name\n"
                    + "    FROM categories\n"
                    + "    WHERE is_deleted = 0\n"
                    + "    ORDER BY category_id\n"
                    + "    LIMIT ";

    private static final String CTE_BRAND_PREFIX =
            "cte_brand AS (\n"
                    + "    SELECT brand_id, brand_name\n"
                    + "    FROM brand\n"
                    + "    WHERE is_deleted = 0\n"
                    + "    ORDER BY brand_id\n"
                    + "    LIMIT ";

    private static final String CTE_USER_NAME =
            "cte_user_name AS (\n"
                    + "    SELECT userid, username, location_id\n"
                    + "    FROM user_name\n"
                    + "    WHERE is_deleted = 0 AND user_type = 2\n"
                    + "),\n";

    private static final String CTE_LOCATION =
            "cte_location AS (\n"
                    + "    SELECT l.location_id,\n"
                    + "           TRIM(CONCAT_WS(', ',\n"
                    + "               NULLIF(TRIM(l.local_area), ''),\n"
                    + "               NULLIF(TRIM(l.city), ''),\n"
                    + "               NULLIF(TRIM(l.district), ''),\n"
                    + "               NULLIF(TRIM(l.state), ''),\n"
                    + "               NULLIF(TRIM(l.pincode), '')\n"
                    + "           )) AS location_label\n"
                    + "    FROM location l\n"
                    + "    INNER JOIN (SELECT DISTINCT location_id FROM cte_user_name) u_loc\n"
                    + "            ON u_loc.location_id = l.location_id\n"
                    + "    WHERE l.is_deleted = 0\n"
                    + "),\n";

    private static final String CTE_BASE_FACTS =
            "base_facts AS (\n"
                    + "    SELECT DISTINCT u.userid, u.username,\n"
                    + "                    pm.product_id, pm.product_name,\n"
                    + "                    sup.supplier_id, sup.supplier_name,\n"
                    + "                    c.category_id, c.category_name,\n"
                    + "                    br.brand_id, br.brand_name,\n"
                    + "                    loc.location_id, loc.location_label\n"
                    + "    FROM cte_sale_details sd\n"
                    + "    INNER JOIN cte_product_master pm ON pm.product_id = sd.product_id\n"
                    + "    INNER JOIN cte_user_name u ON u.userid = sd.created_by\n"
                    + "    LEFT JOIN cte_product p ON p.product_id = sd.product_id\n"
                    + "           AND p.batch_id = sd.batch_id AND p.qr_code = sd.qr_code\n"
                    + "    LEFT JOIN cte_product_batch b ON b.batch_id = sd.batch_id\n"
                    + "    LEFT JOIN cte_supplier sup ON sup.supplier_id = b.supplier_id\n"
                    + "    LEFT JOIN cte_categories c ON c.category_id = p.category_id\n"
                    + "    LEFT JOIN cte_brand br ON br.brand_id = p.brand_id\n"
                    + "    LEFT JOIN cte_location loc ON loc.location_id = u.location_id\n"
                    + "    WHERE pm.product_name IS NOT NULL AND u.username IS NOT NULL\n"
                    + "      AND sup.supplier_name IS NOT NULL AND c.category_name IS NOT NULL\n"
                    + "      AND br.brand_name IS NOT NULL AND loc.location_label IS NOT NULL\n"
                    + ")\n";

    private static final String TREE_LOCATION_LEVEL =
            "(SELECT userid, product_id, supplier_id, category_id, brand_id,\n"
                    + "        JSON_ARRAYAGG(JSON_OBJECT('id', location_id, 'label', location_label)) AS location_arr\n"
                    + " FROM (SELECT DISTINCT userid, product_id, supplier_id, category_id, brand_id, location_id, location_label\n"
                    + "       FROM base_facts) l_distinct\n"
                    + " GROUP BY userid, product_id, supplier_id, category_id, brand_id) l_lvl";

    private static final String TREE_BRAND_LEVEL =
            "(SELECT b_node.userid, b_node.product_id, b_node.supplier_id, b_node.category_id,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            b_node.brand_name,\n"
                    + "            JSON_OBJECT('id', b_node.brand_id, 'locations', COALESCE(l_lvl.location_arr, JSON_ARRAY()))\n"
                    + "        ) AS brand_map\n"
                    + " FROM (SELECT DISTINCT userid, product_id, supplier_id, category_id, brand_id, brand_name\n"
                    + "       FROM base_facts) b_node\n"
                    + " LEFT JOIN " + TREE_LOCATION_LEVEL + "\n"
                    + "        ON l_lvl.userid = b_node.userid AND l_lvl.product_id = b_node.product_id\n"
                    + "       AND l_lvl.supplier_id = b_node.supplier_id AND l_lvl.category_id = b_node.category_id\n"
                    + "       AND l_lvl.brand_id = b_node.brand_id\n"
                    + " GROUP BY b_node.userid, b_node.product_id, b_node.supplier_id, b_node.category_id) b_lvl";

    private static final String TREE_CATEGORY_LEVEL =
            "(SELECT c_node.userid, c_node.product_id, c_node.supplier_id,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            c_node.category_name,\n"
                    + "            JSON_OBJECT('id', c_node.category_id, 'children', COALESCE(b_lvl.brand_map, JSON_OBJECT()))\n"
                    + "        ) AS category_map\n"
                    + " FROM (SELECT DISTINCT userid, product_id, supplier_id, category_id, category_name\n"
                    + "       FROM base_facts) c_node\n"
                    + " LEFT JOIN " + TREE_BRAND_LEVEL + "\n"
                    + "        ON b_lvl.userid = c_node.userid AND b_lvl.product_id = c_node.product_id\n"
                    + "       AND b_lvl.supplier_id = c_node.supplier_id AND b_lvl.category_id = c_node.category_id\n"
                    + " GROUP BY c_node.userid, c_node.product_id, c_node.supplier_id) c_lvl";

    private static final String TREE_SUPPLIER_LEVEL =
            "(SELECT s_node.userid, s_node.product_id,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            s_node.supplier_name,\n"
                    + "            JSON_OBJECT('id', s_node.supplier_id, 'children', COALESCE(c_lvl.category_map, JSON_OBJECT()))\n"
                    + "        ) AS supplier_map\n"
                    + " FROM (SELECT DISTINCT userid, product_id, supplier_id, supplier_name\n"
                    + "       FROM base_facts) s_node\n"
                    + " LEFT JOIN " + TREE_CATEGORY_LEVEL + "\n"
                    + "        ON c_lvl.userid = s_node.userid AND c_lvl.product_id = s_node.product_id\n"
                    + "       AND c_lvl.supplier_id = s_node.supplier_id\n"
                    + " GROUP BY s_node.userid, s_node.product_id) s_lvl";

    private static final String TREE_PRODUCT_LEVEL =
            "(SELECT p_node.userid,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            p_node.product_name,\n"
                    + "            JSON_OBJECT('id', p_node.product_id, 'children', COALESCE(s_lvl.supplier_map, JSON_OBJECT()))\n"
                    + "        ) AS product_map\n"
                    + " FROM (SELECT DISTINCT userid, product_id, product_name\n"
                    + "       FROM base_facts) p_node\n"
                    + " LEFT JOIN " + TREE_SUPPLIER_LEVEL + "\n"
                    + "        ON s_lvl.userid = p_node.userid AND s_lvl.product_id = p_node.product_id\n"
                    + " GROUP BY p_node.userid) p_lvl";


    private static String buildUsernameSaleDropdownTreeSql() {
        Map<String, Object> cfg = AppConfigProperties.getAllConfig();

        int maxProduct = toInt(cfg, "max_product");
        int maxSuppliers = toInt(cfg, "max_suppliers");
        int maxCategories = toInt(cfg, "max_categories");
        int maxBrands = toInt(cfg, "max_brands");
        int maxUnits = toInt(cfg, "max_units");

        return CTE_SALE_DETAILS
                + CTE_PRODUCT
                + CTE_PRODUCT_MASTER_PREFIX + maxProduct + "\n),\n"
                + CTE_PRODUCT_BATCH
                + CTE_SUPPLIER_PREFIX + maxSuppliers + "\n),\n"
                + CTE_CATEGORIES_PREFIX + maxCategories + "\n),\n"
                + CTE_BRAND_PREFIX + maxBrands + "\n),\n"
                + CTE_USER_NAME
                + CTE_LOCATION
                + CTE_BASE_FACTS
                + "SELECT JSON_OBJECT('Username', IF(u_lvl.user_map IS NULL, JSON_OBJECT(), u_lvl.user_map)) AS Username_dropdown_tree\n"
                + "FROM (\n"
                + "    SELECT JSON_OBJECTAGG(\n"
                + "        u_node.username,\n"
                + "        JSON_OBJECT('id', u_node.userid, 'children', COALESCE(p_lvl.product_map, JSON_OBJECT()))\n"
                + "    ) AS user_map\n"
                + "    FROM (SELECT DISTINCT userid, username FROM base_facts) u_node\n"
                + "    LEFT JOIN " + TREE_PRODUCT_LEVEL + " ON p_lvl.userid = u_node.userid\n"
                + ") u_lvl /* max_units=" + maxUnits + " */";
    }

    public Map<String, Object> findAllSaleRowsForDropdownTree() {
        String sql = buildUsernameSaleDropdownTreeSql();
        printLog("findAllSaleRowsForDropdownTree - sal\n\n");
        printLog(sql);
        printLog("\nfindAllSaleRowsForDropdownTree - sal end\n");
        List<String> jsonRows = jdbcTemplate.query(
                sql,
                (rs, rowNum) -> rs.getString("Username_dropdown_tree")
        );

        String rawJson = jsonRows.isEmpty() ? null : jsonRows.get(0);
        if (rawJson == null || rawJson.isBlank()) {
            return Map.of("Username", new LinkedHashMap<>());
        }

        try {
            return MAPPER.readValue(rawJson, MAP_TYPE);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to parse Username_dropdown_tree JSON", e);
        }
    }

    public static Map<String, Object> searchUsernameWiseSale(
            JdbcTemplate jdbcTemplate,
            String userIds,
            String productIds,
            String supplierIds,
            String categoryIds,
            String brandIds,
            String locationIds,
            String startDate,
            String endDate,
            String status
    ) {
        Map<String, Object> cfg = AppConfigProperties.getAllConfig();
        int maxRows = toInt(cfg, "max_rows");

        String fromAndJoins = """
                FROM sale_details sd
                INNER JOIN user_name u ON u.userid = sd.created_by
                INNER JOIN usertype ut ON ut.id = u.user_type AND UPPER(ut.user_type) = 'MPOS'
                LEFT JOIN product p ON p.qr_code = sd.qr_code AND p.batch_id = sd.batch_id
                LEFT JOIN product_master pm ON pm.product_id = sd.product_id
                LEFT JOIN product_batch b ON b.batch_id = sd.batch_id
                """;

        String whereClause = " WHERE u.userid IN(" + userIds + ")"
                + " AND pm.product_id IN(" + productIds + ")"
                + " AND b.supplier_id IN(" + supplierIds + ")"
                + " AND p.category_id IN(" + categoryIds + ")"
                + " AND p.brand_id IN(" + brandIds + ")"
                + " AND u.location_id IN(" + locationIds + ")"
                + " AND u.is_active IN(" + status + ")"
                + " AND sd.created_at BETWEEN " + startDate + " AND " + endDate;

        String groupByClause = " GROUP BY u.userid, u.username, u.is_active ";

        String countSql = "SELECT COUNT(*) FROM (SELECT u.userid "
                + fromAndJoins + whereClause + groupByClause + ") cnt_sub";

        String dataSql = """
                SELECT u.userid AS user_id,
                       u.username AS username,
                       SUM(sd.line_total) AS total_sale,
                       COUNT(DISTINCT sd.id) AS sale_count,
                       u.is_active AS user_status,
                       SUM(sd.purchase_price * sd.quantity) AS total_purchase_cost,
                       AVG(p.mrp) AS avg_mrp,
                       AVG(p.batch_amount) AS avg_batch_amount,
                       AVG(p.profit_percent) AS avg_profit_percent,
                       AVG(p.discount_percent) AS avg_discount_percent,
                       AVG(p.discount_percent_on_batch) AS avg_discount_percent_on_batch,
                       SUM(sd.profit_loss) AS profit_loss
                """ + fromAndJoins + whereClause + groupByClause
                + "ORDER BY total_sale DESC, u.username ASC LIMIT " + maxRows;

        try {
            Long totalCount = jdbcTemplate.queryForObject(countSql, Long.class);
            printLog("sql\n");
            printLog(dataSql);

            List rows = new ArrayList<>();
            jdbcTemplate.query(dataSql, rs -> {
                Map<String, Object> m = new LinkedHashMap<>();
                int isActive = rs.getInt("user_status");
                m.put("userId", rs.getLong("user_id"));
                m.put("username", rs.getString("username"));
                m.put("sale", rs.getBigDecimal("total_sale"));
                m.put("saleCount", rs.getInt("sale_count"));
                m.put("status", isActive == 1 ? "Active" : "Inactive");
                m.put("purchaseAmount", rs.getBigDecimal("total_purchase_cost"));
                m.put("mrp", rs.getBigDecimal("avg_mrp"));
                m.put("batchAmount", rs.getBigDecimal("avg_batch_amount"));
                m.put("profitPercent", rs.getBigDecimal("avg_profit_percent"));
                m.put("discountPercent", rs.getBigDecimal("avg_discount_percent"));
                m.put("discountPercentOnBatch", rs.getBigDecimal("avg_discount_percent_on_batch"));
                m.put("profitLoss", rs.getBigDecimal("profit_loss"));
                rows.add(m);
            });

            return reportPayload(rows, totalCount);
        } catch (Exception ex) {
            return infoPayload("Unable to load username sale report right now.\n" + ex.getMessage());
        }
    }

    public static Map<String, Object> findBatchesByUserId(
            JdbcTemplate jdbcTemplate,
            String userId,
            String productIds,
            String supplierIds,
            String categoryIds,
            String brandIds,
            String locationIds,
            String startDate,
            String endDate,
            String status
    ) {
        String safeUserIds = sanitizeDigitsCsvOrNull(userId);
        if (safeUserIds == null) {
            return infoPayload("Invalid user");
        }

        Map<String, Object> cfg = AppConfigProperties.getAllConfig();
        int maxRows = toInt(cfg, "max_rows");

        String fromAndJoins = """
                FROM sale_details sd
                INNER JOIN user_name u
                        ON u.userid = sd.created_by
                       AND u.is_deleted = 0
                LEFT JOIN product p
                       ON p.qr_code = sd.qr_code
                      AND p.batch_id = sd.batch_id
                      AND p.is_deleted = 0
                LEFT JOIN product_master pm
                       ON pm.product_id = sd.product_id
                LEFT JOIN product_batch b
                       ON b.batch_id = sd.batch_id
                      AND b.is_deleted = 0
                LEFT JOIN supplier s
                       ON s.supplier_id = b.supplier_id
                """;

        String whereClause = " WHERE u.userid IN(" + safeUserIds + ")"
                + " AND pm.product_id IN(" + productIds + ")"
                + " AND b.supplier_id IN(" + supplierIds + ")"
                + " AND p.category_id IN(" + categoryIds + ")"
                + " AND p.brand_id IN(" + brandIds + ")"
                + " AND u.location_id IN(" + locationIds + ")"
                + " AND u.is_active IN(" + status + ")"
                + " AND sd.created_at BETWEEN " + startDate + " AND " + endDate;

        String groupByClause = """
                 GROUP BY b.batch_id, b.product_id, s.supplier_name, b.supplier_name,
                          b.invoice_no, b.purchase_date, b.manufacturing_date, b.expiry_date,
                          b.purchase_price, b.mrp, b.selling_price, b.quantity_received,
                          b.quantity_available, b.batch_status
                """;

        String countSql = "SELECT COUNT(*) FROM (SELECT b.batch_id "
                + fromAndJoins + whereClause + groupByClause + ") cnt_sub";

        String dataSql = """
                SELECT b.batch_id,
                       b.product_id,
                       u.userid,
                       COALESCE(s.supplier_name, b.supplier_name, '-') AS supplier_name,
                       b.invoice_no,
                       b.purchase_date,
                       b.manufacturing_date,
                       b.expiry_date,
                       b.purchase_price,
                       b.mrp,
                       b.selling_price,
                       b.quantity_received,
                       b.quantity_available,
                       b.batch_status,
                       SUM(sd.line_total) AS sold_amount,
                       SUM(sd.quantity) AS sold_qty
                """ + fromAndJoins + whereClause + groupByClause
                + " ORDER BY b.batch_id DESC LIMIT " + maxRows;

        try {
            Long totalCount = jdbcTemplate.queryForObject(countSql, Long.class);

            printLog("sql\n");
            printLog(dataSql);

            List rows = new ArrayList<>();
            jdbcTemplate.query(dataSql, rs -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("userid", rs.getString("userid"));
                m.put("batchId", rs.getString("batch_id"));
                m.put("productId", rs.getLong("product_id"));
                m.put("supplierName", rs.getString("supplier_name"));
                m.put("invoiceNo", rs.getString("invoice_no"));
                m.put("purchaseDate", rs.getDate("purchase_date"));
                m.put("manufacturingDate", rs.getDate("manufacturing_date"));
                m.put("expiryDate", rs.getDate("expiry_date"));
                m.put("purchasePrice", rs.getBigDecimal("purchase_price"));
                m.put("mrp", rs.getBigDecimal("mrp"));
                m.put("sellingPrice", rs.getBigDecimal("selling_price"));
                m.put("quantityReceived", rs.getBigDecimal("quantity_received"));
                m.put("quantityAvailable", rs.getBigDecimal("quantity_available"));
                m.put("soldQty", rs.getInt("sold_qty"));
                m.put("soldAmount", rs.getBigDecimal("sold_amount"));
                m.put("batchStatus", rs.getString("batch_status"));
                rows.add(m);
            });

            return reportPayload(rows, totalCount);
        } catch (Exception ex) {
            return infoPayload("Unable to load batch details right now.\n" + ex.getMessage());
        }
    }


    public static Map<String, Object> findQrcodeForBatchAndUsername(
            JdbcTemplate jdbcTemplate,
            String batchId, String userId, String productIds, String supplierIds, String categoryIds,
            String brandIds, String locationIds, String startDate, String endDate, String status
    ) {
        Map<String, Object> cfg = AppConfigProperties.getAllConfig();
        int maxRows = toInt(cfg, "max_rows");

        String fromAndJoins = """
                FROM sale_details sd
                INNER JOIN user_name u
                        ON u.userid = sd.created_by
                       AND u.is_deleted = 0
                LEFT JOIN product p
                       ON p.qr_code = sd.qr_code
                      AND p.batch_id = sd.batch_id
                      AND p.is_deleted = 0
                LEFT JOIN product_master pm
                       ON pm.product_id = sd.product_id
                LEFT JOIN product_batch b
                       ON b.batch_id = sd.batch_id
                      AND b.is_deleted = 0
                LEFT JOIN supplier s
                       ON s.supplier_id = b.supplier_id
                LEFT JOIN categories c
                       ON c.category_id = p.category_id
                LEFT JOIN brand br
                       ON br.brand_id = p.brand_id
                """;

        String whereClause = " WHERE u.userid IN(" + userId + ")"
                + " AND sd.batch_id = '" + batchId + "'"
                + " AND sd.product_id IN(" + productIds + ")"
                + " AND b.supplier_id IN(" + supplierIds + ")"
                + " AND p.category_id IN(" + categoryIds + ")"
                + " AND p.brand_id IN(" + brandIds + ")"
                + " AND u.location_id IN(" + locationIds + ")"
                + " AND u.is_active IN(" + status + ")"
                + " AND sd.created_at BETWEEN " + startDate + " AND " + endDate;

        String groupByClause = """
                 GROUP BY sd.qr_code, p.qr_image, b.batch_id, b.product_id,
                          pm.product_name, c.category_name, br.brand_name,
                          s.supplier_name, b.invoice_no,
                          b.purchase_date, b.manufacturing_date, b.expiry_date,
                          p.purchase_amount, b.purchase_price, p.profit_percent,
                          p.mrp, b.mrp, p.discount_percent, p.discount_percent_on_batch,
                          p.batch_amount, b.selling_price, b.quantity_received,
                          b.quantity_available, b.batch_status, p.is_active
                """;

        String countSql = "SELECT COUNT(*) FROM (SELECT sd.qr_code "
                + fromAndJoins + whereClause + groupByClause + ") cnt_sub";

        String dataSql = """
                SELECT sd.qr_code,
                       p.qr_image,
                       b.batch_id,
                       b.product_id,
                       pm.product_name,
                       c.category_name,
                       br.brand_name,
                       s.supplier_name,
                       b.invoice_no,
                       b.purchase_date,
                       b.manufacturing_date,
                       b.expiry_date,
                       p.purchase_amount,
                       b.purchase_price,
                       p.profit_percent,
                       p.mrp,
                       b.mrp AS b_mrp,
                       p.discount_percent,
                       p.discount_percent_on_batch,
                       p.batch_amount,
                       b.selling_price,
                       b.quantity_received,
                       b.quantity_available,
                       b.batch_status,
                       p.is_active,
                       SUM(sd.line_total) AS sold_amount,
                       SUM(sd.quantity) AS sold_qty
                """ + fromAndJoins + whereClause + groupByClause
                + " ORDER BY sd.qr_code ASC LIMIT " + maxRows;

        try {
            Long totalCount = jdbcTemplate.queryForObject(countSql, Long.class);
            printLog("sql\n");
            printLog(dataSql);

            List rows = new ArrayList<>();
            jdbcTemplate.query(dataSql, rs -> {
                Map<String, Object> m = new LinkedHashMap<>();
                byte[] img = rs.getBytes("qr_image");
                String qrImageBase64 = (img != null && img.length > 0)
                        ? "data:image/png;base64," + Base64.getEncoder().encodeToString(img)
                        : "";
                int active = rs.getInt("is_active");

                m.put("qrCode", rs.getString("qr_code"));
                m.put("qrImageBase64", qrImageBase64);
                m.put("batchId", rs.getString("batch_id"));
                m.put("productId", rs.getLong("product_id"));
                m.put("productName", rs.getString("product_name"));
                m.put("categoryName", rs.getString("category_name"));
                m.put("brandName", rs.getString("brand_name"));
                m.put("supplierName", rs.getString("supplier_name"));
                m.put("invoiceNo", rs.getString("invoice_no"));
                m.put("purchaseDate", rs.getDate("purchase_date"));
                m.put("manufacturingDate", rs.getDate("manufacturing_date"));
                m.put("expiryDate", rs.getDate("expiry_date"));
                m.put("purchaseAmount", rs.getBigDecimal("purchase_amount"));
                m.put("purchasePrice", rs.getBigDecimal("purchase_price"));
                m.put("profitPercent", rs.getBigDecimal("profit_percent"));
                m.put("mrp", rs.getBigDecimal("mrp"));
                m.put("bMrp", rs.getBigDecimal("b_mrp"));
                m.put("discountPercent", rs.getBigDecimal("discount_percent"));
                m.put("discountPercentOnBatch", rs.getBigDecimal("discount_percent_on_batch"));
                m.put("batchAmount", rs.getBigDecimal("batch_amount"));
                m.put("sellingPrice", rs.getBigDecimal("selling_price"));
                m.put("quantityReceived", rs.getBigDecimal("quantity_received"));
                m.put("quantityAvailable", rs.getBigDecimal("quantity_available"));
                m.put("batchStatus", rs.getString("batch_status"));
                m.put("status", active == 1 ? "Active" : "Inactive");
                m.put("soldQty", rs.getInt("sold_qty"));
                m.put("soldAmount", rs.getBigDecimal("sold_amount"));
                m.put("saleAmount", rs.getBigDecimal("sold_amount"));
                rows.add(m);
            });
            return reportPayload(rows, totalCount);
        } catch (Exception ex) {
            printLog(ex.getMessage());
            return infoPayload("Unable to load batch details right now ):");
        }
    }

    public static Map<String, Object> findUsernameBills(
            JdbcTemplate jdbcTemplate,
            String userId,
            String productIds,
            String supplierIds,
            String categoryIds,
            String brandIds,
            String locationIds,
            String startDate,
            String endDate,
            String status
    ) {
        String safeUserIds = sanitizeDigitsCsvOrNull(userId);
        if (safeUserIds == null) {
            return infoPayload("Invalid user");
        }

        Map<String, Object> cfg = AppConfigProperties.getAllConfig();
        int maxRows = toInt(cfg, "max_rows");

        String fromAndJoins = """
                FROM sale_details sd
                INNER JOIN sale
                        ON sale.bill_number = sd.bill_number
                INNER JOIN product p
                        ON p.qr_code = sd.qr_code
                       AND p.batch_id = sd.batch_id
                       AND p.is_deleted = 0
                INNER JOIN product_master pm
                        ON pm.product_id = p.product_id
                INNER JOIN product_batch b
                        ON b.batch_id = sd.batch_id
                       AND b.is_deleted = 0
                LEFT JOIN supplier s
                       ON s.supplier_id = b.supplier_id
                LEFT JOIN user_name u
                       ON u.userid = sd.created_by
                """;

        String whereClause = " WHERE u.userid IN(" + safeUserIds + ")"
                + (productIds != null && !productIds.isBlank() ? " AND pm.product_id IN(" + productIds + ")" : "")
                + (supplierIds != null && !supplierIds.isBlank() ? " AND b.supplier_id IN(" + supplierIds + ")" : "")
                + (categoryIds != null && !categoryIds.isBlank() ? " AND p.category_id IN(" + categoryIds + ")" : "")
                + (brandIds != null && !brandIds.isBlank() ? " AND p.brand_id IN(" + brandIds + ")" : "")
                + (locationIds != null && !locationIds.isBlank() ? " AND u.location_id IN(" + locationIds + ")" : "")
                + (status != null && !status.isBlank() ? " AND u.is_active IN(" + status + ")" : "")
                + (startDate != null && !startDate.isBlank() && endDate != null && !endDate.isBlank()
                ? " AND sd.created_at BETWEEN " + startDate + " AND " + endDate : "");

        String groupByClause = """
                 GROUP BY sale.bill_number, pm.product_name, u.username
                """;

        String countSql = "SELECT COUNT(*) FROM (SELECT sale.bill_number "
                + fromAndJoins + whereClause + groupByClause + ") cnt_sub";

        String innerSql = """
                SELECT sale.bill_number,
                       pm.product_name,
                       u.username AS username,
                       SUM(sd.sale_price) AS sale_price,
                       SUM(p.mrp) AS mrp
                """ + fromAndJoins + whereClause + groupByClause
                + " ORDER BY sale.bill_number DESC LIMIT " + maxRows;

        String dataSql = """
                SELECT t.bill_number,
                       s_img.bill_image,
                       t.product_name,
                       t.username,
                       t.sale_price,
                       t.mrp
                FROM (""" + innerSql + """
                ) t
                LEFT JOIN sale s_img
                       ON s_img.bill_number = t.bill_number
                ORDER BY t.bill_number DESC
                """;

        try {
            Long totalCount = jdbcTemplate.queryForObject(countSql, Long.class);

            printLog("sql\n");
            printLog(dataSql);

            List rows = new ArrayList<>();
            jdbcTemplate.query(dataSql, rs -> {
                byte[] imgBytes = rs.getBytes("bill_image");
                String billImageBase64 = (imgBytes != null && imgBytes.length > 0)
                        ? "data:image/png;base64," + Base64.getEncoder().encodeToString(imgBytes)
                        : "";

                String billNumber = rs.getString("bill_number");
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("billNo", billNumber);
                m.put("productName", rs.getString("product_name"));
                m.put("username", rs.getString("username"));
                m.put("billImageBase64", billImageBase64);
                m.put("saleAmount", rs.getBigDecimal("sale_price"));
                m.put("mrp", rs.getBigDecimal("mrp"));
                rows.add(m);
            });

            return reportPayload(rows, totalCount);
        } catch (Exception ex) {
            return infoPayload("Unable to load bill details right now.\n" + ex.getMessage());
        }
    }
}