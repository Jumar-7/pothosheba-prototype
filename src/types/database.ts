import type {
  AccountStatus,
  AlertPriorityLevel,
  GeoPoint,
  IncidentLifecycleState,
  IncidentType,
  Point2D,
  SignalState,
  UserRole,
} from './uml';

// 7 ERD Collections + Audit_Log matching Section 3.7 ERD 1-to-1

/** 1. User Collection */
export interface DbUser {
  user_id: string; // PK
  full_name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  admin_level?: number;
  badge_number?: string;
  assigned_zone?: string;
}

/** 2. Junction_Camera Collection */
export type CameraStatus = 'ONLINE' | 'FAILED_RETRYING' | 'OFFLINE';

export interface DbJunctionCamera {
  camera_id: string; // PK
  created_by: string; // FK -> User.user_id
  junction_name: string;
  location: GeoPoint;
  zone_group: string; // e.g. 'Farmgate & Shahbagh' | 'Dhanmondi 27 & Mirpur 10'
  map_position: { x: number; y: number }; // percentage 0..100 on vector map
  video_source_url: string;
  camera_status: CameraStatus;
}

/** 3. Restricted_Zone Collection */
export interface DbRestrictedZone {
  zone_id: string; // PK
  camera_id: string; // FK -> Junction_Camera.camera_id
  created_by: string; // FK -> User.user_id
  zone_name: string;
  polygon_coordinates: Point2D[];
  max_parking_seconds: number;
  is_active: boolean;
}

/** 4. Traffic_Signal_Log Collection */
export type TrafficDensity = 'LOW' | 'MEDIUM' | 'HIGH' | 'EMPTY';
export type SignalMode =
  | 'ADAPTIVE_AI'
  | 'MIN_GREEN_EMPTY'
  | 'EMERGENCY_PRIORITY'
  | 'MANUAL_OVERRIDE';

export interface DbTrafficSignalLog {
  signal_log_id: string; // PK
  camera_id: string; // FK -> Junction_Camera.camera_id
  lane: string;
  signal_state: SignalState;
  green_duration_seconds: number;
  traffic_density: TrafficDensity;
  vehicle_count: number;
  emergency_override: boolean;
  mode: SignalMode;
  override_reason?: string;
  timestamp: string;
}

/** 5. Detection_Incident Collection */
export interface DbDetectionIncident {
  incident_id: string; // PK
  camera_id: string; // FK -> Junction_Camera.camera_id
  zone_id?: string; // FK -> Restricted_Zone.zone_id (optional, Illegal Parking)
  incident_type: IncidentType;
  confidence_score: number;
  snapshot_url: string;
  detected_at: string;
  incident_status: IncidentLifecycleState;
  location_label: string;
  notes?: string;
}

/** 6. Alert Collection */
export type RecipientAuthority =
  | 'Emergency Services'
  | 'Road Maintenance'
  | 'Traffic Officer';
export type DeliveryStatus = 'DELIVERED' | 'RETRYING' | 'FAILED';

export interface DbAlert {
  alert_id: string; // PK
  incident_id: string; // FK -> Detection_Incident.incident_id
  acknowledged_by?: string; // FK -> User.user_id
  alert_type: IncidentType | 'Emergency Priority';
  priority_level: AlertPriorityLevel;
  recipient_authority: RecipientAuthority;
  delivery_status: DeliveryStatus;
  retry_count: number;
  resolution_status: IncidentLifecycleState;
  created_at: string;
  resolved_at?: string;
  message: string;
}

/** 7. System_Threshold Collection */
export interface DbSystemThreshold {
  threshold_id: string; // PK
  updated_by: string; // FK -> User.user_id
  minimum_green_seconds: number; // 5..30
  maximum_green_seconds: number; // 45..180, must be > min
  detection_confidence: number; // 0.50..0.95
  parking_limit_seconds: number; // 10..300
  updated_at: string;
}

/** 8. Audit_Log Collection (Administrator.viewAuditLogs & NFR-011) */
export interface DbAuditLog {
  log_id: string; // PK
  user_id: string;
  user_role: UserRole | 'SYSTEM';
  action: string;
  target_entity: string;
  details: string;
  timestamp: string;
}
