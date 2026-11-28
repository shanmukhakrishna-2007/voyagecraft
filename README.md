<p align="center">
  <img src="https://img.shields.io/badge/VoyageCraft-Multi--Modal%20Travel%20Platform-0ea5e9?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMyAxMmg0bDMtOSAzIDE4IDMtOWg0Ii8+PC9zdmc+" alt="VoyageCraft" />
</p>

<h1 align="center">✈️ VoyageCraft</h1>

<p align="center">
  <strong>Multi-Modal Travel Orchestration Platform</strong><br/>
  Airways · Railways · Roadways · Waterways · Stays · Curated Packages
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Java-17-ED8B00?style=flat-square&logo=openjdk&logoColor=white" />
  <img src="https://img.shields.io/badge/Spring%20Boot-3.4-6DB33F?style=flat-square&logo=springboot&logoColor=white" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white" />
</p>

---

## 🧭 Overview

VoyageCraft is a **production-grade, distributed travel booking platform** built on a **9-microservice Spring Boot + Spring Cloud** architecture with a **React 19 Apple-style Frosted Glassmorphism UI**.

It implements real-world travel engineering patterns including:

- 🔒 Pessimistic/Optimistic concurrency control with `SELECT FOR UPDATE` + `@Version`
- 🔄 Orchestrated booking sagas with compensating rollbacks
- 🚂 IRCTC-style berth allocation & RedBus-style female seat safety
- 📡 Real-time Server-Sent Events (SSE) for live seat updates
- 👥 Three role-based portals — **Customer**, **Admin**, and **SuperAdmin**

> 📖 For full technical documentation, see [`Voyagecraft_README.md`](./Voyagecraft_README.md)

---

## 🏗️ Architecture

```
                 ┌─────────────────────────────────────────────┐
                 │   React 19 + Vite + Tailwind CSS v4         │
                 │   Customer │ Admin Ops │ SuperAdmin UI      │
                 └───────────────────┬─────────────────────────┘
                                     │  HTTPS / JWT / SSE
                                     ▼
                 ┌─────────────────────────────────────────────┐
                 │      Spring Cloud API Gateway (:8080)       │
                 │   JWT Verification · RBAC · Rate Limiting   │
                 └───────────────────┬─────────────────────────┘
                                     │  Eureka Discovery (:8761)
      ┌──────────┬──────────┬────────┴────────┬──────────┬──────────┐
      ▼          ▼          ▼                 ▼          ▼          ▼
  Auth:8081  Inventory  Package:8083    Booking:8084  Payment  Admin:8086
             :8082                                    :8085
                        Notification:8087
```

| Service | Port | Responsibility |
|---------|------|----------------|
| **Eureka Server** | 8761 | Service registry & health discovery |
| **API Gateway** | 8080 | Reactive routing, JWT validation, CORS |
| **Auth Service** | 8081 | JWT auth, RBAC, HR provisioning |
| **Inventory Service** | 8082 | 5-mode catalog, seat engine, SSE |
| **Package Service** | 8083 | Multi-leg bundles, photo galleries |
| **Booking Service** | 8084 | Saga orchestrator, PNR, cancellations |
| **Payment Service** | 8085 | UPI/Card/Wallet, promos, VoyageCoins |
| **Admin Service** | 8086 | Ops dashboard, audit logs, governance |
| **Notification Service** | 8087 | In-app alerts, optional SMTP |

---

## ⚡ Quick Start

### Prerequisites

| Tool | Version |
|------|---------|
| Java | 17+ |
| Node.js | 20+ |
| PostgreSQL | 15+ |
| Docker _(optional)_ | 24+ |

### Option 1 — Docker Compose (recommended)

```bash
# 1. Clone and configure
git clone https://github.com/shanmukhakrishna-2007/voyagecraft.git
cd voyagecraft
cp .env.example .env    # edit with your DB password & JWT secret

# 2. Launch everything
docker compose up -d --build

# 3. Verify
#    Eureka:   http://localhost:8761
#    Gateway:  http://localhost:8080
#    Frontend: http://localhost:5173
```

### Option 2 — Local Development

```bash
# Backend — start Eureka first, then remaining services
cd backend/eureka-server && ./mvnw spring-boot:run

# In separate terminals:
cd backend/auth-service && ./mvnw spring-boot:run
cd backend/inventory-service && ./mvnw spring-boot:run
# ... repeat for each service

# Frontend
cd frontend
npm install
npm run dev    # → http://localhost:5173
```

---

## 🧪 Testing

```bash
# Backend unit & integration tests
cd backend/<service-name> && ./mvnw test

# Frontend lint, unit tests, and production build
cd frontend
npm run lint
npm test
npm run build

# E2E browser tests (Playwright)
cd frontend && npx playwright test
```

---

## 🤝 Contributing

We welcome contributions! Please read our [Contributing Guide](./CONTRIBUTING.md) for details on:

- Setting up your development environment
- Branch naming conventions
- Pull request process
- Code style guidelines

---

## 📜 License

This project is for educational and demonstration purposes.

---

## 👨‍💻 Team

| Contributor | Role |
|-------------|------|
| **Maddali Shanmukha Krishna** ([@shanmukhakrishna-2007](https://github.com/shanmukhakrishna-2007)) | Devoloper and Architect |
| **Bhimavarapu Varshith Reddy** ([@2400031215-VarshithReddy](https://github.com/2400031215-VarshithReddy)) | Designer and Tester |
| **Maniteja Naga Sai** ([@Maniteja_23}(https://github.com/Maniteja_23)) | Team Lead and Designer and Tester |
