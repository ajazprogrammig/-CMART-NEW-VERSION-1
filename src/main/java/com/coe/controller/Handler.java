package com.coe.controller;

import com.coe.entity.BrandItem;
import com.coe.entity.UserName;
import com.coe.repository.BrandItemRepository;
import com.coe.service.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Controller;
import org.springframework.util.StreamUtils;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.RequestMapping;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.coe.util.Common.*;

@Controller
@CrossOrigin(origins = "*")
public class Handler {

    private final AuthService authService;
    private final CategoryService categoryService;
    private final BarcodeService barcodeService;
    private final BrandItemRepository brandItemRepository;
    private final InventoryBillingService billingService;
    private final LocationService locationService;
    private final ProductService productService;
    private final RequestGateService requestGateService;
    private final RequestLogService requestLogService;
    private final SupplierService supplierService;
    private final UserService userService;

    private final JsonMapper jsonMapper;

    public Handler(AuthService authService,
                   RequestLogService requestLogService,
                   RequestGateService requestGateService,
                   CategoryService categoryService,
                   BarcodeService barcodeService,
                   BrandItemRepository brandItemRepository,
                   LocationService locationService,
                   SupplierService supplierService,
                   ProductService productService,
                   UserService userService,
                   InventoryBillingService billingService) {
        this.authService = authService;
        this.requestLogService = requestLogService;
        this.requestGateService = requestGateService;
        this.categoryService = categoryService;
        this.barcodeService = barcodeService;
        this.brandItemRepository = brandItemRepository;
        this.locationService = locationService;
        this.supplierService = supplierService;
        this.productService = productService;
        this.userService = userService;
        this.billingService = billingService;
        this.jsonMapper = new JsonMapper();
    }

