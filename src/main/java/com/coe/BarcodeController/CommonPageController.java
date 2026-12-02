package com.coe.BarcodeController;

import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class CommonPageController {

    private boolean isLoggedIn(HttpSession session) {
        return session != null && session.getAttributeNames().hasMoreElements();
    }

    @GetMapping({"/welcome.html", "/welcome"})
    public String welcomePage(HttpSession session) {
        if (!isLoggedIn(session)) {
            return "redirect:/";
        }
        return "welcome";
    }

    @GetMapping("/suppliers")
    public String suppliersPage(HttpSession session) {
        if (!isLoggedIn(session)) {
            return "redirect:/";
        }
        return "welcome";
    }

    @GetMapping({"/get-product", "/get-product.html"})
    public String getProductPage(HttpSession session) {
        if (!isLoggedIn(session)) {
            return "redirect:/";
        }
        return "get-product";
    }

    @GetMapping("/products")
    public String productsRedirect(HttpSession session) {
        if (!isLoggedIn(session)) {
            return "redirect:/";
        }
        return "redirect:/get-product";
    }

    @GetMapping({
            "/workspace.html",
            "/Barcode.html", "/Supplier.html", "/Location.html", "/Category.html", "/Brand.html", "/Username.html",
            "/Barcode2.html", "/Supplier2.html", "/Location2.html", "/Category2.html", "/Brand2.html", "/Username2.html"
    })
    public String openWorkspace(HttpSession session) {
        if (!isLoggedIn(session)) {
            return "redirect:/";
        }
        return "welcome";
    }
}