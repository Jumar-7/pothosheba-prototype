import React, { useEffect, useRef, useState } from 'react';
import { Camera, Plus, Shapes, Trash2 } from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';
import type { Point2D } from '../../types/uml';

export const AdminRoiPage: React.FC = () => {
  const {
    snapshot,
    addCamera,
    saveRestrictedZone,
    toggleRestrictedZone,
  } = usePothSheba();

  const [cameraId, setCameraId] = useState(
    snapshot.cameras[0]?.camera_id || 'cam_farmgate_01'
  );
  const [zoneName, setZoneName] = useState('');
  const [maxSeconds, setMaxSeconds] = useState(30);
  const [draftPoints, setDraftPoints] = useState<Point2D[]>([]);

  // New camera form
  const [newJunction, setNewJunction] = useState('');
  const [newZoneGroup, setNewZoneGroup] = useState('Farmgate & Shahbagh');
  const [newStreamUrl, setNewStreamUrl] = useState('');
  const [newLat, setNewLat] = useState('23.7600');
  const [newLng, setNewLng] = useState('90.3900');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const cameraZones = snapshot.restrictedZones.filter((z) => z.camera_id === cameraId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#475569';
    ctx.fillRect(150, 0, W - 300, H);
    ctx.strokeStyle = '#E2E8F0';
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Existing ROIs
    for (const zone of cameraZones) {
      if (zone.polygon_coordinates.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(zone.polygon_coordinates[0].x, zone.polygon_coordinates[0].y);
      for (let i = 1; i < zone.polygon_coordinates.length; i++) {
        ctx.lineTo(zone.polygon_coordinates[i].x, zone.polygon_coordinates[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = zone.is_active
        ? 'rgba(217, 119, 6, 0.25)'
        : 'rgba(148, 163, 184, 0.15)';
      ctx.fill();
      ctx.strokeStyle = zone.is_active ? '#D97706' : '#94A3B8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(
        `${zone.zone_name} (${zone.max_parking_seconds}s)`,
        zone.polygon_coordinates[0].x,
        Math.max(14, zone.polygon_coordinates[0].y - 6)
      );
    }

    // Draft polygon points
    if (draftPoints.length > 0) {
      ctx.beginPath();
      ctx.moveTo(draftPoints[0].x, draftPoints[0].y);
      for (let i = 1; i < draftPoints.length; i++) {
        ctx.lineTo(draftPoints[i].x, draftPoints[i].y);
      }
      if (draftPoints.length >= 3) ctx.closePath();
      ctx.fillStyle = 'rgba(29, 78, 216, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 2;
      ctx.stroke();

      for (const pt of draftPoints) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [cameraZones, draftPoints]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top) * scaleY);
    setDraftPoints((prev) => [...prev, { x, y }]);
  };

  const handleSaveRoi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftPoints.length < 3 || !zoneName.trim()) return;
    await saveRestrictedZone({
      camera_id: cameraId,
      zone_name: zoneName.trim(),
      polygon_coordinates: draftPoints,
      max_parking_seconds: maxSeconds,
      is_active: true,
    });
    setZoneName('');
    setDraftPoints([]);
  };

  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJunction.trim()) return;
    await addCamera({
      junction_name: newJunction.trim(),
      location: {
        lat: Number(newLat) || 23.76,
        lng: Number(newLng) || 90.39,
        label: newJunction.trim(),
      },
      zone_group: newZoneGroup.trim() || 'Custom Area',
      map_position: {
        x: Math.round(20 + Math.random() * 60),
        y: Math.round(20 + Math.random() * 60),
      },
      video_source_url:
        newStreamUrl.trim() ||
        `rtsp://cctv.local/${newJunction.trim().toLowerCase().replace(/\s+/g, '-')}`,
      camera_status: 'ONLINE',
    });
    setNewJunction('');
    setNewStreamUrl('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">
          Cameras &amp; Restricted Zones
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Register new junction cameras in any area and draw Restricted Zone polygons for illegal parking detection.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Interactive Canvas ROI Drawer */}
        <div className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Shapes className="w-4 h-4" />
              <span>Interactive ROI Polygon Editor</span>
            </div>
            <select
              value={cameraId}
              onChange={(e) => {
                setCameraId(e.target.value);
                setDraftPoints([]);
              }}
              className="px-3 py-1.5 text-xs border border-[#E2E8F0] rounded bg-white"
            >
              {snapshot.cameras.map((cam) => (
                <option key={cam.camera_id} value={cam.camera_id}>
                  {cam.junction_name}
                </option>
              ))}
            </select>
          </div>

          <p className="text-[11px] text-slate-500">
            Click on the camera frame below to place at least 3 polygon vertices, then enter a zone name and save.
          </p>

          <canvas
            ref={canvasRef}
            width={640}
            height={360}
            onClick={handleCanvasClick}
            className="w-full h-auto rounded border border-[#E2E8F0] cursor-crosshair"
          />

          <form onSubmit={handleSaveRoi} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 text-xs">
            <input
              type="text"
              required
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              placeholder="Zone name (e.g., Bus Bay North)"
              className="sm:col-span-2 px-3 py-2 border border-[#E2E8F0] rounded"
            />
            <input
              type="number"
              min={10}
              max={300}
              value={maxSeconds}
              onChange={(e) => setMaxSeconds(Number(e.target.value))}
              className="px-3 py-2 border border-[#E2E8F0] rounded"
              title="Max parking seconds"
            />
            <div className="flex gap-1.5">
              <button
                type="submit"
                disabled={draftPoints.length < 3}
                className="flex-1 py-2 bg-[#111111] hover:bg-[#27272A] disabled:opacity-40 text-white font-semibold rounded cursor-pointer"
              >
                Save ROI ({draftPoints.length} pts)
              </button>
              <button
                type="button"
                onClick={() => setDraftPoints([])}
                title="Clear draft points"
                className="px-2.5 py-2 border border-[#E2E8F0] rounded hover:bg-[#F8F9FA] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>

        {/* Configured ROIs & Register New Camera */}
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-2.5">
            <div className="text-sm font-bold text-[#0F172A]">
              Active ROIs for Selected Camera ({cameraZones.length})
            </div>
            {cameraZones.map((zone) => (
              <div
                key={zone.zone_id}
                className="p-2.5 rounded border border-[#E2E8F0] bg-[#F8F9FA] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">{zone.zone_name}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    Max {zone.max_parking_seconds}s • {zone.polygon_coordinates.length} vertices
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleRestrictedZone(zone.zone_id)}
                  className={`px-2.5 py-1 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                    zone.is_active
                      ? 'bg-[#15803D]/10 text-[#15803D]'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {zone.is_active ? 'ACTIVE' : 'INACTIVE'}
                </button>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] mb-3">
              <Camera className="w-4 h-4" />
              <span>Register New Junction Camera</span>
            </div>
            <form onSubmit={handleAddCamera} className="space-y-2.5 text-xs">
              <input
                type="text"
                required
                value={newJunction}
                onChange={(e) => setNewJunction(e.target.value)}
                placeholder="Junction Name (e.g., Mohakhali Flyover)"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
              <input
                type="text"
                required
                value={newZoneGroup}
                onChange={(e) => setNewZoneGroup(e.target.value)}
                placeholder="Area / Zone Name (e.g., Gulshan & Banani)"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
              <input
                type="text"
                required
                value={newStreamUrl}
                onChange={(e) => setNewStreamUrl(e.target.value)}
                placeholder="Camera Stream Link (e.g., rtsp://192.168.1.50:554/stream1)"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded font-mono text-[11px]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newLat}
                  onChange={(e) => setNewLat(e.target.value)}
                  placeholder="Latitude"
                  className="px-3 py-2 border border-[#E2E8F0] rounded"
                />
                <input
                  type="text"
                  value={newLng}
                  onChange={(e) => setNewLng(e.target.value)}
                  placeholder="Longitude"
                  className="px-3 py-2 border border-[#E2E8F0] rounded"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-[#111111] hover:bg-[#27272A] text-white font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Junction Node</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
