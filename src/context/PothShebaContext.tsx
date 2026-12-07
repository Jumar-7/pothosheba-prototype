import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthResult, DataSnapshot, ThresholdValidationResult } from '../services/dataSource/IDataProvider';
import { iotStreamAdapter } from '../services/dataSource/IoTStreamAdapter';
import { getDataProvider } from '../services/dataSource/providerFactory';
import { sitlEngine } from '../services/sitl/SitlEngine';
import type {
  CameraStatus,
  DbAlert,
  DbDetectionIncident,
  DbJunctionCamera,
  DbRestrictedZone,
  DbSystemThreshold,
  DbUser,
} from '../types/database';
import type { CameraLiveFrameState, SequenceStepTrace, AiAnalysisLogEntry } from '../types/sitl';
import {
  evaluateCriticalDecision,
  type CriticalDecisionResponse,
  type ExternalAiApiConfig,
} from '../services/ai/ExternalDecisionApi';
import type { SignalState, UserRole } from '../types/uml';
import { generateIncidentSnapshotUrl } from '../utils/snapshotGenerator';

interface PothShebaContextValue {
  providerMode: 'mock' | 'firebase_live';
  currentUser: DbUser | null;
  snapshot: DataSnapshot;
  liveFrames: Record<string, CameraLiveFrameState>;
  selectedCameraId: string;
  setSelectedCameraId: (cameraId: string) => void;
  nightMode: boolean;
  offlineMode: boolean;
  sequenceTrace: SequenceStepTrace[];
  aiAnalysisLogs: AiAnalysisLogEntry[];
  externalAiConfig: ExternalAiApiConfig;
  lastDecision: CriticalDecisionResponse | null;
  lastToast: { id: string; text: string; tone: 'info' | 'warning' | 'danger' | 'success' } | null;
  clearToast: () => void;
  pushAiLog: (entry: Omit<AiAnalysisLogEntry, 'id' | 'timestamp'>) => void;

  // External AI Decision API (Future Enterprise Integration)
  updateExternalAiConfig: (next: ExternalAiApiConfig) => void;
  runCriticalAiDecision: (cameraId?: string) => Promise<CriticalDecisionResponse>;

  // Live Python YOLOv8 + DeepSORT Edge Server
  yoloWsUrl: string;
  yoloWsStatus: 'DISCONNECTED' | 'CONNECTED' | 'ERROR';
  yoloEdgeEnabled: boolean;
  connectYoloServer: (wsUrl: string) => void;
  disconnectYoloServer: () => void;

  // Auth & Profile (UC-01, FR-014)
  login: (email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateProfile: (updates: { full_name?: string; email?: string; assigned_zone?: string }) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ success: boolean; error?: string }>;
  adminResetPassword: (targetUserId: string, newPassword: string) => Promise<void>;

  // Officer & Shared Actions
  acknowledgeAlert: (alertId: string) => Promise<void>;
  resolveIncident: (incidentId: string) => Promise<void>;
  closeIncident: (incidentId: string) => Promise<void>;
  manualOverrideSignal: (
    cameraId: string,
    laneLabel: string,
    targetState: SignalState,
    durationSeconds: number,
    reason: string
  ) => Promise<void>;

  // Admin Actions (UC-05)
  createUser: (payload: {
    full_name: string;
    email: string;
    password_hash: string;
    role: UserRole;
    admin_level?: number;
    badge_number?: string;
    assigned_zone?: string;
  }) => Promise<void>;
  toggleUserStatus: (targetUserId: string) => Promise<void>;
  addCamera: (payload: Omit<DbJunctionCamera, 'camera_id' | 'created_by'>) => Promise<void>;
  updateCameraStatus: (cameraId: string, status: CameraStatus, reason?: string) => Promise<void>;
  saveRestrictedZone: (
    zone: Omit<DbRestrictedZone, 'zone_id' | 'created_by'> & { zone_id?: string }
  ) => Promise<void>;
  toggleRestrictedZone: (zoneId: string) => Promise<void>;
  updateThresholds: (
    next: Pick<
      DbSystemThreshold,
      | 'minimum_green_seconds'
      | 'maximum_green_seconds'
      | 'detection_confidence'
      | 'parking_limit_seconds'
    >
  ) => Promise<ThresholdValidationResult>;

