import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Sliders } from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';

export const AdminThresholdsPage: React.FC = () => {
  const { snapshot, updateThresholds } = usePothSheba();

  const [minGreen, setMinGreen] = useState(snapshot.thresholds.minimum_green_seconds);
  const [maxGreen, setMaxGreen] = useState(snapshot.thresholds.maximum_green_seconds);
  const [confidence, setConfidence] = useState(snapshot.thresholds.detection_confidence);
  const [parkingLimit, setParkingLimit] = useState(snapshot.thresholds.parking_limit_seconds);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const res = await updateThresholds({
      minimum_green_seconds: Number(minGreen),
      maximum_green_seconds: Number(maxGreen),
      detection_confidence: Number(confidence),
      parking_limit_seconds: Number(parkingLimit),
    });

    if (!res.valid) {
      setError(res.error || 'Invalid threshold values.');
    } else {
      setSavedNotice(true);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">
          System Thresholds Configuration
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Configure adaptive signal bounds, AI validation confidence, and parking duration limits.
        </p>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] pb-3 border-b border-[#E2E8F0]">
          <Sliders className="w-4 h-4" />
          <span>System_Threshold ({snapshot.thresholds.threshold_id})</span>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-md border border-[#DC2626]/30 bg-[#DC2626]/5 text-[#DC2626] text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Validation Rejected</div>
              <div className="mt-0.5">{error} Values were NOT saved.</div>
            </div>
          </div>
        )}

        {savedNotice && (
          <div className="p-3 rounded-md border border-[#15803D]/30 bg-[#15803D]/5 text-[#15803D] text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Thresholds validated and persisted to System_Threshold.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Minimum Green Duration (5–30s)
              </label>
              <input
                type="number"
                value={minGreen}
                onChange={(e) => setMinGreen(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
              <span className="text-[10px] text-slate-500">
                Used when a lane has zero vehicles
              </span>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Maximum Green Duration (45–180s)
              </label>
              <input
                type="number"
                value={maxGreen}
                onChange={(e) => setMaxGreen(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
              <span className="text-[10px] text-slate-500">
                Must be strictly greater than Minimum Green
              </span>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                AI Detection Confidence (0.50–0.95)
              </label>
              <input
                type="number"
                step="0.01"
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
              <span className="text-[10px] text-slate-500">
                Detections below this threshold are ignored
              </span>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Illegal Parking Limit (10–300s)
              </label>
              <input
                type="number"
                value={parkingLimit}
                onChange={(e) => setParkingLimit(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
              <span className="text-[10px] text-slate-500">
                Default dwell limit inside Restricted_Zone
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between">
            <span className="text-[11px] font-mono text-slate-500">
              Last updated: {snapshot.thresholds.updated_at.slice(0, 19).replace('T', ' ')}
            </span>
            <button
              type="submit"
              className="px-4 py-2 bg-[#111111] hover:bg-[#27272A] text-white font-semibold rounded-md cursor-pointer"
            >
              Validate &amp; Save Thresholds
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
