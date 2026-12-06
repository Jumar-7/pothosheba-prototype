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
import { generateIncidentSnapshotUrl } from '../../utils/snapshotGenerator';
import type {
  AuthResult,
  DataListener,
  DataSnapshot,
  IDataProvider,
  ThresholdValidationResult,
} from './IDataProvider';

const STORAGE_KEY = 'pothsheba_sitl_state_v1';
const SESSION_KEY = 'pothsheba_sitl_session_v1';

function buildInitialSnapshot(): DataSnapshot {
  const now = Date.now();
  const isoAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL || 'admin@pothsheba.gov.bd';
  const adminPassword = import.meta.env.VITE_ADMIN_PASSWORD || 'admin123';

  const users: DbUser[] = [
    {
      user_id: 'usr_admin_01',
      full_name: 'Tariqul Islam (Chief Admin)',
      email: adminEmail,
      password_hash: adminPassword,
      role: 'Administrator',
      account_status: 'ACTIVE',
      created_at: isoAgo(1440 * 30),
      admin_level: 1,
    },
    {
      user_id: 'usr_off_a01',
      full_name: 'Insp. Nusrat Jahan',
      email: 'officer.a@pothsheba.gov.bd',
      password_hash: 'officer123',
      role: 'TrafficOfficer',
      account_status: 'ACTIVE',
      created_at: isoAgo(1440 * 20),
      badge_number: 'BD-TRF-402',
      assigned_zone: 'Farmgate & Shahbagh',
    },
    {
      user_id: 'usr_off_b01',
      full_name: 'Sgt. Mahmudul Hasan',
      email: 'officer.b@pothsheba.gov.bd',
      password_hash: 'officer123',
      role: 'TrafficOfficer',
      account_status: 'ACTIVE',
      created_at: isoAgo(1440 * 15),
      badge_number: 'BD-TRF-518',
      assigned_zone: 'Dhanmondi 27 & Mirpur 10',
    },
  ];

  const cameras: DbJunctionCamera[] = [
    {
      camera_id: 'cam_farmgate_01',
      created_by: 'usr_admin_01',
      junction_name: 'Farmgate Intersection',
      location: { lat: 23.7561, lng: 90.3872, label: 'Farmgate, Dhaka' },
      zone_group: 'Farmgate & Shahbagh',
      map_position: { x: 46, y: 52 },
      video_source_url: 'sitl://cctv/farmgate-north-01',
      camera_status: 'ONLINE',
    },
    {
      camera_id: 'cam_shahbagh_02',
      created_by: 'usr_admin_01',
      junction_name: 'Shahbagh Circle',
      location: { lat: 23.7389, lng: 90.3958, label: 'Shahbagh, Dhaka' },
      zone_group: 'Farmgate & Shahbagh',
      map_position: { x: 64, y: 74 },
      video_source_url: 'sitl://cctv/shahbagh-east-02',
      camera_status: 'ONLINE',
    },
    {
      camera_id: 'cam_dhanmondi27_03',
      created_by: 'usr_admin_01',
      junction_name: 'Dhanmondi 27 Crossing',
      location: { lat: 23.7516, lng: 90.3705, label: 'Dhanmondi 27, Dhaka' },
      zone_group: 'Dhanmondi 27 & Mirpur 10',
      map_position: { x: 25, y: 60 },
      video_source_url: 'sitl://cctv/dhanmondi27-west-03',
      camera_status: 'ONLINE',
    },
    {
      camera_id: 'cam_mirpur10_04',
      created_by: 'usr_admin_01',
      junction_name: 'Mirpur 10 Roundabout',
      location: { lat: 23.8069, lng: 90.3687, label: 'Mirpur 10, Dhaka' },
      zone_group: 'Dhanmondi 27 & Mirpur 10',
      map_position: { x: 30, y: 22 },
      video_source_url: 'sitl://cctv/mirpur10-main-04',
      camera_status: 'ONLINE',
    },
  ];

  const restrictedZones: DbRestrictedZone[] = [
    {
      zone_id: 'roi_farmgate_busbay',
      camera_id: 'cam_farmgate_01',
      created_by: 'usr_admin_01',
      zone_name: 'Farmgate No-Parking Curb',
      polygon_coordinates: [
        { x: 60, y: 245 },
        { x: 185, y: 245 },
        { x: 215, y: 340 },
        { x: 40, y: 340 },
      ],
      max_parking_seconds: 30,
      is_active: true,
    },
    {
      zone_id: 'roi_shahbagh_hosp',
      camera_id: 'cam_shahbagh_02',
      created_by: 'usr_admin_01',
      zone_name: 'BSMMU Hospital Gate Clearance',
      polygon_coordinates: [
        { x: 430, y: 210 },
        { x: 580, y: 210 },
        { x: 600, y: 320 },
        { x: 410, y: 320 },
      ],
      max_parking_seconds: 20,
      is_active: true,
    },
    {
      zone_id: 'roi_dhanmondi_turning',
      camera_id: 'cam_dhanmondi27_03',
      created_by: 'usr_admin_01',
      zone_name: 'Dhanmondi 27 Turning Box',
      polygon_coordinates: [
        { x: 55, y: 210 },
        { x: 190, y: 210 },
        { x: 205, y: 315 },
        { x: 45, y: 315 },
      ],
      max_parking_seconds: 30,
      is_active: true,
    },
    {
      zone_id: 'roi_mirpur_metro',
      camera_id: 'cam_mirpur10_04',
      created_by: 'usr_admin_01',
      zone_name: 'Mirpur 10 Metro Pillar Zone',
      polygon_coordinates: [
        { x: 420, y: 230 },
        { x: 575, y: 230 },
        { x: 590, y: 335 },
        { x: 405, y: 335 },
      ],
      max_parking_seconds: 25,
      is_active: true,
    },
  ];

  const signalLogs: DbTrafficSignalLog[] = [
    {
      signal_log_id: 'sig_001',
      camera_id: 'cam_farmgate_01',
      lane: 'Northbound Lane A',
      signal_state: 'GREEN',
      green_duration_seconds: 48,
      traffic_density: 'HIGH',
      vehicle_count: 24,
      emergency_override: false,
      mode: 'ADAPTIVE_AI',
      timestamp: isoAgo(4),
    },
    {
      signal_log_id: 'sig_002',
      camera_id: 'cam_shahbagh_02',
      lane: 'Eastbound Lane B',
      signal_state: 'RED',
      green_duration_seconds: 28,
      traffic_density: 'MEDIUM',
      vehicle_count: 11,
      emergency_override: false,
      mode: 'ADAPTIVE_AI',
      timestamp: isoAgo(9),
    },
    {
      signal_log_id: 'sig_003',
      camera_id: 'cam_dhanmondi27_03',
      lane: 'Westbound Lane C',
      signal_state: 'GREEN',
      green_duration_seconds: 10,
      traffic_density: 'EMPTY',
      vehicle_count: 0,
      emergency_override: false,
      mode: 'MIN_GREEN_EMPTY',
      timestamp: isoAgo(15),
    },
  ];

  const t1 = isoAgo(18);
  const t2 = isoAgo(42);
  const t3 = isoAgo(95);

  const incidents: DbDetectionIncident[] = [
    {
      incident_id: 'inc_1001',
      camera_id: 'cam_farmgate_01',
      incident_type: 'Accident',
      confidence_score: 0.91,
      snapshot_url: generateIncidentSnapshotUrl({
        type: 'Accident',
        junctionName: 'Farmgate Intersection',
        confidence: 0.91,
        timestamp: t1,
      }),
      detected_at: t1,
      incident_status: 'Alert Sent',
      location_label: 'Farmgate Intersection',
      notes: 'Two-vehicle collision detected in Northbound Lane A.',
    },
    {
      incident_id: 'inc_1002',
      camera_id: 'cam_mirpur10_04',
      incident_type: 'Pothole',
      confidence_score: 0.84,
      snapshot_url: generateIncidentSnapshotUrl({
        type: 'Pothole',
        junctionName: 'Mirpur 10 Roundabout',
        confidence: 0.84,
        timestamp: t2,
      }),
      detected_at: t2,
      incident_status: 'Acknowledged',
      location_label: 'Mirpur 10 Roundabout',
      notes: 'Deep asphalt cavity near Metro Pillar 240.',
    },
    {
      incident_id: 'inc_1003',
      camera_id: 'cam_dhanmondi27_03',
      zone_id: 'roi_dhanmondi_turning',
      incident_type: 'Illegal Parking',
      confidence_score: 0.88,
      snapshot_url: generateIncidentSnapshotUrl({
        type: 'Illegal Parking',
        junctionName: 'Dhanmondi 27 Crossing',
        confidence: 0.88,
        timestamp: t3,
      }),
      detected_at: t3,
      incident_status: 'Incident Closed',
      location_label: 'Dhanmondi 27 Crossing',
      notes: 'Private sedan stationary inside Turning Box > 30s.',
    },
  ];

  const alerts: DbAlert[] = [
    {
      alert_id: 'alt_2001',
      incident_id: 'inc_1001',
      alert_type: 'Accident',
      priority_level: 'CRITICAL',
      recipient_authority: 'Emergency Services',
      delivery_status: 'DELIVERED',
      retry_count: 0,
      resolution_status: 'Alert Sent',
      created_at: t1,
      message: 'CRITICAL SOS: Collision detected at Farmgate Intersection (91% conf).',
    },
    {
      alert_id: 'alt_2002',
      incident_id: 'inc_1002',
      acknowledged_by: 'usr_off_b01',
      alert_type: 'Pothole',
      priority_level: 'HIGH',
      recipient_authority: 'Road Maintenance',
      delivery_status: 'DELIVERED',
      retry_count: 0,
      resolution_status: 'Acknowledged',
      created_at: t2,
      message: 'Surface hazard (Pothole) reported at Mirpur 10 Roundabout (84% conf).',
    },
    {
      alert_id: 'alt_2003',
      incident_id: 'inc_1003',
      acknowledged_by: 'usr_off_b01',
      alert_type: 'Illegal Parking',
      priority_level: 'MEDIUM',
      recipient_authority: 'Traffic Officer',
      delivery_status: 'DELIVERED',
      retry_count: 0,
      resolution_status: 'Incident Closed',
      created_at: t3,
      resolved_at: isoAgo(70),
      message: 'ROI breach: Illegal Parking at Dhanmondi 27 Turning Box.',
    },
  ];

  const thresholds: DbSystemThreshold = {
    threshold_id: 'thr_global_01',
    updated_by: 'usr_admin_01',
    minimum_green_seconds: 10,
    maximum_green_seconds: 90,
    detection_confidence: 0.75,
    parking_limit_seconds: 30,
    updated_at: isoAgo(120),
  };

  const auditLogs: DbAuditLog[] = [
    {
      log_id: 'aud_001',
      user_id: 'usr_admin_01',
      user_role: 'Administrator',
      action: 'SYSTEM_INIT',
      target_entity: 'System_Threshold:thr_global_01',
      details: 'SITL baseline initialized with 4 Dhaka junctions and 4 ROI zones.',
      timestamp: isoAgo(120),
    },
    {
      log_id: 'aud_002',
      user_id: 'usr_off_b01',
      user_role: 'TrafficOfficer',
      action: 'ALERT_ACKNOWLEDGED',
      target_entity: 'Alert:alt_2002',
      details: 'Acknowledged Mirpur 10 pothole dispatch.',
      timestamp: isoAgo(38),
    },
  ];

  return {
    users,
    cameras,
    restrictedZones,
    signalLogs,
    incidents,
    alerts,
    thresholds,
    auditLogs,
  };
}