  // SITL Demo Simulator Triggers (11 scenarios)
  triggerEmergencyVehicle: (cameraId?: string) => Promise<void>;
  triggerAccident: (cameraId?: string) => Promise<void>;
  triggerPothole: (cameraId?: string) => Promise<void>;
  triggerIllegalParking: (cameraId?: string) => Promise<void>;
  triggerLowConfidenceIgnore: (cameraId?: string) => Promise<void>;
  triggerLaneDensityScenario: (scenario: 'EMPTY' | 'RUSH_HOUR', cameraId?: string) => Promise<void>;
  toggleNightMode: () => Promise<void>;
  triggerAlertDeliveryFailure: (cameraId?: string) => Promise<void>;
  triggerCameraFailure: (cameraId?: string) => Promise<void>;
  toggleOfflineMode: () => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const PothShebaContext = createContext<PothShebaContextValue | null>(null);

const EXTERNAL_AI_STORAGE_KEY = 'pothsheba_external_ai_config_v1';

const DEFAULT_EXTERNAL_AI_CONFIG: ExternalAiApiConfig = {
  enabled: false,
  providerName: 'Enterprise AI Decision API (Optional)',
  endpointUrl: '',
  apiKey: '',
  modelName: 'gemini-2.5-pro',
  fallbackToBuiltIn: true,
  connectionStatus: 'BUILT_IN_ONLY',
};

function loadExternalAiConfig(): ExternalAiApiConfig {
  try {
    const raw = localStorage.getItem(EXTERNAL_AI_STORAGE_KEY);
    if (raw) return { ...DEFAULT_EXTERNAL_AI_CONFIG, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_EXTERNAL_AI_CONFIG;
}

export const PothShebaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const provider = useMemo(() => getDataProvider(), []);
  const [snapshot, setSnapshot] = useState<DataSnapshot>(() => provider.getSnapshot());
  const [currentUser, setCurrentUser] = useState<DbUser | null>(() => provider.getCurrentUser());
  const [selectedCameraId, setSelectedCameraId] = useState<string>(
    () => provider.getSnapshot().cameras[0]?.camera_id || 'cam_farmgate_01'
  );
  const [nightMode, setNightMode] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [liveFrames, setLiveFrames] = useState<Record<string, CameraLiveFrameState>>({});
  const [sequenceTrace, setSequenceTrace] = useState<SequenceStepTrace[]>(() =>
    sitlEngine.build15StepSequenceTrace('Baseline Monitoring', true)
  );
  const [externalAiConfig, setExternalAiConfig] = useState<ExternalAiApiConfig>(() =>
    loadExternalAiConfig()
  );
  const [yoloWsUrl, setYoloWsUrl] = useState<string>(
    () => localStorage.getItem('pothsheba_yolo_ws_url') || import.meta.env.VITE_YOLO_WS_URL || 'ws://localhost:8765'
  );
  const [yoloEdgeEnabled, setYoloEdgeEnabled] = useState<boolean>(
    () => localStorage.getItem('pothsheba_yolo_ws_enabled') === 'true'
  );
  const [yoloWsStatus, setYoloWsStatus] = useState<'DISCONNECTED' | 'CONNECTED' | 'ERROR'>(
    'DISCONNECTED'
  );
  const [lastDecision, setLastDecision] = useState<CriticalDecisionResponse | null>(null);
  const [aiAnalysisLogs, setAiAnalysisLogs] = useState<AiAnalysisLogEntry[]>(() => [
    {
      id: 'ai_init_1',
      timestamp: new Date().toISOString(),
      cameraId: 'cam_farmgate_01',
      junctionName: 'Farmgate Intersection',
      stage: 'OBJECT_DETECTION',
      summary: 'YOLOv8 + DeepSORT initialized. Tracking 4 active vehicles across 2 lanes.',
      confidence: 0.91,
      decisionSource: 'BUILT_IN_ENGINE',
      status: 'INFO',
    },
    {
      id: 'ai_init_2',
      timestamp: new Date().toISOString(),
      cameraId: 'cam_farmgate_01',
      junctionName: 'Farmgate Intersection',
      stage: 'SIGNAL_TIMING',
      summary: 'Adaptive signal cycle active: Northbound Lane A GREEN (9 vehicles).',
      confidence: 0.94,
      decisionSource: 'BUILT_IN_ENGINE',
      status: 'ACTION_TAKEN',
    },
  ]);
  const [lastToast, setLastToast] = useState<PothShebaContextValue['lastToast']>(null);

  const pushAiLog = useCallback((entry: Omit<AiAnalysisLogEntry, 'id' | 'timestamp'>) => {
    setAiAnalysisLogs((prev) => [
      {
        ...entry,
        id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ].slice(0, 60));
  }, []);

  const pushToast = useCallback(
    (text: string, tone: 'info' | 'warning' | 'danger' | 'success' = 'info') => {
      setLastToast({ id: `${Date.now()}`, text, tone });
    },
    []
  );

  const clearToast = useCallback(() => setLastToast(null), []);

  useEffect(() => {
    const unsub = provider.subscribe((next) => {
      setSnapshot(next);
      // Keep currentUser synced if edited/suspended
      const cur = provider.getCurrentUser();
      setCurrentUser(cur);
    });
    return unsub;
  }, [provider]);

  // SITL 1-second simulation heartbeat for traffic signals & vehicle tracking
  useEffect(() => {
    const tick = () => {
      const nextFrames: Record<string, CameraLiveFrameState> = {};
      for (const cam of snapshot.cameras) {
        nextFrames[cam.camera_id] = sitlEngine.stepCameraFrame(
          cam,
          snapshot.restrictedZones,
          snapshot.thresholds,
          nightMode,
          1
        );
      }
      setLiveFrames(nextFrames);
    };

    tick();
    let tickCount = 0;
    const timer = window.setInterval(() => {
      tickCount += 1;
      tick();
      if (tickCount % 5 === 0) {
        const activeCam =
          snapshot.cameras.find((c) => c.camera_id === selectedCameraId) ||
          snapshot.cameras[0];
        if (activeCam && activeCam.camera_status === 'ONLINE') {
          const frame = sitlEngine.stepCameraFrame(
            activeCam,
            snapshot.restrictedZones,
            snapshot.thresholds,
            nightMode,
            0
          );
          const laneA = frame.lanes[0];
          pushAiLog({
            cameraId: activeCam.camera_id,
            junctionName: activeCam.junction_name,
            stage: 'OBJECT_DETECTION',
            summary: `Analyzed frame @ ${frame.fps} FPS: ${frame.tracks.length} tracked objects, ${laneA?.label || 'Lane A'} (${laneA?.density || 'LOW'} density, ${laneA?.signalState || 'GREEN'} ${laneA?.remainingSeconds ?? 0}s).`,
            confidence: 0.9,
            decisionSource: 'BUILT_IN_ENGINE',
            status: 'INFO',
          });
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [snapshot.cameras, snapshot.restrictedZones, snapshot.thresholds, nightMode, selectedCameraId, pushAiLog]);

  // Live Python YOLOv8 + DeepSORT WebSocket Edge Stream
  useEffect(() => {
    if (!yoloEdgeEnabled || !yoloWsUrl.trim()) {
      setYoloWsStatus('DISCONNECTED');
      return;
    }

    const disconnect = iotStreamAdapter.connectYoloEdgeStream(
      yoloWsUrl.trim(),
      (payload) => {
        setLiveFrames((prev) => {
          const existing = prev[payload.camera_id];
          const tracks =
            payload.tracks && payload.tracks.length > 0
              ? payload.tracks
              : payload.detections.map((det, idx) => ({
                  trackId: Number(det.objectId.replace(/\D/g, '')) || idx + 1,
                  vx: 0,
                  vy: 0,
                  stationarySeconds: 0,
                  object: det,
                }));

          const laneACount = tracks.filter((t) => t.object.lane !== 'Southbound Lane B').length;
          const laneBCount = tracks.filter((t) => t.object.lane === 'Southbound Lane B').length;
          const calcA = sitlEngine.calculateGreenTime(laneACount, snapshot.thresholds);
          const calcB = sitlEngine.calculateGreenTime(laneBCount, snapshot.thresholds);

          const nextFrame: CameraLiveFrameState = {
            cameraId: payload.camera_id,
            fps: payload.fps || 20,
            latencyMs: payload.latency_ms || 120,
            nightMode: payload.night_mode ?? nightMode,
            lowLightEnhancement: payload.low_light_enhanced ?? nightMode,
            preprocessing: { resize: '640x640', normalize: '0..1 RGB' },
            detections: payload.detections,
            tracks,
            lanes: existing?.lanes?.length
              ? existing.lanes.map((lane, i) => ({
                  ...lane,
                  vehicleCount: i === 0 ? laneACount : laneBCount,
                  density: i === 0 ? calcA.density : calcB.density,
                  greenDurationSeconds: i === 0 ? calcA.duration : calcB.duration,
                }))
              : [
                  {
                    laneId: 'lane_a',
                    label: 'Northbound Lane A',
                    vehicleCount: laneACount,
                    density: calcA.density,
                    signalState: 'GREEN',
                    greenDurationSeconds: calcA.duration,
                    remainingSeconds: calcA.duration,
                    mode: calcA.mode,
                    emergencyActive: false,
                  },
                  {
                    laneId: 'lane_b',
                    label: 'Southbound Lane B',
                    vehicleCount: laneBCount,
                    density: calcB.density,
                    signalState: 'RED',
                    greenDurationSeconds: calcB.duration,
                    remainingSeconds: calcB.duration,
                    mode: calcB.mode,
                    emergencyActive: false,
                  },
                ],
          };

          return { ...prev, [payload.camera_id]: nextFrame };
        });
      },
      (status) => {
        setYoloWsStatus(status);
      }
    );

    return disconnect;
  }, [yoloEdgeEnabled, yoloWsUrl, nightMode, snapshot.thresholds]);

  const connectYoloServer = useCallback(
    (wsUrl: string) => {
      const trimmed = wsUrl.trim();
      setYoloWsUrl(trimmed);
      setYoloEdgeEnabled(true);
      localStorage.setItem('pothsheba_yolo_ws_url', trimmed);
      localStorage.setItem('pothsheba_yolo_ws_enabled', 'true');
      pushToast(`Connecting to YOLOv8 Edge Server (${trimmed})...`, 'info');
    },
    [pushToast]
  );

  const disconnectYoloServer = useCallback(() => {
    setYoloEdgeEnabled(false);
    setYoloWsStatus('DISCONNECTED');
    localStorage.setItem('pothsheba_yolo_ws_enabled', 'false');
    pushToast('Disconnected from YOLOv8 Edge Server. Local engine active.', 'info');
  }, [pushToast]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await provider.login(email, password);
      if (res.success && res.user) {
        setCurrentUser(res.user);
      }
      return res;
    },
    [provider]
  );

  const logout = useCallback(async () => {
    if (currentUser) {
      await provider.logout(currentUser.user_id);
    }
    setCurrentUser(null);
  }, [currentUser, provider]);

  const updateProfile = useCallback(
    async (updates: { full_name?: string; email?: string; assigned_zone?: string }) => {
      if (!currentUser) return;
      const updated = await provider.updateProfile(currentUser.user_id, updates);
      setCurrentUser(updated);
      pushToast('Profile updated successfully.', 'success');
    },
    [currentUser, provider, pushToast]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!currentUser) return { success: false, error: 'Not signed in.' };
      const res = await provider.changePassword(
        currentUser.user_id,
        currentPassword,
        newPassword
      );
      if (res.success) {
        pushToast('Password changed successfully.', 'success');
      }
      return res;
    },
    [currentUser, provider, pushToast]
  );

  const adminResetPassword = useCallback(
    async (targetUserId: string, newPassword: string) => {
      if (!currentUser) return;
      await provider.adminResetPassword(currentUser.user_id, targetUserId, newPassword);
      pushToast('User password reset successfully.', 'success');
    },
    [currentUser, provider, pushToast]
  );

  const acknowledgeAlert = useCallback(
    async (alertId: string) => {
      if (!currentUser) return;
      const alert = snapshot.alerts.find((a) => a.alert_id === alertId);
      if (!alert) return;
      await provider.updateAlert(alertId, {
        acknowledged_by: currentUser.user_id,
        resolution_status: 'Acknowledged',
      });
      await provider.updateIncidentStatus(
        currentUser.user_id,
        alert.incident_id,
        'Acknowledged'
      );
      pushToast(`Alert ${alertId} acknowledged.`, 'info');
    },
    [currentUser, provider, snapshot.alerts, pushToast]
  );

  const resolveIncident = useCallback(
    async (incidentId: string) => {
      if (!currentUser) return;
      await provider.updateIncidentStatus(
        currentUser.user_id,
        incidentId,
        'Incident Resolved'
      );
      pushToast(`Incident ${incidentId} marked as Resolved.`, 'success');
    },
    [currentUser, provider, pushToast]
  );

  const closeIncident = useCallback(
    async (incidentId: string) => {
      if (!currentUser) return;
      await provider.updateIncidentStatus(
        currentUser.user_id,
        incidentId,
        'Incident Closed'
      );
      pushToast(`Incident ${incidentId} closed and logged.`, 'success');
    },
    [currentUser, provider, pushToast]
  );

  const manualOverrideSignal = useCallback(
    async (
      cameraId: string,
      laneLabel: string,
      targetState: SignalState,
      durationSeconds: number,
      reason: string
    ) => {
      if (!currentUser) return;
      const cam = snapshot.cameras.find((c) => c.camera_id === cameraId);
      const safeDuration = Math.max(5, Math.min(300, Math.round(durationSeconds || 30)));
      sitlEngine.manualOverrideLane(cameraId, laneLabel, targetState, safeDuration);
      await provider.addSignalLog({
        camera_id: cameraId,
        lane: laneLabel,
        signal_state: targetState,
        green_duration_seconds: safeDuration,
        traffic_density: 'MEDIUM',
        vehicle_count: 10,
        emergency_override: false,
        mode: 'MANUAL_OVERRIDE',
        override_reason: reason,
        timestamp: new Date().toISOString(),
      });
      await provider.addAuditLog({
        user_id: currentUser.user_id,
        user_role: currentUser.role,
        action: 'MANUAL_SIGNAL_OVERRIDE',
        target_entity: `Junction_Camera:${cameraId}`,
        details: `Overrode ${cam?.junction_name || cameraId} (${laneLabel}) to ${targetState} for ${safeDuration}s. Reason: ${reason}`,
      });
      pushAiLog({
        cameraId,
        junctionName: cam?.junction_name || cameraId,
        stage: 'SIGNAL_TIMING',
        summary: `Manual override applied on ${laneLabel}: ${targetState} for ${safeDuration}s (${reason}).`,
        decisionSource: 'BUILT_IN_ENGINE',
        status: 'ACTION_TAKEN',
      });
      pushToast(
        `Signal set to ${targetState} for ${safeDuration}s on ${cam?.junction_name || cameraId}.`,
        'warning'
      );
    },
    [currentUser, provider, pushAiLog, snapshot.cameras, pushToast]
  );

  const createUser = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      password_hash: string;
      role: UserRole;
      admin_level?: number;
      badge_number?: string;
      assigned_zone?: string;
    }) => {
      if (!currentUser) return;
      await provider.createUser(currentUser.user_id, payload);
      pushToast(`Created ${payload.role} account for ${payload.full_name}.`, 'success');
    },
    [currentUser, provider, pushToast]
  );

  const toggleUserStatus = useCallback(
    async (targetUserId: string) => {
      if (!currentUser) return;
      const updated = await provider.toggleUserStatus(currentUser.user_id, targetUserId);
      pushToast(`${updated.full_name} is now ${updated.account_status}.`, 'info');
    },
    [currentUser, provider, pushToast]
  );

  const addCamera = useCallback(
    async (payload: Omit<DbJunctionCamera, 'camera_id' | 'created_by'>) => {
      if (!currentUser) return;
      const cam = await provider.addCamera(currentUser.user_id, payload);
      pushToast(`Junction camera "${cam.junction_name}" registered.`, 'success');
    },
    [currentUser, provider, pushToast]
  );

  const updateCameraStatus = useCallback(
    async (cameraId: string, status: CameraStatus, reason?: string) => {
      await provider.updateCameraStatus(currentUser?.user_id || 'system', cameraId, status, reason);
    },
    [currentUser, provider]
  );

  const saveRestrictedZone = useCallback(
    async (zone: Omit<DbRestrictedZone, 'zone_id' | 'created_by'> & { zone_id?: string }) => {
      if (!currentUser) return;
      const saved = await provider.saveRestrictedZone(currentUser.user_id, zone);
      pushToast(`Saved ROI "${saved.zone_name}".`, 'success');
    },
    [currentUser, provider, pushToast]
  );

  const toggleRestrictedZone = useCallback(
    async (zoneId: string) => {
      if (!currentUser) return;
      await provider.toggleRestrictedZone(currentUser.user_id, zoneId);
    },
    [currentUser, provider]
  );

  const updateThresholds = useCallback(
    async (
      next: Pick<
        DbSystemThreshold,
        | 'minimum_green_seconds'
        | 'maximum_green_seconds'
        | 'detection_confidence'
        | 'parking_limit_seconds'
      >
    ) => {
      if (!currentUser) return { valid: false, error: 'Not authenticated' };
      const res = await provider.updateThresholds(currentUser.user_id, next);
      if (res.valid) {
        pushToast('System thresholds updated.', 'success');
      }
      return res;
    },
    [currentUser, provider, pushToast]
  );

  const getTargetCamera = useCallback(
    (cameraId?: string): DbJunctionCamera => {
      const id = cameraId || selectedCameraId;
      return (
        snapshot.cameras.find((c) => c.camera_id === id) ||
        snapshot.cameras[0]
      );
    },
    [selectedCameraId, snapshot.cameras]
  );

  // 1. Spawn Emergency Vehicle (FR-007, UC-07 E1/E2)
  const triggerEmergencyVehicle = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      sitlEngine.injectEmergencyVehicle(cam.camera_id, snapshot.thresholds, nightMode);
      const now = new Date().toISOString();
      await provider.addSignalLog({
        camera_id: cam.camera_id,
        lane: 'Northbound Lane A',
        signal_state: 'GREEN',
        green_duration_seconds: snapshot.thresholds.maximum_green_seconds,
        traffic_density: 'HIGH',
        vehicle_count: 14,
        emergency_override: true,
        mode: 'EMERGENCY_PRIORITY',
        timestamp: now,
      });
      await provider.addAuditLog({
        user_id: 'system',
        user_role: 'SYSTEM',
        action: 'EMERGENCY_VEHICLE_PRIORITY',
        target_entity: `Junction_Camera:${cam.camera_id}`,
        details: `Ambulance detected at ${cam.junction_name}. Forced GREEN priority phase.`,
      });
      setSequenceTrace(sitlEngine.build15StepSequenceTrace('Emergency Vehicle Priority', true));
      pushToast(`Emergency Vehicle Priority: Forced GREEN at ${cam.junction_name}`, 'info');
    },
    [getTargetCamera, nightMode, provider, snapshot.thresholds, pushToast]
  );

