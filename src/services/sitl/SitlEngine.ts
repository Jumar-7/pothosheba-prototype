import type {
  DbJunctionCamera,
  DbRestrictedZone,
  DbSystemThreshold,
  SignalMode,
  TrafficDensity,
} from '../../types/database';
import type { CameraLiveFrameState, LaneTelemetry, SequenceStepTrace } from '../../types/sitl';
import type { DetectedObject, Point2D, SignalState, TrackedVehicle } from '../../types/uml';

/**
 * Software-in-the-Loop (SITL) Engine implementing:
 * - VideoProcessor (FR-001..FR-004)
 * - TrafficController (FR-005..FR-007, UC-07)
 * - IncidentDetector (FR-008..FR-010)
 * - 15-Step Sequence Flow Tracing
 */
export class SitlEngine {
  private trackCounter = 10;
  private framesByCamera = new Map<string, CameraLiveFrameState>();

  /** TrafficController.calculateGreenTime(count) */
  calculateGreenTime(count: number, thresholds: DbSystemThreshold): {
    duration: number;
    density: TrafficDensity;
    mode: SignalMode;
  } {
    if (count <= 0) {
      // UC-07 Alt Flow 1a: Empty lane gets minimum green time
      return {
        duration: thresholds.minimum_green_seconds,
        density: 'EMPTY',
        mode: 'MIN_GREEN_EMPTY',
      };
    }

    const density: TrafficDensity = count >= 18 ? 'HIGH' : count >= 8 ? 'MEDIUM' : 'LOW';
    const scaled = thresholds.minimum_green_seconds + count * 2.2;
    const clamped = Math.min(
      thresholds.maximum_green_seconds,
      Math.max(thresholds.minimum_green_seconds, Math.round(scaled))
    );
    return {
      duration: clamped,
      density,
      mode: 'ADAPTIVE_AI',
    };
  }

  private pointInPolygon(pt: Point2D, polygon: Point2D[]): boolean {
    if (polygon.length < 3) return false;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x;
      const yi = polygon[i].y;
      const xj = polygon[j].x;
      const yj = polygon[j].y;
      const intersect =
        yi > pt.y !== yj > pt.y &&
        pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 0.00001) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  initCameraFrame(
    camera: DbJunctionCamera,
    thresholds: DbSystemThreshold,
    nightMode: boolean
  ): CameraLiveFrameState {
    const existing = this.framesByCamera.get(camera.camera_id);
    if (existing) return existing;

    const initialTracks: TrackedVehicle[] = [
      this.makeVehicle('Car', 240, 140, 0, 1.8, 'Northbound Lane A'),
      this.makeVehicle('Bus', 250, 260, 0, 1.3, 'Northbound Lane A'),
      this.makeVehicle('Car', 355, 290, 0, -1.7, 'Southbound Lane B'),
      this.makeVehicle('Truck', 360, 120, 0, -1.2, 'Southbound Lane B'),
    ];

    const lanes: LaneTelemetry[] = [
      {
        laneId: 'lane_a',
        label: 'Northbound Lane A',
        vehicleCount: 9,
        density: 'MEDIUM',
        signalState: 'GREEN',
        greenDurationSeconds: this.calculateGreenTime(9, thresholds).duration,
        remainingSeconds: 26,
        mode: 'ADAPTIVE_AI',
        emergencyActive: false,
      },
      {
        laneId: 'lane_b',
        label: 'Southbound Lane B',
        vehicleCount: 6,
        density: 'LOW',
        signalState: 'RED',
        greenDurationSeconds: this.calculateGreenTime(6, thresholds).duration,
        remainingSeconds: 26,
        mode: 'ADAPTIVE_AI',
        emergencyActive: false,
      },
    ];

    const state: CameraLiveFrameState = {
      cameraId: camera.camera_id,
      fps: 22,
      latencyMs: 420,
      nightMode,
      lowLightEnhancement: nightMode,
      preprocessing: {
        resize: '640x640',
        normalize: '0..1 RGB',
      },
      detections: initialTracks.map((t) => t.object),
      tracks: initialTracks,
      lanes,
    };

    this.framesByCamera.set(camera.camera_id, state);
    return state;
  }

