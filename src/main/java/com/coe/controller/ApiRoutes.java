package com.coe.controller;

import java.util.Set;

public final class ApiRoutes {

    private ApiRoutes() {
    }

    // Page URIs
    public static final String ROUTE_ROOT = "/";
    public static final String ROUTE_WELCOME = "/welcome";
    public static final String ROUTE_WELCOME_HTML = "/welcome.html";
    public static final String ROUTE_QRCODE = "/qrcode";
    public static final String ROUTE_SUPPLIERS = "/suppliers";
    public static final String ROUTE_GET_PRODUCT = "/get-product";
    public static final String ROUTE_GET_PRODUCT_HTML = "/get-product.html";
    public static final String ROUTE_PRODUCTS_PAGE = "/products";
    public static final String ROUTE_WORKSPACE_HTML = "/workspace.html";

    public static final Set<String> WORKSPACE_PAGES = Set.of(
            "/workspace.html",
            "/Barcode.html", "/Supplier.html", "/Location.html", "/Category.html", "/Brand.html", "/Username.html",
            "/Barcode2.html", "/Supplier2.html", "/Location2.html", "/Category2.html", "/Brand2.html", "/Username2.html"
    );

    // Auth & Session URIs
    public static final String API_AUTH_LOGIN = "/api/auth/login";
    public static final String API_AUTH_SESSION = "/api/auth/session";
    public static final String API_AUTH_LOGOUT = "/api/auth/logout";
    public static final String SESSION_USER_KEY = "LOGGED_IN_USER";

    // Feature API URIs
    public static final String API_CATEGORIES = "/api/categories";
    public static final String API_LOCATIONS = "/api/locations";
    public static final String API_BRANDS = "/api/brands";
    public static final String API_SUPPLIERS = "/api/suppliers";
    public static final String API_PRODUCTS = "/api/products";
    public static final String API_PRODUCTS_SEARCH = "/api/products/search";
    public static final String API_USERS = "/api/users";
    public static final String API_USERSTYPE = "/api/usertypes";


    public static final String API_INVENTORY_PRODUCTS = "/api/inventory-products";
    public static final String API_INVENTORY_PRODUCTS_BATCH = "/api/inventory-products/batch";
    public static final String API_INVENTORY_PRODUCTS_SCAN_PREFIX = "/api/inventory-products/scan/";
    public static final String API_SALES = "/api/sales";
    public static final String API_PROFIT_LOSS = "/api/profit-loss";
    public static final String API_STOCK = "/api/stock";
    public static final String API_BATCHES = "/api/batches";
    public static final String API_SCAN_RELAY = "/api/scan-relay";
    public static final String API_SCAN_RELAY_LATEST = "/api/scan-relay/latest";
    public static final String API_SCAN_RELAY_PENDING = "/api/scan-relay/pending";
    public static final String API_SCREEN_ACCESS = "/api/screen-access";

    //    Add
    public static final String ROUTE_SUPPLIERS_ADD = "/suppliers/add";
    //    Report
    public static final String ROUTE_SUPPLIERS_REPORT = "/suppliers/report";

    // Add
    public static final String ROUTE_USERNAME_ADD = "/username/add";
    // Report
    public static final String ROUTE_USERNAME_REPORT = "/username/report";

}