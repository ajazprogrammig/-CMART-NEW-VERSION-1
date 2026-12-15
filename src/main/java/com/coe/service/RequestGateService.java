package com.coe.service;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import static com.coe.util.Common.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Service
public class RequestGateService {

    public static final String SESSION_TOKEN_ATTR = "SESSION_TOKEN";
    public static final String SESSION_USER_ID_ATTR = "UserId";
    public static final String SESSION_USER_KEY_ATTR = "LOGGED_IN_USER";

    @PersistenceContext
    private EntityManager em;

    private final JsonMapper jsonMapper = new JsonMapper();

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

    /**
     * Central entry point for every incoming request before true activity runs.
     */
    @Transactional
    public GateDecision enforceIncoming(HttpServletRequest request,
                                        HttpSession session,
                                        String method,
                                        String uri,
                                        String rawBody,
                                        String createdByHeader) {
        String actor = resolveActor(session, createdByHeader);
        printLog("actor");
        printLog(actor);
        saveRequestLog(uri, method, rawBody, actor, "INCOMING");

        boolean isLoginEndpoint = isLoginUri(uri);

        // 3. Login URI strict payload rule: ONLY {"emailId": ..., "password": ...} allowed
        if (isLoginEndpoint && ("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method))) {
            printLog("3. Login URI strict payload rule: ONLY {\"emailId\": ..., \"password\": ...} allowed check start...");
            Map<String, Object> parsed = parseJsonObject(rawBody);
            printLog("parsed");
            printLog(parsed + "");
            if (parsed == null || !hasExactKeys(parsed, Set.of("emailId", "password"))) {
                printLog("3. Login URI strict payload rule: ONLY {\"emailId\": ..., \"password\": ...} allowed ):");
                saveRequestLog(uri, method, rawBody, actor, "REJECTED_EXTRA_OR_MISSING_LOGIN_KEYS");
                return GateDecision.redirect("/");
            }
        }

        // 4. General request JSON key validation for non-login write endpoints with JSON body
        if (!isLoginEndpoint && hasBody(method, rawBody)) {
            printLog("General request JSON key validation for non-login write endpoints with JSON body Start......");
            Map<String, Object> parsed = parseJsonObject(rawBody);
            if (parsed == null) {
                return GateDecision.json(400, Map.of("error", "Invalid JSON request body"));
            }
            Set<String> allowedKeys = allowedRequestKeysForUri(uri);
            printLog("parsed JSON");
            printLog(parsed + "");
            printLog("allowedKeys");
            printLog(allowedKeys + "");
            if (allowedKeys != null && !hasOnlyAllowedKeys(parsed, allowedKeys)) {
                return GateDecision.json(400, Map.of("error", "Unexpected extra key(s) in request JSON"));
            }
        }

        // 2. If URI is not login/, validate active session & session_token against `login` table
        if (!isLoginEndpoint && requiresActiveSession(method, uri)) {
            String token = extractSessionToken(request, session);
            printLog("token");
            printLog(token);
            if (token == null || token.isBlank() || !isActiveSessionTokenInDb(token)) {
                return GateDecision.redirect("/");
            }
            if (!isScreenUriAllowedForSession(session, uri)) {
                return GateDecision.json(403, Map.of("error", "Access denied for screen URI: " + uri));
            }
        }

        // 5. All checks passed -> run true activity
        return executeTrueActivity(request, session, method, uri, rawBody, actor);
    }

    /**
     * Saves both request and response payloads into `request_log`.
     */
    @Transactional
    public void saveRequestLog(String uri, String method, String payload, String createdBy, String direction) {
        String safeEndpoint = (uri == null || uri.isBlank()) ? "/" : uri;
        if (safeEndpoint.length() > 150) {
            safeEndpoint = safeEndpoint.substring(0, 150);
        }

        String safeCreatedBy = (createdBy == null || createdBy.isBlank()) ? "Login" : createdBy.trim();
        if (safeCreatedBy.length() > 100) {
            safeCreatedBy = safeCreatedBy.substring(0, 100);
        }

        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("direction", direction);
        envelope.put("method", method);
        envelope.put("payload", payload == null ? "" : payload);

        String jsonText;
        try {
            jsonText = jsonMapper.writeValueAsString(envelope);
        } catch (Exception e) {
            jsonText = "{\"direction\":\"" + direction + "\",\"method\":\"" + method + "\"}";
        }

//        em.createNativeQuery(
//                        "INSERT INTO request_log (created_by, created_datetime, endpoint, request_json) " +
//                                "VALUES (:createdBy, :createdDatetime, :endpoint, :requestJson)")
//                .setParameter("createdBy", safeCreatedBy)
//                .setParameter("createdDatetime", Timestamp.valueOf(LocalDateTime.now()))
//                .setParameter("endpoint", safeEndpoint)
//                .setParameter("requestJson", jsonText)
//                .executeUpdate();
    }

    /**
     * Validates response payload & session token before sending response back.
     */
    @Transactional
    public void recordAndValidateOutgoingResponse(HttpServletRequest request,
                                                  HttpServletResponse response,
                                                  HttpSession session,
                                                  String method,
                                                  String uri,
                                                  Object responseBody,
                                                  String createdByHeader) {
        String actor = resolveActor(session, createdByHeader);

        if (!isLoginUri(uri) && requiresActiveSession(method, uri)) {
            String token = extractSessionToken(request, session);
            if (token == null || token.isBlank() || !isActiveSessionTokenInDb(token)) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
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

    /**
     * Separate method executing the real ("true") business activity once all guards pass.
     */
    @Transactional
    public GateDecision executeTrueActivity(HttpServletRequest request,
                                            HttpSession session,
                                            String method,
                                            String uri,
                                            String rawBody,
                                            String actor) {
        if (isLoginUri(uri) && ("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method))) {
            Map<String, Object> creds = parseJsonObject(rawBody);
            String usernameOrEmail = String.valueOf(creds.get("emailId")).trim();
            String rawPwd = creds.get("password") == null ? "" : String.valueOf(creds.get("password")).trim();
            String computedHash = sha256(rawPwd);

            String passwordToMatch;
            if (rawPwd.matches("^[0-9a-fA-F]{64}$")) {
                // Already a SHA-256 hex string
                passwordToMatch = rawPwd.toLowerCase();
            } else {
                // Plain password -> convert to SHA-256
                passwordToMatch = computedHash;
            }

            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery(
                            "SELECT userid, username, email_id, user_type FROM user_name " +
                                    "WHERE (username = :u OR email_id = :u) " +
                                    "AND password_hash = :ph AND is_active = 1 AND is_deleted = 0 LIMIT 1")
                    .setParameter("u", usernameOrEmail)
                    .setParameter("ph", passwordToMatch)
                    .getResultList();

            if (rows.isEmpty()) {
                printLog("creds");
                printLog(creds + "");
                printLog("usernameOrEmail");
                printLog(usernameOrEmail);
                printLog("passwordToMatch");
                printLog(passwordToMatch);
                return GateDecision.json(401, Map.of("authenticated", false, "message", "Invalid credentials"));
            }

            Object[] userRow = rows.get(0);
            Long userId = ((Number) userRow[0]).longValue();
            String dbUsername = String.valueOf(userRow[1]);
            String dbEmail = String.valueOf(userRow[2]);
            Long userTypeId = ((Number) userRow[3]).longValue();

            @SuppressWarnings("unchecked")
            List<String> allowedScreens = em.createNativeQuery(
                            "SELECT screen_key FROM screen_access WHERE user_type = :ut AND is_allowed = 1 ORDER BY id ASC")
                    .setParameter("ut", userTypeId)
                    .getResultList();

            // Deactivate prior active tokens for user or issue fresh token
            String sessionToken = UUID.randomUUID().toString().replace("-", "") +
                    UUID.randomUUID().toString().replace("-", "");
            if (sessionToken.length() > 128) {
                sessionToken = sessionToken.substring(0, 128);
            }

            String deviceInfo = Optional.ofNullable(request.getHeader("User-Agent")).orElse("UNKNOWN");
            if (deviceInfo.length() > 255) {
                deviceInfo = deviceInfo.substring(0, 255);
            }

            String sessionDetailsJson = "{\"UserId\":" + userId + ",\"username\":\"" + escapeJson(dbUsername) + "\"}";
            printLog("userId");
            printLog(userId + "");
            printLog("sessionDetailsJson");
            printLog(sessionDetailsJson);
            printLog("sessionToken");
            printLog(sessionToken);
            printLog("deviceInfo");
            printLog(deviceInfo);

            em.createNativeQuery(
                            "INSERT INTO login (user_id, login_time, session_datails, session_token, is_active, device_info) " +
                                    "VALUES (:userId, NOW(3), CAST(:sessionDetails AS JSON), :sessionToken, 1, :deviceInfo)")
                    .setParameter("userId", userId)
                    .setParameter("sessionDetails", sessionDetailsJson)
                    .setParameter("sessionToken", sessionToken)
                    .setParameter("deviceInfo", deviceInfo)
                    .executeUpdate();
            printLog("Data inserted into login table!!!");

            if (session != null) {
                session.setAttribute(SESSION_USER_KEY_ATTR, dbEmail);
                session.setAttribute(SESSION_USER_ID_ATTR, userId);
                session.setAttribute("USER_TYPE_ID", userTypeId);
                session.setAttribute("ALLOWED_SCREENS", allowedScreens);
                session.setAttribute(SESSION_TOKEN_ATTR, sessionToken);
                session.setMaxInactiveInterval(resolveMaxInactiveInterval());
            }

            printLog("setAttribute and setMaxInactiveInterval are done!!!");

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("authenticated", true);
            body.put("success", true);
            printLog("Return GateDecision------");
            printLog(body + "");
            return GateDecision.json(200, body);
        }

        // For other authorized routes, hand control back to Handler's domain service dispatch
        printLog("For other authorized routes, hand control back to Handler's domain service dispatch");
        return GateDecision.proceedTrueActivity();
    }

    public boolean isActiveSessionTokenInDb(String sessionToken) {
        if (sessionToken == null || sessionToken.isBlank()) {
            return false;
        }
        Object countObj = em.createNativeQuery(
                        "SELECT COUNT(1) FROM login WHERE session_token = :token AND is_active = 1 AND log_out_time IS NULL")
                .setParameter("token", sessionToken.trim())
                .getSingleResult();
        return countObj != null && ((Number) countObj).longValue() > 0;
    }

    private boolean isScreenUriAllowedForSession(HttpSession session, String uri) {
        if (session == null || uri == null) return true;
        Object utObj = session.getAttribute("USER_TYPE_ID");
        if (utObj == null) return true;

        long userTypeId = ((Number) utObj).longValue();
        @SuppressWarnings("unchecked")
        List<Object> flags = em.createNativeQuery(
                        "SELECT is_allowed FROM screen_access WHERE user_type = :ut AND screen_uri = :uri LIMIT 1")
                .setParameter("ut", userTypeId)
                .setParameter("uri", uri)
                .getResultList();

        // If URI is registered in screen_access, enforce allowed flag == 1 / true
        if (!flags.isEmpty() && flags.get(0) != null) {
            Object val = flags.get(0);
            if (val instanceof Boolean b) {
                return b;
            }
            if (val instanceof Number n) {
                return n.intValue() == 1;
            }
            String s = val.toString().trim().toLowerCase();
            return "1".equals(s) || "true".equals(s);
        }
        return true;
    }

    private boolean isLoginUri(String uri) {
        if (uri == null) return false;
        return "/login/".equals(uri) || "/login".equals(uri) || "/api/auth/login".equals(uri);
    }

    private boolean requiresActiveSession(String method, String uri) {
        if ("GET".equalsIgnoreCase(method) && ("/".equals(uri) || uri.startsWith("/css/") || uri.startsWith("/js/") || uri.startsWith("/images/"))) {
            return false;
        }
        return !isLoginUri(uri);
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
                    if ("SESSION_TOKEN".equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                        return c.getValue().trim();
                    }
                }
            }
        }
        if (session != null) {
            Object attr = session.getAttribute(SESSION_TOKEN_ATTR);
            if (attr != null && !attr.toString().isBlank()) {
                return attr.toString().trim();
            }
        }
        return null;
    }

    private boolean hasBody(String method, String rawBody) {
        return rawBody != null && !rawBody.isBlank();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseJsonObject(String rawBody) {
        if (rawBody == null || rawBody.isBlank()) {
            return null;
        }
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

    /**
     * Configure allowed keys per endpoint so extra JSON keys are rejected.
     * Return null for endpoints that use dynamic or list-based payloads.
     */
    private Set<String> allowedRequestKeysForUri(String uri) {
        if ("/api/categories".equals(uri)) {
            return Set.of("categoryName");
        }
        if ("/api/locations".equals(uri)) {
            return Set.of("country", "state", "district", "city", "pincode", "localArea");
        }
        if ("/api/suppliers".equals(uri)) {
            return Set.of("supplierCode", "supplierName", "contactPerson", "mobile", "email", "address", "city", "state", "pincode", "gstin");
        }
        if ("/api/users".equals(uri)) {
            return Set.of("username", "emailId", "password", "isActive", "user_type");
        }

        if ("/api/inventory-products/batch".equals(uri)) {
            return Set.of("productName", "categoryName", "categoryCode", "brandName", "brandCode", "supplierName", "invoiceNo",
                    "purchaseDateTime", "manufacturingDateTime", "expiryDateTime", "stockQty", "numberOfProduct", "purchaseAmount",
                    "profitPercentage", "mrp", "discountPercentage", "saleAmount", "discountPercentOnBatch", "batchAmount");
        }

        if ("/api/sales".equals(uri)) {
            return Set.of("items");
        } else return Set.of("x");
    }

    private String resolveActor(HttpSession session, String headerActor) {
        if (headerActor != null && !headerActor.isBlank()) {
            return headerActor.trim();
        }
        if (session != null) {
            Object uid = session.getAttribute(SESSION_USER_ID_ATTR);
            if (uid != null && !uid.toString().isBlank()) {
                return uid.toString().trim();
            }
            Object user = session.getAttribute(SESSION_USER_KEY_ATTR);
            if (user != null && !user.toString().isBlank()) {
                return user.toString().trim();
            }
        }
        return "Login";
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
