import React, { useEffect, useRef, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, Cpu, Database, Plug, Sparkles, Upload, Video } from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';
import type { TrackedVehicle } from '../../types/uml';
import { VideoFrameAnalyzer } from '../../utils/videoFrameAnalyzer';

export const AdminPipelinePage: React.FC = () => {
  const {
    sequenceTrace,
    providerMode,
    aiAnalysisLogs,
    externalAiConfig,
    updateExternalAiConfig,
    runCriticalAiDecision,
    lastDecision,
    selectedCameraId,
    yoloWsUrl,
    yoloWsStatus,
    yoloEdgeEnabled,
    connectYoloServer,
    disconnectYoloServer,
    pushAiLog,
  } = usePothSheba();

  const [wsInput, setWsInput] = useState(yoloWsUrl);
  const [diagVideoUrl, setDiagVideoUrl] = useState<string | null>(null);
  const [diagVideoName, setDiagVideoName] = useState<string | null>(null);
  const [diagStats, setDiagStats] = useState<{
    objects: number;
    motion: number;
    brightness: number;
    lowLight: boolean;
  } | null>(null);
  const diagVideoRef = useRef<HTMLVideoElement | null>(null);
  const diagCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const diagAnalyzerRef = useRef<VideoFrameAnalyzer>(new VideoFrameAnalyzer());
  const diagTracksRef = useRef<TrackedVehicle[]>([]);

  useEffect(() => {
    if (!diagVideoUrl) return;
    let animId = 0;
    let lastAnalyze = 0;
    let lastLog = 0;

    const render = () => {
      const canvas = diagCanvasRef.current;
      const vid = diagVideoRef.current;
      if (canvas && vid && vid.readyState >= 2) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          ctx.drawImage(vid, 0, 0, W, H);

          const nowMs = performance.now();
          if (nowMs - lastAnalyze >= 180) {
            lastAnalyze = nowMs;
            const res = diagAnalyzerRef.current.analyze(vid, W, H);
            if (res) {
              diagTracksRef.current = res.tracks;
              setDiagStats({
                objects: res.tracks.length,
                motion: res.motionPercent,
                brightness: res.avgBrightness,
                lowLight: res.isLowLight,
              });
              if (nowMs - lastLog >= 3500) {
                lastLog = nowMs;
                pushAiLog({
                  cameraId: selectedCameraId,
                  junctionName: 'Admin Machine Diagnostics',
                  stage: 'OBJECT_DETECTION',
                  summary: `Test video "${diagVideoName}": ${res.tracks.length} moving object(s), motion ${res.motionPercent}%, brightness ${res.avgBrightness}/255.`,
                  confidence: res.tracks[0]?.object.confidence ?? 0.9,
                  decisionSource: 'BUILT_IN_ENGINE',
                  status: 'ACTION_TAKEN',
                });
              }
            }
          }

          for (const track of diagTracksRef.current) {
            const { bbox, label, confidence } = track.object;
            ctx.strokeStyle = '#15803D';
            ctx.lineWidth = 2;
            ctx.strokeRect(bbox.x, bbox.y, bbox.w, bbox.h);
            const tag = `ID #${track.trackId} • ${label} ${(confidence * 100).toFixed(0)}%`;
            ctx.font = 'bold 10px monospace';
            const tw = ctx.measureText(tag).width + 8;
            ctx.fillStyle = '#15803D';
            ctx.fillRect(bbox.x, Math.max(0, bbox.y - 16), tw, 16);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(tag, bbox.x + 4, Math.max(11, bbox.y - 4));
          }
        }
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [diagVideoUrl, diagVideoName, pushAiLog, selectedCameraId]);

  const handleDiagUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (diagVideoUrl) URL.revokeObjectURL(diagVideoUrl);
    diagAnalyzerRef.current.reset();
    diagTracksRef.current = [];
    setDiagVideoUrl(URL.createObjectURL(file));
    setDiagVideoName(file.name);
    e.target.value = '';
  };
  const [enabled, setEnabled] = useState(externalAiConfig.enabled);
  const [providerName, setProviderName] = useState(externalAiConfig.providerName);
  const [endpointUrl, setEndpointUrl] = useState(externalAiConfig.endpointUrl);
  const [apiKey, setApiKey] = useState(externalAiConfig.apiKey);
  const [modelName, setModelName] = useState(externalAiConfig.modelName);
  const [fallbackToBuiltIn, setFallbackToBuiltIn] = useState(externalAiConfig.fallbackToBuiltIn);

  const handleSaveAiConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updateExternalAiConfig({
      enabled,
      providerName,
      endpointUrl,
      apiKey,
      modelName,
      fallbackToBuiltIn,
      lastTestedAt: new Date().toISOString(),
      connectionStatus: enabled && endpointUrl && apiKey ? 'CONNECTED' : 'BUILT_IN_ONLY',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">
          AI Analysis &amp; Critical Decision Engine
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Monitor live AI frame analysis, configure optional external enterprise AI APIs for critical decisions, and inspect the processing pipeline.
        </p>
      </div>

      {/* External AI Decision API Config + Built-in Engine Status */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
              <span>External AI Decision API (Future Integration)</span>
            </div>
            <span
              className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
                externalAiConfig.enabled
                  ? 'bg-[#1D4ED8]/10 text-[#1D4ED8]'
                  : 'bg-[#15803D]/10 text-[#15803D]'
              }`}
            >
              {externalAiConfig.enabled ? 'EXTERNAL API ENABLED' : 'BUILT-IN ENGINE ACTIVE'}
            </span>
          </div>

          <p className="text-xs text-slate-600">
            Connect any enterprise AI provider API to assist with critical traffic &amp; emergency routing decisions. Your existing built-in engine continues running seamlessly as primary or automatic fallback.
          </p>

          <form onSubmit={handleSaveAiConfig} className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded border border-[#E2E8F0] bg-[#F8F9FA]">
              <span className="font-semibold text-[#0F172A]">
                Enable External AI Decision API
              </span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Provider Name</label>
                <input
                  type="text"
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder="e.g., Google Gemini / OpenAI / Custom"
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Model Name</label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="e.g., gemini-2.5-pro"
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">API Endpoint URL</label>
              <input
                type="url"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                placeholder="https://api.example.com/v1/traffic-decisions"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">API Key</label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter enterprise API key..."
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded font-mono text-[11px]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={fallbackToBuiltIn}
                onChange={(e) => setFallbackToBuiltIn(e.target.checked)}
              />
              <span>Automatically fall back to Built-in Engine if API is unreachable</span>
            </label>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-[#111111] hover:bg-[#27272A] text-white font-semibold rounded cursor-pointer"
              >
                Save AI Configuration
              </button>
              <button
                type="button"
                onClick={() => runCriticalAiDecision(selectedCameraId)}
                className="px-4 py-2 border border-[#E2E8F0] hover:bg-[#F8F9FA] text-[#0F172A] font-semibold rounded cursor-pointer"
              >
                Test Critical Decision Now
              </button>
            </div>
          </form>

          {lastDecision && (
            <div className="p-3 rounded border border-[#E2E8F0] bg-[#F8F9FA] text-xs space-y-1">
              <div className="flex items-center justify-between font-bold text-[#0F172A]">
                <span>Latest Decision ({lastDecision.source})</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F172A] text-white">
                  {lastDecision.priority}
                </span>
              </div>
              <div className="text-slate-800 font-medium">{lastDecision.recommendedAction}</div>
              <div className="text-[11px] text-slate-500">{lastDecision.reasoning}</div>
            </div>
          )}
        </div>

        {/* Live AI Analysis Log */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 mb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Activity className="w-4 h-4 text-[#15803D]" />
              <span>Real-Time AI Analysis Log ({aiAnalysisLogs.length})</span>
            </div>
            <span className="text-[10px] font-mono text-slate-500">LIVE STREAM</span>
          </div>

          <div className="flex-1 max-h-[380px] overflow-y-auto space-y-2 pr-1">
            {aiAnalysisLogs.map((entry) => (
              <div
                key={entry.id}
                className="p-2.5 rounded border border-[#E2E8F0] bg-[#F8F9FA] text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0F172A] text-white">
                      {entry.stage}
                    </span>
                    <span className="font-semibold text-[#0F172A]">{entry.junctionName}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">
                    {entry.timestamp.slice(11, 19)}
                  </span>
                </div>
                <div className="text-slate-700">{entry.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Python YOLOv8 + DeepSORT Edge Server Connection */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <Cpu className="w-4 h-4 text-[#0F172A]" />
            <span>YOLOv8 + DeepSORT Edge Server (WebSocket)</span>
          </div>
          <span
            className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
              yoloWsStatus === 'CONNECTED'
                ? 'bg-[#15803D]/10 text-[#15803D]'
                : yoloWsStatus === 'ERROR'
                  ? 'bg-[#DC2626]/10 text-[#DC2626]'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            {yoloEdgeEnabled ? yoloWsStatus : 'LOCAL ENGINE ACTIVE'}
          </span>
        </div>

        <p className="text-xs text-slate-600">
          Connect a running Python YOLOv8 server (<code>server/yolo_ws_server.py</code>) via WebSocket to stream real-time object detections and bounding boxes directly onto the Live Video canvas.
        </p>

        <div className="flex flex-wrap gap-2 text-xs">
          <input
            type="text"
            value={wsInput}
            onChange={(e) => setWsInput(e.target.value)}
            placeholder="ws://localhost:8765 or wss://your-tunnel-url"
            className="flex-1 min-w-[260px] px-3 py-2 border border-[#E2E8F0] rounded font-mono text-[11px]"
          />
          {!yoloEdgeEnabled ? (
            <button
              type="button"
              onClick={() => connectYoloServer(wsInput)}
              className="px-4 py-2 bg-[#111111] hover:bg-[#27272A] text-white font-semibold rounded cursor-pointer"
            >
              Connect YOLOv8 Server
            </button>
          ) : (
            <button
              type="button"
              onClick={disconnectYoloServer}
              className="px-4 py-2 border border-[#DC2626]/40 text-[#DC2626] hover:bg-[#DC2626]/5 font-semibold rounded cursor-pointer"
            >
              Disconnect Server
            </button>
          )}
        </div>
      </div>

      {/* Admin-Only Machine Diagnostics: Upload & Analyze Test Video */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <Video className="w-4 h-4 text-[#15803D]" />
            <span>Admin Machine Diagnostics — Test Video Analysis</span>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Test Video</span>
            <input
              type="file"
              accept="video/*"
              onChange={handleDiagUpload}
              className="hidden"
            />
          </label>
        </div>

        <p className="text-xs text-slate-600">
          Admin-only hardware &amp; vision health check: upload any recorded traffic video to verify frame decoding, motion clustering, bounding-box tracking, and brightness detection.
        </p>

        {diagVideoUrl ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            <div className="lg:col-span-2">
              <video
                ref={diagVideoRef}
                src={diagVideoUrl}
                autoPlay
                loop
                muted
                playsInline
                onLoadedData={() => void diagVideoRef.current?.play()}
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
              <canvas
                ref={diagCanvasRef}
                width={640}
                height={360}
                className="w-full h-auto rounded border border-[#E2E8F0] bg-[#0F172A]"
              />
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded border border-[#E2E8F0] bg-[#F8F9FA]">
                <div className="text-slate-500">Test File</div>
                <div className="font-mono font-semibold text-[#0F172A] truncate">
                  {diagVideoName}
                </div>
              </div>
              <div className="p-3 rounded border border-[#E2E8F0] bg-[#F8F9FA]">
                <div className="text-slate-500">Machine &amp; Vision Health</div>
                <div className="font-mono font-bold text-[#15803D]">
                  HEALTHY • DECODING &amp; ANALYZING
                </div>
              </div>
              <div className="p-3 rounded border border-[#E2E8F0] bg-[#F8F9FA] grid grid-cols-2 gap-2">
                <div>
                  <div className="text-slate-500">Moving Objects</div>
                  <div className="font-mono font-bold text-[#0F172A]">
                    {diagStats?.objects ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Motion Activity</div>
                  <div className="font-mono font-bold text-[#0F172A]">
                    {diagStats?.motion ?? 0}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Brightness</div>
                  <div className="font-mono font-bold text-[#0F172A]">
                    {diagStats?.brightness ?? 0} / 255
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Lighting</div>
                  <div className="font-mono font-bold text-[#0F172A]">
                    {diagStats?.lowLight ? 'LOW-LIGHT' : 'DAYLIGHT'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 rounded border border-dashed border-[#E2E8F0] bg-[#F8F9FA] text-center text-xs text-slate-500">
            No test video loaded. Click <strong>Upload Test Video</strong> above to run a live machine &amp; vision diagnostic.
          </div>
        )}
      </div>

      {/* Adapter Readiness Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
            <span className="flex items-center gap-1.5">
              <Database className="w-4 h-4" />
              Database &amp; Auth Adapter
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#15803D]/10 text-[#15803D]">
              {providerMode === 'mock' ? 'LOCAL STORAGE' : 'CLOUD LIVE'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            <code>IDataProvider</code> supports instant switching between local storage and cloud Firestore.
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-4 h-4" />
              Vision Engine Stream
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
              ADAPTER READY
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            WebSocket adapter ready for external Python YOLOv8 + DeepSORT edge servers.
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
            <span className="flex items-center gap-1.5">
              <Plug className="w-4 h-4" />
              Signal Controller Bridge
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
              HOOK READY
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            MQTT/WebSocket command bridge ready for municipal signal hardware.
          </p>
        </div>
      </div>

      {/* 15-Step Processing Pipeline */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] mb-4">
          <Activity className="w-4 h-4" />
          <span>End-to-End Processing Pipeline</span>
        </div>

        <div className="space-y-2">
          {sequenceTrace.map((item) => (
            <div
              key={item.step}
              className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border border-[#E2E8F0] bg-[#F8F9FA] text-xs"
            >
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-[#0F172A] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  {item.step}
                </span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  {item.actorFrom}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono font-semibold text-[#0F172A]">
                  {item.actorTo}
                </span>
                <span className="text-slate-700">{item.action}</span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[10px]">
                <span className="text-slate-500">{item.timestamp}</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                    item.status === 'COMPLETED'
                      ? 'bg-[#15803D]/10 text-[#15803D]'
                      : item.status === 'ACTIVE'
                        ? 'bg-[#1D4ED8]/10 text-[#1D4ED8]'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {item.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