    @RequestMapping("/**")
    public Object handle(HttpServletRequest request,
                         HttpServletResponse response,
                         HttpSession session) throws Exception {

        String method = request.getMethod();
        String uri = request.getRequestURI();
        String rawBody = new String(
                StreamUtils.copyToByteArray(request.getInputStream()),
                StandardCharsets.UTF_8
        );
        Map<String, String> allInput = new LinkedHashMap<>();
        request.getParameterMap().forEach((k, v) ->
                allInput.put(k, v == null ? null : (v.length == 1 ? v[0] : String.join(",", v)))
        );

        String createdByHeader = request.getHeader("X-Created-By");

        printLog("##Start");
        printLog("method----" + method);
        printLog("uri---------------------------------->" + uri);
        printLog("rawBody----" + rawBody);
        printLog("all_input----" + allInput);
        printLog("createdByHeader----" + createdByHeader);

        // Step 1: RequestGateService
        printLog("Validation Started......");
        RequestGateService.GateDecision gate = requestGateService.enforceIncoming(
                request, session, method, uri, rawBody, createdByHeader
        );
        printLog("enforceIncoming end");
        if (gate.handled()) {
            if (gate.viewOrRedirect() != null) {
                requestGateService.recordAndValidateOutgoingResponse(
                        request, response, session, method, uri, gate.viewOrRedirect(), createdByHeader
                );
                return gate.viewOrRedirect();
            }
            writeJson(response, gate.statusCode(), gate.responseBody());
            requestGateService.recordAndValidateOutgoingResponse(
                    request, response, session, method, uri, gate.responseBody(), createdByHeader
            );
            return null;
        }
        printLog("Validation Success!!!");

        // Screen Access Management
        if (uri.startsWith(ApiRoutes.API_SCREEN_ACCESS)) {
            Object utObj = session != null ? session.getAttribute("USER_TYPE_ID") : null;
            long currentUserTypeId = utObj != null ? Long.parseLong(utObj.toString().trim()) : 0L;
            if (currentUserTypeId != 3L) {
                writeJson(response, 403, Map.of("error", "Only Super Admin (user_type = 3) can manage screen access."));
                return null;
            }

            Long id = parseTrailingId(uri, ApiRoutes.API_SCREEN_ACCESS);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, userService.getScreenAccessList());
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, userService.saveScreenAccess(body));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                body.put("id", id);
                sendServiceResponse(response, userService.saveScreenAccess(body));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, userService.deleteScreenAccess(id));
            }
            return null;
        }

        // 1. Page routes
        if ("GET".equalsIgnoreCase(method)) {
            if (ApiRoutes.ROUTE_ROOT.equals(uri)) {
                printLog("##Yes login");
                return "login";
            }
            if (ApiRoutes.ROUTE_WELCOME.equals(uri) || ApiRoutes.ROUTE_WELCOME_HTML.equals(uri)
                    || ApiRoutes.ROUTE_SUPPLIERS.equals(uri) || ApiRoutes.WORKSPACE_PAGES.contains(uri)) {
                return isLoggedIn(session) ? "welcome" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_SUPPLIERS_ADD.equals(uri)) {
                return isLoggedIn(session) ? "add_supplier" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_SUPPLIERS_REPORT.equals(uri)) {
                return isLoggedIn(session) ? "report_supplier" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_USERNAME_ADD.equals(uri)) {
                return isLoggedIn(session) ? "add_username" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_USERNAME_REPORT.equals(uri)) {
                return isLoggedIn(session) ? "report_username" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }

            if (ApiRoutes.ROUTE_QRCODE.equals(uri)) {
                return session.getAttribute(ApiRoutes.SESSION_USER_KEY) == null
                        ? "redirect:" + ApiRoutes.ROUTE_ROOT : "index";
            }
            if (ApiRoutes.ROUTE_GET_PRODUCT.equals(uri) || ApiRoutes.ROUTE_GET_PRODUCT_HTML.equals(uri)) {
                return isLoggedIn(session) ? "get-product" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_PRODUCTS_PAGE.equals(uri)) {
                return isLoggedIn(session) ? "redirect:" + ApiRoutes.ROUTE_GET_PRODUCT : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
        }

        // 2. Auth & Session routes
        if (ApiRoutes.API_AUTH_LOGIN.equals(uri) && "POST".equalsIgnoreCase(method)) {
            requestLogService.logIncomingJson(ApiRoutes.API_AUTH_LOGIN, rawBody, createdByHeader);
            AuthService.AuthOutcome outcome = authService.authenticate(rawBody);
            UserName user = outcome.authenticatedUser();
            if (user != null) {
                session.setAttribute(ApiRoutes.SESSION_USER_KEY, user.getEmailId());
                session.setAttribute("UserId", user.getUserid());
                session.setMaxInactiveInterval(1800);
            }
            writeJson(response, outcome.statusCode(), outcome.body());
            return null;
        }

        if (ApiRoutes.API_AUTH_SESSION.equals(uri) && "GET".equalsIgnoreCase(method)) {
            Object email = session.getAttribute(ApiRoutes.SESSION_USER_KEY);
            Map<String, Object> body = new LinkedHashMap<>();
            if (email == null) {
                body.put("authenticated", false);
                writeJson(response, HttpServletResponse.SC_UNAUTHORIZED, body);
                return null;
            }
            body.put("authenticated", true);
            body.put("emailId", email.toString());
            body.put("UserId", session.getAttribute("UserId"));
            body.put("userTypeId", session.getAttribute("USER_TYPE_ID"));
            body.put("allowedScreens", session.getAttribute("ALLOWED_SCREENS"));
            writeJson(response, HttpServletResponse.SC_OK, body);
            return null;
        }

        if (ApiRoutes.API_AUTH_LOGOUT.equals(uri) && "POST".equalsIgnoreCase(method)) {
            session.invalidate();
            writeJson(response, HttpServletResponse.SC_OK,
                    Map.of("success", true, "redirectUrl", ApiRoutes.ROUTE_ROOT));
            return null;
        }

        // 3. Categories
        if (uri.startsWith(ApiRoutes.API_CATEGORIES)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_CATEGORIES);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, categoryService.getAll());
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, categoryService.create(body));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, categoryService.update(id, body));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, categoryService.delete(id));
            }
            return null;
        }

        // 3B. Brands
        if (uri.startsWith(ApiRoutes.API_BRANDS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_BRANDS);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, brandItemRepository.findAll());
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                String name = body.get("brandName") != null ? body.get("brandName").toString().trim() : "";
                if (name.isEmpty()) {
                    writeJson(response, 400, Map.of("message", "Brand name is required"));
                    return null;
                }
                BrandItem entity = new BrandItem();
                entity.setBrandName(name);
                entity.setBrandCode(String.format("BRD-%03d", brandItemRepository.count() + 1));
                writeJson(response, 200, brandItemRepository.save(entity));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                BrandItem existing = brandItemRepository.findById(id).orElse(null);
                if (existing == null) {
                    writeJson(response, 404, Map.of("message", "Brand not found: " + id));
                    return null;
                }
                if (body.get("brandName") != null && !body.get("brandName").toString().trim().isEmpty()) {
                    existing.setBrandName(body.get("brandName").toString().trim());
                }
                writeJson(response, 200, brandItemRepository.save(existing));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                if (!brandItemRepository.existsById(id)) {
                    writeJson(response, 404, Map.of("message", "Brand not found: " + id));
                    return null;
                }
                brandItemRepository.deleteById(id);
                writeJson(response, 200, Map.of("deleted", true));
            }
            return null;
        }

        // 4. Locations
        if (uri.startsWith(ApiRoutes.API_LOCATIONS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_LOCATIONS);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, locationService.getAllLocations());
            } else if ("GET".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, locationService.getLocationById(id));
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, locationService.create(body));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, locationService.update(id, body));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, locationService.delete(id));
            }
            return null;
        }

        // 5. Suppliers -> SupplierService -> Supplier (Plain SQL)
        if (uri.startsWith(ApiRoutes.API_SUPPLIERS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_SUPPLIERS);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, supplierService.getSupplierRowsWithLocation());
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, supplierService.createSupplier(body, RequestGateService.resolveActor(session)));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, supplierService.updateSupplier(id, body, RequestGateService.resolveActor(session)));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, supplierService.deleteSupplier(id, RequestGateService.resolveActor(session)));
            }
            return null;
        }

        // 6. Product Search & Product CRUD
        if (ApiRoutes.API_PRODUCTS_SEARCH.equals(uri) && "GET".equalsIgnoreCase(method)) {
            sendServiceResponse(response, productService.search(request.getParameter("type"), request.getParameter("query")));
            return null;
        }

        if (uri.startsWith(ApiRoutes.API_PRODUCTS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_PRODUCTS);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, productService.getAll());
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, productService.create(body));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, productService.update(id, body));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, productService.delete(id));
            }
            return null;
        }

        // 7. Users
        if (uri.startsWith(ApiRoutes.API_USERS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_USERS);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                String userTypeParam = request.getParameter("userType");
                if ("1".equals(userTypeParam)) {
                    writeJson(response, 200, userService.getAdminUsernames());
                } else {
                    writeJson(response, 200, userService.getAll());
                }
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, userService.create(body, requestGateService.resolveActor(session)));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, userService.update(id, body, requestGateService.resolveActor(session)));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, userService.delete(id, requestGateService.resolveActor(session)));
            }
            return null;
        }

        // 7B. User Types
        if (ApiRoutes.API_USERSTYPE.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, userService.getUserTypes());
            return null;
        }

        // 8. Inventory, Billing & Scan Relay
        if (handleInventoryAndBilling(method, uri, request, rawBody, session, response)) {
            return null;
        }

        // 9. Static resources
        if ("GET".equalsIgnoreCase(method)
                && (uri.startsWith("/css/") || uri.startsWith("/js/") || uri.startsWith("/images/"))) {
            serveStaticResource(uri, response);
            return null;
        }

        printLog("##End");
        printLog("**************************************************");
        return null;
    }

    private void serveStaticResource(String uri, HttpServletResponse response) throws IOException {
        String cleanPath = uri.replaceFirst("^/+", "");
        if (cleanPath.contains("..")) {
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            return;
        }

        ClassPathResource resource = new ClassPathResource("static/" + cleanPath);
        if (!resource.exists() || !resource.isReadable()) {
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
            return;
        }

        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType(resolveContentType(cleanPath));
        try (InputStream in = resource.getInputStream()) {
            StreamUtils.copy(in, response.getOutputStream());
        }
    }

    private String resolveContentType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".css")) return "text/css;charset=UTF-8";
        if (lower.endsWith(".js")) return "application/javascript;charset=UTF-8";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    @SuppressWarnings("rawtypes")
    private boolean handleInventoryAndBilling(String method, String uri, HttpServletRequest request,
                                              String rawBody, HttpSession session, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.API_INVENTORY_PRODUCTS.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, billingService.getProductMaster(request));
            return true;
        }
        if (ApiRoutes.API_INVENTORY_PRODUCTS_BATCH.equals(uri) && "POST".equalsIgnoreCase(method)) {
            sendServiceResponse(response, billingService.createProductsBatch(readJsonMap(rawBody), requestGateService.resolveActor(session)));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_INVENTORY_PRODUCTS_SCAN_PREFIX) && "GET".equalsIgnoreCase(method)) {
            sendServiceResponse(response, billingService.scanByQr(uri.substring(ApiRoutes.API_INVENTORY_PRODUCTS_SCAN_PREFIX.length())));
            return true;
        }
        if (ApiRoutes.API_SALES.equals(uri) && "POST".equalsIgnoreCase(method)) {
            sendServiceResponse(response, billingService.createSale(readJsonMap(rawBody), requestGateService.resolveActor(session)));
            return true;
        }
        if (ApiRoutes.API_SALES.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, billingService.getSaleDetails());
            return true;
        }
        if (ApiRoutes.API_PROFIT_LOSS.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, billingService.getProfitLoss());
            return true;
        }
        if (ApiRoutes.API_STOCK.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, billingService.getStockSummary());
            return true;
        }
        if (ApiRoutes.API_BATCHES.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, billingService.getBatches());
            return true;
        }
        if (ApiRoutes.API_SCAN_RELAY.equals(uri) && "POST".equalsIgnoreCase(method)) {
            Map body = readJsonMap(rawBody);
            sendServiceResponse(response, billingService.pushScannedToWeb(body, resolveCurrentUserId(body, session)));
            return true;
        }
        if (ApiRoutes.API_SCAN_RELAY_LATEST.equals(uri) && "GET".equalsIgnoreCase(method)) {
            sendServiceResponse(response, billingService.getLatestScannedForWeb(resolveCurrentUserId(null, session)));
            return true;
        }
        if (ApiRoutes.API_SCAN_RELAY_PENDING.equals(uri) && "GET".equalsIgnoreCase(method)) {
            Long uidParam = parseLongParam(request.getParameter("userid"));
            Integer statusParam = parseIntParam(request.getParameter("status"), 0);
            writeJson(response, 200, billingService.getPendingScanned(uidParam, statusParam, resolveCurrentUserId(null, session)));
            return true;
        }
        return false;
    }

    private void sendServiceResponse(HttpServletResponse response, ServiceResponse res) throws IOException {
        writeJson(response, res.statusCode(), res.body());
    }

    private boolean isLoggedIn(HttpSession session) {
        return session != null && session.getAttributeNames().hasMoreElements();
    }

    private Long parseTrailingId(String uri, String basePath) {
        if (!uri.startsWith(basePath + "/")) return null;
        String tail = uri.substring((basePath + "/").length());
        if (tail.isBlank() || tail.contains("/")) return null;
        try {
            return Long.parseLong(tail);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private Long parseLongParam(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private Integer parseIntParam(String val, int def) {
        if (val == null || val.isBlank()) return def;
        try {
            return Integer.parseInt(val.trim());
        } catch (NumberFormatException ex) {
            return def;
        }
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private Map readJsonMap(String rawBody) {
        if (rawBody == null || rawBody.isBlank()) return new LinkedHashMap();
        try {
            return jsonMapper.readValue(rawBody, Map.class);
        } catch (Exception ex) {
            return new LinkedHashMap();
        }
    }

    @SuppressWarnings("rawtypes")
    private long resolveCurrentUserId(Map body, HttpSession session) {
        if (body != null) {
            for (String key : List.of("userid", "userId", "user_id")) {
                Object v = body.get(key);
                if (v != null) {
                    try {
                        long parsed = Long.parseLong(v.toString().trim());
                        if (parsed > 0) return parsed;
                    } catch (Exception ignored) {
                    }
                }
            }
        }
        if (session != null) {
            for (String attr : List.of("UserId", "userid", "userId", "user_id", "loggedInUserId")) {
                Object v = session.getAttribute(attr);
                if (v != null) {
                    try {
                        long parsed = Long.parseLong(v.toString().trim());
                        if (parsed > 0) return parsed;
                    } catch (Exception ignored) {
                    }
                }
            }
        }
        return 1L;
    }

    private void writeJson(HttpServletResponse response, int statusCode, Object body) throws IOException {
        response.setStatus(statusCode);
        if (statusCode == 204 || body == null) {
            return;
        }
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(jsonMapper.writeValueAsString(body));
    }
}