export class MockSimulationProvider implements IDataProvider {
  readonly mode = 'mock' as const;
  private state: DataSnapshot;
  private listeners = new Set<DataListener>();

  constructor() {
    this.state = this.loadFromStorage();
  }

  private loadFromStorage(): DataSnapshot {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DataSnapshot;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.cameras)) {
          return parsed;
        }
      }
    } catch {
      // fallback to initial seed
    }
    const seed = buildInitialSnapshot();
    this.persist(seed);
    return seed;
  }

  private persist(nextState: DataSnapshot = this.state): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // ignore quota errors
    }
  }

  private emit(): void {
    this.persist();
    const copy = this.getSnapshot();
    this.listeners.forEach((l) => l(copy));
  }

  private uid(prefix: string): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  getSnapshot(): DataSnapshot {
    return {
      users: [...this.state.users],
      cameras: [...this.state.cameras],
      restrictedZones: [...this.state.restrictedZones],
      signalLogs: [...this.state.signalLogs],
      incidents: [...this.state.incidents],
      alerts: [...this.state.alerts],
      thresholds: { ...this.state.thresholds },
      auditLogs: [...this.state.auditLogs],
    };
  }

  subscribe(listener: DataListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeToSignals(cb: (logs: DbTrafficSignalLog[]) => void): () => void {
    return this.subscribe((snap) => cb(snap.signalLogs));
  }

  subscribeToIncidents(cb: (incidents: DbDetectionIncident[]) => void): () => void {
    return this.subscribe((snap) => cb(snap.incidents));
  }

  subscribeToAlerts(cb: (alerts: DbAlert[]) => void): () => void {
    return this.subscribe((snap) => cb(snap.alerts));
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const found = this.state.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.password_hash === password
    );

    if (!found) {
      await this.addAuditLog({
        user_id: 'anonymous',
        user_role: 'SYSTEM',
        action: 'LOGIN_FAILED',
        target_entity: `Email:${normalizedEmail}`,
        details: 'Invalid email or password entered on login screen (UC-01 Alt 2a).',
      });
      return {
        success: false,
        error: 'Invalid email or password. Please verify your credentials and try again.',
      };
    }

    if (found.account_status === 'SUSPENDED') {
      await this.addAuditLog({
        user_id: found.user_id,
        user_role: found.role,
        action: 'LOGIN_BLOCKED_SUSPENDED',
        target_entity: `User:${found.user_id}`,
        details: `Suspended account attempted sign-in (${found.email}).`,
      });
      return {
        success: false,
        error: 'This account is currently SUSPENDED. Contact a System Administrator.',
      };
    }

    localStorage.setItem(SESSION_KEY, found.user_id);
    await this.addAuditLog({
      user_id: found.user_id,
      user_role: found.role,
      action: 'USER_LOGIN',
      target_entity: `User:${found.user_id}`,
      details: `${found.full_name} (${found.role}) signed in.`,
    });
    return { success: true, user: { ...found } };
  }

  async logout(userId: string): Promise<void> {
    const user = this.state.users.find((u) => u.user_id === userId);
    localStorage.removeItem(SESSION_KEY);
    if (user) {
      await this.addAuditLog({
        user_id: user.user_id,
        user_role: user.role,
        action: 'USER_LOGOUT',
        target_entity: `User:${user.user_id}`,
        details: `${user.full_name} signed out.`,
      });
    }
  }

  getCurrentUser(): DbUser | null {
    const sessionId = localStorage.getItem(SESSION_KEY);
    if (!sessionId) return null;
    const found = this.state.users.find((u) => u.user_id === sessionId);
    if (!found || found.account_status !== 'ACTIVE') return null;
    return { ...found };
  }

  async updateProfile(
    userId: string,
    updates: { full_name?: string; email?: string; assigned_zone?: string }
  ): Promise<DbUser> {
    const idx = this.state.users.findIndex((u) => u.user_id === userId);
    if (idx === -1) throw new Error('User not found');
    const updated: DbUser = {
      ...this.state.users[idx],
      full_name: updates.full_name?.trim() || this.state.users[idx].full_name,
      email: updates.email?.trim() || this.state.users[idx].email,
      assigned_zone:
        updates.assigned_zone !== undefined
          ? updates.assigned_zone
          : this.state.users[idx].assigned_zone,
    };
    this.state.users[idx] = updated;
    await this.addAuditLog({
      user_id: updated.user_id,
      user_role: updated.role,
      action: 'PROFILE_UPDATED',
      target_entity: `User:${updated.user_id}`,
      details: `Updated profile details for ${updated.full_name}.`,
    });
    this.emit();
    return { ...updated };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    const idx = this.state.users.findIndex((u) => u.user_id === userId);
    if (idx === -1) return { success: false, error: 'User account not found.' };

    if (this.state.users[idx].password_hash !== currentPassword) {
      return { success: false, error: 'Current password is incorrect.' };
    }
    if (newPassword.trim().length < 6) {
      return { success: false, error: 'New password must be at least 6 characters.' };
    }

    this.state.users[idx] = {
      ...this.state.users[idx],
      password_hash: newPassword.trim(),
    };
    await this.addAuditLog({
      user_id: userId,
      user_role: this.state.users[idx].role,
      action: 'PASSWORD_CHANGED',
      target_entity: `User:${userId}`,
      details: `${this.state.users[idx].email} changed their password.`,
    });
    this.emit();
    return { success: true };
  }

  async adminResetPassword(
    actorId: string,
    targetUserId: string,
    newPassword: string
  ): Promise<void> {
    if (newPassword.trim().length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    const idx = this.state.users.findIndex((u) => u.user_id === targetUserId);
    if (idx === -1) throw new Error('Target user not found');
    this.state.users[idx] = {
      ...this.state.users[idx],
      password_hash: newPassword.trim(),
    };
    await this.addAuditLog({
      user_id: actorId,
      user_role: 'Administrator',
      action: 'PASSWORD_RESET_BY_ADMIN',
      target_entity: `User:${targetUserId}`,
      details: `Administrator reset password for ${this.state.users[idx].email}.`,
    });
    this.emit();
  }

  async createUser(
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
  ): Promise<DbUser> {
    const exists = this.state.users.some(
      (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (exists) {
      throw new Error('A user with this email already exists.');
    }
    const newUser: DbUser = {
      user_id: this.uid('usr'),
      full_name: payload.full_name.trim(),
      email: payload.email.trim().toLowerCase(),
      password_hash: payload.password_hash || 'pothsheba123',
      role: payload.role,
      account_status: 'ACTIVE',
      created_at: new Date().toISOString(),
      ...(payload.role === 'Administrator'
        ? { admin_level: payload.admin_level ?? 2 }
        : {
            badge_number: payload.badge_number || `BD-TRF-${Math.floor(600 + Math.random() * 300)}`,
            assigned_zone: payload.assigned_zone || 'Farmgate & Shahbagh',
          }),
    };
    this.state.users = [newUser, ...this.state.users];
    await this.addAuditLog({
      user_id: actorId,
      user_role: 'Administrator',
      action: 'USER_CREATED',
      target_entity: `User:${newUser.user_id}`,
      details: `Created ${newUser.role} account for ${newUser.full_name} (${newUser.email}).`,
    });
    this.emit();
    return { ...newUser };
  }

  async toggleUserStatus(actorId: string, targetUserId: string): Promise<DbUser> {
    const idx = this.state.users.findIndex((u) => u.user_id === targetUserId);
    if (idx === -1) throw new Error('Target user not found');
    const nextStatus =
      this.state.users[idx].account_status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    this.state.users[idx] = {
      ...this.state.users[idx],
      account_status: nextStatus,
    };
    await this.addAuditLog({
      user_id: actorId,
      user_role: 'Administrator',
      action: 'USER_STATUS_CHANGED',
      target_entity: `User:${targetUserId}`,
      details: `Set account status to ${nextStatus} for ${this.state.users[idx].email}.`,
    });
    this.emit();
    return { ...this.state.users[idx] };
  }

  async addCamera(
    actorId: string,
    payload: Omit<DbJunctionCamera, 'camera_id' | 'created_by'>
  ): Promise<DbJunctionCamera> {
    const cam: DbJunctionCamera = {
      ...payload,
      camera_id: this.uid('cam'),
      created_by: actorId,
    };
    this.state.cameras = [...this.state.cameras, cam];
    await this.addAuditLog({
      user_id: actorId,
      user_role: 'Administrator',
      action: 'CAMERA_REGISTERED',
      target_entity: `Junction_Camera:${cam.camera_id}`,
      details: `Registered new junction camera "${cam.junction_name}" in ${cam.zone_group}.`,
    });
    this.emit();
    return { ...cam };
  }

  async updateCameraStatus(
    actorId: string,
    cameraId: string,
    status: CameraStatus,
    reason?: string
  ): Promise<DbJunctionCamera> {
    const idx = this.state.cameras.findIndex((c) => c.camera_id === cameraId);
    if (idx === -1) throw new Error('Camera not found');
    this.state.cameras[idx] = {
      ...this.state.cameras[idx],
      camera_status: status,
    };
    await this.addAuditLog({
      user_id: actorId,
      user_role: actorId === 'system' ? 'SYSTEM' : 'Administrator',
      action: 'CAMERA_STATUS_CHANGED',
      target_entity: `Junction_Camera:${cameraId}`,
      details: `${this.state.cameras[idx].junction_name} status -> ${status}${reason ? ` (${reason})` : ''}.`,
    });
    this.emit();
    return { ...this.state.cameras[idx] };
  }

  async saveRestrictedZone(
    actorId: string,
    zone: Omit<DbRestrictedZone, 'zone_id' | 'created_by'> & { zone_id?: string }
  ): Promise<DbRestrictedZone> {
    if (zone.zone_id) {
      const idx = this.state.restrictedZones.findIndex((z) => z.zone_id === zone.zone_id);
      if (idx !== -1) {
        const updated: DbRestrictedZone = {
          ...this.state.restrictedZones[idx],
          ...zone,
          zone_id: zone.zone_id,
        };
        this.state.restrictedZones[idx] = updated;
        await this.addAuditLog({
          user_id: actorId,
          user_role: 'Administrator',
          action: 'ROI_UPDATED',
          target_entity: `Restricted_Zone:${updated.zone_id}`,
          details: `Updated ROI "${updated.zone_name}" (max ${updated.max_parking_seconds}s).`,
        });
        this.emit();
        return { ...updated };
      }
    }

    const created: DbRestrictedZone = {
      zone_id: this.uid('roi'),
      camera_id: zone.camera_id,
      created_by: actorId,
      zone_name: zone.zone_name,
      polygon_coordinates: zone.polygon_coordinates,
      max_parking_seconds: zone.max_parking_seconds,
      is_active: zone.is_active,
    };
    this.state.restrictedZones = [...this.state.restrictedZones, created];
    await this.addAuditLog({
      user_id: actorId,
      user_role: 'Administrator',
      action: 'ROI_CREATED',
      target_entity: `Restricted_Zone:${created.zone_id}`,
      details: `Created ROI "${created.zone_name}" on ${created.camera_id}.`,
    });
    this.emit();
    return { ...created };
  }

  async toggleRestrictedZone(actorId: string, zoneId: string): Promise<DbRestrictedZone> {
    const idx = this.state.restrictedZones.findIndex((z) => z.zone_id === zoneId);
    if (idx === -1) throw new Error('Restricted zone not found');
    this.state.restrictedZones[idx] = {
      ...this.state.restrictedZones[idx],
      is_active: !this.state.restrictedZones[idx].is_active,
    };
    await this.addAuditLog({
      user_id: actorId,
      user_role: 'Administrator',
      action: 'ROI_TOGGLED',
      target_entity: `Restricted_Zone:${zoneId}`,
      details: `ROI "${this.state.restrictedZones[idx].zone_name}" active=${this.state.restrictedZones[idx].is_active}.`,
    });
    this.emit();
    return { ...this.state.restrictedZones[idx] };
  }

  async addSignalLog(
    log: Omit<DbTrafficSignalLog, 'signal_log_id'>
  ): Promise<DbTrafficSignalLog> {
    const entry: DbTrafficSignalLog = {
      ...log,
      signal_log_id: this.uid('sig'),
    };
    this.state.signalLogs = [entry, ...this.state.signalLogs].slice(0, 120);
    this.emit();
    return { ...entry };
  }

  async addIncident(
    incident: Omit<DbDetectionIncident, 'incident_id'>
  ): Promise<DbDetectionIncident> {
    const created: DbDetectionIncident = {
      ...incident,
      incident_id: this.uid('inc'),
    };
    this.state.incidents = [created, ...this.state.incidents];
    this.emit();
    return { ...created };
  }

  async updateIncidentStatus(
    actorId: string,
    incidentId: string,
    newStatus: IncidentLifecycleState
  ): Promise<DbDetectionIncident> {
    const idx = this.state.incidents.findIndex((i) => i.incident_id === incidentId);
    if (idx === -1) throw new Error('Incident not found');
    this.state.incidents[idx] = {
      ...this.state.incidents[idx],
      incident_status: newStatus,
    };

    // Sync linked alert resolution_status
    this.state.alerts = this.state.alerts.map((a) =>
      a.incident_id === incidentId
        ? {
            ...a,
            resolution_status: newStatus,
            acknowledged_by: a.acknowledged_by || actorId,
            resolved_at:
              newStatus === 'Incident Resolved' || newStatus === 'Incident Closed'
                ? a.resolved_at || new Date().toISOString()
                : a.resolved_at,
          }
        : a
    );

    const actor = this.state.users.find((u) => u.user_id === actorId);
    await this.addAuditLog({
      user_id: actorId,
      user_role: actor?.role || 'SYSTEM',
      action: 'INCIDENT_STATUS_UPDATED',
      target_entity: `Detection_Incident:${incidentId}`,
      details: `Transitioned incident ${incidentId} to "${newStatus}".`,
    });

    this.emit();
    return { ...this.state.incidents[idx] };
  }

  async addAlert(alert: Omit<DbAlert, 'alert_id'>): Promise<DbAlert> {
    const created: DbAlert = {
      ...alert,
      alert_id: this.uid('alt'),
    };
    this.state.alerts = [created, ...this.state.alerts];
    this.emit();
    return { ...created };
  }

  async updateAlert(alertId: string, updates: Partial<DbAlert>): Promise<DbAlert> {
    const idx = this.state.alerts.findIndex((a) => a.alert_id === alertId);
    if (idx === -1) throw new Error('Alert not found');
    this.state.alerts[idx] = {
      ...this.state.alerts[idx],
      ...updates,
    };
    this.emit();
    return { ...this.state.alerts[idx] };
  }

  async updateThresholds(
    actorId: string,
    next: Pick<
      DbSystemThreshold,
      | 'minimum_green_seconds'
      | 'maximum_green_seconds'
      | 'detection_confidence'
      | 'parking_limit_seconds'
    >
  ): Promise<ThresholdValidationResult> {
    // UC-05 Alt Flow 1a: Strict validation rules
    if (
      Number.isNaN(next.minimum_green_seconds) ||
      next.minimum_green_seconds < 5 ||
      next.minimum_green_seconds > 30
    ) {
      return {
        valid: false,
        error: 'Minimum green duration must be between 5 and 30 seconds.',
      };
    }
    if (
      Number.isNaN(next.maximum_green_seconds) ||
      next.maximum_green_seconds < 45 ||
      next.maximum_green_seconds > 180
    ) {
      return {
        valid: false,
        error: 'Maximum green duration must be between 45 and 180 seconds.',
      };
    }
    if (next.minimum_green_seconds >= next.maximum_green_seconds) {
      return {
        valid: false,
        error: 'Minimum green duration must be strictly less than maximum green duration.',
      };
    }
    if (
      Number.isNaN(next.detection_confidence) ||
      next.detection_confidence < 0.5 ||
      next.detection_confidence > 0.95
    ) {
      return {
        valid: false,
        error: 'Detection confidence threshold must be between 0.50 and 0.95.',
      };
    }
    if (
      Number.isNaN(next.parking_limit_seconds) ||
      next.parking_limit_seconds < 10 ||
      next.parking_limit_seconds > 300
    ) {
      return {
        valid: false,
        error: 'Parking limit must be between 10 and 300 seconds.',
      };
    }

    const updated: DbSystemThreshold = {
      ...this.state.thresholds,
      ...next,
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    };
    this.state.thresholds = updated;

    await this.addAuditLog({
      user_id: actorId,
      user_role: 'Administrator',
      action: 'THRESHOLDS_UPDATED',
      target_entity: `System_Threshold:${updated.threshold_id}`,
      details: `Updated minGreen=${updated.minimum_green_seconds}s, maxGreen=${updated.maximum_green_seconds}s, conf=${updated.detection_confidence}, parkingLimit=${updated.parking_limit_seconds}s.`,
    });
    this.emit();
    return { valid: true, thresholds: { ...updated } };
  }

  async addAuditLog(
    entry: Omit<DbAuditLog, 'log_id' | 'timestamp'>
  ): Promise<DbAuditLog> {
    const created: DbAuditLog = {
      ...entry,
      log_id: this.uid('aud'),
      timestamp: new Date().toISOString(),
    };
    this.state.auditLogs = [created, ...this.state.auditLogs].slice(0, 250);
    this.emit();
    return { ...created };
  }

  async resetDemoData(): Promise<void> {
    this.state = buildInitialSnapshot();
    this.emit();
  }
}
