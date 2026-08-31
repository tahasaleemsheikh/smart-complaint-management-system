# 🏢 Smart Complaint & Maintenance Management Platform

[![CI Pipeline](https://img.shields.io/badge/CI%20Pipeline-Passing-brightgreen?logo=github-actions)](https://github.com)
[![Tests](https://img.shields.io/badge/Tests-36%20Passed-success)](https://github.com)
[![Stack](https://img.shields.io/badge/Stack-React%2019%20%7C%20Node%20%7C%20Express%20%7C%20MongoDB-blue)](https://github.com)
[![Security](https://img.shields.io/badge/Security-Hardened%20%7C%20Zod%20%7C%20Helmet%20%7C%20Rotation-orange)](https://github.com)
[![Docker](https://img.shields.io/badge/Docker-Multi--Stage%20Builds-informational?logo=docker)](https://github.com)

> A production-oriented enterprise facility maintenance and smart complaint management platform built with **React 19, Node.js, Express, MongoDB, and Socket.io**. Features AI auto-categorization & hazard detection, real-time WebSockets, automated SLA escalation daemons, granular PBAC permissions, multi-format reporting, and a production security engineering suite.

---

## 📑 Table of Contents
1. [Core Architectural Pillars](#-core-architectural-pillars)
2. [Security Engineering Suite](#-security-engineering-suite)
3. [Complaint Lifecycle State Machine](#-complaint-lifecycle-state-machine)
4. [Technology Stack](#-technology-stack)
5. [Quick Start (Local Development)](#-quick-start-local-development)
6. [Containerized Deployment (Docker)](#-containerized-deployment-docker)
7. [Automated CI/CD Pipeline](#-automated-cicd-pipeline)
8. [Automated Test Suite (36 Tests)](#-automated-test-suite)
9. [Default Seed Credentials](#-default-seed-credentials)
10. [Resume / CV Talking Points](#-resume--cv-talking-points)

---

## 🌟 Core Architectural Pillars

### 1. ⚡ Real-Time WebSockets & Operations Hub
- **Socket.io Sync:** Instant bell notifications, live status timeline shifts, and real-time discussion messages without manual browser refreshes.
- **Role-Scoped Channels:** Isolated user, department staff, and admin broadcast rooms.

### 2. ⏱️ Automated SLA Tracking & Escalation Daemon
- **Target Deadlines:** Configured per category and priority (`low`, `medium`, `high`, `urgent`).
- **Live SLA Badges:** Real-time visual status in UI (🟢 On Track, 🟡 Warning Zone <25% left, 🔴 Overdue Breach with live elapsed counter).
- **Background Worker (`slaWorker.js`):** Continually monitors active tickets, flags breaches, generates audit logs, and triggers automated email and socket alerts.

### 3. 📦 Multi-Select Bulk Operations & Data Exports
- **Batch Processing:** Select multiple complaints across departments for bulk assignment, status transitions, or priority reclassification.
- **Reporting Engine:** Export filtered data to **CSV**, styled **Excel (.xlsx)** workbooks with header metrics, or printable **PDF reports**.

### 4. 🤖 Smart AI Auto-Categorization & Urgency Hazard Detector
- **Real-Time Text Analyzer:** Scans title and description as the user types to predict matching category.
- **Emergency Safety Detector:** Identifies life-safety and property hazards (*"sparking"*, *"smoke"*, *"flooding"*, *"gas leak"*) and prompts to upgrade priority to **Urgent**.

### 5. 📱 Location QR Code Placard Generator
- **Printable Placards:** Generates high-resolution door placards for any room or lab (`Room 204`, `Computer Lab 2`, etc.).
- **Fast-Report Scanner:** Scanning deep-links to `/complaints/new?location=Room+204` with the location locked in.

### 6. ⌨️ Global `Ctrl+K` Power Command Palette
- Instant ticket search by number/title, page jumping, theme toggle, and quick actions with keyboard arrow navigation.

---

## 🔐 Security Engineering Suite

| Security Layer | Implementation Details |
| :--- | :--- |
| **🔄 Refresh-Token Rotation** | 15-minute short-lived JWT access tokens + rotating 7-day refresh tokens. Reuse detection revokes all compromised sessions. Seamless client Axios auto-retry interceptor. |
| **🔒 Account Lockout Policy** | Automatic 15-minute lockout after 5 consecutive failed login attempts. Admin 1-click unlock endpoint (`POST /api/auth/unlock/:id`). |
| **📐 Zod Request Validation** | Strict schema validation and type-safe sanitization on `req.body`, `req.query`, and `req.params`. |
| **🪖 Helmet Security Headers** | HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `X-XSS-Protection`, and `crossOriginResourcePolicy`. |
| **🌐 Strict CORS Policy** | Restricted origin whitelisting, allowed HTTP methods, and credentials handling. |
| **🔑 Permission-Based Access Control** | 13 granular permissions (`complaints:bulk`, `users:unlock`, `security:manage`, etc.) mapped to role hierarchies. |
| **📁 Magic-Byte File Validation** | Inspects binary header bytes of uploaded files on disk to verify authentic PNG, JPEG, WebP, GIF files and delete disguised binaries. |
| **📊 Admin Security Dashboard** | Real-time monitoring of failed logins, locked accounts with 1-click unlock buttons, and security audit logs (`/admin/security`). |

---

## 🔄 Complaint Lifecycle State Machine

```
              ┌──────────────┐
              │   PENDING    │
              └──────┬───────┘
                     │ (Admin assigns)
                     ▼
              ┌──────────────┐
              │   ASSIGNED   │◄──────────────┐
              └──────┬───────┘               │
                     │ (Staff starts)        │
                     ▼                       │
              ┌──────────────┐               │
              │ IN_PROGRESS  │               │
              └──────┬───────┘               │
                     │ (Staff resolves)      │
                     ▼                       │ (User reopens)
              ┌──────────────┐               │
              │   RESOLVED   ├───────────────┘
              └──────┬───────┘
                     │ (User confirms)
                     ▼
              ┌──────────────┐
              │    CLOSED    │ (1-5 Star Feedback)
              └──────────────┘
```

---

## 🛠️ Technology Stack

- **Frontend:** React 19, Vite, TailwindCSS (Vanilla token architecture), Recharts, Canvas-Confetti, Axios.
- **Backend:** Node.js, Express, Socket.io, Mongoose, Zod, Helmet, Morgan, ExcelJS, PDFKit, Multer, Nodemailer.
- **Database:** MongoDB (8 indexed collections, atomic counters, aggregation pipelines).
- **Testing:** Node.js Native Test Runner (`node --test`), Assert/Strict (36 automated tests).
- **DevOps:** Docker, Docker Compose, Nginx reverse proxy, GitHub Actions CI/CD.

---

## 🚀 Quick Start (Local Development)

### 1. Prerequisites
- **Node.js:** v18+ or v20+
- **MongoDB:** Local Community Server running at `mongodb://127.0.0.1:27017`

### 2. Installation & Setup
```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/smart-complaint-management-system.git
cd smart-complaint-management-system

# Install root dependencies
npm install

# Seed the database with 52 sample complaints, staff, categories, and audit logs
npm run seed
```

### 3. Run the Development Server
```bash
npm run dev
```
- **Frontend Client:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:5000](http://localhost:5000)

---

## 🐳 Containerized Deployment (Docker)

Run the full production stack (MongoDB + Express Server + Nginx React SPA) in isolated containers:

```bash
docker-compose up --build
```
- **App URL:** [http://localhost:3000](http://localhost:3000)
- **API URL:** [http://localhost:5000](http://localhost:5000)

---

## 🤖 Automated CI/CD Pipeline

The repository includes a production **GitHub Actions CI/CD workflow** (`.github/workflows/ci.yml`) that executes on every push and pull request:
1. **Backend Test Suite:** Runs all 36 unit and integration tests with zero external test dependencies.
2. **Frontend Production Build:** Validates full React 19 compilation and minification via Vite.
3. **Docker Container Verification:** Validates server and client Dockerfile multi-stage builds.

---

## 🧪 Automated Test Suite

Run the full automated test suite locally:
```bash
npm test
```

```text
▶ Role Scoping and Access Authorization (6 tests)
✔ Role Scoping and Access Authorization (8.4ms)
▶ Production-Level Security Suite (14 tests)
  ✔ Access & Refresh Token Rotation
  ✔ Permission-Based Access Control (PBAC)
  ✔ Magic-Byte Image Header Verification
  ✔ Zod Schema Request Validation
✔ Production-Level Security Suite (30.2ms)
▶ SLA Due Date Calculations (3 tests)
✔ SLA Due Date Calculations (12.9ms)
▶ Smart Emergency Hazard Detector (3 tests)
✔ Smart Emergency Hazard Detector (3.1ms)
▶ Finite State Machine Transitions (9 tests)
✔ Finite State Machine Transitions (7.0ms)

ℹ Total Tests: 36 | Passed: 36 | Failed: 0
```

---

## 🔑 Default Seed Credentials

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **👑 Admin** | Administrator | `admin@campus.edu` | `admin123` |
| **⚡ Staff (Electrician)** | Ahmed Raza | `ahmed@campus.edu` | `staff123` |
| **🌐 Staff (Network)** | Bilal Khan | `bilal@campus.edu` | `staff123` |
| **🚰 Staff (Plumber)** | Usman Tariq | `usman@campus.edu` | `staff123` |
| **❄️ Staff (HVAC)** | Sana Malik | `sana@campus.edu` | `staff123` |
| **🎓 Student / Resident**| Taha Saleem (Room 204) | `taha@campus.edu` | `user123` |
| **🎓 Student / Resident**| Hira Nawaz (Room 118) | `hira@campus.edu` | `user123` |

---

## 💼 Resume / CV Talking Points

Use these bullet points for your software engineering resume:

- **Smart Complaint & Maintenance Platform (MERN, WebSockets, Docker):**
  - Architected a production-oriented facility maintenance management platform with React 19, Node.js, Express, MongoDB, and Socket.io.
  - Implemented an automated SLA calculation and escalation background daemon that monitors resolution deadlines and triggers multi-channel alerts.
  - Fortified application with an enterprise security suite featuring JWT refresh-token rotation, token reuse detection, brute-force account lockout, Zod schema validation, Helmet headers, and disk-level magic-byte file inspection.
  - Built a real-time smart assistant for automated category scoring and urgent safety hazard detection, alongside a global `Ctrl+K` command palette and QR door placard generator.
  - Authored a comprehensive automated test suite (36 tests) and configured GitHub Actions CI/CD workflows for automated test validation and Docker containerization.
