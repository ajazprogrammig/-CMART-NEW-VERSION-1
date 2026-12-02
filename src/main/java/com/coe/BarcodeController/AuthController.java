package com.coe.BarcodeController;

import com.coe.BarcodeService.RequestLogService;
import com.coe.Entity.UserName;
import com.coe.ProductRepository.UserNameRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Controller
@CrossOrigin(origins = "*")
public class AuthController {

    public static final String SESSION_USER_KEY = "LOGGED_IN_USER";

    private final UserNameRepository userNameRepository;
    private final RequestLogService requestLogService;
    private final JsonMapper jsonMapper;

    public AuthController(UserNameRepository userNameRepository, RequestLogService requestLogService) {
        this.userNameRepository = userNameRepository;
        this.requestLogService = requestLogService;
        this.jsonMapper = JsonMapper.builder()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build();
    }

    public static class LoginRequest {
        private String emailId;
        private String password;

        public String getEmailId() { return emailId; }
        public void setEmailId(String emailId) { this.emailId = emailId; }

        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    @GetMapping("/")
    public String loginPage() {
        return "login";
    }

    @GetMapping("/welcome")
    public String welcomePage(HttpSession session) {
        if (session.getAttribute(SESSION_USER_KEY) == null) {
            return "redirect:/";
        }
        return "welcome";
    }

    @GetMapping("/qrcode")
    public String qrCodeGeneratorPage(HttpSession session) {
        if (session.getAttribute(SESSION_USER_KEY) == null) {
            return "redirect:/";
        }
        return "index";
    }

    @PostMapping(
            value = "/api/auth/login",
            consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE
    )
    @ResponseBody
    public ResponseEntity<Object> login(
            @RequestBody String rawJson,
            @RequestHeader(value = "X-Created-By", required = false) String createdByHeader,
            HttpSession session) throws Exception {

        requestLogService.logIncomingJson("/api/auth/login", rawJson, createdByHeader);
        LoginRequest req = jsonMapper.readValue(rawJson, LoginRequest.class);

        Map<String, Object> body = new LinkedHashMap<>();
        if (req.getEmailId() == null || req.getEmailId().isBlank()
                || req.getPassword() == null || req.getPassword().isBlank()) {
            body.put("success", false);
            body.put("message", "Email ID and password are required");
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
        }

        Optional<UserName> userOpt = userNameRepository.findByEmailIdAndIsActiveAndIsDeleted(
                req.getEmailId().trim(), 1, 0);

        if (userOpt.isEmpty() || !userOpt.get().getPasswordHash().equals(req.getPassword())) {
            body.put("success", false);
            body.put("message", "Invalid email ID or password");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(body);
        }

        UserName user = userOpt.get();
        session.setAttribute(SESSION_USER_KEY, user.getEmailId());
        session.setMaxInactiveInterval(1800);

        body.put("success", true);
        body.put("message", "Login successful");
        body.put("userid", user.getUserid());
        body.put("emailId", user.getEmailId());
        body.put("redirectUrl", "/welcome");
        return ResponseEntity.ok(body);
    }

    @GetMapping(value = "/api/auth/session", produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public ResponseEntity<Object> checkSession(HttpSession session) {
        Object email = session.getAttribute(SESSION_USER_KEY);
        Map<String, Object> body = new LinkedHashMap<>();
        if (email == null) {
            body.put("authenticated", false);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(body);
        }
        body.put("authenticated", true);
        body.put("emailId", email.toString());
        return ResponseEntity.ok(body);
    }

    @PostMapping(value = "/api/auth/logout", produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public ResponseEntity<Object> logout(HttpSession session) {
        session.invalidate();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("redirectUrl", "/");
        return ResponseEntity.ok(body);
    }
//    @GetMapping("/suppliers")
//    public String supplierPage(HttpSession session) {
//        if (session.getAttribute(SESSION_USER_KEY) == null) {
//            return "redirect:/";
//        }
//        return "supplier";
//    }
}