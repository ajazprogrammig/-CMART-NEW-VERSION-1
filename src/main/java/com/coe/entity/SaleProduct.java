package com.coe.entity;

import com.coe.util.AppConfigProperties;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.coe.util.Common.*;

public class SaleProduct {

    private static final JsonMapper MAPPER = new JsonMapper();
    private static final TypeReference<LinkedHashMap<String, Object>> MAP_TYPE = new TypeReference<>() {};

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
                    + "    SELECT DISTINCT pm.product_id, pm.product_name,\n"
                    + "                    u.userid, u.username,\n"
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
            "(SELECT product_id, userid, supplier_id, category_id, brand_id,\n"
                    + "        JSON_ARRAYAGG(JSON_OBJECT('id', location_id, 'label', location_label)) AS location_arr\n"
                    + " FROM (SELECT DISTINCT product_id, userid, supplier_id, category_id, brand_id, location_id, location_label\n"
                    + "       FROM base_facts) l_distinct\n"
                    + " GROUP BY product_id, userid, supplier_id, category_id, brand_id) l_lvl";

    private static final String TREE_BRAND_LEVEL =
            "(SELECT b_node.product_id, b_node.userid, b_node.supplier_id, b_node.category_id,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            b_node.brand_name,\n"
                    + "            JSON_OBJECT('id', b_node.brand_id, 'locations', COALESCE(l_lvl.location_arr, JSON_ARRAY()))\n"
                    + "        ) AS brand_map\n"
                    + " FROM (SELECT DISTINCT product_id, userid, supplier_id, category_id, brand_id, brand_name\n"
                    + "       FROM base_facts) b_node\n"
                    + " LEFT JOIN " + TREE_LOCATION_LEVEL + "\n"
                    + "        ON l_lvl.product_id = b_node.product_id AND l_lvl.userid = b_node.userid\n"
                    + "       AND l_lvl.supplier_id = b_node.supplier_id AND l_lvl.category_id = b_node.category_id\n"
                    + "       AND l_lvl.brand_id = b_node.brand_id\n"
                    + " GROUP BY b_node.product_id, b_node.userid, b_node.supplier_id, b_node.category_id) b_lvl";

    private static final String TREE_CATEGORY_LEVEL =
            "(SELECT c_node.product_id, c_node.userid, c_node.supplier_id,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            c_node.category_name,\n"
                    + "            JSON_OBJECT('id', c_node.category_id, 'children', COALESCE(b_lvl.brand_map, JSON_OBJECT()))\n"
                    + "        ) AS category_map\n"
                    + " FROM (SELECT DISTINCT product_id, userid, supplier_id, category_id, category_name\n"
                    + "       FROM base_facts) c_node\n"
                    + " LEFT JOIN " + TREE_BRAND_LEVEL + "\n"
                    + "        ON b_lvl.product_id = c_node.product_id AND b_lvl.userid = c_node.userid\n"
                    + "       AND b_lvl.supplier_id = c_node.supplier_id AND b_lvl.category_id = c_node.category_id\n"
                    + " GROUP BY c_node.product_id, c_node.userid, c_node.supplier_id) c_lvl";

    private static final String TREE_SUPPLIER_LEVEL =
            "(SELECT s_node.product_id, s_node.userid,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            s_node.supplier_name,\n"
                    + "            JSON_OBJECT('id', s_node.supplier_id, 'children', COALESCE(c_lvl.category_map, JSON_OBJECT()))\n"
                    + "        ) AS supplier_map\n"
                    + " FROM (SELECT DISTINCT product_id, userid, supplier_id, supplier_name\n"
                    + "       FROM base_facts) s_node\n"
                    + " LEFT JOIN " + TREE_CATEGORY_LEVEL + "\n"
                    + "        ON c_lvl.product_id = s_node.product_id AND c_lvl.userid = s_node.userid\n"
                    + "       AND c_lvl.supplier_id = s_node.supplier_id\n"
                    + " GROUP BY s_node.product_id, s_node.userid) s_lvl";

    private static final String TREE_USER_LEVEL =
            "(SELECT u_node.product_id,\n"
                    + "        JSON_OBJECTAGG(\n"
                    + "            u_node.username,\n"
                    + "            JSON_OBJECT('id', u_node.userid, 'children', COALESCE(s_lvl.supplier_map, JSON_OBJECT()))\n"
                    + "        ) AS user_map\n"
                    + " FROM (SELECT DISTINCT product_id, userid, username\n"
                    + "       FROM base_facts) u_node\n"
                    + " LEFT JOIN " + TREE_SUPPLIER_LEVEL + "\n"
                    + "        ON s_lvl.product_id = u_node.product_id AND s_lvl.userid = u_node.userid\n"
                    + " GROUP BY u_node.product_id) u_lvl";


    private static String buildProductSaleDropdownTreeSql() {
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
                + "SELECT JSON_OBJECT('Product', IF(p_lvl.product_map IS NULL, JSON_OBJECT(), p_lvl.product_map)) AS Product_dropdown_tree\n"
                + "FROM (\n"
                + "    SELECT JSON_OBJECTAGG(\n"
                + "        pm_node.product_name,\n"
                + "        JSON_OBJECT('id', pm_node.product_id, 'children', COALESCE(u_lvl.user_map, JSON_OBJECT()))\n"
                + "    ) AS product_map\n"
                + "    FROM (SELECT DISTINCT product_id, product_name FROM base_facts) pm_node\n"
                + "    LEFT JOIN " + TREE_USER_LEVEL + " ON u_lvl.product_id = pm_node.product_id\n"
                + ") p_lvl /* max_units=" + maxUnits + " */";
    }

