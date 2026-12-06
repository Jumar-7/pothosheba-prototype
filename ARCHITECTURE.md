# PothSheba — System Architecture

## 1. Layered System Architecture (Section 3.4 Block Diagram)

```text
+-------------------------------------------------------------------------+
|                        PRESENTATION LAYER (React UI)                    |
|  LoginPage | LiveMapPage | LiveVideoPage | AlertsPage | ReportsPage     |
|  AdminUsersPage | AdminRoiPage | AdminThresholdsPage | AdminAuditLogs   |
|  AdminPipelinePage | SitlDemoDrawer | AppShell | ProtectedRoute         |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                    APPLICATION STATE & SITL ENGINE                      |
|  PothShebaContext (src/context/PothShebaContext.tsx)                    |
|  SitlEngine (src/services/sitl/SitlEngine.ts)                           |
|  - VideoProcessor | TrafficController | IncidentDetector | AlertManager |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                   DATA ADAPTER / PROVIDER ABSTRACTION                   |
|  IDataProvider (src/services/dataSource/IDataProvider.ts)               |
|  providerFactory.ts -> VITE_DATA_MODE ('mock' | 'firebase_live')        |
+------------------+-----------------------------------+------------------+
                   |                                   |
                   v                                   v
+----------------------------------+   +----------------------------------+
|  MockSimulationProvider (SITL)   |   |  Future Live Adapters            |
|  localStorage + in-memory state  |   |  - FirebaseProvider.ts           |
|                                  |   |  - IoTStreamAdapter.ts (YOLO WS) |
+----------------------------------+   +----------------------------------+
```

---

## 2. Traceability Matrix (UML ↔ Use Cases ↔ FRs ↔ TypeScript Files)

| UML Class (`src/types/uml.ts`) | Use Cases | Functional Requirements | Implementation File Paths |
| :--- | :--- | :--- | :--- |
| `User` | `UC-01` | `FR-014` | `src/types/uml.ts`, `src/pages/LoginPage.tsx`, `src/components/layout/AppShell.tsx` |
| `Administrator` | `UC-05` | `FR-014`, `FR-018` | `src/pages/admin/AdminUsersPage.tsx`, `src/pages/admin/AdminRoiPage.tsx`, `src/pages/admin/AdminThresholdsPage.tsx`, `src/pages/admin/AdminAuditLogsPage.tsx` |
| `TrafficOfficer` | `UC-01`–`UC-04`, `UC-07` | `FR-014`–`FR-017`, `FR-020` | `src/pages/LiveMapPage.tsx`, `src/pages/LiveVideoPage.tsx`, `src/pages/AlertsPage.tsx`, `src/pages/ReportsPage.tsx` |
| `VideoProcessor` | `UC-06`, `UC-08` | `FR-001`–`FR-004`, `FR-019` | `src/services/sitl/SitlEngine.ts`, `src/pages/LiveVideoPage.tsx` |
| `TrafficController` | `UC-07` | `FR-005`–`FR-007` | `src/services/sitl/SitlEngine.ts`, `src/pages/LiveVideoPage.tsx` |
| `IncidentDetector` | `UC-08` | `FR-008`–`FR-010` | `src/services/sitl/SitlEngine.ts`, `src/context/PothShebaContext.tsx` |
| `Incident` | `UC-03`, `UC-04`, `UC-08` | `FR-013`, `FR-016` | `src/types/database.ts`, `src/services/dataSource/MockSimulationProvider.ts`, `src/utils/snapshotGenerator.ts` |
| `AlertManager` | `UC-04`, `UC-08` | `FR-011`, `FR-012`, `FR-017` | `src/context/PothShebaContext.tsx`, `src/pages/AlertsPage.tsx` |

---

## 3. Strict 2-Role RBAC & External Actors

- **`Administrator`**: Full access to operational views (`/map`, `/video`, `/alerts`, `/reports`) and all `/admin/*` configuration routes (`/admin/users`, `/admin/roi`, `/admin/thresholds`, `/admin/audit`, `/admin/pipeline`).
- **`TrafficOfficer`**: Full access to operational views, alert acknowledgement/resolution/closure, and zone-scoped manual signal overrides. Blocked from `/admin/*` via `src/components/auth/ProtectedRoute.tsx` → `src/pages/ForbiddenPage.tsx` (HTTP 403).
- **External Actors (No Login):** `Emergency Services` (receives Accidents & Emergency Priority SOS), `Road Maintenance` (receives Pothole reports), and `Video Source` (CCTV / local video input).

---

## 4. 10-State Incident Lifecycle & 15-Step Sequence Flow

- **State Machine (`IncidentLifecycleState` in `src/types/uml.ts`):**
  `System Monitoring` → `Incident Detection` → `AI Validation` → (if `< threshold`: `Ignored (Low Confidence)`) → `Alert Generated` → `Alert Sent` → `Acknowledged` → `Incident Resolved` → `Log & Update Database` → `Incident Closed`.
- **15-Step Sequence Flow:** Visualized live in `src/pages/admin/AdminPipelinePage.tsx` via `sitlEngine.build15StepSequenceTrace()`.

---

## 5. AI Editing Guardrails

1. **Never bypass `IDataProvider`:** UI components must interact with data only through `usePothSheba()` (`src/context/PothShebaContext.tsx`) and `IDataProvider` (`src/services/dataSource/IDataProvider.ts`).
2. **Never add out-of-scope features:** Do NOT add Citizen/Public views, separate External Agency login portals, LPR (`FR-021`), Mobile App (`FR-022`), or claims of real physical hardware control (`FR-023`).
3. **Preserve Design Tokens:** Off-White `#F8F9FA` background, Pure White `#FFFFFF` cards (`1px solid #E2E8F0`), Deep Navy `#0F172A` navigation, Crisp Black `#111111` primary buttons, and semantic colors (`#15803D`, `#D97706`, `#DC2626`, `#1D4ED8`) only for status/signals/overlays. No purple/violet, neon gradients, or glassmorphism.
4. **Verify every edit:** Always run `npx tsc --noEmit` and `npm run build` after changes.
