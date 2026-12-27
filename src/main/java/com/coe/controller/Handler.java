package com.coe.controller;

import com.coe.entity.Username;
import com.coe.service.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.util.StreamUtils;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.RequestMapping;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

import static com.coe.util.Common.*;

@Controller
@CrossOrigin(origins = "*")
public class Handler {

    private final AuthService authService;
    private final BrandService brandService;
    private final CategoryService categoryService;
    private final ProductAddAndViewReportService productAddAndViewReportService;
    private final bilingService billingService;
    private final SaleProductService saleProductService;
    private final SaleUsernameService saleUsernameService;
    private final SalesupplierService salesupplierService;
    private final SalecategoryService salecategoryService;
    private final SalebrandService salebrandService;
    private final SalelocationService salelocationService;
    private final JdbcTemplate jdbcTemplate;
    private final LocationService locationService;
    private final RequestGateService requestGateService;
    private final RequestLogService requestLogService;
    private final SupplierService supplierService;
    private final UsernameService usernameService;
    private final JsonMapper jsonMapper;

    public Handler(AuthService authService,
                   RequestLogService requestLogService,
                   RequestGateService requestGateService,
                   BrandService brandService,
                   CategoryService categoryService,
                   ProductAddAndViewReportService productAddAndViewReportService,
                   bilingService billingService,
                   SaleProductService saleProductService,
                   SaleUsernameService saleUsernameService,
                   SalesupplierService salesupplierService,
                   SalecategoryService salecategoryService,
                   SalebrandService salebrandService,
                   SalelocationService salelocationService,
                   JdbcTemplate jdbcTemplate,
                   LocationService locationService,
                   SupplierService supplierService,
                   UsernameService usernameService) {
        this.authService = authService;
        this.requestLogService = requestLogService;
        this.requestGateService = requestGateService;
        this.brandService = brandService;
        this.categoryService = categoryService;
        this.productAddAndViewReportService = productAddAndViewReportService;
        this.billingService = billingService;
        this.saleProductService = saleProductService;
        this.saleUsernameService = saleUsernameService;
        this.salesupplierService = salesupplierService;
        this.salecategoryService = salecategoryService;
        this.salebrandService = salebrandService;
        this.salelocationService = salelocationService;
        this.jdbcTemplate = jdbcTemplate;
        this.locationService = locationService;
        this.supplierService = supplierService;
        this.usernameService = usernameService;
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
                request, response, session, method, uri, rawBody, createdByHeader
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
                writeJson(response, 200, usernameService.getScreenAccessList());
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, usernameService.saveScreenAccess(body));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                body.put("id", id);
                sendServiceResponse(response, usernameService.saveScreenAccess(body));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, usernameService.deleteScreenAccess(id));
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
            if (ApiRoutes.ROUTE_LOCATION_ADD.equals(uri)) {
                return isLoggedIn(session) ? "add_location" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_LOCATION_REPORT.equals(uri)) {
                return isLoggedIn(session) ? "report_location" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_CATEGORY_ADD.equals(uri)) {
                return isLoggedIn(session) ? "add_category" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_CATEGORY_REPORT.equals(uri)) {
                return isLoggedIn(session) ? "report_category" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_BRAND_ADD.equals(uri)) {
                return isLoggedIn(session) ? "add_brand" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_BRAND_REPORT.equals(uri)) {
                return isLoggedIn(session) ? "report_brand" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_USERNAME_ADD.equals(uri)) {
                return isLoggedIn(session) ? "add_username" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_USERNAME_REPORT.equals(uri)) {
                return isLoggedIn(session) ? "report_username" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_PRODUCT_ADD.equals(uri)) {
                return isLoggedIn(session) ? "add_product" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_PRODUCT_REPORT.equals(uri)) {
                return isLoggedIn(session) ? "report_product" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_PRODUCT_SALE.equals(uri)) {
                return isLoggedIn(session) ? "sale_product_report" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_USERNAME_SALE.equals(uri)) {
                return isLoggedIn(session) ? "sale_username_report" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_SUPPLIER_SALE.equals(uri)) {
                return isLoggedIn(session) ? "report_supplier" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_CATEGORY_SALE.equals(uri)) {
                return isLoggedIn(session) ? "sale_category_report" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_BRAND_SALE.equals(uri)) {
                return isLoggedIn(session) ? "sale_brand_report" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_LOCATION_SALE.equals(uri)) {
                return isLoggedIn(session) ? "sale_location_report" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_QRCODE.equals(uri)) {
                return (session == null || session.getAttribute(ApiRoutes.SESSION_USER_KEY) == null)
                        ? "redirect:" + ApiRoutes.ROUTE_ROOT : "index";
            }
            if (ApiRoutes.ROUTE_GET_PRODUCT.equals(uri) || ApiRoutes.ROUTE_GET_PRODUCT_HTML.equals(uri)) {
                return isLoggedIn(session) ? "get-product" : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
            if (ApiRoutes.ROUTE_PRODUCTS_PAGE.equals(uri)) {
                return isLoggedIn(session) ? "redirect:" + ApiRoutes.ROUTE_GET_PRODUCT : "redirect:" + ApiRoutes.ROUTE_ROOT;
            }
        }

        // 1B. Sale APIs
        if ("GET".equalsIgnoreCase(method) && handleProductSaleApi(uri, request, response)) return null;
        if ("GET".equalsIgnoreCase(method) && handleUsernameSaleApi(uri, request, response)) return null;
        if ("GET".equalsIgnoreCase(method) && handleSupplierSaleApi(uri, request, response)) return null;
        if ("GET".equalsIgnoreCase(method) && handleCategorySaleApi(uri, request, response)) return null;
        if ("GET".equalsIgnoreCase(method) && handleBrandSaleApi(uri, request, response)) return null;
        if ("GET".equalsIgnoreCase(method) && handleLocationSaleApi(uri, request, response)) return null;

        // 2. Auth & Session routes
        if (ApiRoutes.API_AUTH_LOGIN.equals(uri) && "POST".equalsIgnoreCase(method)) {
            requestLogService.logIncomingJson(ApiRoutes.API_AUTH_LOGIN, rawBody, createdByHeader);
            AuthService.AuthOutcome outcome = authService.authenticate(rawBody);
            Username user = outcome.authenticatedUser();
            if (user != null && session != null) {
                session.setAttribute(ApiRoutes.SESSION_USER_KEY, user.getEmailId());
                session.setAttribute("UserId", user.getUserid());
                session.setMaxInactiveInterval(1800);
                Object tok = session.getAttribute(RequestGateService.SESSION_TOKEN_ATTR);
                if (tok != null && !tok.toString().isBlank()) {
                    response.setHeader("X-Session-Token", tok.toString());
                }
            }
            writeJson(response, outcome.statusCode(), outcome.body());
            return null;
        }

        if (ApiRoutes.API_AUTH_SESSION.equals(uri) && "GET".equalsIgnoreCase(method)) {
            Object email = session != null ? session.getAttribute(ApiRoutes.SESSION_USER_KEY) : null;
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
            if (session != null) session.invalidate();
            writeJson(response, HttpServletResponse.SC_OK,
                    Map.of("success", true, "redirectUrl", ApiRoutes.ROUTE_ROOT));
            return null;
        }

        // 3. Categories
        if (uri.startsWith(ApiRoutes.API_CATEGORIES)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_CATEGORIES);
            Map<String, Object> body = readJsonMap(rawBody);
            Integer actorId = RequestGateService.resolveActor(session);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, categoryService.getAll(
                        request.getParameter("categoryName"),
                        request.getParameter("categoryCode"),
                        request.getParameter("status"),
                        request.getParameter("fromDate"),
                        request.getParameter("toDate")
                ));
            } else if ("GET".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, categoryService.getById(id));
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, categoryService.create(body, actorId));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, categoryService.update(id, body, actorId));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, categoryService.delete(id, actorId));
            }
            return null;
        }

        // 3B. Brands
        if (uri.startsWith(ApiRoutes.API_BRANDS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_BRANDS);
            Map<String, Object> body = readJsonMap(rawBody);
            Integer actorId = RequestGateService.resolveActor(session);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, brandService.getAll(
                        request.getParameter("brandName"),
                        request.getParameter("brandCode"),
                        request.getParameter("status"),
                        request.getParameter("fromDate"),
                        request.getParameter("toDate")
                ));
            } else if ("GET".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, brandService.getById(id));
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, brandService.create(body, actorId));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, brandService.update(id, body, actorId));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, brandService.delete(id, actorId));
            }
            return null;
        }

        // 4. Locations
        if (uri.startsWith(ApiRoutes.API_LOCATIONS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_LOCATIONS);
            Map<String, Object> body = readJsonMap(rawBody);
            Integer actorId = RequestGateService.resolveActor(session);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, locationService.getAllLocations(
                        request.getParameter("city"),
                        request.getParameter("state"),
                        request.getParameter("district"),
                        request.getParameter("pincode"),
                        request.getParameter("status"),
                        request.getParameter("fromDate"),
                        request.getParameter("toDate")
                ));
            } else if ("GET".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, locationService.getLocationById(id));
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, locationService.create(body, actorId));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, locationService.update(id, body, actorId));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, locationService.delete(id, actorId));
            }
            return null;
        }

        // 5. Suppliers
        if (uri.startsWith(ApiRoutes.API_SUPPLIERS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_SUPPLIERS);
            Map<String, Object> body = readJsonMap(rawBody);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, supplierService.getSupplierRowsWithLocation(
                        request.getParameter("supplierName"),
                        request.getParameter("supplierCode"),
                        request.getParameter("mobile"),
                        request.getParameter("email"),
                        request.getParameter("status"),
                        request.getParameter("fromDate"),
                        request.getParameter("toDate")
                ));
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, supplierService.createSupplier(body, RequestGateService.resolveActor(session)));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, supplierService.updateSupplier(id, body, RequestGateService.resolveActor(session)));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, supplierService.deleteSupplier(id, RequestGateService.resolveActor(session)));
            }
            return null;
        }

        // 6. Product Add / Update / Search / Report (ProductAddAndViewReportService)
        if (ApiRoutes.API_PRODUCTS_SEARCH.equals(uri) && "GET".equalsIgnoreCase(method)) {
            sendServiceResponse(response, productAddAndViewReportService.search(
                    request.getParameter("type"), request.getParameter("query")));
            return null;
        }

        if (uri.startsWith(ApiRoutes.API_PRODUCTS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_PRODUCTS);
            Map<String, Object> body = readJsonMap(rawBody);
            Integer actorId = RequestGateService.resolveActor(session);
            if (actorId != null && !body.containsKey("createdBy")) {
                body.put("createdBy", actorId);
            }
            if ("GET".equalsIgnoreCase(method) && id == null) {
                writeJson(response, 200, productAddAndViewReportService.getAll(
                        request.getParameter("batchId"),
                        request.getParameter("productName"),
                        request.getParameter("createdBy"),
                        request.getParameter("fromDate"),
                        request.getParameter("toDate")
                ));
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, productAddAndViewReportService.create(body));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, productAddAndViewReportService.update(id, body));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, productAddAndViewReportService.delete(id));
            }
            return null;
        }

        // 7. Users
        if (uri.startsWith(ApiRoutes.API_USERS)) {
            Long id = parseTrailingId(uri, ApiRoutes.API_USERS);
            Map<String, Object> body = readJsonMap(rawBody);
            Integer actorId = RequestGateService.resolveActor(session);
            if ("GET".equalsIgnoreCase(method) && id == null) {
                String userTypeParam = request.getParameter("userType");
                if ("1".equals(userTypeParam)
                        && request.getParameter("username") == null
                        && request.getParameter("email") == null
                        && request.getParameter("status") == null
                        && request.getParameter("fromDate") == null
                        && request.getParameter("toDate") == null) {
                    writeJson(response, 200, usernameService.getAdminUsernames());
                } else {
                    writeJson(response, 200, usernameService.getAll(
                            userTypeParam,
                            request.getParameter("username"),
                            request.getParameter("email"),
                            request.getParameter("status"),
                            request.getParameter("fromDate"),
                            request.getParameter("toDate")
                    ));
                }
            } else if ("POST".equalsIgnoreCase(method) && id == null) {
                sendServiceResponse(response, usernameService.create(body, actorId));
            } else if ("PUT".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, usernameService.update(id, body, actorId));
            } else if ("DELETE".equalsIgnoreCase(method) && id != null) {
                sendServiceResponse(response, usernameService.delete(id, actorId));
            }
            return null;
        }

        // 7B. User Types
        if (ApiRoutes.API_USERSTYPE.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, usernameService.getUserTypes());
            return null;
        }

        // 8. Inventory, Batches, Billing & Scan Relay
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

    @SuppressWarnings({"rawtypes", "unchecked"})
    private boolean handleInventoryAndBilling(String method, String uri, HttpServletRequest request,
                                              String rawBody, HttpSession session, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.ROUTE_BATCHES_LAST.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, productAddAndViewReportService.getLastBatch());
            return true;
        }
        if (ApiRoutes.ROUTE_BATCHES_SEARCH.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, productAddAndViewReportService.getBatches(
                    request.getParameter("createdBy"),
                    request.getParameter("productName"),
                    request.getParameter("batchId"),
                    request.getParameter("period"),
                    request.getParameter("fromDate"),
                    request.getParameter("toDate")
            ));
            return true;
        }
        if (ApiRoutes.API_BATCHES.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, productAddAndViewReportService.getBatches(
                    request.getParameter("createdBy"),
                    request.getParameter("productName"),
                    request.getParameter("batchId"),
                    request.getParameter("period"),
                    request.getParameter("fromDate"),
                    request.getParameter("toDate")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_BATCHES + "/") && uri.endsWith("/products")
                && "GET".equalsIgnoreCase(method)) {
            String prefix = ApiRoutes.API_BATCHES + "/";
            String batchId = uri.substring(prefix.length(), uri.length() - "/products".length());
            writeJson(response, 200, productAddAndViewReportService.getProductsByBatchId(batchId));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_BATCHES + "/") && ("PUT".equalsIgnoreCase(method) || "POST".equalsIgnoreCase(method))) {
            String batchId = uri.substring((ApiRoutes.API_BATCHES + "/").length());
            Integer actorId = RequestGateService.resolveActor(session);
            sendServiceResponse(response, productAddAndViewReportService.updateBatch(
                    batchId, readJsonMap(rawBody), actorId
            ));
            return true;
        }
        if (ApiRoutes.API_INVENTORY_PRODUCTS.equals(uri) && "GET".equalsIgnoreCase(method)) {
            writeJson(response, 200, productAddAndViewReportService.getProductMaster(request));
            return true;
        }
        if (ApiRoutes.API_INVENTORY_PRODUCTS_BATCH.equals(uri) && "POST".equalsIgnoreCase(method)) {
            sendServiceResponse(response, productAddAndViewReportService.createProductsBatch(
                    readJsonMap(rawBody), RequestGateService.resolveActor(session)));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_INVENTORY_PRODUCTS_SCAN_PREFIX) && "GET".equalsIgnoreCase(method)) {
            sendServiceResponse(response, billingService.scanByQr(
                    uri.substring(ApiRoutes.API_INVENTORY_PRODUCTS_SCAN_PREFIX.length())));
            return true;
        }
        if (ApiRoutes.API_SALES.equals(uri) && "POST".equalsIgnoreCase(method)) {
            sendServiceResponse(response, billingService.createSale(
                    readJsonMap(rawBody), RequestGateService.resolveActor(session)));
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
        if (ApiRoutes.API_SCAN_RELAY.equals(uri) && "POST".equalsIgnoreCase(method)) {
            Map body = readJsonMap(rawBody);
            sendServiceResponse(response, billingService.pushScannedToWeb(
                    body,
                    RequestGateService.resolveActor(session),
                    session != null ? session.getAttribute("USER_TYPE_ID") : null
            ));
            return true;
        }
        if (ApiRoutes.API_SCAN_RELAY_LATEST.equals(uri) && "GET".equalsIgnoreCase(method)) {
            sendServiceResponse(response, billingService.getLatestScannedForWeb(
                    RequestGateService.resolveActor(session)));
            return true;
        }
        if (ApiRoutes.API_SCAN_RELAY_PENDING.equals(uri) && "GET".equalsIgnoreCase(method)) {
            Long uidParam = parseLongParam(request.getParameter("userid"));
            Integer statusParam = parseIntParam(request.getParameter("status"), 0);
            writeJson(response, 200, billingService.getPendingScanned(
                    uidParam, statusParam, RequestGateService.resolveActor(session)));
            return true;
        }
        return false;
    }

    private boolean handleProductSaleApi(String uri, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.API_SALE_PRODUCT_INIT.equals(uri)) {
            writeJson(response, 200, saleProductService.getInitialDropdownData());
            return true;
        }
        if (ApiRoutes.API_SALE_PRODUCT_SEARCH.equals(uri)) {
            writeJson(response, 200, saleProductService.searchProductSales(
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate"),
                    request.getParameter("status")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_PRODUCT_PREFIX) && uri.endsWith("/batches")) {
            String tail = uri.substring(ApiRoutes.API_SALE_PRODUCT_PREFIX.length(), uri.length() - "/batches".length());
            writeJson(response, 200, saleProductService.getBatchesForProduct(
                    parseLongParam(tail),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_BATCH_PREFIX) && uri.endsWith("/products")) {
            String batchId = uri.substring(ApiRoutes.API_SALE_BATCH_PREFIX.length(), uri.length() - "/products".length());
            writeJson(response, 200, saleProductService.getProductsForBatch(batchId));
            return true;
        }
        return false;
    }

    private boolean handleUsernameSaleApi(String uri, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.API_SALE_USERNAME_INIT.equals(uri)) {
            writeJson(response, 200, saleUsernameService.getInitialDropdownData());
            return true;
        }
        if (ApiRoutes.API_SALE_USERNAME_SEARCH.equals(uri)) {
            writeJson(response, 200, saleUsernameService.searchUsernameSales(
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate"),
                    request.getParameter("status")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_USERNAME_BATCH_PREFIX) && uri.endsWith("/products")) {
            String batchId = uri.substring(
                    ApiRoutes.API_SALE_USERNAME_BATCH_PREFIX.length(),
                    uri.length() - "/products".length()
            );
            writeJson(response, 200, saleUsernameService.getProductsForBatch(batchId));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_USERNAME_PREFIX) && uri.endsWith("/batches")) {
            String tail = uri.substring(
                    ApiRoutes.API_SALE_USERNAME_PREFIX.length(),
                    uri.length() - "/batches".length()
            );
            writeJson(response, 200, saleUsernameService.getBatchesForUsername(
                    parseLongParam(tail),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate")
            ));
            return true;
        }
        return false;
    }

    private boolean handleSupplierSaleApi(String uri, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.API_SALE_SUPPLIER_INIT.equals(uri)) {
            writeJson(response, 200, salesupplierService.getInitialDropdownData());
            return true;
        }
        if (ApiRoutes.API_SALE_SUPPLIER_SEARCH.equals(uri)) {
            writeJson(response, 200, salesupplierService.searchSupplierSales(
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate"),
                    request.getParameter("status")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_SUPPLIER_BATCH_PREFIX) && uri.endsWith("/products")) {
            String batchId = uri.substring(
                    ApiRoutes.API_SALE_SUPPLIER_BATCH_PREFIX.length(),
                    uri.length() - "/products".length()
            );
            writeJson(response, 200, salesupplierService.getProductsForBatch(batchId));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_SUPPLIER_PREFIX) && uri.endsWith("/batches")) {
            String tail = uri.substring(
                    ApiRoutes.API_SALE_SUPPLIER_PREFIX.length(),
                    uri.length() - "/batches".length()
            );
            writeJson(response, 200, salesupplierService.getBatchesForSupplier(
                    parseLongParam(tail),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate")
            ));
            return true;
        }
        return false;
    }

    private boolean handleCategorySaleApi(String uri, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.API_SALE_CATEGORY_INIT.equals(uri)) {
            writeJson(response, 200, salecategoryService.getInitialDropdownData());
            return true;
        }
        if (ApiRoutes.API_SALE_CATEGORY_SEARCH.equals(uri)) {
            writeJson(response, 200, salecategoryService.searchCategorySales(
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate"),
                    request.getParameter("status")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_CATEGORY_BATCH_PREFIX) && uri.endsWith("/products")) {
            String batchId = uri.substring(
                    ApiRoutes.API_SALE_CATEGORY_BATCH_PREFIX.length(),
                    uri.length() - "/products".length()
            );
            writeJson(response, 200, salecategoryService.getProductsForBatch(batchId));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_CATEGORY_PREFIX) && uri.endsWith("/batches")) {
            String tail = uri.substring(
                    ApiRoutes.API_SALE_CATEGORY_PREFIX.length(),
                    uri.length() - "/batches".length()
            );
            writeJson(response, 200, salecategoryService.getBatchesForCategory(
                    parseLongParam(tail),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate")
            ));
            return true;
        }
        return false;
    }

    private boolean handleBrandSaleApi(String uri, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.API_SALE_BRAND_INIT.equals(uri)) {
            writeJson(response, 200, salebrandService.getInitialDropdownData());
            return true;
        }
        if (ApiRoutes.API_SALE_BRAND_SEARCH.equals(uri)) {
            writeJson(response, 200, salebrandService.searchBrandSales(
                    parseLongParam(request.getParameter("brandId")),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate"),
                    request.getParameter("status")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_BRAND_BATCH_PREFIX) && uri.endsWith("/products")) {
            String batchId = uri.substring(
                    ApiRoutes.API_SALE_BRAND_BATCH_PREFIX.length(),
                    uri.length() - "/products".length()
            );
            writeJson(response, 200, salebrandService.getProductsForBatch(batchId));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_BRAND_PREFIX) && uri.endsWith("/batches")) {
            String tail = uri.substring(
                    ApiRoutes.API_SALE_BRAND_PREFIX.length(),
                    uri.length() - "/batches".length()
            );
            writeJson(response, 200, salebrandService.getBatchesForBrand(
                    parseLongParam(tail),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("locationId")),
                    request.getParameter("saleDate")
            ));
            return true;
        }
        return false;
    }

    private boolean handleLocationSaleApi(String uri, HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        if (ApiRoutes.API_SALE_LOCATION_INIT.equals(uri)) {
            writeJson(response, 200, salelocationService.getInitialDropdownData());
            return true;
        }
        if (ApiRoutes.API_SALE_LOCATION_SEARCH.equals(uri)) {
            writeJson(response, 200, salelocationService.searchLocationSales(
                    parseLongParam(request.getParameter("locationId")),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    request.getParameter("saleDate"),
                    request.getParameter("status")
            ));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_LOCATION_BATCH_PREFIX) && uri.endsWith("/products")) {
            String batchId = uri.substring(
                    ApiRoutes.API_SALE_LOCATION_BATCH_PREFIX.length(),
                    uri.length() - "/products".length()
            );
            writeJson(response, 200, salelocationService.getProductsForBatch(batchId));
            return true;
        }
        if (uri.startsWith(ApiRoutes.API_SALE_LOCATION_PREFIX) && uri.endsWith("/batches")) {
            String tail = uri.substring(
                    ApiRoutes.API_SALE_LOCATION_PREFIX.length(),
                    uri.length() - "/batches".length()
            );
            writeJson(response, 200, salelocationService.getBatchesForLocation(
                    parseLongParam(tail),
                    parseLongParam(request.getParameter("productId")),
                    parseLongParam(request.getParameter("userId")),
                    parseLongParam(request.getParameter("supplierId")),
                    parseLongParam(request.getParameter("categoryId")),
                    parseLongParam(request.getParameter("brandId")),
                    request.getParameter("saleDate")
            ));
            return true;
        }
        return false;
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

    private void writeJson(HttpServletResponse response, int statusCode, Object body) throws IOException {
        response.setStatus(statusCode);
        if (statusCode == 204 || body == null) {
            return;
        }
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(jsonMapper.writeValueAsString(body));
    }
}
