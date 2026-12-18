# RBAC Full-Stack Application (React + Tailwind CSS + NestJS BFF + Spring Boot)

This archive adds the **NestJS BFF (`nest-bff/`)** and **React + Tailwind CSS frontend (`react-frontend/`)** on top of your existing Spring Boot RBAC API.

## Architecture

1. **Spring Boot RBAC Backend (`http://localhost:8080`)** — Enforces JWT authentication, role hierarchy, timed direct permissions, `428 Precondition Required` high-severity confirmation warnings, and `rbac_audit_logs` persistence/rollback.
2. **NestJS BFF Gateway (`nest-bff/`, `http://localhost:4000`)** — Validates CORS, forwards bearer tokens cleanly to Spring Boot, and preserves HTTP status codes (including `428` warning payloads and `403` anti-escalation errors).
3. **React + Tailwind CSS Console (`react-frontend/`, `http://localhost:5173`)** — Provides:
   * One-click demo account login (`admin`, `user_manager`, `viewer`, `receptionist`)
   * Live countdown timers (`CountdownBadge`) for expiring direct permissions
   * Interactive **High-Severity Permission Warning Modal** triggered automatically on HTTP `428` for `roles:manage`, `roles:assign`, and `users:delete`
   * Admin **Audit Trail & Revert** dashboard with single-entry undo and bulk `Revert All by Actor`

## How to Run Locally

1. **Start Spring Boot backend** (port `8080`):
   ```bash
   mvn spring-boot:run
   ```
2. **Start NestJS BFF** (port `4000`):
   ```bash
   cd nest-bff
   npm install
   npm run start:dev
   ```
3. **Start React + Tailwind frontend** (port `5173`):
   ```bash
   cd react-frontend
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173` in your browser.
