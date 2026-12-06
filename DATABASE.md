# PothSheba — Database Schema & Integration Contracts

All TypeScript interfaces for the 7 ERD Collections + `Audit_Log` are defined in `src/types/database.ts`.

---

## 1. ERD Collections (1-to-1 with Section 3.7)

### 1.1 `User`
- **PK:** `user_id` (`string`)
- **Fields:** `full_name`, `email`, `password_hash`, `role` (`'Administrator' | 'TrafficOfficer'`), `account_status` (`'ACTIVE' | 'SUSPENDED'`), `created_at`, `admin_level?`, `badge_number?`, `assigned_zone?`

```json
{
  "user_id": "usr_off_a01",
  "full_name": "Insp. Nusrat Jahan",
  "email": "officer.a@pothsheba.gov.bd",
  "password_hash": "officer123",
  "role": "TrafficOfficer",
  "account_status": "ACTIVE",
  "created_at": "2026-11-17T03:00:00.000Z",
  "badge_number": "BD-TRF-402",
  "assigned_zone": "Farmgate & Shahbagh"
}
```

### 1.2 `Junction_Camera`
- **PK:** `camera_id` (`string`)
- **FK:** `created_by` → `User.user_id`
- **Fields:** `junction_name`, `location` (`{ lat, lng, label }`), `zone_group`, `map_position` (`{ x, y }`), `video_source_url`, `camera_status` (`'ONLINE' | 'FAILED_RETRYING' | 'OFFLINE'`)

### 1.3 `Restricted_Zone`
- **PK:** `zone_id` (`string`)
- **FK:** `camera_id` → `Junction_Camera.camera_id`, `created_by` → `User.user_id`
- **Fields:** `zone_name`, `polygon_coordinates` (`Point2D[]`), `max_parking_seconds` (`number`), `is_active` (`boolean`)

### 1.4 `Traffic_Signal_Log`
- **PK:** `signal_log_id` (`string`)
- **FK:** `camera_id` → `Junction_Camera.camera_id`
- **Fields:** `lane`, `signal_state` (`'RED' | 'YELLOW' | 'GREEN'`), `green_duration_seconds`, `traffic_density` (`'LOW' | 'MEDIUM' | 'HIGH' | 'EMPTY'`), `vehicle_count`, `emergency_override`, `mode` (`'ADAPTIVE_AI' | 'MIN_GREEN_EMPTY' | 'EMERGENCY_PRIORITY' | 'MANUAL_OVERRIDE'`), `override_reason?`, `timestamp`

### 1.5 `Detection_Incident`
- **PK:** `incident_id` (`string`)
- **FK:** `camera_id` → `Junction_Camera.camera_id`, `zone_id?` → `Restricted_Zone.zone_id`
- **Fields:** `incident_type` (`'Accident' | 'Pothole' | 'Illegal Parking'`), `confidence_score` (`0..1`), `snapshot_url`, `detected_at`, `incident_status` (`IncidentLifecycleState`), `location_label`, `notes?`

### 1.6 `Alert`
- **PK:** `alert_id` (`string`)
- **FK:** `incident_id` → `Detection_Incident.incident_id`, `acknowledged_by?` → `User.user_id`
- **Fields:** `alert_type`, `priority_level` (`'CRITICAL' | 'HIGH' | 'MEDIUM'`), `recipient_authority` (`'Emergency Services' | 'Road Maintenance' | 'Traffic Officer'`), `delivery_status` (`'DELIVERED' | 'RETRYING' | 'FAILED'`), `retry_count`, `resolution_status`, `created_at`, `resolved_at?`, `message`

### 1.7 `System_Threshold`
- **PK:** `threshold_id` (`string`)
- **FK:** `updated_by` → `User.user_id`
- **Validation Ranges (`UC-05 Alt 1a`):**
  - `minimum_green_seconds`: `5` – `30` (must be `< maximum_green_seconds`)
  - `maximum_green_seconds`: `45` – `180`
  - `detection_confidence`: `0.50` – `0.95`
  - `parking_limit_seconds`: `10` – `300`

### 1.8 `Audit_Log`
- **PK:** `log_id` (`string`)
- **Fields:** `user_id`, `user_role`, `action`, `target_entity`, `details`, `timestamp`

---

## 2. Production Firestore Security Rules (`NFR-006`)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }
    function userDoc() {
      return get(/databases/$(database)/documents/User/$(request.auth.uid)).data;
    }
    function isActive() {
      return isSignedIn() && userDoc().account_status == 'ACTIVE';
    }
    function isAdmin() {
      return isActive() && userDoc().role == 'Administrator';
    }
    function isOfficer() {
      return isActive() && userDoc().role == 'TrafficOfficer';
    }

    match /User/{userId} {
      allow read: if isAdmin() || (isSignedIn() && request.auth.uid == userId);
      allow create, delete: if isAdmin();
      allow update: if isAdmin() || (isActive() && request.auth.uid == userId
        && request.resource.data.role == resource.data.role
        && request.resource.data.account_status == resource.data.account_status);
    }

    match /Junction_Camera/{cameraId} {
      allow read: if isActive();
      allow write: if isAdmin();
    }

    match /Restricted_Zone/{zoneId} {
      allow read: if isActive();
      allow write: if isAdmin();
    }

    match /System_Threshold/{thresholdId} {
      allow read: if isActive();
      allow write: if isAdmin();
    }

    match /Traffic_Signal_Log/{logId} {
      allow read: if isActive();
      allow create: if isAdmin() || isOfficer();
      allow update, delete: if false;
    }

    match /Detection_Incident/{incidentId} {
      allow read: if isActive();
      allow create, update: if isAdmin() || isOfficer();
      allow delete: if false;
    }

    match /Alert/{alertId} {
      allow read: if isActive();
      allow create, update: if isAdmin() || isOfficer();
      allow delete: if false;
    }

    match /Audit_Log/{logId} {
      allow read: if isAdmin();
      allow create: if isActive();
      allow update, delete: if false;
    }
  }
}
```

---

## 3. Python YOLOv8 + DeepSORT Edge WebSocket Payload (`src/services/dataSource/IoTStreamAdapter.ts`)

```json
{
  "camera_id": "cam_farmgate_01",
  "timestamp": "2026-12-07T03:35:00.000Z",
  "fps": 22,
  "latency_ms": 410,
  "night_mode": true,
  "low_light_enhanced": true,
  "detections": [
    {
      "objectId": "obj_14",
      "label": "Ambulance",
      "confidence": 0.94,
      "bbox": { "x": 238, "y": 140, "w": 40, "h": 56 },
      "lane": "Northbound Lane A"
    }
  ],
  "tracks": []
}
```
