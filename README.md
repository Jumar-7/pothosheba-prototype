# PothSheba — AI Smart Traffic & Road Incident Management (SITL Prototype)

PothSheba is an interactive, frontend-only **Software-in-the-Loop (SITL)** proof-of-concept for an AI-based real-time smart traffic management and road incident monitoring system. It implements 100% of Functional Requirements `FR-001` through `FR-020`, Use Cases `UC-01` through `UC-08` (Main and Alternative Flows), all 8 UML Classes, all 7 ERD Collections (+ `Audit_Log`), the 15-Step Sequence Flow, and the 10-State Incident Lifecycle.

---

## Scope Matrix (In-Scope vs. Out-of-Scope)

| ID | Requirement / Capability | Status |
| :--- | :--- | :--- |
| `FR-001` – `FR-004` | Multi-source video input (simulated CCTV + local video file), OpenCV pre-processing (`640x640`, Normalize, Low-Light Enhancement), YOLOv8 detection, DeepSORT tracking IDs | **In Scope (Implemented)** |
| `FR-005` – `FR-007` | Lane-by-lane vehicle density, adaptive green-time calculation (`MIN GREEN` for empty lanes), Emergency Vehicle Priority (`FORCE GREEN`) | **In Scope (Implemented)** |
| `FR-008` – `FR-010` | Accident detection (Day/Night), Pothole detection, Illegal Parking detection inside Restricted Zones (ROI) | **In Scope (Implemented)** |
| `FR-011` – `FR-013` | Alert generation with confidence validation, external authority routing (`Emergency Services`, `Road Maintenance`), persistence via `IDataProvider` | **In Scope (Implemented)** |
| `FR-014` – `FR-020` | Strict 2-Role RBAC (`Administrator`, `TrafficOfficer`), Live Map, Incident History/Search, Alert Acknowledgement/Resolution, Admin ROI/Thresholds, Annotated Live Video, CSV/PDF Export | **In Scope (Implemented)** |
| `FR-021` | License Plate Recognition (LPR / ANPR) | **Out of Scope (Excluded)** |
| `FR-022` | Native Mobile App | **Out of Scope (Excluded)** |
| `FR-023` | Real Physical Traffic Signal Hardware Control | **Out of Scope (SITL Only + Adapter Hook)** |

---

## Quick Start (Node.js v18+ / v20+ / v24+)

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Demo Login Accounts (Strictly 2 Internal Roles)

| Role | Email | Password | Scope / Metadata |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@pothsheba.gov.bd` | `admin123` | `adminLevel: 1` — Full access including `/admin/*` |
| **TrafficOfficer (Zone A)** | `officer.a@pothsheba.gov.bd` | `officer123` | `badgeNumber: BD-TRF-402`, `assignedZone: Farmgate & Shahbagh` |
| **TrafficOfficer (Zone B)** | `officer.b@pothsheba.gov.bd` | `officer123` | `badgeNumber: BD-TRF-518`, `assignedZone: Dhanmondi 27 & Mirpur 10` |

> **Note:** `Emergency Services` and `Road Maintenance` are External Actors that receive routed alerts from `AlertManager`, not login portals.

---

## Live Demo Script (`UC-01` – `UC-08`)

1. **`UC-01` (Auth & RBAC):** On `/login`, enter a wrong password to see the inline error (Alt Flow 2a). Sign in as **Traffic Officer (Zone A)**, then manually navigate to `/admin/thresholds` to verify the **403 Access Denied** guard (`src/pages/ForbiddenPage.tsx`). Sign back in as **Administrator**.
2. **`UC-02` (Live Map & Offline Resilience):** On `/map`, click junction markers to inspect signal timers, snapshots, and AI confidence. Open the **SITL Demo Control** drawer (bottom-right) and click **10. Offline Mode** to verify the `"Connection Lost — Displaying Cached Data"` banner.
3. **`UC-06` & `UC-07` (Live Video & Adaptive Signals):** On `/video`, load a local `.mp4` video file (`FR-001`) or use the SITL CCTV feed. Trigger **1. Spawn Emergency Vehicle** (`FORCE GREEN`), **6a. Empty Lane** (`MIN GREEN`), **7. Day / Night** (Low-Light Enhancement), and **9. Single Camera Failure** (isolated to 1 camera).
4. **`UC-04` (Alerts & 10-State Lifecycle):** Trigger **2. Trigger Accident**, **3. Detect Pothole**, **5. Low-Confidence Detection** (ignored without false alert), and **8. Alert Delivery Failure + Auto-Retry**. On `/alerts`, step an incident through `Acknowledge Alert` → `Mark Incident Resolved` → `Close & Log Incident`.
5. **`UC-03` (History & Export):** On `/reports`, filter by type/date/junction (test empty state Alt Flow 2a), then click **Export CSV** and **Export PDF**.
6. **`UC-05` (Admin Config):** Visit `/admin/thresholds` and submit `min >= max` or confidence `> 0.95` to verify validation rejection (Alt Flow 1a). Visit `/admin/roi` to draw a new polygon ROI and add a new junction camera.

---

## Going Live Integration Guide

1. Copy `.env.example` to `.env` and set `VITE_DATA_MODE=firebase_live` plus `VITE_FIREBASE_*` keys.
2. Complete the `// [INTEGRATION_POINT: FIREBASE]` methods in `src/services/dataSource/FirebaseProvider.ts` using the Firestore collections documented in `DATABASE.md`.
3. Point `VITE_YOLO_WS_URL` to your Python OpenCV + YOLOv8 + DeepSORT WebSocket server; `src/services/dataSource/IoTStreamAdapter.ts` handles frame telemetry ingestion without touching UI components.
4. Point `VITE_IOT_MQTT_WS_URL` to your future signal controller bridge (`IoTStreamAdapter.sendIoTSignalCommand`).