  // Helper to create valid incident + routed alert
  const createValidIncidentWithAlert = useCallback(
    async (params: {
      cam: DbJunctionCamera;
      type: DbDetectionIncident['incident_type'];
      confidence: number;
      zoneId?: string;
      notes: string;
      priority: DbAlert['priority_level'];
      recipient: DbAlert['recipient_authority'];
      deliveryStatus?: DbAlert['delivery_status'];
    }) => {
      const now = new Date().toISOString();
      const inc = await provider.addIncident({
        camera_id: params.cam.camera_id,
        zone_id: params.zoneId,
        incident_type: params.type,
        confidence_score: params.confidence,
        snapshot_url: generateIncidentSnapshotUrl({
          type: params.type,
          junctionName: params.cam.junction_name,
          confidence: params.confidence,
          timestamp: now,
          nightMode,
        }),
        detected_at: now,
        incident_status: 'Alert Sent',
        location_label: params.cam.junction_name,
        notes: params.notes,
      });

      const alert = await provider.addAlert({
        incident_id: inc.incident_id,
        alert_type: params.type,
        priority_level: params.priority,
        recipient_authority: params.recipient,
        delivery_status: params.deliveryStatus ?? 'DELIVERED',
        retry_count: 0,
        resolution_status: 'Alert Sent',
        created_at: now,
        message: `${params.type} at ${params.cam.junction_name} (${(params.confidence * 100).toFixed(0)}% conf) -> Routed to ${params.recipient}.`,
      });

      await provider.addAuditLog({
        user_id: 'system',
        user_role: 'SYSTEM',
        action: 'INCIDENT_ALERT_GENERATED',
        target_entity: `Detection_Incident:${inc.incident_id}`,
        details: `${params.type} validated (${(params.confidence * 100).toFixed(0)}% >= ${(snapshot.thresholds.detection_confidence * 100).toFixed(0)}%). Routed to ${params.recipient}.`,
      });

      setSequenceTrace(sitlEngine.build15StepSequenceTrace(`${params.type} Detection`, true));
      return { inc, alert };
    },
    [nightMode, provider, snapshot.thresholds.detection_confidence]
  );

