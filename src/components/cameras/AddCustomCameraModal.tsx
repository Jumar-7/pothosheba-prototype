import React, { useState } from 'react';
import { Camera, MapPin, Plus, X } from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';

interface AddCustomCameraModalProps {
  open: boolean;
  onClose: () => void;
}

export const AddCustomCameraModal: React.FC<AddCustomCameraModalProps> = ({
  open,
  onClose,
}) => {
  const { snapshot, addCamera, setSelectedCameraId } = usePothSheba();

  const existingZones = Array.from(new Set(snapshot.cameras.map((c) => c.zone_group)));

  const [junctionName, setJunctionName] = useState('');
  const [zoneMode, setZoneMode] = useState<'existing' | 'custom'>('custom');
  const [selectedZone, setSelectedZone] = useState(existingZones[0] || 'Farmgate & Shahbagh');
  const [customZoneName, setCustomZoneName] = useState('');
  const [streamUrl, setStreamUrl] = useState('rtsp://192.168.1.50:554/cam-stream');
  const [lat, setLat] = useState('23.7805');
  const [lng, setLng] = useState('90.4074');
  const [mapX, setMapX] = useState(55);
  const [mapY, setMapY] = useState(35);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalZone =
      zoneMode === 'custom' ? customZoneName.trim() || 'Custom Area' : selectedZone;
    if (!junctionName.trim()) return;

    await addCamera({
      junction_name: junctionName.trim(),
      location: {
        lat: Number(lat) || 23.7805,
        lng: Number(lng) || 90.4074,
        label: junctionName.trim(),
      },
      zone_group: finalZone,
      map_position: { x: mapX, y: mapY },
      video_source_url:
        streamUrl.trim() ||
        `rtsp://camera.local/${junctionName.trim().toLowerCase().replace(/\s+/g, '-')}`,
      camera_status: 'ONLINE',
    });

    setJunctionName('');
    setCustomZoneName('');
    onClose();
  };

  // Pick the newest camera if needed
  void setSelectedCameraId;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E8F0] rounded-lg max-w-lg w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2 font-bold text-[#0F172A]">
            <Camera className="w-4 h-4" />
            <span>Add Custom Junction Camera</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-[#0F172A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">
              Junction / Intersection Name
            </label>
            <input
              type="text"
              required
              value={junctionName}
              onChange={(e) => setJunctionName(e.target.value)}
              placeholder="e.g., Gulshan 2 Circle or Uttara Sector 11"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-md"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">
              Area / Zone Assignment
            </label>
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={() => setZoneMode('custom')}
                className={`flex-1 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                  zoneMode === 'custom'
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-[#E2E8F0]'
                }`}
              >
                New Area / Zone
              </button>
              <button
                type="button"
                onClick={() => setZoneMode('existing')}
                className={`flex-1 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                  zoneMode === 'existing'
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-[#E2E8F0]'
                }`}
              >
                Existing Zone
              </button>
            </div>

            {zoneMode === 'custom' ? (
              <input
                type="text"
                required
                value={customZoneName}
                onChange={(e) => setCustomZoneName(e.target.value)}
                placeholder="Enter new area name (e.g., Gulshan & Banani)"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-md"
              />
            ) : (
              <select
                value={selectedZone}
                onChange={(e) => setSelectedZone(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-md bg-white"
              >
                {existingZones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">
              Camera Stream URL (RTSP / HTTP / IP Camera)
            </label>
            <input
              type="text"
              value={streamUrl}
              onChange={(e) => setStreamUrl(e.target.value)}
              placeholder="rtsp://192.168.1.50:554/stream1"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-md font-mono text-[11px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Latitude</label>
              <input
                type="text"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-md"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Longitude</label>
              <input
                type="text"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>Map Placement (X: {mapX}%, Y: {mapY}%)</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="range"
                min={10}
                max={90}
                value={mapX}
                onChange={(e) => setMapX(Number(e.target.value))}
              />
              <input
                type="range"
                min={12}
                max={88}
                value={mapY}
                onChange={(e) => setMapY(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[#E2E8F0] rounded-md font-medium hover:bg-[#F8F9FA] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] hover:bg-[#27272A] text-white font-semibold rounded-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Camera to Map</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
