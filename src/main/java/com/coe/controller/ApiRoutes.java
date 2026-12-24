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
    public static final String ROUTE_BATCHES_LAST = "/api/batches/last";
    public static final String ROUTE_BATCHES_SEARCH = "/api/batches/search";

    // Add / Update routes
    public static final String ROUTE_PRODUCT_ADD = "/product/add";
    public static final String ROUTE_SUPPLIERS_ADD = "/suppliers/add";
    public static final String ROUTE_LOCATION_ADD = "/location/add";
    public static final String ROUTE_CATEGORY_ADD = "/category/add";
    public static final String ROUTE_BRAND_ADD = "/brand/add";
    public static final String ROUTE_USERNAME_ADD = "/username/add";

    // Report routes
    public static final String ROUTE_PRODUCT_REPORT = "/product/report";
    public static final String ROUTE_SUPPLIERS_REPORT = "/suppliers/report";
    public static final String ROUTE_LOCATION_REPORT = "/location/report";
    public static final String ROUTE_CATEGORY_REPORT = "/category/report";
    public static final String ROUTE_BRAND_REPORT = "/brand/report";
    public static final String ROUTE_USERNAME_REPORT = "/username/report";

    // Sale routes - Product
    public static final String ROUTE_PRODUCT_SALE = "/product/sale";
    public static final String API_SALE_PRODUCT_INIT = "/api/sale/product/init";
    public static final String API_SALE_PRODUCT_SEARCH = "/api/sale/product/search";
    public static final String API_SALE_PRODUCT_PREFIX = "/api/sale/product/";
    public static final String API_SALE_BATCH_PREFIX = "/api/sale/batch/";

    // Sale routes - Brand
    public static final String ROUTE_BRAND_SALE = "/brand/sale";
    public static final String API_SALE_BRAND_INIT = "/api/sale/brand/init";
    public static final String API_SALE_BRAND_SEARCH = "/api/sale/brand/search";
    public static final String API_SALE_BRAND_PREFIX = "/api/sale/brand/";
    public static final String API_SALE_BRAND_BATCH_PREFIX = "/api/sale/brand/batch/";

    // Sale routes - Category
    public static final String ROUTE_CATEGORY_SALE = "/category/sale";
    public static final String API_SALE_CATEGORY_INIT = "/api/sale/category/init";
    public static final String API_SALE_CATEGORY_SEARCH = "/api/sale/category/search";
    public static final String API_SALE_CATEGORY_PREFIX = "/api/sale/category/";
    public static final String API_SALE_CATEGORY_BATCH_PREFIX = "/api/sale/category/batch/";

    // Sale routes - Supplier
    public static final String ROUTE_SUPPLIER_SALE = "/supplier/sale";
    public static final String API_SALE_SUPPLIER_INIT = "/api/sale/supplier/init";
    public static final String API_SALE_SUPPLIER_SEARCH = "/api/sale/supplier/search";
    public static final String API_SALE_SUPPLIER_PREFIX = "/api/sale/supplier/";
    public static final String API_SALE_SUPPLIER_BATCH_PREFIX = "/api/sale/supplier/batch/";

    // Sale routes - Username
    public static final String ROUTE_USERNAME_SALE = "/username/sale";
    public static final String API_SALE_USERNAME_INIT = "/api/sale/username/init";
    public static final String API_SALE_USERNAME_SEARCH = "/api/sale/username/search";
    public static final String API_SALE_USERNAME_PREFIX = "/api/sale/username/";
    public static final String API_SALE_USERNAME_BATCH_PREFIX = "/api/sale/username/batch/";

    // Sale routes - Location
    public static final String ROUTE_LOCATION_SALE = "/location/sale";
    public static final String API_SALE_LOCATION_INIT = "/api/sale/location/init";
    public static final String API_SALE_LOCATION_SEARCH = "/api/sale/location/search";
    public static final String API_SALE_LOCATION_PREFIX = "/api/sale/location/";
    public static final String API_SALE_LOCATION_BATCH_PREFIX = "/api/sale/location/batch/";

}
