import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CameraOff,
  Cpu,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  Video,
} from 'lucide-react';
import { AddCustomCameraModal } from '../components/cameras/AddCustomCameraModal';
import { usePothSheba } from '../context/PothShebaContext';
import type { SignalState, TrackedVehicle } from '../types/uml';
import { VideoFrameAnalyzer } from '../utils/videoFrameAnalyzer';

export const LiveVideoPage: React.FC = () => {
  const {
    snapshot,
    liveFrames,
    selectedCameraId,
    setSelectedCameraId,
    nightMode,
    toggleNightMode,
    manualOverrideSignal,
    currentUser,
    triggerCameraFailure,
    aiAnalysisLogs,
    runCriticalAiDecision,
    pushAiLog,
  } = usePothSheba();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const analyzerRef = useRef<VideoFrameAnalyzer>(new VideoFrameAnalyzer());
  const analyzedTracksRef = useRef<TrackedVehicle[]>([]);
  const lastAnalyzeTimeRef = useRef<number>(0);
  const lastVideoLogTimeRef = useRef<number>(0);
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const [localVideoName, setLocalVideoName] = useState<string | null>(null);
  const [webcamActive, setWebcamActive] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [addCamOpen, setAddCamOpen] = useState(false);

  // Manual override form state
  const [overrideLane, setOverrideLane] = useState('Northbound Lane A');
  const [overrideState, setOverrideState] = useState<SignalState>('RED');
  const [overrideDuration, setOverrideDuration] = useState<number>(45);
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const selectedCam =
    snapshot.cameras.find((c) => c.camera_id === selectedCameraId) ||
    snapshot.cameras[0];
  const frameState = selectedCam ? liveFrames[selectedCam.camera_id] : undefined;
  const activeZones = snapshot.restrictedZones.filter(
    (z) => z.camera_id === selectedCam?.camera_id && z.is_active
  );

  const canOfficerOverride =
    currentUser?.role === 'Administrator' ||
    (currentUser?.role === 'TrafficOfficer' &&
      currentUser.assigned_zone === selectedCam?.zone_group);

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    const url = URL.createObjectURL(file);
    analyzerRef.current.reset();
    analyzedTracksRef.current = [];
    analyzerRef.current.reset();
    analyzedTracksRef.current = [];
    setWebcamActive(false);
    setLocalVideoUrl(url);
    setLocalVideoName(file.name);
    setVideoPlaying(true);
    e.target.value = '';
  };

  const toggleVideoPlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setVideoPlaying(true);
    } else {
      vid.pause();
      setVideoPlaying(false);
    }
  };

  const clearLocalVideo = () => {
    if (localVideoUrl) URL.revokeObjectURL(localVideoUrl);
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    analyzerRef.current.reset();
    analyzedTracksRef.current = [];
    setWebcamActive(false);
    setLocalVideoUrl(null);
    setLocalVideoName(null);
  };

  const startWebcam = async () => {
    try {
      clearLocalVideo();
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setWebcamActive(true);
      setLocalVideoName('Live Device Webcam');
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 50);
    } catch {
      // ignore if user denies or no webcam
    }
  };

  const latestRef = useRef({
    selectedCam,
    frameState,
    activeZones,
    nightMode,
    localVideoUrl,
    webcamActive,
  });
  latestRef.current = {
    selectedCam,
    frameState,
    activeZones,
    nightMode,
    localVideoUrl,
    webcamActive,
  };

  // Continuous HTML5 <canvas> render loop (never restarts on 1s telemetry ticks)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;

    const render = () => {
      const {
        selectedCam: curCam,
        frameState: curFrame,
        activeZones: curZones,
        nightMode: curNight,
        localVideoUrl: curVideoUrl,
        webcamActive: curWebcam,
      } = latestRef.current;

      if (!curCam) {
        animId = requestAnimationFrame(render);
        return;
      }

      const W = canvas.width;
      const H = canvas.height;

      if (curCam.camera_status !== 'ONLINE') {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#DC2626';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('FEED INTERRUPTED — AUTO-RETRYING...', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '12px monospace';
        ctx.fillText(
          `Camera ${curCam.junction_name} isolated — other junctions unaffected`,
          W / 2,
          H / 2 + 18
        );
        ctx.textAlign = 'left';
        animId = requestAnimationFrame(render);
        return;
      }

      // Draw local uploaded video or webcam frame if active, else draw synthetic CCTV road scene
      let usingRealVideo = false;
      if ((curVideoUrl || curWebcam) && videoRef.current && videoRef.current.readyState >= 2) {
        usingRealVideo = true;
        ctx.drawImage(videoRef.current, 0, 0, W, H);
        if (curNight) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
          ctx.fillRect(0, 0, W, H);
        }

        const nowMs = performance.now();
        if (nowMs - lastAnalyzeTimeRef.current >= 180) {
          lastAnalyzeTimeRef.current = nowMs;
          const res = analyzerRef.current.analyze(videoRef.current, W, H);
          if (res) {
            analyzedTracksRef.current = res.tracks;
            if (nowMs - lastVideoLogTimeRef.current >= 3500) {
              lastVideoLogTimeRef.current = nowMs;
              pushAiLog({
                cameraId: curCam.camera_id,
                junctionName: curCam.junction_name,
                stage: 'OBJECT_DETECTION',
                summary: `Video Diagnostics: ${res.tracks.length} moving object(s) detected | Motion ${res.motionPercent}% | Scene Brightness ${res.avgBrightness}/255${res.isLowLight ? ' (Low-Light)' : ''}.`,
                confidence: res.tracks[0]?.object.confidence ?? 0.9,
                decisionSource: 'BUILT_IN_ENGINE',
                status: 'ACTION_TAKEN',
              });
            }
          }
        }
      } else {
        // Road background
        ctx.fillStyle = curNight ? '#090D16' : '#1E293B';
        ctx.fillRect(0, 0, W, H);

        // Sidewalks
        ctx.fillStyle = curNight ? '#111827' : '#334155';
        ctx.fillRect(0, 0, 160, H);
        ctx.fillRect(W - 160, 0, 160, H);

        // Asphalt lanes
        ctx.fillStyle = curNight ? '#161E2E' : '#475569';
        ctx.fillRect(160, 0, W - 320, H);

        // Center divider
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 14]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W / 2, H);
        ctx.stroke();
        ctx.setLineDash([]);

        // Stop line
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(165, 190);
        ctx.lineTo(W - 165, 190);
        ctx.stroke();
      }

      // Draw Restricted Zones (ROI polygons)
      for (const zone of curZones) {
        if (zone.polygon_coordinates.length < 3) continue;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(zone.polygon_coordinates[0].x, zone.polygon_coordinates[0].y);
        for (let i = 1; i < zone.polygon_coordinates.length; i++) {
          ctx.lineTo(zone.polygon_coordinates[i].x, zone.polygon_coordinates[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(217, 119, 6, 0.18)';
        ctx.fill();
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#D97706';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(
          `ROI: ${zone.zone_name} (max ${zone.max_parking_seconds}s)`,
          zone.polygon_coordinates[0].x,
          Math.max(14, zone.polygon_coordinates[0].y - 6)
        );
        ctx.restore();
      }

      // Draw YOLOv8 Bounding Boxes + DeepSORT Tracking IDs
      const tracks = usingRealVideo
        ? analyzedTracksRef.current
        : curFrame?.tracks || [];
      for (const track of tracks) {
        const { bbox, label, confidence } = track.object;
        let color = '#15803D';
        if (label === 'Ambulance' || label === 'Fire Truck') color = '#1D4ED8';
        else if (label === 'Accident') color = '#DC2626';
        else if (label === 'Pothole' || track.inRestrictedZoneId) color = '#D97706';

        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bbox.x, bbox.y, bbox.w, bbox.h);

        if (!curVideoUrl && !curWebcam) {
          ctx.fillStyle = `${color}33`;
          ctx.fillRect(bbox.x + 2, bbox.y + 2, bbox.w - 4, bbox.h - 4);
        }

        const tag = `ID #${track.trackId} • ${label} ${(confidence * 100).toFixed(0)}%`;
        ctx.font = 'bold 10px monospace';
        const textWidth = ctx.measureText(tag).width + 10;
        ctx.fillStyle = color;
        ctx.fillRect(bbox.x, Math.max(0, bbox.y - 18), textWidth, 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(tag, bbox.x + 5, Math.max(12, bbox.y - 5));
      }

      // HUD Top Overlay
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(0, 0, W, 28);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(
        `${curCam.junction_name.toUpperCase()} | ${curFrame?.fps ?? 22} FPS | LATENCY ${curFrame?.latencyMs ?? 410}ms`,
        12,
        18
      );
      if (curNight) {
        ctx.fillStyle = '#1D4ED8';
        ctx.fillRect(W - 210, 4, 198, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('LOW-LIGHT ENHANCE: ON', W - 202, 18);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, []);

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOverrideError(null);
    if (!overrideReason.trim()) {
      setOverrideError('Please enter a brief operational reason for the manual override.');
      return;
    }
    if (!selectedCam) return;
    await manualOverrideSignal(
      selectedCam.camera_id,
      overrideLane,
      overrideState,
      overrideDuration,
      overrideReason.trim()
    );
    setOverrideReason('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            Live Video &amp; Signal Control
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Real-time AI object detection, vehicle tracking, and adaptive traffic signal management.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCam?.camera_id || ''}
            onChange={(e) => setSelectedCameraId(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium border border-[#E2E8F0] rounded-md bg-white text-[#0F172A]"
          >
            {snapshot.cameras.map((cam) => (
              <option key={cam.camera_id} value={cam.camera_id}>
                {cam.junction_name} ({cam.camera_status})
              </option>
            ))}
          </select>

          {currentUser?.role === 'Administrator' && (
            <button
              type="button"
              onClick={() => setAddCamOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E2E8F0] rounded-md bg-white hover:bg-[#F8F9FA] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Camera</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleNightMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E2E8F0] rounded-md bg-white hover:bg-[#F8F9FA] cursor-pointer"
          >
            {nightMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{nightMode ? 'Night Mode' : 'Day Mode'}</span>
          </button>

          {currentUser?.role === 'Administrator' && (
            <>
              <button
                type="button"
                onClick={startWebcam}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E2E8F0] rounded-md bg-white hover:bg-[#F8F9FA] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Use Webcam</span>
              </button>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Video</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleVideoFileChange}
                  className="hidden"
                />
              </label>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Live Canvas Stream + Telemetry + AI Analysis Log */}
        <div className="xl:col-span-2 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <Video className="w-4 h-4 text-slate-500" />
                <span>
                  {localVideoName
                    ? `Active Source: ${localVideoName}`
                    : `CCTV Stream: ${selectedCam?.video_source_url}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {localVideoUrl && (
                  <button
                    type="button"
                    onClick={toggleVideoPlay}
                    className="text-[11px] px-2 py-0.5 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    {videoPlaying ? 'Pause Video' : 'Play Video'}
                  </button>
                )}
                {(localVideoUrl || webcamActive) && (
                  <button
                    type="button"
                    onClick={clearLocalVideo}
                    className="text-[11px] px-2 py-0.5 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    Switch Back to CCTV Feed
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => selectedCam && triggerCameraFailure(selectedCam.camera_id)}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border border-[#E2E8F0] hover:bg-[#F8F9FA] text-slate-700 cursor-pointer"
                >
                  <CameraOff className="w-3 h-3" />
                  <span>
                    {selectedCam?.camera_status === 'ONLINE' ? 'Simulate Drop' : 'Restore Feed'}
                  </span>
                </button>
              </div>
            </div>

            {(localVideoUrl || webcamActive) && (
              <video
                ref={videoRef}
                src={localVideoUrl || undefined}
                autoPlay
                loop
                muted
                playsInline
                onLoadedData={() => {
                  if (videoRef.current) {
                    void videoRef.current.play();
                  }
                }}
                style={{
                  position: 'fixed',
                  width: 2,
                  height: 2,
                  opacity: 0.01,
                  pointerEvents: 'none',
                  top: 0,
                  left: 0,
                }}
              />
            )}

            <canvas
              ref={canvasRef}
              width={640}
              height={380}
              className="w-full h-auto rounded border border-[#E2E8F0] bg-[#0F172A]"
            />

            {/* Processing Telemetry */}
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="p-2 rounded border border-[#E2E8F0] bg-[#F8F9FA]">
                <div className="text-slate-500">Frame Pre-processing</div>
                <div className="font-mono font-semibold text-[#0F172A]">
                  640×640 • Normalized
                </div>
              </div>
              <div className="p-2 rounded border border-[#E2E8F0] bg-[#F8F9FA]">
                <div className="text-slate-500">Processing Speed</div>
                <div className="font-mono font-semibold text-[#15803D]">
                  {frameState?.fps ?? 0} FPS
                </div>
              </div>
              <div className="p-2 rounded border border-[#E2E8F0] bg-[#F8F9FA]">
                <div className="text-slate-500">Response Latency</div>
                <div className="font-mono font-semibold text-[#0F172A]">
                  {((frameState?.latencyMs ?? 420) / 1000).toFixed(2)}s
                </div>
              </div>
              <div className="p-2 rounded border border-[#E2E8F0] bg-[#F8F9FA]">
                <div className="text-slate-500">Detection Engine</div>
                <div className="font-mono font-semibold text-[#0F172A]">
                  YOLOv8n • 89.4% Acc
                </div>
              </div>
            </div>
          </div>

          {/* Live AI Analysis Log */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <Activity className="w-4 h-4 text-[#15803D]" />
                <span>Live AI Analysis Log</span>
              </div>
              <button
                type="button"
                onClick={() => selectedCam && runCriticalAiDecision(selectedCam.camera_id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>Run Critical AI Decision</span>
              </button>
            </div>

            <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
              {aiAnalysisLogs.slice(0, 12).map((entry) => (
                <div
                  key={entry.id}
                  className="p-2.5 rounded border border-[#E2E8F0] bg-[#F8F9FA] text-xs flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0F172A] text-white">
                        {entry.stage}
                      </span>
                      <span className="font-semibold text-[#0F172A]">{entry.junctionName}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {entry.decisionSource === 'EXTERNAL_AI_API' ? 'External AI API' : 'Built-in AI'}
                      </span>
                    </div>
                    <div className="text-slate-700">{entry.summary}</div>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 shrink-0">
                    {entry.timestamp.slice(11, 19)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Dynamic Signal Controller Panel */}
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <Cpu className="w-4 h-4 text-slate-600" />
                <span>Signal Timing Controller</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                Min {snapshot.thresholds.minimum_green_seconds}s / Max{' '}
                {snapshot.thresholds.maximum_green_seconds}s
              </span>
            </div>

            <div className="space-y-2.5">
              {(frameState?.lanes || []).map((lane) => (
                <div
                  key={lane.laneId}
                  className="p-3 rounded-md border border-[#E2E8F0] bg-[#F8F9FA] space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">{lane.label}</span>
                    <span
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded text-white ${
                        lane.emergencyActive
                          ? 'bg-[#1D4ED8]'
                          : lane.signalState === 'GREEN'
                            ? 'bg-[#15803D]'
                            : lane.signalState === 'YELLOW'
                              ? 'bg-[#D97706]'
                              : 'bg-[#DC2626]'
                      }`}
                    >
                      {lane.emergencyActive ? 'FORCE GREEN' : lane.signalState} •{' '}
                      {lane.remainingSeconds}s
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono">
                    <span>Vehicles: {lane.vehicleCount}</span>
                    <span>Density: {lane.density}</span>
                    <span>Green: {lane.greenDurationSeconds}s</span>
                  </div>

                  <div className="text-[10px] font-mono">
                    {lane.mode === 'MIN_GREEN_EMPTY' && (
                      <span className="px-1.5 py-0.5 rounded bg-[#15803D]/10 text-[#15803D]">
                        MIN GREEN (Empty Lane)
                      </span>
                    )}
                    {lane.mode === 'EMERGENCY_PRIORITY' && (
                      <span className="px-1.5 py-0.5 rounded bg-[#1D4ED8]/10 text-[#1D4ED8]">
                        EMERGENCY VEHICLE PRIORITY
                      </span>
                    )}
                    {lane.mode === 'MANUAL_OVERRIDE' && (
                      <span className="px-1.5 py-0.5 rounded bg-[#D97706]/10 text-[#D97706]">
                        MANUAL OFFICER OVERRIDE
                      </span>
                    )}
                    {lane.mode === 'ADAPTIVE_AI' && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                        ADAPTIVE AI TIMING
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Manual Signal Override (TrafficOfficer.overrideSignal) */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <ShieldCheck className="w-4 h-4 text-slate-600" />
              <span>Manual Signal Override</span>
            </div>

            {!canOfficerOverride ? (
              <div className="p-3 rounded border border-[#D97706]/30 bg-[#D97706]/5 text-xs text-[#D97706] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  This junction belongs to <strong>{selectedCam?.zone_group}</strong>. Your assigned
                  zone is <strong>{currentUser?.assigned_zone}</strong>.
                </span>
              </div>
            ) : (
              <form onSubmit={handleOverrideSubmit} className="space-y-2.5 text-xs">
                {overrideError && (
                  <div className="p-2 rounded bg-[#DC2626]/10 text-[#DC2626] text-[11px]">
                    {overrideError}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Lane
                    </label>
                    <select
                      value={overrideLane}
                      onChange={(e) => setOverrideLane(e.target.value)}
                      className="w-full px-2 py-1.5 border border-[#E2E8F0] rounded bg-white"
                    >
                      <option value="Northbound Lane A">Northbound Lane A</option>
                      <option value="Southbound Lane B">Southbound Lane B</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Target State
                    </label>
                    <select
                      value={overrideState}
                      onChange={(e) => setOverrideState(e.target.value as SignalState)}
                      className="w-full px-2 py-1.5 border border-[#E2E8F0] rounded bg-white"
                    >
                      <option value="RED">RED</option>
                      <option value="YELLOW">YELLOW</option>
                      <option value="GREEN">GREEN</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Duration (sec)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={overrideDuration}
                      onChange={(e) => setOverrideDuration(Number(e.target.value))}
                      className="w-full px-2 py-1.5 border border-[#E2E8F0] rounded bg-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Override Reason (Logged to Audit_Log)
                  </label>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="e.g., VIP convoy / stalled bus clearance"
                    className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-[#111111] hover:bg-[#27272A] text-white font-semibold rounded cursor-pointer"
                >
                  Apply Manual Override
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <AddCustomCameraModal open={addCamOpen} onClose={() => setAddCamOpen(false)} />
    </div>
  );
};
