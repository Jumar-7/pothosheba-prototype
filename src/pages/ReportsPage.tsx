import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, FilterX, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePothSheba } from '../context/PothShebaContext';
import { exportIncidentsToCSV, exportIncidentsToPDF } from '../utils/reportExport';

export const ReportsPage: React.FC = () => {
  const { snapshot, currentUser } = usePothSheba();

  const [eventType, setEventType] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [searchText, setSearchText] = useState<string>('');

  const filteredIncidents = useMemo(() => {
    return snapshot.incidents.filter((inc) => {
      if (eventType !== 'ALL' && inc.incident_type !== eventType) return false;
      if (locationFilter !== 'ALL' && inc.camera_id !== locationFilter) return false;
      if (statusFilter !== 'ALL' && inc.incident_status !== statusFilter) return false;
      const day = inc.detected_at.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (
        searchText.trim() &&
        !`${inc.incident_id} ${inc.location_label} ${inc.notes || ''}`
          .toLowerCase()
          .includes(searchText.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [snapshot.incidents, eventType, locationFilter, statusFilter, dateFrom, dateTo, searchText]);

  const incidentChartData = useMemo(() => {
    const counts = { Accident: 0, Pothole: 0, 'Illegal Parking': 0 };
    for (const inc of filteredIncidents) {
      counts[inc.incident_type] += 1;
    }
    return [
      { type: 'Accident', count: counts.Accident },
      { type: 'Pothole', count: counts.Pothole },
      { type: 'Illegal Parking', count: counts['Illegal Parking'] },
    ];
  }, [filteredIncidents]);

  const signalChartData = useMemo(() => {
    return snapshot.signalLogs.slice(0, 8).map((s) => ({
      lane: `${s.camera_id.replace('cam_', '')}`,
      greenSeconds: s.green_duration_seconds,
      vehicles: s.vehicle_count,
    }));
  }, [snapshot.signalLogs]);

  const resetFilters = () => {
    setEventType('ALL');
    setLocationFilter('ALL');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSearchText('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            Incident History &amp; Analytics Reports
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Search, filter, visualize, and export verified CSV/PDF incident and signal phase reports.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportIncidentsToCSV(filteredIncidents)}
            disabled={filteredIncidents.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#E2E8F0] bg-white hover:bg-[#F8F9FA] disabled:opacity-50 text-[#0F172A] rounded-md cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportIncidentsToPDF(
                filteredIncidents,
                snapshot.signalLogs,
                currentUser?.full_name || 'Operator'
              )
            }
            disabled={filteredIncidents.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] disabled:opacity-50 text-white rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Search</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ID, junction, notes..."
              className="w-full pl-8 pr-3 py-1.5 border border-[#E2E8F0] rounded"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Event Type
          </label>
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded bg-white"
          >
            <option value="ALL">All Types</option>
            <option value="Accident">Accident</option>
            <option value="Pothole">Pothole</option>
            <option value="Illegal Parking">Illegal Parking</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Junction
          </label>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded bg-white"
          >
            <option value="ALL">All Junctions</option>
            {snapshot.cameras.map((cam) => (
              <option key={cam.camera_id} value={cam.camera_id}>
                {cam.junction_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="Alert Sent">Alert Sent</option>
            <option value="Acknowledged">Acknowledged</option>
            <option value="Incident Resolved">Incident Resolved</option>
            <option value="Incident Closed">Incident Closed</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-1.5 py-1.5 border border-[#E2E8F0] rounded text-[11px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-1.5 py-1.5 border border-[#E2E8F0] rounded text-[11px]"
            />
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <h2 className="text-sm font-bold text-[#0F172A] mb-3">Incidents by Type</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incidentChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0F172A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <h2 className="text-sm font-bold text-[#0F172A] mb-3">
            Signal Green Duration (s) vs Vehicle Count
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={signalChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="lane" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="greenSeconds" name="Green (s)" fill="#15803D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="vehicles" name="Vehicles" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Results Table or UC-03 Alt Flow 2a Empty State */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {filteredIncidents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <FilterX className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-semibold text-[#0F172A]">
              No incident records match your current filters
            </div>
            <p className="text-xs text-slate-500">
              Adjust your date range, type, or search query to view matching records.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-slate-600 uppercase text-[11px]">
                  <th className="py-3 px-4 font-semibold">Snapshot</th>
                  <th className="py-3 px-4 font-semibold">ID</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Location</th>
                  <th className="py-3 px-4 font-semibold">Confidence</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Detected At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredIncidents.map((inc) => (
                  <tr key={inc.incident_id} className="hover:bg-[#F8F9FA]">
                    <td className="py-2.5 px-4">
                      <img
                        src={inc.snapshot_url}
                        alt={inc.incident_type}
                        className="w-16 h-10 object-cover rounded border border-[#E2E8F0] bg-slate-900"
                      />
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{inc.incident_id}</td>
                    <td className="py-2.5 px-4 font-semibold text-[#0F172A]">
                      {inc.incident_type}
                    </td>
                    <td className="py-2.5 px-4">{inc.location_label}</td>
                    <td className="py-2.5 px-4 font-mono">
                      {(inc.confidence_score * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                          inc.incident_status === 'Incident Closed'
                            ? 'bg-[#15803D]/10 text-[#15803D]'
                            : inc.incident_status === 'Alert Sent'
                              ? 'bg-[#DC2626]/10 text-[#DC2626]'
                              : 'bg-[#D97706]/10 text-[#D97706]'
                        }`}
                      >
                        {inc.incident_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500">
                      {inc.detected_at.slice(0, 19).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Signal Logs */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] mb-3">
          <FileText className="w-4 h-4 text-slate-500" />
          <span>Recent Traffic_Signal_Log Telemetry ({snapshot.signalLogs.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-slate-600 text-[11px] uppercase">
                <th className="py-2 px-3">Camera</th>
                <th className="py-2 px-3">Lane</th>
                <th className="py-2 px-3">Signal</th>
                <th className="py-2 px-3">Green (s)</th>
                <th className="py-2 px-3">Density</th>
                <th className="py-2 px-3">Vehicles</th>
                <th className="py-2 px-3">Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {snapshot.signalLogs.slice(0, 8).map((log) => (
                <tr key={log.signal_log_id}>
                  <td className="py-2 px-3 font-mono text-[11px]">{log.camera_id}</td>
                  <td className="py-2 px-3">{log.lane}</td>
                  <td className="py-2 px-3 font-mono font-bold">{log.signal_state}</td>
                  <td className="py-2 px-3 font-mono">{log.green_duration_seconds}s</td>
                  <td className="py-2 px-3 font-mono">{log.traffic_density}</td>
                  <td className="py-2 px-3 font-mono">{log.vehicle_count}</td>
                  <td className="py-2 px-3 font-mono text-[11px]">{log.mode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