  // 2. Trigger Accident (FR-008, FR-011, FR-012)
  const triggerAccident = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const conf = Math.max(snapshot.thresholds.detection_confidence + 0.12, 0.91);
      sitlEngine.injectStaticDetection(cam.camera_id, 'Accident', 240, 175, conf);
      await createValidIncidentWithAlert({
        cam,
        type: 'Accident',
        confidence: Number(Math.min(0.98, conf).toFixed(2)),
        notes: 'SITL simulated collision detected in active lane.',
        priority: 'CRITICAL',
        recipient: 'Emergency Services',
      });
      pushToast(`CRITICAL SOS: Accident detected at ${cam.junction_name}!`, 'danger');
    },
    [createValidIncidentWithAlert, getTargetCamera, pushToast, snapshot.thresholds.detection_confidence]
  );

  // 3. Detect Pothole (FR-009, FR-012)
  const triggerPothole = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const conf = Math.max(snapshot.thresholds.detection_confidence + 0.08, 0.86);
      sitlEngine.injectStaticDetection(cam.camera_id, 'Pothole', 310, 240, conf);
      await createValidIncidentWithAlert({
        cam,
        type: 'Pothole',
        confidence: Number(Math.min(0.96, conf).toFixed(2)),
        notes: 'Road surface damage detected via YOLOv8.',
        priority: 'HIGH',
        recipient: 'Road Maintenance',
      });
      pushToast(`Pothole logged at ${cam.junction_name} -> Road Maintenance notified.`, 'warning');
    },
    [createValidIncidentWithAlert, getTargetCamera, pushToast, snapshot.thresholds.detection_confidence]
  );

  // 4. Trigger Illegal Parking (FR-010)
  const triggerIllegalParking = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const zone = snapshot.restrictedZones.find(
        (z) => z.camera_id === cam.camera_id && z.is_active
      );
      const conf = Math.max(snapshot.thresholds.detection_confidence + 0.1, 0.89);
      const pt = zone?.polygon_coordinates[0] || { x: 90, y: 260 };
      sitlEngine.injectStaticDetection(cam.camera_id, 'Car', pt.x + 15, pt.y + 15, conf);
      await createValidIncidentWithAlert({
        cam,
        type: 'Illegal Parking',
        confidence: Number(Math.min(0.97, conf).toFixed(2)),
        zoneId: zone?.zone_id,
        notes: `Vehicle stationary inside ${zone?.zone_name || 'Restricted Zone'} beyond ${zone?.max_parking_seconds || snapshot.thresholds.parking_limit_seconds}s.`,
        priority: 'MEDIUM',
        recipient: 'Traffic Officer',
      });
      pushToast(`Illegal Parking ROI breach at ${cam.junction_name}.`, 'warning');
    },
    [
      createValidIncidentWithAlert,
      getTargetCamera,
      pushToast,
      snapshot.restrictedZones,
      snapshot.thresholds.detection_confidence,
      snapshot.thresholds.parking_limit_seconds,
    ]
  );

  // 5. Simulate Low-Confidence Detection (< Threshold) -> State Diagram Fig. 10
  const triggerLowConfidenceIgnore = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const lowConf = Number(Math.max(0.32, snapshot.thresholds.detection_confidence - 0.25).toFixed(2));
      setSequenceTrace(sitlEngine.build15StepSequenceTrace('Low-Confidence Candidate', false));
      await provider.addAuditLog({
        user_id: 'system',
        user_role: 'SYSTEM',
        action: 'DETECTION_IGNORED_LOW_CONFIDENCE',
        target_entity: `Junction_Camera:${cam.camera_id}`,
        details: `Candidate detection (${(lowConf * 100).toFixed(0)}%) < threshold (${(snapshot.thresholds.detection_confidence * 100).toFixed(0)}%). Transitioned to "Ignore & Continue Monitoring" without raising false alert.`,
      });
      pushToast(
        `Low-confidence candidate (${(lowConf * 100).toFixed(0)}%) ignored per AI Validation threshold.`,
        'info'
      );
    },
    [getTargetCamera, provider, pushToast, snapshot.thresholds.detection_confidence]
  );

  // 6. Empty Lane / Rush Hour (FR-006, UC-07 Alt 1a)
  const triggerLaneDensityScenario = useCallback(
    async (scenario: 'EMPTY' | 'RUSH_HOUR', cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const lanes = sitlEngine.setLaneDensityScenario(cam.camera_id, scenario, snapshot.thresholds);
      const primary = lanes[0];
      if (primary) {
        await provider.addSignalLog({
          camera_id: cam.camera_id,
          lane: primary.label,
          signal_state: primary.signalState,
          green_duration_seconds: primary.greenDurationSeconds,
          traffic_density: primary.density,
          vehicle_count: primary.vehicleCount,
          emergency_override: false,
          mode: primary.mode,
          timestamp: new Date().toISOString(),
        });
      }
      pushToast(
        scenario === 'EMPTY'
          ? `${cam.junction_name}: Empty Lane -> MIN GREEN (${snapshot.thresholds.minimum_green_seconds}s).`
          : `${cam.junction_name}: Heavy Rush Hour -> Extended GREEN (${primary?.greenDurationSeconds}s).`,
        'info'
      );
    },
    [getTargetCamera, provider, pushToast, snapshot.thresholds]
  );

  // 7. Toggle Day / Night + Low-Light Enhancement (FR-008, UC-08 Alt 1a)
  const toggleNightMode = useCallback(async () => {
    const next = !nightMode;
    setNightMode(next);
    await provider.addAuditLog({
      user_id: currentUser?.user_id || 'system',
      user_role: currentUser?.role || 'SYSTEM',
      action: 'VIDEO_CONDITION_TOGGLED',
      target_entity: 'VideoProcessor:OpenCV',
      details: next
        ? 'Switched to Night Mode. OpenCV Auto Low-Light Enhancement (CLAHE/Gamma) activated.'
        : 'Switched to Day Mode. Standard normalization active.',
    });
    pushToast(
      next ? 'Night Mode ON — OpenCV Low-Light Enhancement Active' : 'Day Mode ON',
      'info'
    );
  }, [currentUser, nightMode, provider, pushToast]);

  // 8. Simulate Alert Delivery Failure & Auto-Retry (UC-04 Alt 2a)
  const triggerAlertDeliveryFailure = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const { alert } = await createValidIncidentWithAlert({
        cam,
        type: 'Accident',
        confidence: 0.9,
        notes: 'Simulated outbound dispatch failure with auto-retry.',
        priority: 'CRITICAL',
        recipient: 'Emergency Services',
        deliveryStatus: 'RETRYING',
      });

      await provider.addAuditLog({
        user_id: 'system',
        user_role: 'SYSTEM',
        action: 'ALERT_DELIVERY_RETRY',
        target_entity: `Alert:${alert.alert_id}`,
        details: 'Outbound dispatch failed; AlertManager initiated automatic retry loop.',
      });

      pushToast(`Delivery failed for ${alert.alert_id} — Auto-retrying (Alert kept active)...`, 'warning');

      // Auto-retry sequence: 2 retries then DELIVERED
      window.setTimeout(async () => {
        await provider.updateAlert(alert.alert_id, { retry_count: 1, delivery_status: 'RETRYING' });
      }, 2000);
      window.setTimeout(async () => {
        await provider.updateAlert(alert.alert_id, { retry_count: 2, delivery_status: 'DELIVERED' });
        await provider.addAuditLog({
          user_id: 'system',
          user_role: 'SYSTEM',
          action: 'ALERT_DELIVERED_AFTER_RETRY',
          target_entity: `Alert:${alert.alert_id}`,
          details: 'Alert successfully delivered to Emergency Services after 2 retries.',
        });
      }, 4500);
    },
    [createValidIncidentWithAlert, getTargetCamera, provider, pushToast]
  );

  // 9. Simulate Single Camera Failure (UC-06 Alt 1a, NFR-003)
  const triggerCameraFailure = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const nextStatus: CameraStatus =
        cam.camera_status === 'ONLINE' ? 'FAILED_RETRYING' : 'ONLINE';
      await provider.updateCameraStatus(
        'system',
        cam.camera_id,
        nextStatus,
        nextStatus === 'FAILED_RETRYING' ? 'UC-06 Alt 1a simulated stream drop' : 'Stream restored'
      );
      pushToast(
        nextStatus === 'FAILED_RETRYING'
          ? `${cam.junction_name} feed interrupted — Auto-retrying (other junctions unaffected).`
          : `${cam.junction_name} feed restored ONLINE.`,
        nextStatus === 'FAILED_RETRYING' ? 'danger' : 'success'
      );
    },
    [getTargetCamera, provider, pushToast]
  );

  // 10. Toggle Offline Mode (UC-02 Alt 1a, NFR-004)
  const toggleOfflineMode = useCallback(async () => {
    const next = !offlineMode;
    setOfflineMode(next);
    await provider.addAuditLog({
      user_id: currentUser?.user_id || 'system',
      user_role: currentUser?.role || 'SYSTEM',
      action: 'CONNECTIVITY_MODE_CHANGED',
      target_entity: 'Dashboard:Network',
      details: next
        ? 'Offline Mode simulated — Displaying cached localStorage data.'
        : 'Online connectivity restored.',
    });
  }, [currentUser, offlineMode, provider]);

  // Reset System State
  const resetDemoData = useCallback(async () => {
    setNightMode(false);
    setOfflineMode(false);
    await provider.resetDemoData();
    setSequenceTrace(sitlEngine.build15StepSequenceTrace('Baseline Monitoring', true));
    pushToast('System dataset restored to clean baseline.', 'success');
  }, [provider, pushToast]);

  const updateExternalAiConfig = useCallback(
    (next: ExternalAiApiConfig) => {
      setExternalAiConfig(next);
      try {
        localStorage.setItem(EXTERNAL_AI_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      pushAiLog({
        cameraId: selectedCameraId,
        junctionName: 'System Decision Engine',
        stage: 'CRITICAL_DECISION',
        summary: next.enabled
          ? `External AI API configured (${next.providerName} • ${next.modelName}). Fallback: ${next.fallbackToBuiltIn ? 'ON' : 'OFF'}.`
          : 'External AI API disabled. Built-in deterministic decision engine active.',
        decisionSource: next.enabled ? 'EXTERNAL_AI_API' : 'BUILT_IN_ENGINE',
        status: 'INFO',
      });
      pushToast('AI Decision Engine configuration saved.', 'success');
    },
    [pushAiLog, pushToast, selectedCameraId]
  );

  const runCriticalAiDecision = useCallback(
    async (cameraId?: string) => {
      const cam = getTargetCamera(cameraId);
      const frame = liveFrames[cam.camera_id];
      const latestIncident = snapshot.incidents.find(
        (i) => i.camera_id === cam.camera_id && i.incident_status !== 'Incident Closed'
      );
      const decision = await evaluateCriticalDecision(externalAiConfig, {
        junctionName: cam.junction_name,
        cameraId: cam.camera_id,
        vehicleCount: frame?.lanes[0]?.vehicleCount ?? 8,
        incident: latestIncident,
        recentSignals: snapshot.signalLogs.slice(0, 5),
      });
      setLastDecision(decision);
      pushAiLog({
        cameraId: cam.camera_id,
        junctionName: cam.junction_name,
        stage: 'CRITICAL_DECISION',
        summary: `${decision.recommendedAction} — ${decision.reasoning}`,
        confidence: decision.confidence,
        decisionSource: decision.source,
        status: decision.priority === 'CRITICAL' ? 'ALERT' : 'ACTION_TAKEN',
      });
      return decision;
    },
    [externalAiConfig, getTargetCamera, liveFrames, pushAiLog, snapshot.incidents, snapshot.signalLogs]
  );

  return (
    <PothShebaContext.Provider
      value={{
        providerMode: provider.mode,
        currentUser,
        snapshot,
        liveFrames,
        selectedCameraId,
        setSelectedCameraId,
        nightMode,
        offlineMode,
        sequenceTrace,
        aiAnalysisLogs,
        externalAiConfig,
        lastDecision,
        lastToast,
        clearToast,
        pushAiLog,
        updateExternalAiConfig,
        runCriticalAiDecision,
        yoloWsUrl,
        yoloWsStatus,
        yoloEdgeEnabled,
        connectYoloServer,
        disconnectYoloServer,
        login,
        logout,
        updateProfile,
        changePassword,
        adminResetPassword,
        acknowledgeAlert,
        resolveIncident,
        closeIncident,
        manualOverrideSignal,
        createUser,
        toggleUserStatus,
        addCamera,
        updateCameraStatus,
        saveRestrictedZone,
        toggleRestrictedZone,
        updateThresholds,
        triggerEmergencyVehicle,
        triggerAccident,
        triggerPothole,
        triggerIllegalParking,
        triggerLowConfidenceIgnore,
        triggerLaneDensityScenario,
        toggleNightMode,
        triggerAlertDeliveryFailure,
        triggerCameraFailure,
        toggleOfflineMode,
        resetDemoData,
      }}
    >
      {children}
    </PothShebaContext.Provider>
  );
};

export function usePothSheba(): PothShebaContextValue {
  const ctx = useContext(PothShebaContext);
  if (!ctx) throw new Error('usePothSheba must be used inside PothShebaProvider');
  return ctx;
}
