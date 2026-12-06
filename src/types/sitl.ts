import type { SignalMode, TrafficDensity } from './database';
import type { DetectedObject, SignalState, TrackedVehicle } from './uml';

export interface LaneTelemetry {
  laneId: string;
  label: string;
  vehicleCount: number;
  density: TrafficDensity;
  signalState: SignalState;
  greenDurationSeconds: number;
  remainingSeconds: number;
  mode: SignalMode;
  emergencyActive: boolean;
}

export interface SequenceStepTrace {
  step: number;
  actorFrom: string;
  actorTo: string;
  action: string;
  timestamp: string;
  status: 'COMPLETED' | 'ACTIVE' | 'SKIPPED';
}

export interface AiAnalysisLogEntry {
  id: string;
  timestamp: string;
  cameraId: string;
  junctionName: string;
  stage: 'FRAME_PREPROCESS' | 'OBJECT_DETECTION' | 'SIGNAL_TIMING' | 'INCIDENT_VALIDATION' | 'CRITICAL_DECISION';
  summary: string;
  confidence?: number;
  decisionSource: 'BUILT_IN_ENGINE' | 'EXTERNAL_AI_API';
  status: 'INFO' | 'ACTION_TAKEN' | 'IGNORED' | 'ALERT';
}

export interface CameraLiveFrameState {
  cameraId: string;
  fps: number;
  latencyMs: number;
  nightMode: boolean;
  lowLightEnhancement: boolean;
  preprocessing: {
    resize: string;
    normalize: string;
  };
  detections: DetectedObject[];
  tracks: TrackedVehicle[];
  lanes: LaneTelemetry[];
}