    public static Map<String, Object> findAllSaleRowsForDropdowns(JdbcTemplate jdbcTemplate) {
        String sql = buildProductSaleDropdownTreeSql();
        List<String> jsonRows = jdbcTemplate.query(
                sql,
                (rs, rowNum) -> rs.getString("Product_dropdown_tree")
        );

        String rawJson = jsonRows.isEmpty() ? null : jsonRows.get(0);
        if (rawJson == null || rawJson.isBlank()) {
            return Map.of("Product", new LinkedHashMap<>());
        }

        try {
            return MAPPER.readValue(rawJson, MAP_TYPE);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to parse Product_dropdown_tree JSON", e);
        }
    }

    public static Map<String, Object> searchProductWiseSale(
            JdbcTemplate jdbcTemplate,
            String productIds,
            String userIds,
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
                INNER JOIN product p ON p.qr_code = sd.qr_code
                INNER JOIN product_master pm ON pm.product_id = p.product_id
                LEFT JOIN product_batch b ON b.batch_id = p.batch_id
                LEFT JOIN user_name u ON u.userid = sd.created_by
                """;

        String whereClause = " WHERE pm.product_id IN(" + productIds + ")"
                + " AND sd.created_by IN(" + userIds + ")"
                + " AND b.supplier_id IN(" + supplierIds + ")"
                + " AND p.category_id IN(" + categoryIds + ")"
                + " AND p.brand_id IN(" + brandIds + ")"
                + " AND u.location_id IN(" + locationIds + ")"
                + " AND pm.is_active IN(" + status + ")"
                + " AND sd.created_at BETWEEN " + startDate + " AND " + endDate;

        String groupByClause = " GROUP BY pm.product_id, pm.product_name, pm.is_active ";

        String countSql = "SELECT COUNT(*) FROM (SELECT pm.product_id "
                + fromAndJoins + whereClause + groupByClause + ") cnt_sub";

        String dataSql = """
                SELECT pm.product_id,
                       pm.product_name,
                       SUM(p.sale_amount) AS total_sale,
                       COUNT(DISTINCT sd.id) AS sale_count,
                       pm.is_active AS product_status,
                       AVG(b.purchase_price) AS avg_purchase_amount,
                       AVG(p.mrp) AS avg_mrp,
                       AVG(p.batch_amount) AS avg_batch_amount,
                       AVG(p.profit_percent) AS avg_profit_percent,
                       AVG(p.discount_percent) AS avg_discount_percent,
                       AVG(p.discount_percent_on_batch) AS avg_discount_percent_on_batch,
                       SUM(sd.profit_loss) AS profit_loss,
                       SUM(sd.purchase_price * sd.quantity) AS total_purchase_cost
                """ + fromAndJoins + whereClause + groupByClause
                + "ORDER BY total_sale DESC, pm.product_name ASC LIMIT " + maxRows;

        try {
            Long totalCount = jdbcTemplate.queryForObject(countSql, Long.class);

            printLog("sql\n");
            printLog(dataSql);

            List rows = new ArrayList<>();
            jdbcTemplate.query(dataSql, rs -> {
                Map<String, Object> m = new LinkedHashMap<>();
                int isActive = rs.getInt("product_status");
                m.put("productId", rs.getLong("product_id"));
                m.put("productName", rs.getString("product_name"));
                m.put("sale", rs.getBigDecimal("total_sale"));
                m.put("saleCount", rs.getInt("sale_count"));
                m.put("status", isActive == 1 ? "Active" : "Inactive");
                m.put("purchaseAmount", rs.getBigDecimal("total_purchase_cost"));
                m.put("avgPurchaseAmount", rs.getBigDecimal("avg_purchase_amount"));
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
            return infoPayload("Unable to load sale report right now.\n" + ex.getMessage());
        }
    }

    public static Map<String, Object> findBatchesByProductId(
            JdbcTemplate jdbcTemplate,
            String productId,
            String userIds,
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

        String whereClause = " WHERE pm.product_id IN(" + productId + ")"
                + " AND sd.created_by IN(" + userIds + ")"
                + " AND b.supplier_id IN(" + supplierIds + ")"
                + " AND p.category_id IN(" + categoryIds + ")"
                + " AND p.brand_id IN(" + brandIds + ")"
                + " AND u.location_id IN(" + locationIds + ")"
                + " AND pm.is_active IN(" + status + ")"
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
                       s.supplier_name,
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

    public static Map<String, Object> findQrcodeForBatchAndProduct(
            JdbcTemplate jdbcTemplate,
            String batchId,
            String productId,
            String userIds,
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

        String whereClause = " WHERE u.userid IN(" + userIds + ")"
                + " AND sd.batch_id = '" + batchId + "'"
                + " AND sd.product_id IN(" + productId + ")"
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

    public static Map<String, Object> findProductsBill(
            JdbcTemplate jdbcTemplate,
            String productId,
            String userIds,
            String supplierIds,
            String categoryIds,
            String brandIds,
            String locationIds,
            String startDate,
            String endDate,
            String status
    ) {
        String safeProductIds = sanitizeDigitsCsvOrNull(productId);
        if (safeProductIds == null) {
            return infoPayload("Invalid product");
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

        String whereClause = " WHERE pm.product_id IN(" + safeProductIds + ")"
                + " AND sd.created_by IN(" + userIds + ")"
                + " AND b.supplier_id IN(" + supplierIds + ")"
                + " AND p.category_id IN(" + categoryIds + ")"
                + " AND p.brand_id IN(" + brandIds + ")"
                + " AND u.location_id IN(" + locationIds + ")"
                + " AND pm.is_active IN(" + status + ")"
                + " AND sd.created_at BETWEEN " + startDate + " AND " + endDate;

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
