# 🏢 Smart Complaint & Maintenance Management System

> A modern, full-stack **MERN** enterprise complaint and maintenance management platform featuring role-based workflows, real-time WebSocket updates, automated SLA escalation, bulk ticket management, audit logging, multi-format reporting, and analytics.

---

## 📑 Table of Contents
1. [Key Features](#-key-features)
2. [Role-Based Access Control](#-role-based-access-control)
3. [Complaint Lifecycle State Machine](#-complaint-lifecycle-state-machine)
4. [Technology Stack](#-technology-stack)
5. [Quick Start (Local Development)](#-quick-start-local-development)
6. [Running with Docker](#-running-with-docker)
7. [Default Seed Credentials](#-default-seed-credentials)
8. [Automated Test Suite](#-automated-test-suite)
9. [API Reference](#-api-reference)
10. [Environment Variables](#-environment-variables)

---

## 🌟 Key Features

- **⚡ Real-Time WebSockets (`Socket.io`):** Instant notifications, live complaint status updates, and interactive comment streams across active clients without manual refreshing.
- **⏱️ Automated SLA Tracking & Escalation:**
  - Priority-based SLA resolution deadlines configurable per category (`low`, `medium`, `high`, `urgent`).
  - Live color-coded countdown badges in the UI (Green: On Track, Amber: < 25% remaining, Red: Breached with overdue timer, Gray: Completed / Met SLA).
  - Background SLA escalation worker periodically scans tickets, flags breaches, logs audit trails, and alerts assignees & admins via WebSocket and email.
- **📦 Multi-Select Bulk Operations:**
  - Multi-ticket selection with indeterminate headers and mobile card checkboxes.
  - Bulk assignment to department staff, batch status transitions, and bulk priority reclassification.
- **📊 Real-Time Analytics & SLA Dashboard:**
  - Interactive Recharts breakdown: Monthly volume trends, Category distribution, Priority charts, and Staff Performance rankings (assigned, resolved, avg resolution time, reporter rating).
  - SLA Target Compliance widgets with active compliance percentages.
- **📥 Multi-Format Data Export:**
  - Export filtered complaint reports to **CSV**, styled **Excel (.xlsx)** workbooks with summary headers, and formatted **PDF reports**.
- **💬 Real-Time Comments & Staff Internal Notes:**
  - Timeline discussion thread with role-aware privacy: staff and admins can toggle internal notes hidden from student/resident reporters.
- **🛡️ Immutable Audit Logging:**
  - Tracks all critical lifecycle events, status changes, user modifications, and category updates with actor, timestamp, IP address, and before/after JSON diffs.
  - Admin Audit Log Viewer (`/admin/audit-logs`) with filtering and change inspector modal.
- **📧 Multi-Provider Email Notifications:**
  - Automatic email notifications on complaint submission, assignment, and status updates (supports Gmail, SendGrid, or custom SMTP). User-level notification toggle in Profile.

---

## 👥 Role-Based Access Control

| Role | Permissions & Capabilities |
| :--- | :--- |
| **Resident / User** | Submit complaints with photo attachments; track status live; receive real-time notifications; participate in comment threads; rate and confirm resolution; reopen unresolved issues. |
| **Staff Member** | Dedicated queue filtered by assigned department; start work (`in_progress`); mark resolved with completion notes; post public comments or internal notes; view personal SLA deadlines. |
| **Admin** | Full system operations; assign/reassign tickets; perform bulk operations; manage users and categories with SLA configs; view audit logs; export reports; access advanced analytics. |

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
              │    CLOSED    │ (Feedback & Rating)
              └──────────────┘
```
*(Admin can reject invalid tickets at `PENDING` status)*

---

## 💻 Technology Stack

### Backend
- **Node.js & Express:** RESTful API with structured routing and controllers.
- **MongoDB & Mongoose:** Document database with schemas, custom hooks, and counters.
- **Socket.io:** Real-time bidirectional event pipeline.
- **ExcelJS, PDFKit & csv-stringify:** Server-side document export engines.
- **Nodemailer:** Email delivery with responsive HTML templates.
- **Node Test Runner (`node:test`):** Zero-dependency automated test framework.

### Frontend
- **React (Vite):** Fast single-page application.
- **Tailwind CSS v4 & Vanilla CSS Variables:** Responsive design with instant Light/Dark mode token swapping.
- **Recharts:** Data visualization for analytics and staff rankings.
- **Axios:** HTTP client with auth interceptors and blob download handling.

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [MongoDB](https://www.mongodb.com/) running locally on port `27017`

### 1. Clone & Install Dependencies
```bash
# Install root, server, and client dependencies
npm run install:all
```

### 2. Environment Configuration
Create `server/.env` based on `server/.env.example`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/complaint_system
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### 3. Populate Database with Realistic Seed Data
```bash
npm run seed
```
*Seeds 52 realistic complaints across 180 days, department staff, categories with SLA hours, comments, audit logs, and feedback ratings.*

### 4. Start Development Servers
```bash
# Starts both Express backend (port 5000) and React Vite frontend (port 5173)
npm run dev
```

---

## 🐳 Running with Docker

You can run the entire stack (MongoDB, Node Server, and Nginx-backed React Client) using Docker Compose:

```bash
docker-compose up --build
```

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:5000
- **MongoDB:** localhost:27017

---

## 🔑 Default Seed Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@campus.edu` | `admin123` |
| **Staff (Electrical)** | `ahmed@campus.edu` | `staff123` |
| **Staff (Network)** | `bilal@campus.edu` | `staff123` |
| **Staff (Plumbing)** | `usman@campus.edu` | `staff123` |
| **Resident** | `taha@campus.edu` | `user123` |
| **Resident** | `hira@campus.edu` | `user123` |

---

## 🧪 Automated Test Suite

Run the complete backend test suite:
```bash
npm test
```

### Test Coverage
- **State Machine Transitions:** Legal transitions, illegal transition rejections, role permission enforcement.
- **SLA Due Date Calculations:** Priority-based SLA hours calculations, missing configuration handling, urgent SLA precision.
- **Role Scoping & Authorization:** Data isolation for residents, department staff queue scoping, and admin global access.

---

## 📡 API Reference Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register new resident account |
| `POST` | `/api/auth/login` | Public | Login & receive JWT |
| `GET` | `/api/complaints` | Authenticated | List complaints (role scoped & filtered) |
| `POST` | `/api/complaints` | Resident / Admin | Create a new complaint with image upload |
| `GET` | `/api/complaints/:id` | Authenticated | Get complaint details and timeline |
| `PUT` | `/api/complaints/:id/status`| Authenticated | Transition status according to state machine |
| `PUT` | `/api/complaints/:id/assign`| Admin | Assign/reassign complaint to staff |
| `PUT` | `/api/complaints/bulk/assign`| Admin | Bulk assign selected complaints |
| `PUT` | `/api/complaints/bulk/status`| Admin | Bulk update statuses |
| `PUT` | `/api/complaints/bulk/priority`| Admin | Bulk update priorities |
| `GET` | `/api/complaints/:id/comments`| Authenticated | Get complaint comments stream |
| `POST` | `/api/complaints/:id/comments`| Authenticated | Post comment or internal note |
| `GET` | `/api/export/complaints` | Admin | Export filtered dataset (csv/excel/pdf) |
| `GET` | `/api/audit-logs` | Admin | Query immutable system audit logs |
| `GET` | `/api/analytics/summary` | Admin | High-level operations summary metrics |
| `GET` | `/api/analytics/sla` | Admin | SLA compliance rates & category breakdowns |
| `GET` | `/api/analytics/staff-performance`| Admin | Staff resolution speed and rating metrics |
