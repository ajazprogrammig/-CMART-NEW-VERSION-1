package com.coe.service;

import com.coe.controller.ApiRoutes;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

import static com.coe.util.Common.*;

@Service
public class RequestGateService {

    public static final String SESSION_TOKEN_ATTR = "SESSION_TOKEN";
    public static final String SESSION_USER_ID_ATTR = "UserId";
    public static final String SESSION_USER_KEY_ATTR = "LOGGED_IN_USER";
    private static final String REQ_ACTOR_ATTR = "CMART_RESOLVED_ACTOR";

    @PersistenceContext
    private EntityManager em;

    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate transactionTemplate;
    private final JsonMapper jsonMapper = new JsonMapper();

    public RequestGateService(JdbcTemplate jdbcTemplate, PlatformTransactionManager transactionManager) {
        this.jdbcTemplate = jdbcTemplate;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    public record GateDecision(
            boolean handled,
            String viewOrRedirect,
            int statusCode,
            Object responseBody
    ) {
        public static GateDecision proceedTrueActivity() {
            return new GateDecision(false, null, 200, null);
        }

        public static GateDecision redirect(String target) {
            return new GateDecision(true, "redirect:" + target, 302, null);
        }

        public static GateDecision json(int statusCode, Object body) {
            return new GateDecision(true, null, statusCode, body);
        }
    }

    public GateDecision enforceIncoming(HttpServletRequest request,
                                        HttpServletResponse response,
                                        HttpSession session,
                                        String method,
                                        String uri,
                                        String rawBody,
                                        String createdByHeader) {
        Integer actor = resolveActor(request, session);
        if (request != null && actor != null) {
            request.setAttribute(REQ_ACTOR_ATTR, actor);
        }
        printLog("actor");
        printLog(actor + "");
        saveRequestLog(uri, method, rawBody, actor, "INCOMING");

        boolean isLoginEndpoint = isLoginUri(uri);

        if (isLoginEndpoint && ("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method))) {
            Map<String, Object> parsed = parseJsonObject(rawBody);
            if (parsed == null || !hasExactKeys(parsed, Set.of("emailId", "password"))) {
                saveRequestLog(uri, method, rawBody, actor, "REJECTED_EXTRA_OR_MISSING_LOGIN_KEYS");
                return GateDecision.redirect(ApiRoutes.ROUTE_ROOT);
            }
        }

        if (!isLoginEndpoint && hasBody(method, rawBody)) {
            Map<String, Object> parsed = parseJsonObject(rawBody);
            if (parsed == null) {
                return GateDecision.json(400, Map.of("error", "Invalid JSON request body"));
            }
            Set<String> allowedKeys = allowedRequestKeysForUri(uri);
            if (allowedKeys != null && !hasOnlyAllowedKeys(parsed, allowedKeys)) {
                return GateDecision.json(400, Map.of("error", "Unexpected extra key(s) in request JSON"));
            }
        }

        if (!isLoginEndpoint && requiresActiveSession(method, uri)) {
            String token = extractSessionToken(request, session);
            if (token == null || token.isBlank() || !isActiveSessionTokenInDb(token)) {
                return GateDecision.redirect(ApiRoutes.ROUTE_ROOT);
            }
            if (!isScreenUriAllowedForSession(session, uri)) {
                return GateDecision.json(403, Map.of("error", "Access denied for screen URI: " + uri));
            }
        }

        return executeTrueActivity(request, response, session, method, uri, rawBody, actor);
    }

    public void saveRequestLog(String uri, String method, String payload, Integer createdBy, String direction) {
        String safeEndpoint = (uri == null || uri.isBlank()) ? ApiRoutes.ROUTE_ROOT : uri;
        if (safeEndpoint.length() > 150) {
            safeEndpoint = safeEndpoint.substring(0, 150);
        }

        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("direction", direction);
        envelope.put("method", method);
        envelope.put("payload", payload == null ? "" : payload);

        try {
            jsonMapper.writeValueAsString(envelope);
        } catch (Exception ignored) {
        }
    }

    public void recordAndValidateOutgoingResponse(HttpServletRequest request,
                                                  HttpServletResponse response,
                                                  HttpSession session,
                                                  String method,
                                                  String uri,
                                                  Object responseBody,
                                                  String createdByHeader) {
        Integer actor = resolveActor(request, session);

        boolean isLogoutUri = uri != null && uri.endsWith("/auth/logout");
        if (!isLoginUri(uri) && !isLogoutUri && requiresActiveSession(method, uri)) {
            String token = extractSessionToken(request, session);
            if (token == null || token.isBlank() || !isActiveSessionTokenInDb(token)) {
                if (response != null && !response.isCommitted()) {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                }
            }
        }

        String serialized;
        try {
            serialized = responseBody == null ? "" : jsonMapper.writeValueAsString(responseBody);
        } catch (Exception e) {
            serialized = String.valueOf(responseBody);
        }

        saveRequestLog(uri, method, serialized, actor, "OUTGOING_RESPONSE");
    }

    public GateDecision executeTrueActivity(HttpServletRequest request,
                                            HttpServletResponse response,
                                            HttpSession session,
                                            String method,
                                            String uri,
                                            String rawBody,
                                            Integer actor) {
        if (isLoginUri(uri) && ("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method))) {
            Map<String, Object> creds = parseJsonObject(rawBody);
            if (creds == null || creds.get("emailId") == null) {
                return GateDecision.json(400, Map.of("authenticated", false, "message", "emailId and password are required"));
            }
            String usernameOrEmail = String.valueOf(creds.get("emailId")).trim();
            String rawPwd = creds.get("password") == null ? "" : String.valueOf(creds.get("password")).trim();
            String computedHash = sha256(rawPwd);
            String passwordToMatch = rawPwd.matches("^[0-9a-fA-F]{64}$") ? rawPwd.toLowerCase() : computedHash;

            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery(
                            "SELECT userid, username, email_id, user_type FROM user_name " +
                                    "WHERE (username = :u OR email_id = :u) " +
                                    "AND password_hash = :ph AND is_active = 1 AND is_deleted = 0 LIMIT 1")
                    .setParameter("u", usernameOrEmail)
                    .setParameter("ph", passwordToMatch)
                    .getResultList();

            if (rows.isEmpty()) {
                return GateDecision.json(401, Map.of("authenticated", false, "message", "Invalid credentials"));
            }

            Object[] userRow = rows.get(0);
            final Long userId = ((Number) userRow[0]).longValue();
            String dbUsername = String.valueOf(userRow[1]);
            String dbEmail = String.valueOf(userRow[2]);
            Long userTypeId = ((Number) userRow[3]).longValue();

            @SuppressWarnings("unchecked")
            List<String> allowedScreens = em.createNativeQuery(
                            "SELECT screen_key FROM screen_access WHERE user_type = :ut AND is_allowed = 1 ORDER BY id ASC")
                    .setParameter("ut", userTypeId)
                    .getResultList();

            String token = UUID.randomUUID().toString().replace("-", "") +
                    UUID.randomUUID().toString().replace("-", "");
            if (token.length() > 128) {
                token = token.substring(0, 128);
            }
            final String sessionToken = token;

            String rawDeviceInfo = Optional.ofNullable(request != null ? request.getHeader("User-Agent") : null).orElse("UNKNOWN");
            if (rawDeviceInfo.length() > 255) {
                rawDeviceInfo = rawDeviceInfo.substring(0, 255);
            }
            final String deviceInfo = rawDeviceInfo;

            final String sessionDetailsJson = "{\"UserId\":" + userId + ",\"username\":\"" + escapeJson(dbUsername) + "\"}";

            transactionTemplate.executeWithoutResult(status ->
                    em.createNativeQuery(
                                    "INSERT INTO login (user_id, login_time, session_datails, session_token, is_active, device_info) " +
                                            "VALUES (:userId, NOW(3), CAST(:sessionDetails AS JSON), :sessionToken, 1, :deviceInfo)")
                            .setParameter("userId", userId)
                            .setParameter("sessionDetails", sessionDetailsJson)
                            .setParameter("sessionToken", sessionToken)
                            .setParameter("deviceInfo", deviceInfo)
                            .executeUpdate()
            );

            int maxInactive = resolveMaxInactiveInterval();
            if (session != null) {
                try {
                    session.setAttribute(SESSION_USER_KEY_ATTR, dbEmail);
                    session.setAttribute(SESSION_USER_ID_ATTR, userId);
                    session.setAttribute("USER_TYPE_ID", userTypeId);
                    session.setAttribute("ALLOWED_SCREENS", allowedScreens);
                    session.setAttribute(SESSION_TOKEN_ATTR, sessionToken);
                    session.setMaxInactiveInterval(maxInactive);
                } catch (IllegalStateException ignored) {
                }
            }
            if (request != null) {
                request.setAttribute(REQ_ACTOR_ATTR, userId.intValue());
            }

            if (response != null) {
                Cookie cookie = new Cookie(SESSION_TOKEN_ATTR, sessionToken);
                cookie.setHttpOnly(true);
                cookie.setPath("/");
                cookie.setMaxAge(maxInactive);
                response.addCookie(cookie);
                response.setHeader("X-Session-Token", sessionToken);
            }

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("authenticated", true);
            body.put("success", true);
            body.put("sessionToken", sessionToken);
            body.put("userId", userId);
            body.put("userTypeId", userTypeId);
            return GateDecision.json(200, body);
        }

        return GateDecision.proceedTrueActivity();
    }

    public boolean isActiveSessionTokenInDb(String sessionToken) {
        if (sessionToken == null || sessionToken.isBlank()) {
            return false;
        }
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(1) FROM login WHERE session_token = ? AND is_active = 1 AND log_out_time IS NULL",
                Long.class,
                sessionToken.trim()
        );
        return count != null && count > 0;
    }

    private boolean isLoginUri(String uri) {
        return uri != null && ApiRoutes.API_AUTH_LOGIN.equals(uri);
    }

    private boolean requiresActiveSession(String method, String uri) {
        if ("GET".equalsIgnoreCase(method) && uri != null) {
            if (ApiRoutes.ROUTE_ROOT.equals(uri)
                    || uri.startsWith("/css/")
                    || uri.startsWith("/js/")
                    || uri.startsWith("/images/")) {
                return false;
            }
        }
        return !isLoginUri(uri);
    }

    public boolean isScreenUriAllowedForSession(HttpSession session, String uri) {
        if (session == null || uri == null) return true;
        if (uri.startsWith("/css/") || uri.startsWith("/js/") || uri.startsWith("/images/") || "/".equals(uri)) {
            return true;
        }
        Object utObj = safeGetAttribute(session, "USER_TYPE_ID");
        if (utObj == null) return true;

        long userTypeId = ((Number) utObj).longValue();
        List<Object> flags = jdbcTemplate.queryForList(
                "SELECT is_allowed FROM screen_access WHERE user_type = ? AND screen_uri = ? LIMIT 1",
                Object.class,
                userTypeId,
                uri
        );

        if (!flags.isEmpty() && flags.get(0) != null) {
            Object val = flags.get(0);
            if (val instanceof Boolean b) return b;
            if (val instanceof Number n) return n.intValue() == 1;
            String s = val.toString().trim().toLowerCase();
            return "1".equals(s) || "true".equals(s);
        }
        return true;
    }

    private String extractSessionToken(HttpServletRequest request, HttpSession session) {
        if (request != null) {
            String headerToken = request.getHeader("X-Session-Token");
            if (headerToken != null && !headerToken.isBlank()) {
                return headerToken.trim();
            }
            Cookie[] cookies = request.getCookies();
            if (cookies != null) {
                for (Cookie c : cookies) {
                    if (SESSION_TOKEN_ATTR.equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                        return c.getValue().trim();
                    }
                }
            }
        }
        Object attr = safeGetAttribute(session, SESSION_TOKEN_ATTR);
        if (attr != null && !attr.toString().isBlank()) {
            return attr.toString().trim();
        }
        return null;
    }

    private boolean hasBody(String method, String rawBody) {
        return rawBody != null && !rawBody.isBlank();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseJsonObject(String rawBody) {
        if (rawBody == null || rawBody.isBlank()) return null;
        try {
            Object obj = jsonMapper.readValue(rawBody, Object.class);
            if (obj instanceof Map<?, ?> map) {
                Map<String, Object> out = new LinkedHashMap<>();
                for (Map.Entry<?, ?> e : map.entrySet()) {
                    if (e.getKey() != null) {
                        out.put(e.getKey().toString(), e.getValue());
                    }
                }
                return out;
            }
            return null;
        } catch (Exception e) {
            return null;
        }
    }

    private boolean hasExactKeys(Map<String, Object> map, Set<String> requiredKeys) {
        return map != null && map.keySet().equals(requiredKeys);
    }

    private boolean hasOnlyAllowedKeys(Map<String, Object> map, Set<String> allowedKeys) {
        return map != null && allowedKeys.containsAll(map.keySet());
    }

    private Set<String> allowedRequestKeysForUri(String uri) {
        if (ApiRoutes.API_CATEGORIES.equals(uri)) {
            return Set.of("categoryName", "categoryCode", "isActive");
        }
        if (ApiRoutes.API_LOCATIONS.equals(uri)) {
            return Set.of("country", "state", "district", "city", "pincode", "localArea",
                    "districtCode", "stateCode", "isActive");
        }
        if (ApiRoutes.API_INVENTORY_PRODUCTS_BATCH.equals(uri)) {
            return Set.of("productName", "categoryName", "categoryCode", "brandName", "brandCode", "supplierName", "invoiceNo",
                    "purchaseDateTime", "manufacturingDateTime", "expiryDateTime", "stockQty", "numberOfProduct", "purchaseAmount",
                    "profitPercentage", "mrp", "discountPercentage", "saleAmount", "discountPercentOnBatch", "batchAmount");
        }
        if (ApiRoutes.API_SUPPLIERS.equals(uri)) {
            return Set.of("supplierName", "supplierCode", "contactPerson", "mobile", "email", "locationId", "isActive");
        }
        if (ApiRoutes.API_SALES.equals(uri)) {
            return Set.of("items", "billNumber", "totalAmount");
        }
        if (ApiRoutes.API_BRANDS.equals(uri)) {
            return Set.of("brandName", "brandCode", "isActive");
        }
        if (ApiRoutes.API_USERS.equals(uri)) {
            return Set.of("username", "emailId", "password", "userType", "locationId", "isActive");
        }
        if (ApiRoutes.API_SCAN_RELAY.equals(uri)) {
            return Set.of("qrCode", "q_rcode", "productId", "productName", "mrp", "salePrice", "userid", "status");
        }
        return null;
    }

    private static Object safeGetAttribute(HttpSession session, String name) {
        if (session == null) return null;
        try {
            return session.getAttribute(name);
        } catch (IllegalStateException ignored) {
            return null;
        }
    }

    public static Integer resolveActor(HttpSession session) {
        Object uid = safeGetAttribute(session, SESSION_USER_ID_ATTR);
        if (uid != null) {
            if (uid instanceof Number num) return num.intValue();
            String s = uid.toString().trim();
            if (!s.isEmpty()) {
                try {
                    return Integer.parseInt(s);
                } catch (NumberFormatException ignored) {
                    return null;
                }
            }
        }
        return null;
    }

    private static Integer resolveActor(HttpServletRequest request, HttpSession session) {
        Integer fromSession = resolveActor(session);
        if (fromSession != null) {
            return fromSession;
        }
        if (request != null) {
            Object reqActor = request.getAttribute(REQ_ACTOR_ATTR);
            if (reqActor instanceof Number num) {
                return num.intValue();
            }
            if (reqActor != null) {
                try {
                    return Integer.parseInt(reqActor.toString().trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return null;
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
        } catch (Exception e) {
            return input;
        }
    }

    private String escapeJson(String s) {
        return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
