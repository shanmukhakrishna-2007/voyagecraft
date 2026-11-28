<div align="center">

# ✈️ VoyageCraft

**Multi-Modal Travel Orchestration & Reservation Platform**

*Airways · Railways · Roadways · Waterways · Stays · Curated Travel Packages*

![Java](https://img.shields.io/badge/Java-17%2B-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-Microservices-6DB33F?style=for-the-badge&logo=spring-boot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)

</div>

---

## 🧭 Overview

**VoyageCraft** is a distributed, full-stack travel booking and operations platform built on a **9-microservice Spring Boot & Spring Cloud architecture** paired with a **React 19 Apple-style Frosted Glassmorphism UI**.

Modeled after production travel systems (MakeMyTrip, IRCTC, RedBus, Expedia), VoyageCraft supports end-to-end multi-seat booking, multi-modal package orchestration, real-time demand pricing, and anti-duplicate QR gate check-in across **Airways, Railways, Roadways, Waterways, Stays, and Packages**.

> 📖 For extended deep-dive documentation, see [Voyagecraft_README.md](Voyagecraft_README.md) and [SECURITY_AUDIT.md](SECURITY_AUDIT.md).

---

## ✨ Core Engineering Highlights

- **🔒 Pessimistic Concurrency & TTL Seat Locking:** Atomic batch seat holds using PostgreSQL `SELECT FOR UPDATE` with a 7-minute `locked_until` TTL and automated 30-second expiry cleanup.
- **🔄 Multi-Modal Booking Saga Pattern:** Orchestrates `Reserve Lock → Unified Payment → Confirm & PNR Generation` across multiple legs with automatic compensating rollbacks on failure.
- **📈 Dynamic Surge & Tiered Pricing Engine:** Real-time demand pricing (`≤ 30%` seats left → `+12%` High Demand; `≤ 15%` seats left → `+20%` Selling Fast) synced live to checkout.
- **💺 Authentic Multi-Mode Seat Engines:**
  - **Airways:** Interactive fuselage layout (1-1 First, 2-2 Business, 3-3 Economy) with Emergency Exit eligibility checks.
  - **Railways:** IRCTC-style coach/bay allocator (`1A`, `2A`, `3A`, `SL`, `CC`, `EC`, Vande Bharat) with Senior & Pregnant Lower-Berth priority.
  - **Roadways:** Double-decker `2+1` Sleeper & `2+2` Seater layouts with RedBus-style female-adjacent safety locking and family override.
  - **Waterways & Stays:** Deck/cabin capacity management, live tide/weather advisories, and room-tier allotments.
- **📡 Real-Time Server-Sent Events (SSE):** Instant cross-tab seat lock updates and operational status broadcasts (`ON_TIME`, `DELAYED`, `DELAYED_HIGH_TIDE`, `CANCELLED`).
- **🎫 5 Mode-Specific Digital Tickets & Unified Trip Wallet:** Generates Airways E-Tickets, IRCTC Electronic Reservation Slips (ERS), Bus M-Tickets, Marine Boarding Passes, and Hotel Vouchers—plus a chronological Master Trip Wallet with Smart Connection Alerts and 1-click leg rescheduling.
- **📱 Anti-Duplicate QR Gate Verification (`/verify`):** Live webcam (`BarcodeDetector`) + PNR/JSON scanner backed by PostgreSQL that stamps `checked_in_at` on first scan (`VALID`) and blocks replay scans (`ALREADY_USED` / `CANCELLED`).
- **🛡️ Three Role-Based Portals:** Unified JWT login routing **Customer**, **Admin Command Center**, and **SuperAdmin Control Tower** (with HR admin provisioning, customer-to-admin promotion, and offboarding).

---

## 🏗️ System Architecture

```text
                ┌──────────────────────────────────────────────┐
                │    React 19 + Vite + Tailwind CSS v4 (:5173) │
                │    Customer  │  Admin Ops  │  SuperAdmin     │
                └──────────────────────┬───────────────────────┘
                                       │  HTTP / JWT / SSE
                                       ▼
                ┌──────────────────────────────────────────────┐
                │      Spring Cloud API Gateway (:8080)        │
                │   JWT Filter · RBAC · CORS · lb:// Routing   │
                └──────────────────────┬───────────────────────┘
                                       │  Eureka Service Registry (:8761)
     ┌──────────┬──────────┬───────────┴──────────┬──────────┬──────────┐
     ▼          ▼          ▼                      ▼          ▼          ▼
 Auth:8081  Inventory  Package:8083         Booking:8084  Payment  Admin:8086
            :8082 (+8092)                                 :8085
                             Notification:8087

```

### Microservices Directory

| Service | Port | Core Responsibilities |
| --- | --- | --- |
| **Eureka Server** | `8761` | Service discovery, heartbeat registry, and multi-instance load-balancing directory |
| **API Gateway** | `8080` | Reactive Spring Cloud routing (`lb://`), centralized JWT validation, RBAC, and CORS |
| **Auth Service** | `8081` | Stateless JWT (`accessToken` + DB `refreshToken`), BCrypt auth, saved travelers, HR admin provisioning |
| **Inventory Service** | `8082` | 5-mode catalog, structured seat/berth/cabin generator, `SELECT FOR UPDATE` TTL locks, surge pricing, SSE |
| **Package Service** | `8083` | Curated multi-leg travel bundles, cover/place photo galleries, seasonal promos |
| **Booking Service** | `8084` | Multi-modal Saga orchestrator, PNR generation, cancellations/refunds, rescheduling, QR gate verification |
| **Payment Service** | `8085` | Unified checkout (UPI/Card/Wallet), promo validation, VoyageCoins loyalty ledger |
| **Admin Service** | `8086` | Operations analytics, SuperAdmin governance, audit logs, support tickets |
| **Notification Service** | `8087` | Real-time in-app alerts, booking confirmations, optional SMTP dispatch |

---

## 🔐 JWT Authentication & RBAC Matrix

All protected endpoints pass through `api-gateway` (`:8080`) with `Authorization: Bearer <accessToken>`:

| Endpoint | Method | Required Role | Expected Without Token / Wrong Role |
| --- | --- | --- | --- |
| `/api/auth/login` | `POST` | Public | Returns signed `accessToken` + `refreshToken` |
| `/api/auth/refresh` | `POST` | Public (Refresh Token) | Mints fresh `accessToken` |
| `/api/auth/profile` | `GET` | Authenticated (`ANY`) | `401 Unauthorized` without token |
| `/api/inventory/bulk` | `POST` | `ADMIN` / `SUPER_ADMIN` | `401` unauthenticated · `403 Forbidden` for `CUSTOMER` |
| `/api/inventory/{id}/operational-status` | `PATCH` | `ADMIN` / `SUPER_ADMIN` | `401` unauthenticated · `403 Forbidden` for `CUSTOMER` |
| `/api/bookings/verify-ticket` | `POST` | `ADMIN` / `SUPER_ADMIN` | `401` unauthenticated · `403 Forbidden` for `CUSTOMER` |
| `/api/superadmin/admins` | `GET` / `POST` / `DELETE` | `SUPER_ADMIN` | `403 Forbidden` for `CUSTOMER` and `ADMIN` |

---

## ⚖️ Live Load Balancing Demo

`api-gateway` routes traffic via `lb://inventory-service` backed by Eureka and Spring Cloud LoadBalancer (round-robin). To demonstrate multi-instance load balancing live:

```bash
# Terminal 1 (Primary instance on default port 8082)
cd backend/inventory-service && ./mvnw spring-boot:run

# Terminal 2 (Secondary instance on port 8092)
cd backend/inventory-service && java -jar target/inventory-service-0.0.1-SNAPSHOT.jar --server.port=8092

```

Open `http://localhost:8761` to verify **2 UP instances** (`8082` & `8092`) under `INVENTORY-SERVICE`.

---

## ⚡ Quick Start

### Prerequisites

| Tool | Version |
| --- | --- |
| Java (JDK) | `17+` |
| Node.js | `20+` |
| PostgreSQL | `15+` |
| Docker *(optional)* | `24+` |

### Option 1 — Docker Compose (Recommended)

```bash
# 1. Clone and configure environment variables
git clone [https://github.com/shanmukhakrishna-2007/voyagecraft.git](https://github.com/shanmukhakrishna-2007/voyagecraft.git)
cd voyagecraft
cp .env.example .env   # Set your PostgreSQL password & JWT secret

# 2. Build and launch the full stack
docker compose up -d --build

# 3. Verify services
# Eureka Dashboard: http://localhost:8761
# API Gateway:      http://localhost:8080
# Web Application:  http://localhost:5173

```

### Option 2 — Local Development

```bash
# 1. Start Eureka Server first
cd backend/eureka-server && ./mvnw spring-boot:run

# 2. Start API Gateway & microservices in separate terminals
cd backend/api-gateway && ./mvnw spring-boot:run
cd backend/auth-service && ./mvnw spring-boot:run
cd backend/inventory-service && ./mvnw spring-boot:run
cd backend/package-service && ./mvnw spring-boot:run
cd backend/booking-service && ./mvnw spring-boot:run
cd backend/payment-service && ./mvnw spring-boot:run
cd backend/admin-service && ./mvnw spring-boot:run
cd backend/notification-service && ./mvnw spring-boot:run

# 3. Launch React 19 Frontend
cd frontend
npm install
npm run dev   # http://localhost:5173

```

---

## 🧪 Testing & Verification

| Test Layer | Scope | Command |
| --- | --- | --- |
| **Backend Unit Tests** | Surge pricing tiers, structured seat layouts (`inventory-service`), QR ticket verification state machine (`booking-service`) | `cd backend/<service> && ./mvnw test` |
| **Frontend Lint & Unit** | ESLint (0 errors), seat-unit utilities, Vite production bundle | `cd frontend && npm run lint && npm test && npm run build` |
| **E2E Browser Suites** | Multi-seat booking flows, checkout, Admin/SuperAdmin portals (Playwright) | `cd frontend && npx playwright test` |

---

## 🤝 Contributing & Security

* Read CONTRIBUTING.md for branching conventions, pull request workflow, and code standards.
* Read SECURITY.md for vulnerability reporting and security hardening practices.

---

## 👨‍💻 Team

| Contributor | GitHub | Role |
| --- | --- | --- |
| **Maddali Shanmukha Krishna** | [@shanmukhakrishna-2007](https://github.com/shanmukhakrishna-2007) | Lead Developer & System Architect |
| **Bhimavarapu Varshith Reddy** | [@2400031215-VarshithReddy](https:/github.com/2400031215-VarshitReddy) | UI/UX Designer & QA Tester |
| **Maniteja Naga Sai** | [@2400031376](https:/github.com/2400031376) | Team Lead, Designer & QA Tester |

---
