import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Clock,
  Layers,
  MapPin,
  Plus,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import { AddCustomCameraModal } from '../components/cameras/AddCustomCameraModal';
import { usePothSheba } from '../context/PothShebaContext';

export const LiveMapPage: React.FC = () => {
  const {
    snapshot,
    liveFrames,
    selectedCameraId,
    setSelectedCameraId,
    currentUser,
  } = usePothSheba();
  const navigate = useNavigate();

  const [inspectedCameraId, setInspectedCameraId] = useState<string>(
    selectedCameraId || snapshot.cameras[0]?.camera_id || 'cam_farmgate_01'
  );
  const [addCamOpen, setAddCamOpen] = useState(false);

  const inspectedCam =
    snapshot.cameras.find((c) => c.camera_id === inspectedCameraId) ||
    snapshot.cameras[0];
  const inspectedFrame = inspectedCam ? liveFrames[inspectedCam.camera_id] : undefined;
  const camIncidents = snapshot.incidents.filter(
    (inc) => inc.camera_id === inspectedCam?.camera_id
  );
  const activeIncident =
    camIncidents.find((i) => i.incident_status !== 'Incident Closed') || camIncidents[0];

  const getSignalRingColor = (cameraId: string) => {
    const cam = snapshot.cameras.find((c) => c.camera_id === cameraId);
    if (cam?.camera_status !== 'ONLINE') return '#64748B';
    const frame = liveFrames[cameraId];
    const primary = frame?.lanes[0];
    if (primary?.emergencyActive) return '#1D4ED8';
    if (primary?.signalState === 'GREEN') return '#15803D';
    if (primary?.signalState === 'YELLOW') return '#D97706';
    return '#DC2626';
  };

  const openVideoFeed = (cameraId: string) => {
    setSelectedCameraId(cameraId);
    navigate('/video');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            Live Traffic &amp; Incident Map
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Click any junction on the map to view live signal timers, traffic density, and incident snapshots.
            {currentUser?.assigned_zone && (
              <span className="ml-2 font-semibold text-[#0F172A]">
                Assigned Zone: {currentUser.assigned_zone}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentUser?.role === 'Administrator' && (
            <button
              type="button"
              onClick={() => setAddCamOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Custom Camera</span>
            </button>
          )}
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium bg-white border border-[#E2E8F0] rounded-md px-3 py-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" /> Green
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" /> Yellow / Hazard
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> Red / Accident
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" /> Emergency
            </span>
          </div>
        </div>
      </div>

      {/* Quick Overview Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 font-medium">Active Cameras</div>
          <div className="text-lg font-bold text-[#0F172A] mt-0.5">
            {snapshot.cameras.filter((c) => c.camera_status === 'ONLINE').length} /{' '}
            {snapshot.cameras.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 font-medium">Open Incidents</div>
          <div className="text-lg font-bold text-[#DC2626] mt-0.5">
            {snapshot.incidents.filter((i) => i.incident_status !== 'Incident Closed').length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 font-medium">Active Alerts</div>
          <div className="text-lg font-bold text-[#D97706] mt-0.5">
            {snapshot.alerts.filter((a) => a.resolution_status !== 'Incident Closed').length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 font-medium">Restricted Zones</div>
          <div className="text-lg font-bold text-[#0F172A] mt-0.5">
            {snapshot.restrictedZones.filter((z) => z.is_active).length} Active
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Interactive Vector City Junction Map */}
        <div className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <Layers className="w-4 h-4 text-slate-500" />
              <span>Dhaka Metropolitan Corridor (Offline Vector Map)</span>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              {snapshot.cameras.length} Active Junction Nodes
            </span>
          </div>

          <div className="relative w-full h-[460px] rounded-md border border-[#E2E8F0] bg-[#F8F9FA] overflow-hidden">
            {/* Vector Road Grid SVG */}
            <svg
              viewBox="0 0 1000 600"
              className="absolute inset-0 w-full h-full pointer-events-none"
              preserveAspectRatio="none"
            >
              {/* Subtle city blocks */}
              <defs>
                <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
                  <path
                    d="M 50 0 L 0 0 0 50"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="1000" height="600" fill="url(#grid)" />

              {/* Major arterial corridors */}
              <path
                d="M 290 40 L 300 130 L 460 310 L 640 445 L 720 560"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <path
                d="M 120 380 L 250 360 L 460 310 L 820 260"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d="M 250 360 L 300 130"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="10"
                strokeLinecap="round"
              />
              {/* Center lane dashes */}
              <path
                d="M 290 40 L 300 130 L 460 310 L 640 445 L 720 560"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeDasharray="10 10"
              />
              <path
                d="M 120 380 L 250 360 L 460 310 L 820 260"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeDasharray="10 10"
              />
            </svg>

            {/* Junction Markers */}
            {snapshot.cameras.map((cam) => {
              const ringColor = getSignalRingColor(cam.camera_id);
              const frame = liveFrames[cam.camera_id];
              const primaryLane = frame?.lanes[0];
              const openIncs = snapshot.incidents.filter(
                (i) => i.camera_id === cam.camera_id && i.incident_status !== 'Incident Closed'
              );
              const isSelected = inspectedCam?.camera_id === cam.camera_id;
              const isOfficerZone =
                currentUser?.role === 'TrafficOfficer' &&
                currentUser.assigned_zone === cam.zone_group;

              return (
                <button
                  key={cam.camera_id}
                  type="button"
                  onClick={() => setInspectedCameraId(cam.camera_id)}
                  style={{
                    left: `${cam.map_position.x}%`,
                    top: `${cam.map_position.y}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 group text-left cursor-pointer focus:outline-none ${
                    isSelected ? 'z-20' : 'z-10'
                  }`}
                >
                  <div className="relative flex flex-col items-center">
                    {/* Signal Ring */}
                    <div
                      style={{ borderColor: ringColor }}
                      className={`w-11 h-11 rounded-full bg-white border-4 shadow-md flex items-center justify-center transition-transform ${
                        isSelected ? 'scale-110 ring-2 ring-[#0F172A]' : 'group-hover:scale-105'
                      }`}
                    >
                      <Camera className="w-4 h-4 text-[#0F172A]" />
                    </div>

                    {/* Active Incident Pin Badge */}
                    {openIncs.length > 0 && (
                      <span
                        title={`${openIncs.length} active incident(s)`}
                        className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow ${
                          openIncs.some((i) => i.incident_type === 'Accident')
                            ? 'bg-[#DC2626]'
                            : 'bg-[#D97706]'
                        }`}
                      >
                        {openIncs.length}
                      </span>
                    )}

                    {/* Label Card */}
                    <div
                      className={`mt-1.5 px-2.5 py-1 rounded border text-[11px] whitespace-nowrap shadow-sm ${
                        isSelected
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-[#0F172A] border-[#E2E8F0]'
                      }`}
                    >
                      <div className="font-semibold flex items-center gap-1">
                        <span>{cam.junction_name}</span>
                        {isOfficerZone && (
                          <span className="text-[9px] font-mono px-1 rounded bg-emerald-600 text-white">
                            MY ZONE
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] opacity-80 font-mono">
                        {cam.camera_status === 'ONLINE'
                          ? `${primaryLane?.signalState || 'GREEN'} (${primaryLane?.remainingSeconds ?? 0}s) • ${primaryLane?.density || 'LOW'}`
                          : cam.camera_status}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Marker Detail Drawer */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between">
          {inspectedCam ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {inspectedCam.zone_group}
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
                    {inspectedCam.junction_name}
                  </h2>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {inspectedCam.location.lat.toFixed(4)}, {inspectedCam.location.lng.toFixed(4)}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                    inspectedCam.camera_status === 'ONLINE'
                      ? 'bg-[#15803D]/10 text-[#15803D]'
                      : 'bg-[#DC2626]/10 text-[#DC2626]'
                  }`}
                >
                  {inspectedCam.camera_status}
                </span>
              </div>

              {/* Signal Phase Timer & Density */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  Live Signal Phase &amp; Lane Density
                </div>
                <div className="space-y-2">
                  {(inspectedFrame?.lanes || []).map((lane) => (
                    <div
                      key={lane.laneId}
                      className="p-2.5 rounded border border-[#E2E8F0] bg-[#F8F9FA] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#0F172A]">{lane.label}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {lane.vehicleCount} vehicles • {lane.density} • {lane.mode}
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded text-white ${
                            lane.signalState === 'GREEN'
                              ? 'bg-[#15803D]'
                              : lane.signalState === 'YELLOW'
                                ? 'bg-[#D97706]'
                                : 'bg-[#DC2626]'
                          }`}
                        >
                          {lane.signalState} {lane.remainingSeconds}s
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Captured Snapshot & Incident Metadata */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-slate-500" />
                  Latest Incident Snapshot
                </div>
                {activeIncident ? (
                  <div className="border border-[#E2E8F0] rounded-md overflow-hidden">
                    <img
                      src={activeIncident.snapshot_url}
                      alt={activeIncident.incident_type}
                      className="w-full h-36 object-cover bg-slate-900"
                    />
                    <div className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#0F172A]">
                          {activeIncident.incident_type}
                        </span>
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-[#0F172A]">
                          {(activeIncident.confidence_score * 100).toFixed(0)}% AI Conf
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600">{activeIncident.notes}</div>
                      <div className="text-[10px] font-mono text-slate-500 pt-1">
                        Status: {activeIncident.incident_status}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded border border-[#E2E8F0] bg-[#F8F9FA] text-xs text-slate-500 flex items-center gap-2">
                    <Radio className="w-4 h-4 text-[#15803D]" />
                    <span>No incidents recorded at this junction.</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openVideoFeed(inspectedCam.camera_id)}
                className="w-full py-2.5 px-4 bg-[#111111] hover:bg-[#27272A] text-white text-xs font-semibold rounded-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Open Annotated Live Video Feed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              <span>Select a junction marker on the map.</span>
            </div>
          )}
        </div>
      </div>

      <AddCustomCameraModal open={addCamOpen} onClose={() => setAddCamOpen(false)} />
    </div>
  );
};
