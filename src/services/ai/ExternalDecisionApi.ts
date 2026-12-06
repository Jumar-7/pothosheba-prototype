import type { DbDetectionIncident, DbTrafficSignalLog } from '../../types/database';

export interface ExternalAiApiConfig {
  enabled: boolean;
  providerName: string; // e.g. 'Google Gemini Enterprise', 'OpenAI GPT', 'Custom AI Endpoint'
  endpointUrl: string;
  apiKey: string;
  modelName: string;
  fallbackToBuiltIn: boolean;
  lastTestedAt?: string;
  connectionStatus: 'BUILT_IN_ONLY' | 'CONNECTED' | 'STANDBY' | 'ERROR';
}

export interface CriticalDecisionRequest {
  junctionName: string;
  cameraId: string;
  vehicleCount: number;
  incident?: DbDetectionIncident;
  recentSignals: DbTrafficSignalLog[];
}

export interface CriticalDecisionResponse {
  source: 'BUILT_IN_ENGINE' | 'EXTERNAL_AI_API';
  recommendedAction: string;
  priority: 'CRITICAL' | 'HIGH' | 'NORMAL';
  confidence: number;
  reasoning: string;
  timestamp: string;
}

/**
 * [INTEGRATION_POINT: EXTERNAL_AI_DECISION_API]
 * Adapter allowing future integration with enterprise AI APIs (e.g., Gemini, OpenAI,
 * or custom municipal AI decision engines) while keeping the built-in rule engine
 * operational as primary or automatic fallback.
 */
export async function evaluateCriticalDecision(
  config: ExternalAiApiConfig,
  req: CriticalDecisionRequest
): Promise<CriticalDecisionResponse> {
  const now = new Date().toISOString();

  if (config.enabled && config.endpointUrl.trim() && config.apiKey.trim()) {
    try {
      const res = await fetch(config.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.modelName,
          context: req,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as Partial<CriticalDecisionResponse>;
        return {
          source: 'EXTERNAL_AI_API',
          recommendedAction:
            data.recommendedAction || 'Dispatch priority response & extend green corridor.',
          priority: data.priority || 'HIGH',
          confidence: data.confidence ?? 0.92,
          reasoning:
            data.reasoning || `Evaluated via ${config.providerName} (${config.modelName}).`,
          timestamp: now,
        };
      }
    } catch {
      if (!config.fallbackToBuiltIn) {
        throw new Error('External AI Decision API unreachable and fallback is disabled.');
      }
    }
  }

  // Built-in deterministic decision engine (always works offline/locally)
  if (req.incident?.incident_type === 'Accident') {
    return {
      source: 'BUILT_IN_ENGINE',
      recommendedAction: `Dispatch Emergency Services to ${req.junctionName} and clear downstream lane.`,
      priority: 'CRITICAL',
      confidence: req.incident.confidence_score,
      reasoning: `Built-in engine detected validated Accident (${(req.incident.confidence_score * 100).toFixed(0)}% confidence).`,
      timestamp: now,
    };
  }

  if (req.vehicleCount >= 18) {
    return {
      source: 'BUILT_IN_ENGINE',
      recommendedAction: `Extend green phase at ${req.junctionName} to relieve high congestion (${req.vehicleCount} vehicles).`,
      priority: 'HIGH',
      confidence: 0.9,
      reasoning: 'High vehicle density threshold exceeded in active lane.',
      timestamp: now,
    };
  }

  return {
    source: 'BUILT_IN_ENGINE',
    recommendedAction: `Maintain adaptive signal cycle at ${req.junctionName}.`,
    priority: 'NORMAL',
    confidence: 0.95,
    reasoning: 'Traffic flow within normal operational parameters.',
    timestamp: now,
  };
}
