import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ambulance,
  CameraOff,
  Car,
  ChevronDown,
  ChevronUp,
  Construction,
  Moon,
  Radio,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sun,
  WifiOff,
  Zap,
} from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';

export const SitlDemoDrawer: React.FC = () => {
  const {
    snapshot,
    selectedCameraId,
    setSelectedCameraId,
    nightMode,
    offlineMode,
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
  } = usePothSheba();

  const [open, setOpen] = useState(false);

  const selectedCam = snapshot.cameras.find((c) => c.camera_id === selectedCameraId);

  return (
    <div className="fixed bottom-4 right-4 z-40 w-80 sm:w-96 shadow-lg border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full bg-[#0F172A] text-white px-4 py-2.5 flex items-center justify-between text-xs font-semibold tracking-wide cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Sliders className="w-3.5 h-3.5 text-emerald-400" />
          Traffic Event Simulator
        </span>
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
      </button>

      {open && (
        <div className="p-3.5 max-h-[75vh] overflow-y-auto space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Target Junction Camera
            </label>
            <select
              value={selectedCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded bg-white text-[#0F172A] text-xs"
            >
              {snapshot.cameras.map((cam) => (
                <option key={cam.camera_id} value={cam.camera_id}>
                  {cam.junction_name} ({cam.camera_status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => triggerEmergencyVehicle(selectedCameraId)}
              className="flex items-center gap-2 px-3 py-2 rounded border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 hover:bg-[#1D4ED8]/10 text-[#1D4ED8] font-medium text-left cursor-pointer"
            >
              <Ambulance className="w-3.5 h-3.5 shrink-0" />
              <span>Spawn Emergency Vehicle (Priority Green)</span>
            </button>

            <button
              type="button"
              onClick={() => triggerAccident(selectedCameraId)}
              className="flex items-center gap-2 px-3 py-2 rounded border border-[#DC2626]/30 bg-[#DC2626]/5 hover:bg-[#DC2626]/10 text-[#DC2626] font-medium text-left cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Trigger Road Accident (Emergency SOS)</span>
            </button>

            <button
              type="button"
              onClick={() => triggerPothole(selectedCameraId)}
              className="flex items-center gap-2 px-3 py-2 rounded border border-[#D97706]/30 bg-[#D97706]/5 hover:bg-[#D97706]/10 text-[#D97706] font-medium text-left cursor-pointer"
            >
              <Construction className="w-3.5 h-3.5 shrink-0" />
              <span>Detect Pothole (Notify Maintenance)</span>
            </button>

            <button
              type="button"
              onClick={() => triggerIllegalParking(selectedCameraId)}
              className="flex items-center gap-2 px-3 py-2 rounded border border-[#D97706]/30 bg-[#D97706]/5 hover:bg-[#D97706]/10 text-[#D97706] font-medium text-left cursor-pointer"
            >
              <Car className="w-3.5 h-3.5 shrink-0" />
              <span>Trigger Illegal Parking (Zone Violation)</span>
            </button>

            <button
              type="button"
              onClick={() => triggerLowConfidenceIgnore(selectedCameraId)}
              className="flex items-center gap-2 px-3 py-2 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] text-[#0F172A] font-medium text-left cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-slate-600" />
              <span>Simulate Low-Confidence Detection (Ignore)</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => triggerLaneDensityScenario('EMPTY', selectedCameraId)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] text-[#0F172A] font-medium text-left cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 shrink-0 text-[#15803D]" />
                <span>Empty Lane</span>
              </button>
              <button
                type="button"
                onClick={() => triggerLaneDensityScenario('RUSH_HOUR', selectedCameraId)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] text-[#0F172A] font-medium text-left cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
                <span>Rush Hour</span>
              </button>
            </div>

            <button
              type="button"
              onClick={toggleNightMode}
              className="flex items-center justify-between px-3 py-2 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] text-[#0F172A] font-medium cursor-pointer"
            >
              <span className="flex items-center gap-2">
                {nightMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                <span>Day / Night Low-Light Mode</span>
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100">
                {nightMode ? 'NIGHT' : 'DAY'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => triggerAlertDeliveryFailure(selectedCameraId)}
              className="flex items-center gap-2 px-3 py-2 rounded border border-[#D97706]/30 bg-[#D97706]/5 hover:bg-[#D97706]/10 text-[#D97706] font-medium text-left cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>Simulate Dispatch Retry</span>
            </button>

            <button
              type="button"
              onClick={() => triggerCameraFailure(selectedCameraId)}
              className="flex items-center justify-between px-3 py-2 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] text-[#0F172A] font-medium cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <CameraOff className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />
                <span>Single Camera Disconnect</span>
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100">
                {selectedCam?.camera_status === 'ONLINE' ? 'FAIL' : 'RECOVER'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleOfflineMode}
              className="flex items-center justify-between px-3 py-2 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] text-[#0F172A] font-medium cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
                <span>Offline Mode (Cached Data)</span>
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100">
                {offlineMode ? 'OFFLINE' : 'ONLINE'}
              </span>
            </button>

            <button
              type="button"
              onClick={resetDemoData}
              className="flex items-center justify-center gap-2 px-3 py-2 rounded bg-[#111111] hover:bg-[#27272A] text-white font-semibold mt-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset System State</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