  private makeVehicle(
    label: DetectedObject['label'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    lane: string
  ): TrackedVehicle {
    this.trackCounter += 1;
    const w = label === 'Bus' || label === 'Truck' || label === 'Fire Truck' ? 54 : 40;
    const h = label === 'Bus' || label === 'Truck' || label === 'Fire Truck' ? 76 : 56;
    const confidence = Number((0.84 + Math.random() * 0.13).toFixed(2));
    return {
      trackId: this.trackCounter,
      vx,
      vy,
      stationarySeconds: 0,
      object: {
        objectId: `obj_${this.trackCounter}`,
        label,
        confidence,
        bbox: { x, y, w, h },
        lane,
      },
    };
  }

  stepCameraFrame(
    camera: DbJunctionCamera,
    zones: DbRestrictedZone[],
    thresholds: DbSystemThreshold,
    nightMode: boolean,
    dtSeconds: number
  ): CameraLiveFrameState {
    const state = this.initCameraFrame(camera, thresholds, nightMode);
    state.nightMode = nightMode;
    state.lowLightEnhancement = nightMode;

    if (camera.camera_status !== 'ONLINE') {
      state.fps = 0;
      return { ...state };
    }

    state.fps = Math.round(19 + Math.random() * 6); // >= 15 FPS per NFR-001
    state.latencyMs = Math.round(350 + Math.random() * 450); // < 3000ms per NFR-001

    const activeZones = zones.filter((z) => z.camera_id === camera.camera_id && z.is_active);

    // Move tracks
    const nextTracks: TrackedVehicle[] = [];
    for (const track of state.tracks) {
      const isEmergency =
        track.object.label === 'Ambulance' || track.object.label === 'Fire Truck';
      const isIncidentStatic =
        track.object.label === 'Accident' || track.object.label === 'Pothole';

      const lane = state.lanes.find((l) => l.label === track.object.lane);
      const stoppedAtRed =
        !isEmergency &&
        !isIncidentStatic &&
        lane?.signalState === 'RED' &&
        Math.abs(track.object.bbox.y - 190) < 35;

      let nx = track.object.bbox.x;
      let ny = track.object.bbox.y;

      if (!stoppedAtRed && !isIncidentStatic) {
        nx += track.vx * (dtSeconds * 24);
        ny += track.vy * (dtSeconds * 24);
      }

      // Wrap vehicles seamlessly
      if (ny > 370) ny = -60;
      if (ny < -70) ny = 360;

      const center: Point2D = {
        x: nx + track.object.bbox.w / 2,
        y: ny + track.object.bbox.h / 2,
      };

      const matchedZone = activeZones.find((z) =>
        this.pointInPolygon(center, z.polygon_coordinates)
      );

      const isMovingSlowly = Math.abs(track.vx) < 0.05 && Math.abs(track.vy) < 0.05;
      const stationarySeconds =
        matchedZone && isMovingSlowly ? track.stationarySeconds + dtSeconds : 0;

      nextTracks.push({
        ...track,
        stationarySeconds,
        inRestrictedZoneId: matchedZone?.zone_id,
        object: {
          ...track.object,
          bbox: { ...track.object.bbox, x: nx, y: ny },
        },
      });
    }

    // Check if any emergency vehicle is still in frame
    const emergencyTrack = nextTracks.find(
      (t) => t.object.label === 'Ambulance' || t.object.label === 'Fire Truck'
    );

    // Step signal phase timers
    state.lanes = state.lanes.map((lane) => {
      if (lane.mode === 'MANUAL_OVERRIDE') {
        const rem = lane.remainingSeconds - dtSeconds;
        if (rem <= 0) {
          const calc = this.calculateGreenTime(lane.vehicleCount, thresholds);
          return {
            ...lane,
            signalState: lane.signalState === 'RED' ? 'GREEN' : 'RED',
            mode: calc.mode,
            greenDurationSeconds: calc.duration,
            density: calc.density,
            remainingSeconds: calc.duration,
          };
        }
        return { ...lane, remainingSeconds: Math.round(rem) };
      }

      if (emergencyTrack && emergencyTrack.object.lane === lane.label) {
        return {
          ...lane,
          signalState: 'GREEN',
          mode: 'EMERGENCY_PRIORITY',
          emergencyActive: true,
          remainingSeconds: 15,
        };
      }

      if (lane.emergencyActive && !emergencyTrack) {
        // UC-07 E2: Restore normal adaptive cycle after emergency clears
        const calc = this.calculateGreenTime(lane.vehicleCount, thresholds);
        return {
          ...lane,
          emergencyActive: false,
          mode: calc.mode,
          greenDurationSeconds: calc.duration,
          density: calc.density,
          remainingSeconds: calc.duration,
        };
      }

      let remaining = lane.remainingSeconds - dtSeconds;
      let nextSignal = lane.signalState;
      if (remaining <= 0) {
        if (lane.signalState === 'GREEN') {
          nextSignal = 'YELLOW';
          remaining = 4;
        } else if (lane.signalState === 'YELLOW') {
          nextSignal = 'RED';
          remaining = 20;
        } else {
          nextSignal = 'GREEN';
          const calc = this.calculateGreenTime(lane.vehicleCount, thresholds);
          remaining = calc.duration;
          return {
            ...lane,
            signalState: nextSignal,
            greenDurationSeconds: calc.duration,
            density: calc.density,
            mode: calc.mode,
            remainingSeconds: Math.round(remaining),
          };
        }
      }

      return {
        ...lane,
        signalState: nextSignal,
        remainingSeconds: Math.max(0, Math.round(remaining)),
      };
    });

    state.tracks = nextTracks;
    state.detections = nextTracks.map((t) => t.object);
    this.framesByCamera.set(camera.camera_id, state);
    return { ...state };
  }

  injectEmergencyVehicle(
    cameraId: string,
    thresholds: DbSystemThreshold,
    nightMode: boolean
  ): CameraLiveFrameState | null {
    const state = this.framesByCamera.get(cameraId);
    if (!state) return null;
    const amb = this.makeVehicle('Ambulance', 238, 10, 0, 2.8, 'Northbound Lane A');
    state.tracks = [...state.tracks, amb];
    state.detections = state.tracks.map((t) => t.object);
    state.lanes = state.lanes.map((l) =>
      l.label === 'Northbound Lane A'
        ? {
            ...l,
            signalState: 'GREEN',
            mode: 'EMERGENCY_PRIORITY',
            emergencyActive: true,
            remainingSeconds: 18,
            greenDurationSeconds: thresholds.maximum_green_seconds,
          }
        : { ...l, signalState: 'RED', remainingSeconds: 18 }
    );
    state.nightMode = nightMode;
    this.framesByCamera.set(cameraId, state);
    return { ...state };
  }

  injectStaticDetection(
    cameraId: string,
    label: 'Accident' | 'Pothole' | 'Car',
    x: number,
    y: number,
    confidence: number
  ): void {
    const state = this.framesByCamera.get(cameraId);
    if (!state) return;
    this.trackCounter += 1;
    const track: TrackedVehicle = {
      trackId: this.trackCounter,
      vx: 0,
      vy: 0,
      stationarySeconds: label === 'Car' ? 35 : 0,
      object: {
        objectId: `obj_${this.trackCounter}`,
        label,
        confidence,
        bbox: { x, y, w: 68, h: 48 },
        lane: 'Northbound Lane A',
      },
    };
    state.tracks = [...state.tracks, track];
    state.detections = state.tracks.map((t) => t.object);
    this.framesByCamera.set(cameraId, state);
  }

  setLaneDensityScenario(
    cameraId: string,
    scenario: 'EMPTY' | 'RUSH_HOUR',
    thresholds: DbSystemThreshold
  ): LaneTelemetry[] {
    const state = this.framesByCamera.get(cameraId);
    if (!state) return [];
    const targetCount = scenario === 'EMPTY' ? 0 : 28;
    const calc = this.calculateGreenTime(targetCount, thresholds);
    state.lanes = state.lanes.map((lane, idx) =>
      idx === 0
        ? {
            ...lane,
            vehicleCount: targetCount,
            density: calc.density,
            greenDurationSeconds: calc.duration,
            remainingSeconds: calc.duration,
            mode: calc.mode,
            signalState: 'GREEN',
            emergencyActive: false,
          }
        : lane
    );
    this.framesByCamera.set(cameraId, state);
    return [...state.lanes];
  }

  manualOverrideLane(
    cameraId: string,
    laneLabel: string,
    targetState: SignalState,
    durationSeconds = 30
  ): LaneTelemetry[] {
    const state = this.framesByCamera.get(cameraId);
    if (!state) return [];
    const safeDuration = Math.max(5, Math.min(300, Math.round(durationSeconds)));
    state.lanes = state.lanes.map((l) =>
      l.label === laneLabel
        ? {
            ...l,
            signalState: targetState,
            mode: 'MANUAL_OVERRIDE',
            remainingSeconds: safeDuration,
            greenDurationSeconds:
              targetState === 'GREEN' ? safeDuration : l.greenDurationSeconds,
          }
        : l
    );
    this.framesByCamera.set(cameraId, state);
    return [...state.lanes];
  }

  build15StepSequenceTrace(
    triggerName: string,
    confidencePassed: boolean
  ): SequenceStepTrace[] {
    const now = new Date().toISOString().slice(11, 19);
    return [
      { step: 1, actorFrom: 'Video Source', actorTo: 'VideoProcessor', action: `captureFrame() [${triggerName}]`, timestamp: now, status: 'COMPLETED' },
      { step: 2, actorFrom: 'VideoProcessor', actorTo: 'VideoProcessor', action: 'Pre-process 640x640 + Normalize', timestamp: now, status: 'COMPLETED' },
      { step: 3, actorFrom: 'VideoProcessor', actorTo: 'YOLOv8 Engine', action: 'detectObjects(frame)', timestamp: now, status: 'COMPLETED' },
      { step: 4, actorFrom: 'YOLOv8 Engine', actorTo: 'DeepSORT', action: 'trackVehicles(objects)', timestamp: now, status: 'COMPLETED' },
      { step: 5, actorFrom: 'VideoProcessor', actorTo: 'TrafficController', action: 'Update lane vehicleCount', timestamp: now, status: 'COMPLETED' },
      { step: 6, actorFrom: 'TrafficController', actorTo: 'TrafficController', action: 'calculateGreenTime(count)', timestamp: now, status: 'COMPLETED' },
      { step: 7, actorFrom: 'TrafficController', actorTo: 'Traffic_Signal_Log', action: 'updateSignalState(state)', timestamp: now, status: 'COMPLETED' },
      { step: 8, actorFrom: 'VideoProcessor', actorTo: 'IncidentDetector', action: 'Evaluate tracks & ROI polygons', timestamp: now, status: 'COMPLETED' },
      { step: 9, actorFrom: 'IncidentDetector', actorTo: 'System_Threshold', action: 'AI Validation (conf >= threshold)', timestamp: now, status: confidencePassed ? 'COMPLETED' : 'ACTIVE' },
      { step: 10, actorFrom: 'IncidentDetector', actorTo: 'Incident', action: confidencePassed ? 'Create Incident + Snapshot' : 'Ignore & Continue Monitoring', timestamp: now, status: confidencePassed ? 'COMPLETED' : 'SKIPPED' },
      { step: 11, actorFrom: 'Incident', actorTo: 'Firebase Cloud', action: 'saveToFirebase() [SITL Adapter]', timestamp: now, status: confidencePassed ? 'COMPLETED' : 'SKIPPED' },
      { step: 12, actorFrom: 'Incident', actorTo: 'AlertManager', action: 'Generate prioritized Alert', timestamp: now, status: confidencePassed ? 'COMPLETED' : 'SKIPPED' },
      { step: 13, actorFrom: 'AlertManager', actorTo: 'Dashboard UI', action: 'pushDashboardAlert(inc)', timestamp: now, status: confidencePassed ? 'COMPLETED' : 'SKIPPED' },
      { step: 14, actorFrom: 'AlertManager', actorTo: 'Emergency / Road Maint.', action: 'Route SOS / Hazard Dispatch', timestamp: now, status: confidencePassed ? 'COMPLETED' : 'SKIPPED' },
      { step: 15, actorFrom: 'TrafficOfficer', actorTo: 'Audit_Log', action: 'Acknowledge -> Resolve -> Close', timestamp: now, status: confidencePassed ? 'ACTIVE' : 'SKIPPED' },
    ];
  }
}

export const sitlEngine = new SitlEngine();
