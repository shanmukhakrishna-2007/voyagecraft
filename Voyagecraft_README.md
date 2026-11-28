VoyageCraft — Multi-Modal Travel Orchestration Platform

VoyageCraft is a production-grade, distributed multi-modal travel booking and operations platform spanning Airways, Railways, Roadways, Waterways, Stays, and Curated Multi-Leg Packages. Built on a 9-microservice Spring Boot + Spring Cloud architecture with a React 19 Apple-style Frosted Glassmorphism UI, it implements real-world travel engineering patterns including pessimistic/optimistic concurrency control, orchestrated booking sagas with compensating rollbacks, IRCTC-style berth allocation, RedBus-style female passenger seat safety, real-time Server-Sent Events (SSE), and three role-based portals (Customer, Admin, and SuperAdmin).

System Architecture

                       ┌──────────────────────────────────────────┐
                       │   React 19 + Vite + Tailwind CSS v4      │
                       │   Customer │ Admin Ops │ SuperAdmin UI   │
                       └────────────────────┬─────────────────────┘
                                            │ HTTPS / JWT / SSE
                                            ▼
                       ┌──────────────────────────────────────────┐
                       │    Spring Cloud API Gateway (:8080)      │
                       │  JWT Verification · RBAC · Rate Limiter  │
                       └────────────────────┬─────────────────────┘
                                            │ Service Discovery (Eureka :8761)
        ┌─────────────┬─────────────┬───────┴───────┬─────────────┬─────────────┬─────────────┐
        ▼             ▼             ▼               ▼             ▼             ▼             ▼
 ┌────────────┐┌────────────┐┌────────────┐ ┌─────────────┐┌────────────┐┌────────────┐┌──────────────┐
 │Auth Service││ Inventory  ││  Package   │ │   Booking   ││  Payment   ││   Admin    ││ Notification │
 │   :8081    ││   :8082    ││   :8083    │ │    :8084    ││   :8085    ││   :8086    ││    :8087     │
 └─────┬──────┘└─────┬──────┘└─────┬──────┘ └──────┬──────┘└─────┬──────┘└─────┬──────┘└──────┬───────┘
       ▼             ▼             ▼               ▼             ▼             ▼              ▼
  voyagecraft_  voyagecraft_  voyagecraft_    voyagecraft_  voyagecraft_  voyagecraft_   voyagecraft_
     auth        inventory      package         booking       payment        admin       notification
                             (Isolated PostgreSQL Database-per-Service)


Microservices Overview

Service

Port

Database

Core Responsibilities

Eureka Server

8761

—

Service registry and health discovery across all microservices

API Gateway

8080

—

Reactive WebFlux routing, JWT validation, X-User-Id/X-User-Role header injection, CORS, rate limiting

Auth Service

8081

voyagecraft_auth

JWT + Refresh Token auth, unified /login RBAC (CUSTOMER, ADMIN, SUPER_ADMIN), Saved Co-Travelers, password reset, Admin HR provisioning/offboarding

Inventory Service

8082

voyagecraft_inventory

5-mode catalog, (row, col, deck, rowSpan) seat/unit engine, SELECT FOR UPDATE + @Version locking, 7-min hold TTL, IRCTC allocator, SSE live updates, verified reviews

Package Service

8083

voyagecraft_package

Multi-leg travel bundles, cover photos & place photo galleries, live leg inventory checks, capacity tracking

Booking Service

8084

voyagecraft_booking

Orchestrated Saga (Reserve → Charge → Confirm), compensating rollbacks, multi-leg/round-trip PNR, time-slab cancellations & rescheduling, Admin-Assisted Booking

Payment Service

8085

voyagecraft_payment

Idempotent payment processing (UPI/Card/NetBanking/Wallet), partial/slab refunds, Promo Code validation, VoyageCoins Loyalty Wallet

Admin Service

8086

voyagecraft_admin

