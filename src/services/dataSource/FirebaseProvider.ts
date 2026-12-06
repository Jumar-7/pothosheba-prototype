import type {
  CameraStatus,
  DbAlert,
  DbAuditLog,
  DbDetectionIncident,
  DbJunctionCamera,
  DbRestrictedZone,
  DbTrafficSignalLog,
  DbUser,
} from '../../types/database';
import type { IncidentLifecycleState, UserRole } from '../../types/uml';
import type {
  AuthResult,
  DataListener,
  DataSnapshot,
  IDataProvider,
  ThresholdValidationResult,
} from './IDataProvider';

/**
 * [INTEGRATION_POINT: FIREBASE]
 * Typed Firebase Firestore + Firebase Auth adapter scaffold mapped 1-to-1
 * to the 7 ERD collections (`User`, `Junction_Camera`, `Restricted_Zone`,
 * `Traffic_Signal_Log`, `Detection_Incident`, `Alert`, `System_Threshold`)
 * plus `Audit_Log`.
 *
 * Activated when `VITE_DATA_MODE=firebase_live`.
 */
export class FirebaseProvider implements IDataProvider {
  readonly mode = 'firebase_live' as const;

  private notConfigured(method: string): never {
    throw new Error(
      `[FirebaseProvider.${method}] Live Firebase mode requires VITE_FIREBASE_* keys in .env and firebase SDK initialization.`
    );
  }

  async login(_email: string, _password: string): Promise<AuthResult> {
    // [INTEGRATION_POINT: FIREBASE] signInWithEmailAndPassword(auth, email, password) + fetch User doc
    return {
      success: false,
      error:
        'Firebase live mode is not configured. Set VITE_DATA_MODE=mock or provide VITE_FIREBASE_* credentials.',
    };
  }

  async logout(_userId: string): Promise<void> {
    // [INTEGRATION_POINT: FIREBASE] signOut(auth)
  }

  getCurrentUser(): DbUser | null {
    return null;
  }

  async updateProfile(
    _userId: string,
    _updates: { full_name?: string; email?: string; assigned_zone?: string }
  ): Promise<DbUser> {
    this.notConfigured('updateProfile');
  }

  async changePassword(
    _userId: string,
    _currentPassword: string,
    _newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    return { success: false, error: 'Firebase live mode is not configured.' };
  }

  async adminResetPassword(
    _actorId: string,
    _targetUserId: string,
    _newPassword: string
  ): Promise<void> {
    this.notConfigured('adminResetPassword');
  }

  getSnapshot(): DataSnapshot {
    return {
      users: [],
      cameras: [],
      restrictedZones: [],
      signalLogs: [],
      incidents: [],
      alerts: [],
      thresholds: {
        threshold_id: 'thr_default',
        updated_by: 'system',
        minimum_green_seconds: 10,
        maximum_green_seconds: 90,
        detection_confidence: 0.75,
        parking_limit_seconds: 30,
        updated_at: new Date().toISOString(),
      },
      auditLogs: [],
    };
  }

  subscribe(_listener: DataListener): () => void {
    // [INTEGRATION_POINT: FIREBASE] Attach onSnapshot listeners to all 7 ERD collections
    return () => {};
  }

  subscribeToSignals(_cb: (logs: DbTrafficSignalLog[]) => void): () => void {
    // [INTEGRATION_POINT: FIREBASE] onSnapshot(collection(db, 'Traffic_Signal_Log'))
    return () => {};
  }

  subscribeToIncidents(_cb: (incidents: DbDetectionIncident[]) => void): () => void {
    // [INTEGRATION_POINT: FIREBASE] onSnapshot(collection(db, 'Detection_Incident'))
    return () => {};
  }

  subscribeToAlerts(_cb: (alerts: DbAlert[]) => void): () => void {
    // [INTEGRATION_POINT: FIREBASE] onSnapshot(collection(db, 'Alert'))
    return () => {};
  }

  async createUser(
    _actorId: string,
    _payload: {
      full_name: string;
      email: string;
      password_hash: string;
      role: UserRole;
      admin_level?: number;
      badge_number?: string;
      assigned_zone?: string;
    }
  ): Promise<DbUser> {
    this.notConfigured('createUser');
  }

  async toggleUserStatus(_actorId: string, _targetUserId: string): Promise<DbUser> {
    this.notConfigured('toggleUserStatus');
  }

  async addCamera(
    _actorId: string,
    _payload: Omit<DbJunctionCamera, 'camera_id' | 'created_by'>
  ): Promise<DbJunctionCamera> {
    this.notConfigured('addCamera');
  }

  async updateCameraStatus(
    _actorId: string,
    _cameraId: string,
    _status: CameraStatus
  ): Promise<DbJunctionCamera> {
    this.notConfigured('updateCameraStatus');
  }

  async saveRestrictedZone(
    _actorId: string,
    _zone: Omit<DbRestrictedZone, 'zone_id' | 'created_by'> & { zone_id?: string }
  ): Promise<DbRestrictedZone> {
    this.notConfigured('saveRestrictedZone');
  }

  async toggleRestrictedZone(_actorId: string, _zoneId: string): Promise<DbRestrictedZone> {
    this.notConfigured('toggleRestrictedZone');
  }

  async addSignalLog(_log: Omit<DbTrafficSignalLog, 'signal_log_id'>): Promise<DbTrafficSignalLog> {
    this.notConfigured('addSignalLog');
  }

  async addIncident(_incident: Omit<DbDetectionIncident, 'incident_id'>): Promise<DbDetectionIncident> {
    this.notConfigured('addIncident');
  }

  async updateIncidentStatus(
    _actorId: string,
    _incidentId: string,
    _newStatus: IncidentLifecycleState
  ): Promise<DbDetectionIncident> {
    this.notConfigured('updateIncidentStatus');
  }

  async addAlert(_alert: Omit<DbAlert, 'alert_id'>): Promise<DbAlert> {
    this.notConfigured('addAlert');
  }

  async updateAlert(_alertId: string, _updates: Partial<DbAlert>): Promise<DbAlert> {
    this.notConfigured('updateAlert');
  }

  async updateThresholds(): Promise<ThresholdValidationResult> {
    return { valid: false, error: 'Firebase live mode is not configured.' };
  }

  async addAuditLog(_entry: Omit<DbAuditLog, 'log_id' | 'timestamp'>): Promise<DbAuditLog> {
    this.notConfigured('addAuditLog');
  }

  async resetDemoData(): Promise<void> {
    this.notConfigured('resetDemoData');
  }
}
