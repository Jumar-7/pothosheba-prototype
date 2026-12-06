// 8 UML Classes matching the verified PothSheba UML Class Diagram
// Note: Fixed `-ciamerId` typo from diagram to `cameraId`.

export type UserRole = 'Administrator' | 'TrafficOfficer';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED';
export type SignalState = 'RED' | 'YELLOW' | 'GREEN';
export type IncidentType = 'Accident' | 'Pothole' | 'Illegal Parking';
export type AlertPriorityLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM';

/**
 * 10-State Incident Lifecycle matching State Diagram (Fig. 10)
 * Plus 'Ignored (Low Confidence)' branch when AI Validation fails.
 */
export type IncidentLifecycleState =
  | 'System Monitoring'
  | 'Incident Detection'
  | 'AI Validation'
  | 'Ignored (Low Confidence)'
  | 'Alert Generated'
  | 'Alert Sent'
  | 'Acknowledged'
  | 'Incident Resolved'
  | 'Log & Update Database'
  | 'Incident Closed';

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
}

export interface Point2D {
  x: number; // normalized 0..1000 or canvas pixels
  y: number;
}

export interface DetectedObject {
  objectId: string;
  label:
    | 'Car'
    | 'Bus'
    | 'Truck'
    | 'Ambulance'
    | 'Fire Truck'
    | 'Pothole'
    | 'Accident';
  confidence: number;
  bbox: { x: number; y: number; w: number; h: number };
  lane?: string;
}

export interface TrackedVehicle {
  trackId: number;
  object: DetectedObject;
  vx: number;
  vy: number;
  stationarySeconds: number;
  inRestrictedZoneId?: string;
}

/** 1. User (Base) */
export interface IUser {
  userId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: string;
  login(email: string, passwordHash: string): boolean;
  logout(): void;
  updateProfile(updates: { name?: string; email?: string }): void;
}

/** 2. Administrator (extends User) */
export interface IAdministrator extends IUser {
  role: 'Administrator';
  adminLevel: number;
  configureROI(cameraId: string, polygon: Point2D[]): void;
  setThresholds(minGreen: number, maxGreen: number, confidence: number, parkingLimit: number): void;
  manageUsers(action: 'CREATE' | 'UPDATE' | 'TOGGLE_STATUS', payload: unknown): void;
  viewAuditLogs(): void;
}

/** 3. TrafficOfficer (extends User) */
export interface ITrafficOfficer extends IUser {
  role: 'TrafficOfficer';
  badgeNumber: string;
  assignedZone: string;
  viewLiveDashboard(): void;
  acknowledgeAlert(alertId: string): void;
  overrideSignal(intersectionId: string, state: SignalState, reason: string): void;
}

/** 4. VideoProcessor */
export interface IVideoProcessor {
  cameraId: string;
  streamUrl: string;
  fps: number;
  yoloModel: string;
  captureFrame(): ImageData | null;
  detectObjects(frame: unknown): DetectedObject[];
  trackVehicles(objects: DetectedObject[]): TrackedVehicle[];
}

/** 5. TrafficController */
export interface ITrafficController {
  intersectionId: string;
  vehicleCount: number;
  currentSignalState: SignalState;
  greenDuration: number;
  calculateGreenTime(count: number, minGreen: number, maxGreen: number): number;
  prioritizeEmergencyVehicle(): void;
  updateSignalState(state: SignalState): void;
}

/** 6. IncidentDetector */
export interface IIncidentDetector {
  confidenceThreshold: number;
  roiCoordinates: Point2D[];
  detectAccident(tracks: TrackedVehicle[]): DetectedObject | null;
  detectPothole(objects: DetectedObject[]): DetectedObject | null;
  detectIllegalParking(tracks: TrackedVehicle[], maxSeconds: number): TrackedVehicle | null;
}

/** 7. Incident */
export interface IIncident {
  incidentId: string;
  type: IncidentType;
  location: GeoPoint;
  timestamp: string;
  snapshotUrl: string;
  status: IncidentLifecycleState;
  saveToFirebase(): Promise<void>;
  updateStatus(newStatus: IncidentLifecycleState): void;
}

/** 8. AlertManager */
export interface IAlertManager {
  alertId: string;
  priorityLevel: AlertPriorityLevel;
  sendEmergencySOS(inc: IIncident): void;
  notifyRoadMaintenance(inc: IIncident): void;
  pushDashboardAlert(inc: IIncident): void;
}