Unified Ops dashboard, Promo CRUD, Support Ticket lifecycle, SuperAdmin Audit Logs, Cluster Health, Platform Config & Broadcasts

Notification Service

8087

voyagecraft_notification

Persistent in-app notifications, email-targeted alerts, optional SMTP receipt delivery via environment variables

Frontend Web App

5173

—

React 19 SPA with Apple Frosted Glassmorphism UI, interactive seat maps, live trackers, QR boarding passes, and PDF e-ticket/GST invoice generation

Key Engineering Highlights

1. High-Concurrency Seat Locking & Deadlock Prevention

Atomic Batch Locking (SELECT FOR UPDATE): Locks all requested seat/unit rows in deterministic UUID order to prevent PostgreSQL deadlocks when concurrent users select overlapping seats. If even one seat in a batch is unavailable, the entire operation rolls back cleanly (409 Conflict).

Optimistic Versioning + Auto-Expiring Holds: Combines JPA @Version with a 7-minute locked_until TTL and a background @Scheduled sweeper that releases abandoned holds and broadcasts live availability changes via Server-Sent Events (SSE).

2. Real-World Multi-Modal Booking Intelligence

Airways: Interactive A–C | Aisle | D–F cabin map with Business/Extra-Legroom/Standard zones, dynamic seat fees, baggage/meal add-ons, and exit-row eligibility enforcement (blocks children < 15, seniors >= 65, and pregnant passengers).

Roadways: Lower/Upper Deck sleeper & seater layouts with boarding/dropping points and female passenger safety rules — solo male travelers cannot book adjacent to female-occupied/female-only seats unless booking together under a Family/Group PNR override.

Railways: Coach-aware preferences (SL/3A/3E berths vs. Chair-Only CC/EC/EV/2S Window/Aisle/Middle) plus an IRCTC-style Best-Fit Bin Packing Allocator that groups PNR passengers into the same coach/bay, prioritizes Lower Berths for senior citizens (Male >= 60, Female >= 45) and pregnant travelers, and balances coach load evenly.

Waterways & Stays: Cruise deck/cabin and ferry seat pickers; hotel room category, occupancy, meal plan, and special-request configurators.

Curated Packages: Multi-leg bundles with cover image and place-by-place photo galleries uploaded and previewed directly in both Admin and Customer portals.

3. Orchestrated Booking Saga & Post-Booking Lifecycle

Saga Compensation: Coordinates inventory-service → payment-service → notification-service with idempotency keys and automatic seat release on payment failure or hold timeout.

Cancellations, Rescheduling & Documents: Time-based cancellation refund slabs (>48h: 10%, 12–48h: 25%, <12h: 50%) that release units back to AVAILABLE, log REFUNDED transactions, and support downloadable PDF E-Tickets & GST Invoices plus QR Boarding Passes.

4. Enterprise RBAC, Governance & Admin-Assisted Booking

Single Unified /login: Automatically routes CUSTOMER (/dashboard), ADMIN (/admin), and SUPER_ADMIN (/superadmin). Admins retain dual access to use Customer booking features on the same account.

Confidential Admin Onboarding & Offboarding: SuperAdmin captures HR verification fields (Employee ID, Gov ID reference, emergency contact, joining date), can promote existing Customer emails to Admin without duplication, and can offboard resigned Admins via Revoke-to-Customer or Permanent Delete with immutable Audit Logs.

Admin-Assisted Booking (/admin/assisted-booking): Support admins can book tickets across all modes on behalf of a customer's email, name, and phone — tickets automatically sync to that customer's /dashboard and /qr-pass with a "Booked via Support Desk" badge.

Tech Stack

Layer

Technologies

Backend

Java 17, Spring Boot 3.4.0, Spring Cloud 2024.0.0 (Eureka, Reactive Gateway, OpenFeign), Spring Data JPA, Spring Security (JWT + BCrypt), SpringDoc OpenAPI

Database

PostgreSQL (7 isolated service databases), Hibernate ORM (ddl-auto=update)

