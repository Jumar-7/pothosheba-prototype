import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DbDetectionIncident, DbTrafficSignalLog } from '../types/database';

/**
 * FR-020: Real client-side CSV download for filtered incidents & signal logs.
 */
export function exportIncidentsToCSV(
  incidents: DbDetectionIncident[],
  filename = `pothsheba-incidents-${new Date().toISOString().slice(0, 10)}.csv`
): void {
  const headers = [
    'Incident ID',
    'Type',
    'Location',
    'Camera ID',
    'Confidence (%)',
    'Status',
    'Detected At',
    'Notes',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = incidents.map((inc) =>
    [
      inc.incident_id,
      inc.incident_type,
      inc.location_label,
      inc.camera_id,
      (inc.confidence_score * 100).toFixed(1),
      inc.incident_status,
      inc.detected_at,
      inc.notes ?? '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * FR-020: Real client-side PDF report generation using jsPDF + jspdf-autotable.
 */
export function exportIncidentsToPDF(
  incidents: DbDetectionIncident[],
  signalLogs: DbTrafficSignalLog[],
  generatedBy: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(15, 23, 42); // #0F172A Deep Navy
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('PothSheba — Smart Traffic & Road Incident Report', 32, 30);
  doc.setFontSize(10);
  doc.text(
    `Generated: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC  |  Operator: ${generatedBy}`,
    32,
    48
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text(`Incident & Violation Summary (${incidents.length} records)`, 32, 92);

  autoTable(doc, {
    startY: 104,
    head: [['ID', 'Type', 'Location', 'Confidence', 'Status', 'Detected At', 'Notes']],
    body: incidents.map((inc) => [
      inc.incident_id,
      inc.incident_type,
      inc.location_label,
      `${(inc.confidence_score * 100).toFixed(1)}%`,
      inc.incident_status,
      inc.detected_at.slice(0, 19).replace('T', ' '),
      inc.notes || '-',
    ]),
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 249, 250] },
    margin: { left: 32, right: 32 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 260;

  if (signalLogs.length > 0 && finalY < 440) {
    doc.setFontSize(12);
    doc.text(`Recent Adaptive Signal Phase Logs (${Math.min(signalLogs.length, 10)} shown)`, 32, finalY + 28);

    autoTable(doc, {
      startY: finalY + 40,
      head: [['Log ID', 'Camera', 'Lane', 'Signal', 'Green (s)', 'Density', 'Vehicles', 'Mode']],
      body: signalLogs.slice(0, 10).map((s) => [
        s.signal_log_id,
        s.camera_id,
        s.lane,
        s.signal_state,
        String(s.green_duration_seconds),
        s.traffic_density,
        String(s.vehicle_count),
        s.mode,
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [17, 17, 17], textColor: [255, 255, 255] },
      margin: { left: 32, right: 32 },
    });
  }

  doc.save(`pothsheba-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
