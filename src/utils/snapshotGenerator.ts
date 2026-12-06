import type { IncidentType } from '../types/uml';

/**
 * Generates a crisp SVG data URL representing an annotated CCTV frame snapshot
 * for an incident so every incident card, map drawer, and PDF/CSV export
 * displays a real visual snapshot offline without external image dependencies.
 */
export function generateIncidentSnapshotUrl(params: {
  type: IncidentType | 'Emergency Priority';
  junctionName: string;
  confidence: number;
  timestamp: string;
  nightMode?: boolean;
}): string {
  const { type, junctionName, confidence, timestamp, nightMode = false } = params;

  const boxColor =
    type === 'Accident'
      ? '#DC2626'
      : type === 'Emergency Priority'
        ? '#1D4ED8'
        : '#D97706';

  const bgTop = nightMode ? '#0B1120' : '#1E293B';
  const roadColor = nightMode ? '#111827' : '#334155';
  const labelText = `${type.toUpperCase()} ${(confidence * 100).toFixed(1)}%`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270">
  <rect width="480" height="270" fill="${bgTop}"/>
  <polygon points="80,270 190,65 290,65 400,270" fill="${roadColor}"/>
  <line x1="240" y1="65" x2="240" y2="270" stroke="#94A3B8" stroke-width="2" stroke-dasharray="12 10"/>
  <rect x="0" y="0" width="480" height="32" fill="rgba(15,23,42,0.9)"/>
  <text x="12" y="21" fill="#F8FAFC" font-family="monospace" font-size="11" font-weight="bold">CAM FEED • ${escapeXml(junctionName)}</text>
  <text x="468" y="21" text-anchor="end" fill="#94A3B8" font-family="monospace" font-size="10">${escapeXml(timestamp.slice(0, 19).replace('T', ' '))}</text>
  <rect x="165" y="118" width="150" height="88" fill="none" stroke="${boxColor}" stroke-width="2.5"/>
  <rect x="165" y="96" width="158" height="22" fill="${boxColor}"/>
  <text x="171" y="111" fill="#FFFFFF" font-family="monospace" font-size="11" font-weight="bold">${escapeXml(labelText)}</text>
  <circle cx="215" cy="162" r="14" fill="rgba(255,255,255,0.12)" stroke="${boxColor}" stroke-width="1.5"/>
  <circle cx="265" cy="162" r="14" fill="rgba(255,255,255,0.12)" stroke="${boxColor}" stroke-width="1.5"/>
  <rect x="10" y="242" width="190" height="20" rx="2" fill="rgba(15,23,42,0.85)"/>
  <text x="16" y="256" fill="#CBD5E1" font-family="monospace" font-size="10">YOLOv8 + DeepSORT • Active</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
