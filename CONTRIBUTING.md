# Contributing to VoyageCraft 🚀

Thank you for your interest in contributing to VoyageCraft! This guide will help you get started.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Development Setup](#development-setup)
- [Project Structure](#project-structure)
- [Branching Strategy](#branching-strategy)
- [Making Changes](#making-changes)
- [Pull Request Process](#pull-request-process)
- [Code Style Guidelines](#code-style-guidelines)

---

## Code of Conduct

- Be respectful and constructive in all interactions
- Focus on the idea, not the person
- Welcome newcomers and help them get started

---

## Development Setup

### 1. Fork & Clone

```bash
# Fork the repo on GitHub, then:
git clone https://github.com/<your-username>/voyagecraft.git
cd voyagecraft
git remote add upstream https://github.com/shanmukhakrishna-2007/voyagecraft.git
```

### 2. Environment Configuration

```bash
cp .env.example .env
```

Edit `.env` with your local PostgreSQL credentials. You need **7 databases**:

```
voyagecraft_auth
voyagecraft_inventory
voyagecraft_package
voyagecraft_booking
voyagecraft_payment
voyagecraft_admin
voyagecraft_notification
```

Quick setup script:

```sql
-- Run in psql
CREATE DATABASE voyagecraft_auth;
CREATE DATABASE voyagecraft_inventory;
CREATE DATABASE voyagecraft_package;
CREATE DATABASE voyagecraft_booking;
CREATE DATABASE voyagecraft_payment;
CREATE DATABASE voyagecraft_admin;
CREATE DATABASE voyagecraft_notification;
```

### 3. Backend Services

Start services in order:

```bash
# 1. Service Discovery (must be first)
cd backend/eureka-server && ./mvnw spring-boot:run

# 2. Wait for Eureka to be healthy at http://localhost:8761

# 3. Start remaining services (each in its own terminal)
cd backend/api-gateway && ./mvnw spring-boot:run
cd backend/auth-service && ./mvnw spring-boot:run
cd backend/inventory-service && ./mvnw spring-boot:run
cd backend/package-service && ./mvnw spring-boot:run
cd backend/booking-service && ./mvnw spring-boot:run
cd backend/payment-service && ./mvnw spring-boot:run
cd backend/admin-service && ./mvnw spring-boot:run
cd backend/notification-service && ./mvnw spring-boot:run
```

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## Project Structure

```
voyagecraft/
├── backend/
│   ├── eureka-server/          # Service Discovery
│   ├── api-gateway/            # API Gateway + JWT Filter
│   ├── auth-service/           # Authentication & RBAC
│   ├── inventory-service/      # Multi-mode inventory & seats
│   ├── package-service/        # Travel packages
│   ├── booking-service/        # Booking saga orchestration
│   ├── payment-service/        # Payment processing
│   ├── admin-service/          # Admin operations
│   └── notification-service/   # Notifications
├── frontend/
│   └── src/
│       ├── features/           # Feature-based modules
│       └── shared/             # Shared components & utils
├── tests/                      # E2E test suites
├── docker-compose.yml
└── .env.example
```

---

## Branching Strategy

We follow a simplified Git Flow:

| Branch Pattern | Purpose | Example |
|----------------|---------|---------|
| `main` | Production-ready code | — |
| `feature/<name>` | New features | `feature/wallet-history` |
| `fix/<name>` | Bug fixes | `fix/seat-lock-timeout` |
| `docs/<name>` | Documentation only | `docs/api-endpoints` |
| `refactor/<name>` | Code refactoring | `refactor/booking-saga` |

```bash
# Create a feature branch
git checkout main
git pull upstream main
git checkout -b feature/your-feature-name
```

---

## Making Changes

### Backend (Java / Spring Boot)

- Follow existing package naming: `com.voyagecraft.<service>.*`
- Use constructor injection (not `@Autowired` on fields)
- Write unit tests for new service methods
- Run `./mvnw test` before committing

### Frontend (React 19 / Vite / Tailwind v4)

- Place new features under `src/features/<feature-name>/`
- Shared components go in `src/shared/components/`
- Use Zustand for state management (follow existing store patterns)
- Use Framer Motion for animations
- Run `npm run lint && npm test && npm run build` before committing

---

## Pull Request Process

1. **Sync with upstream** before opening a PR:
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Create a clear PR title**:
   - ✅ `feat: add VoyageCoins transaction history page`
   - ✅ `fix: resolve seat lock expiry race condition`
   - ❌ `updated stuff`

3. **PR Description** should include:
   - What changed and why
   - Screenshots for UI changes
   - Testing steps
   - Related issue numbers (if any)

4. **Checks must pass**:
   - Frontend lint + build
   - Backend tests for affected services
   - No merge conflicts

5. **Review**: Wait for at least one team member to review

---

## Code Style Guidelines

### Java

- Use 4-space indentation
- Follow standard Java naming conventions
- Use `Optional` instead of null returns for query methods
- Document public APIs with Javadoc

### JavaScript / React

- Use ES module imports (`import` / `export`)
- Prefer functional components with hooks
- Use `const` by default, `let` when reassignment is needed
- Tailwind CSS utility classes for styling (avoid inline `style={}`)
- Component files: PascalCase (e.g., `BookingCard.jsx`)
- Utility files: camelCase (e.g., `formatCurrency.js`)

### Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add multi-leg package comparison view
fix: prevent double-booking on concurrent seat selection
docs: update API gateway endpoint documentation
refactor: extract seat allocation into shared utility
test: add unit tests for promo code validation
chore: update Spring Boot to 3.4.1
```

---

## 🆘 Need Help?

- Open an issue describing your problem
- Tag it with `question` or `help wanted`
- Reach out to [@shanmukhakrishna-2007](https://github.com/shanmukhakrishna-2007) for architectural questions

Happy contributing! 🎉
