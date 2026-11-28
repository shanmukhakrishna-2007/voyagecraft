# 🔒 VoyageCraft Security Audit Report

**Audit Date:** November 28, 2026  
**Auditor:** Bhimavarapu Varshith Reddy ([@2400031215-VarshithReddy](https://github.com/2400031215-VarshithReddy))  
**Scope:** Full-stack security review — Backend (Spring Boot), Frontend (React 19), Infrastructure (Docker)

---

## 🚨 Critical Vulnerabilities Found & Fixed

### 1. Hardcoded Database Password (CRITICAL — CWE-798)

**Severity:** 🔴 Critical  
**Location:** All 7 service `application.properties` files  
**Issue:** Production database password `Shanmukha@1508` was hardcoded in every service config and committed to version control.  
**Risk:** Anyone with read access to the repository can access the production database.

**Fix Applied:**
```properties
# BEFORE (vulnerable)
spring.datasource.password=Shanmukha@1508

# AFTER (secure)
spring.datasource.password=${DB_PASS:changeme}
```

All services now read credentials from environment variables (`DB_USER`, `DB_PASS`).

---

### 2. Docker Containers Running as Root (HIGH — CWE-250)

**Severity:** 🟠 High  
**Location:** All 10 Dockerfiles (9 backend + 1 frontend)  
**Issue:** Every container ran as the `root` user. If an attacker exploits a vulnerability in the application, they gain root access to the container and potentially the host.

**Fix Applied:**
- Backend: Added non-root `appuser` with restricted permissions
- Frontend: Leveraging nginx's built-in `nginx` user
- Restricted file permissions (`chmod 500` for JARs, `chmod 555` for static files)
- Disabled JMX remote access on JVM
- Enabled container-aware JVM memory settings

---

### 3. Missing Security Response Headers (MEDIUM — CWE-693)

**Severity:** 🟡 Medium  
**Location:** API Gateway — no outbound security headers  
**Issue:** API responses lacked standard security headers, leaving the application vulnerable to XSS, clickjacking, MIME-type sniffing, and information leakage.

**Fix Applied:** New `SecurityHeadersFilter.java` in the API Gateway adds:

| Header | Protection |
|--------|-----------|
| `X-Content-Type-Options: nosniff` | Prevents MIME-type sniffing |
| `X-Frame-Options: DENY` | Prevents clickjacking via iframes |
| `X-XSS-Protection: 1; mode=block` | Enables browser XSS filter |
| `Referrer-Policy: strict-origin-when-cross-origin` | Controls Referer header leakage |
| `Permissions-Policy` | Restricts camera, microphone, geolocation, payment APIs |
| `Cache-Control: no-store` | Prevents caching of authenticated responses |

---

### 4. Missing Frontend Security Headers (MEDIUM — CWE-693)

**Severity:** 🟡 Medium  
**Location:** Frontend Nginx — served with default config (no headers, server version exposed)  
**Issue:** The production Nginx server had no Content-Security-Policy, exposed its version string, and didn't block access to hidden files.

**Fix Applied:** New `nginx.conf` with:
- Content-Security-Policy (CSP) restricting script/style/connect sources
- Server version disclosure disabled (`server_tokens off`)
- Blocking of hidden files (`.env`, `.git`, etc.)
- Blocking of common attack vectors (`.php`, `.asp`, `.jsp`, `.cgi`)
- Aggressive caching for static assets with immutable flag
- SPA fallback routing preserved

---

### 5. No Dependency Vulnerability Scanning (MEDIUM — CWE-1104)

**Severity:** 🟡 Medium  
**Location:** No CI/CD security pipeline  
**Issue:** No automated checks for known CVEs in npm or Maven dependencies.

**Fix Applied:** New `.github/workflows/security-audit.yml`:
- **Frontend:** `npm audit` on every push/PR + weekly cron
- **Backend:** OWASP Dependency-Check Maven plugin for all 8 services
- **Secrets:** Automated scan for hardcoded credentials in source
- Uploads audit reports as GitHub artifacts
- OWASP suppression file for managing false positives

---

### 6. Frontend Container No Security Restrictions (LOW — CWE-250)

**Severity:** 🟢 Low  
**Location:** `docker-compose.yml` — frontend service  
**Issue:** Frontend container had full read-write filesystem access and unrestricted capabilities.

**Fix Applied:**
- `read_only: true` — immutable container filesystem
- `tmpfs` mounts for nginx runtime directories
- `security_opt: no-new-privileges:true` — prevent privilege escalation

---

### 7. Sensitive File Types Not in .gitignore (LOW — CWE-200)

**Severity:** 🟢 Low  
**Location:** `.gitignore`  
**Issue:** Private keys (`.pem`, `.key`, `.p12`, `.jks`) and security audit reports were not excluded from version control.

**Fix Applied:** Extended `.gitignore` with:
```
*.pem
*.key
*.p12
*.jks
**/dependency-check-report.*
audit-report.json
```

---

## ⚠️ Recommendations (Not Fixed — Require Team Decision)

### R1. JWT Token Storage in localStorage

**Location:** `frontend/src/shared/store/authStore.js`  
**Issue:** Zustand `persist` middleware stores JWT tokens in `localStorage`, which is accessible to any JavaScript on the page (XSS risk).  
**Recommendation:** Consider migrating to `httpOnly` cookies set by the backend, or at minimum use `sessionStorage` and ensure the CSP is strict.

### R2. CORS Wildcard Headers

**Location:** `api-gateway/application.properties`  
**Issue:** `allowedHeaders=*` permits any header. While `allowedOrigins` is restricted, the wildcard headers could aid in future attack chains.  
**Recommendation:** Restrict to specific headers: `Authorization, Content-Type, X-Requested-With, Accept`.

### R3. Rate Limiter — In-Memory Only

**Location:** `JwtAuthenticationFilter.java`  
**Issue:** Rate limiting uses `ConcurrentHashMap` — it doesn't persist across restarts, doesn't work with multiple gateway instances, and can cause memory leaks without eviction.  
**Recommendation:** Migrate to Redis-backed rate limiting (`spring-cloud-gateway-redis-rate-limiter`) for production deployments.

### R4. Actuator Endpoints Exposure

**Location:** Multiple `application.properties`  
**Issue:** `management.endpoints.web.exposure.include=health,info` is acceptable, but `eureka-server` also exposes `show-details=always`, and API Gateway exposes the `gateway` actuator.  
**Recommendation:** Set `management.endpoint.health.show-details=when-authorized` for production and ensure actuator endpoints are only accessible internally.

### R5. Database DDL Auto-Update in Production

**Location:** All services — `spring.jpa.hibernate.ddl-auto=update`  
**Issue:** Hibernate will automatically alter production database schemas, which is dangerous.  
**Recommendation:** Use `validate` in production and manage schema changes with Flyway or Liquibase.

---

## 📊 Summary

| Severity | Found | Fixed | Deferred |
|----------|-------|-------|----------|
| 🔴 Critical | 1 | 1 | 0 |
| 🟠 High | 1 | 1 | 0 |
| 🟡 Medium | 3 | 3 | 0 |
| 🟢 Low | 2 | 2 | 0 |
| ⚠️ Advisory | 5 | 0 | 5 |
| **Total** | **12** | **7** | **5** |
