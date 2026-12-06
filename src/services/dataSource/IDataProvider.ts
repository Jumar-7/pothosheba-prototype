import type {
  CameraStatus,
  DbAlert,
  DbAuditLog,
  DbDetectionIncident,
  DbJunctionCamera,
  DbRestrictedZone,
  DbSystemThreshold,
  DbTrafficSignalLog,
  DbUser,
} from '../../types/database';
import type { IncidentLifecycleState, UserRole } from '../../types/uml';

export interface DataSnapshot {
  users: DbUser[];
  cameras: DbJunctionCamera[];
  restrictedZones: DbRestrictedZone[];
  signalLogs: DbTrafficSignalLog[];
  incidents: DbDetectionIncident[];
  alerts: DbAlert[];
  thresholds: DbSystemThreshold;
  auditLogs: DbAuditLog[];
}

export type DataListener = (snapshot: DataSnapshot) => void;

export interface AuthResult {
  success: boolean;
  user?: DbUser;
  error?: string;
}

export interface ThresholdValidationResult {
  valid: boolean;
  error?: string;
  thresholds?: DbSystemThreshold;
}

/**
 * Adapter/Provider contract isolating UI components from storage/transport.
 * Implemented by MockSimulationProvider (SITL) and FirebaseProvider (Live).
 */
export interface IDataProvider {
  readonly mode: 'mock' | 'firebase_live';

  // Auth & Profile (UC-01, FR-014)
  login(email: string, password: string): Promise<AuthResult>;
  logout(userId: string): Promise<void>;
  getCurrentUser(): DbUser | null;
  updateProfile(
    userId: string,
    updates: { full_name?: string; email?: string; assigned_zone?: string }
  ): Promise<DbUser>;
  changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }>;
  adminResetPassword(
    actorId: string,
    targetUserId: string,
    newPassword: string
  ): Promise<void>;

  // Snapshot & Real-time Subscriptions
  getSnapshot(): DataSnapshot;
  subscribe(listener: DataListener): () => void;
  subscribeToSignals(cb: (logs: DbTrafficSignalLog[]) => void): () => void;
  subscribeToIncidents(cb: (incidents: DbDetectionIncident[]) => void): () => void;
  subscribeToAlerts(cb: (alerts: DbAlert[]) => void): () => void;

  // Users (Administrator.manageUsers)
  createUser(
    actorId: string,
    payload: {
      full_name: string;
      email: string;
      password_hash: string;
      role: UserRole;
      admin_level?: number;
      badge_number?: string;
      assigned_zone?: string;
    }
  ): Promise<DbUser>;
  toggleUserStatus(actorId: string, targetUserId: string): Promise<DbUser>;

  // Junction Cameras (NFR-007, UC-06)
  addCamera(
    actorId: string,
    payload: Omit<DbJunctionCamera, 'camera_id' | 'created_by'>
  ): Promise<DbJunctionCamera>;
  updateCameraStatus(
    actorId: string,
    cameraId: string,
    status: CameraStatus,
    reason?: string
  ): Promise<DbJunctionCamera>;

  // Restricted Zones / ROI (FR-010, FR-018, Administrator.configureROI)
  saveRestrictedZone(
    actorId: string,
    zone: Omit<DbRestrictedZone, 'zone_id' | 'created_by'> & { zone_id?: string }
  ): Promise<DbRestrictedZone>;
  toggleRestrictedZone(actorId: string, zoneId: string): Promise<DbRestrictedZone>;

  // Traffic Signal Logs (FR-006, FR-007, UC-07)
  addSignalLog(log: Omit<DbTrafficSignalLog, 'signal_log_id'>): Promise<DbTrafficSignalLog>;

  // Incidents & Alerts (FR-008..FR-012, FR-017, UC-04)
  addIncident(
    incident: Omit<DbDetectionIncident, 'incident_id'>
  ): Promise<DbDetectionIncident>;
  updateIncidentStatus(
    actorId: string,
    incidentId: string,
    newStatus: IncidentLifecycleState
  ): Promise<DbDetectionIncident>;
  addAlert(alert: Omit<DbAlert, 'alert_id'>): Promise<DbAlert>;
  updateAlert(
    alertId: string,
    updates: Partial<DbAlert>
  ): Promise<DbAlert>;

  // System Thresholds (UC-05, FR-018)
  updateThresholds(
    actorId: string,
    next: Pick<
      DbSystemThreshold,
      | 'minimum_green_seconds'
      | 'maximum_green_seconds'
      | 'detection_confidence'
      | 'parking_limit_seconds'
    >
  ): Promise<ThresholdValidationResult>;

  // Audit Logs (NFR-011, Administrator.viewAuditLogs)
  addAuditLog(entry: Omit<DbAuditLog, 'log_id' | 'timestamp'>): Promise<DbAuditLog>;

  // Demo Reset
  resetDemoData(): Promise<void>;
}