Frontend

React 19, Vite, Tailwind CSS v4, Framer Motion, Zustand (persisted auth/draft stores), Axios (silent refresh-token interceptor), Recharts, Leaflet, qrcode.react, Lucide Icons

Quality & Testing

JUnit 5, Spring Boot Test, Vitest, ESLint, Playwright (automated 4-phase live E2E suites)

DevOps

Docker, Docker Compose, Vercel SPA routing (vercel.json), Environment-variable config (.env.example)

Project Structure

VoyageCraft/
├── backend/
│   ├── eureka-server/         # Service Discovery (:8761)
│   ├── api-gateway/           # Spring Cloud Gateway + JWT Filter (:8080)
│   ├── auth-service/          # Auth, RBAC, Saved Travelers, Admin HR (:8081)
│   ├── inventory-service/     # 5-Mode Units, Batch Lock, Rail Allocator, SSE (:8082)
│   ├── package-service/       # Curated Bundles & Place Photo Galleries (:8083)
│   ├── booking-service/       # Saga Orchestrator, Assisted Booking, Cancel/Refund (:8084)
│   ├── payment-service/       # Idempotent Payments, Promos, VoyageCoins Wallet (:8085)
│   ├── admin-service/         # Ops Dashboard, Tickets, Audit Logs, Governance (:8086)
│   └── notification-service/  # In-App Alerts & Optional SMTP Receipts (:8087)
├── frontend/
│   ├── src/
│   │   ├── features/          # landing, auth, dashboard, airways, railways, roadways,
│   │   │                      # waterways, stays, packages, profile, admin, superadmin
│   │   └── shared/            # api client, Zustand stores, seatmaps, PDF generator
│   ├── tests/                 # Playwright E2E suites (Phases 2–5)
│   ├── Dockerfile
│   └── vercel.json
├── docker-compose.yml
├── .env.example
└── .gitignore


Getting Started

Prerequisites

Java 17 (Eclipse Adoptium / OpenJDK 17) & Maven Wrapper (mvnw)

Node.js 20+ & npm

PostgreSQL 15+ (7 databases: voyagecraft_auth, voyagecraft_inventory, voyagecraft_package, voyagecraft_booking, voyagecraft_payment, voyagecraft_admin, voyagecraft_notification)

(Optional) Docker & Docker Compose

1. Configure Environment

Copy .env.example to .env and populate your local PostgreSQL credentials and a 32+ character JWT_SECRET:

cp .env.example .env


2. Run Backend Services (Local)

Start eureka-server first, then the remaining 8 services:

# Terminal 1 — Eureka Service Discovery (:8761)
cd backend/eureka-server && ./mvnw spring-boot:run

# Remaining services (in separate terminals or via Docker Compose)
# auth-service (:8081), inventory-service (:8082), package-service (:8083),
# booking-service (:8084), payment-service (:8085), admin-service (:8086),
# notification-service (:8087), api-gateway (:8080)


Verify all 8 microservices are registered as UP at http://localhost:8761.

3. Run Frontend (Local)

cd frontend
npm install
npm run dev


Open http://localhost:5173 in your browser.

4. Run with Docker Compose

docker compose up -d --build


Testing & Quality Verification

Backend Unit & Context Tests: Run ./mvnw test inside each microservice under backend/ (JUnit 5 + Spring Boot Test).

Frontend Static & Unit Checks:

cd frontend
npm run lint
npm test
npm run build


End-to-End Live Browser Suite (Playwright): Automated scripts under frontend/tests/ (test_phase2.mjs through test_phase5.mjs) validate unauthenticated route guards, customer 5-mode seat booking, promo/wallet checkout, cancellation/refunds, SuperAdmin HR onboarding/offboarding, and Admin-Assisted Booking customer sync against live PostgreSQL databases.

Author

Maddali Shanmukha Krishna

GitHub: @shanmukhakrishna-2007
