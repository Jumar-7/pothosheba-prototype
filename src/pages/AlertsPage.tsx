import React from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ExternalLink,
  Radio,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { usePothSheba } from '../context/PothShebaContext';
import type { IncidentLifecycleState } from '../types/uml';

const LIFECYCLE_STEPS: IncidentLifecycleState[] = [
  'System Monitoring',
  'Incident Detection',
  'AI Validation',
  'Alert Generated',
  'Alert Sent',
  'Acknowledged',
  'Incident Resolved',
  'Log & Update Database',
  'Incident Closed',
];

export const AlertsPage: React.FC = () => {
  const {
    snapshot,
    acknowledgeAlert,
    resolveIncident,
    closeIncident,
  } = usePothSheba();

  const getStepIndex = (status: IncidentLifecycleState) => {
    const idx = LIFECYCLE_STEPS.indexOf(status);
    return idx === -1 ? 4 : idx;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            Alerts &amp; Incident Response
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Track outbound authority routing (Emergency Services / Road Maintenance) and execute officer resolution workflows.
          </p>
        </div>
      </div>

      {/* External Authority Routing Monitor (FR-012) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] mb-1">
            <span>Emergency Services (SOS)</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#DC2626]" />
          </div>
          <div className="text-2xl font-bold text-[#DC2626]">
            {
              snapshot.alerts.filter(
                (a) => a.recipient_authority === 'Emergency Services'
              ).length
            }
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Receives Accidents &amp; Emergency Priority dispatches
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] mb-1">
            <span>Road Maintenance</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#D97706]" />
          </div>
          <div className="text-2xl font-bold text-[#D97706]">
            {
              snapshot.alerts.filter(
                (a) => a.recipient_authority === 'Road Maintenance'
              ).length
            }
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Receives Pothole &amp; surface hazard reports
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] mb-1">
            <span>Traffic Officer Queue</span>
            <Bell className="w-3.5 h-3.5 text-[#15803D]" />
          </div>
          <div className="text-2xl font-bold text-[#0F172A]">
            {
              snapshot.alerts.filter(
                (a) => a.resolution_status !== 'Incident Closed'
              ).length
            }{' '}
            Active
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {snapshot.alerts.filter((a) => a.delivery_status === 'RETRYING').length} retrying delivery
          </div>
        </div>
      </div>

      {/* Live Alerts & Lifecycle Tracker */}
      <div className="space-y-4">
        {snapshot.alerts.map((alert) => {
          const inc = snapshot.incidents.find((i) => i.incident_id === alert.incident_id);
          const currentStepIdx = getStepIndex(alert.resolution_status);

          return (
            <div
              key={alert.alert_id}
              className={`bg-white border rounded-lg p-5 space-y-4 ${
                alert.delivery_status === 'RETRYING'
                  ? 'border-[#D97706] ring-1 ring-[#D97706]/30'
                  : alert.priority_level === 'CRITICAL' &&
                      alert.resolution_status !== 'Incident Closed'
                    ? 'border-[#DC2626]/50'
                    : 'border-[#E2E8F0]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  {inc?.snapshot_url && (
                    <img
                      src={inc.snapshot_url}
                      alt={alert.alert_type}
                      className="w-24 h-16 object-cover rounded border border-[#E2E8F0] bg-slate-900 shrink-0"
                    />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded text-white ${
                          alert.priority_level === 'CRITICAL'
                            ? 'bg-[#DC2626]'
                            : alert.priority_level === 'HIGH'
                              ? 'bg-[#D97706]'
                              : 'bg-[#0F172A]'
                        }`}
                      >
                        {alert.priority_level}
                      </span>
                      <span className="text-sm font-bold text-[#0F172A]">
                        {alert.alert_type}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {alert.alert_id} • {inc?.location_label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">{alert.message}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] font-mono text-slate-500">
                      <span>Routed To: {alert.recipient_authority}</span>
                      <span>•</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          alert.delivery_status === 'DELIVERED'
                            ? 'text-[#15803D]'
                            : alert.delivery_status === 'RETRYING'
                              ? 'text-[#D97706]'
                              : 'text-[#DC2626]'
                        }`}
                      >
                        {alert.delivery_status === 'RETRYING' ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Radio className="w-3 h-3" />
                        )}
                        Delivery: {alert.delivery_status}
                        {alert.retry_count > 0 && ` (Retries: ${alert.retry_count})`}
                      </span>
                      <span>•</span>
                      <span>{alert.created_at.slice(0, 19).replace('T', ' ')}</span>
                    </div>
                  </div>
                </div>

                {/* Officer Action Flow (FR-017) */}
                <div className="flex items-center gap-2">
                  {alert.resolution_status === 'Alert Sent' && (
                    <button
                      type="button"
                      onClick={() => acknowledgeAlert(alert.alert_id)}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer"
                    >
                      Acknowledge Alert
                    </button>
                  )}
                  {alert.resolution_status === 'Acknowledged' && (
                    <button
                      type="button"
                      onClick={() => resolveIncident(alert.incident_id)}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#15803D] hover:bg-[#166534] text-white rounded-md cursor-pointer"
                    >
                      Mark Incident Resolved
                    </button>
                  )}
                  {alert.resolution_status === 'Incident Resolved' && (
                    <button
                      type="button"
                      onClick={() => closeIncident(alert.incident_id)}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer"
                    >
                      Close &amp; Log Incident
                    </button>
                  )}
                  {alert.resolution_status === 'Incident Closed' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] bg-[#15803D]/10 px-3 py-1.5 rounded-md">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Closed &amp; Logged
                    </span>
                  )}
                </div>
              </div>

              {/* 10-State Incident Lifecycle Visual Tracker (State Diagram Fig. 10) */}
              <div className="pt-3 border-t border-[#E2E8F0]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <ShieldAlert className="w-3 h-3" />
                  <span>Incident Progress (Current: {alert.resolution_status})</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
                  {LIFECYCLE_STEPS.map((step, idx) => {
                    const completed = idx <= currentStepIdx;
                    const isCurrent = idx === currentStepIdx;
                    return (
                      <div
                        key={step}
                        className={`px-2 py-1.5 rounded border text-[10px] font-medium text-center leading-tight ${
                          isCurrent
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : completed
                              ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/30'
                              : 'bg-[#F8F9FA] text-slate-400 border-[#E2E8F0]'
                        }`}
                      >
                        {step}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}

        {snapshot.alerts.length === 0 && (
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-slate-400" />
            <span>No alerts in queue. Use the Event Simulator panel to test an incident.</span>
          </div>
        )}
      </div>
    </div>
  );
};
