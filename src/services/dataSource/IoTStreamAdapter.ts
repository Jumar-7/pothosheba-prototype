import type { DetectedObject, SignalState, TrackedVehicle } from '../../types/uml';

export interface YoloEdgeFramePayload {
  camera_id: string;
  timestamp: string;
  fps: number;
  latency_ms: number;
  night_mode: boolean;
  low_light_enhanced: boolean;
  detections: DetectedObject[];
  tracks: TrackedVehicle[];
}

export interface IoTSignalCommand {
  camera_id: string;
  lane: string;
  target_state: SignalState;
  duration_seconds: number;
  reason: string;
}

/**
 * [INTEGRATION_POINT: PYTHON_YOLO_WS] & [INTEGRATION_POINT: IOT_SIGNAL]
 * Typed WebSocket/MQTT adapter scaffold for connecting a real Python OpenCV +
 * YOLOv8 + DeepSORT edge inference engine and future IoT signal controllers.
 */
export class IoTStreamAdapter {
  private yoloWs: WebSocket | null = null;
  private iotWs: WebSocket | null = null;

  connectYoloEdgeStream(
    wsUrl: string,
    onFrame: (payload: YoloEdgeFramePayload) => void,
    onStatus?: (status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR') => void
  ): () => void {
    // [INTEGRATION_POINT: PYTHON_YOLO_WS]
    try {
      this.yoloWs = new WebSocket(wsUrl);
      this.yoloWs.onopen = () => onStatus?.('CONNECTED');
      this.yoloWs.onclose = () => onStatus?.('DISCONNECTED');
      this.yoloWs.onerror = () => onStatus?.('ERROR');
      this.yoloWs.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as YoloEdgeFramePayload;
          onFrame(parsed);
        } catch {
          // Ignore malformed telemetry frame
        }
      };
    } catch {
      onStatus?.('ERROR');
    }

    return () => {
      this.yoloWs?.close();
      this.yoloWs = null;
    };
  }

  sendIoTSignalCommand(wsUrl: string, command: IoTSignalCommand): boolean {
    // [INTEGRATION_POINT: IOT_SIGNAL]
    if (!this.iotWs || this.iotWs.readyState !== WebSocket.OPEN) {
      try {
        this.iotWs = new WebSocket(wsUrl);
      } catch {
        return false;
      }
    }
    if (this.iotWs.readyState === WebSocket.OPEN) {
      this.iotWs.send(JSON.stringify(command));
      return true;
    }
    return false;
  }
}

export const iotStreamAdapter = new IoTStreamAdapter();
