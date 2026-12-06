import React, { useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';

export const AdminAuditLogsPage: React.FC = () => {
  const { snapshot } = usePothSheba();
  const [query, setQuery] = useState('');

  const filtered = snapshot.auditLogs.filter((log) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q) ||
      log.target_entity.toLowerCase().includes(q) ||
      log.user_id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            System Audit Logs
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Chronological record of logins, failed logins, overrides, acknowledgements, zone edits, and system events.
          </p>
        </div>

        <div className="relative w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter audit logs..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E2E8F0] rounded bg-white"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center gap-2 text-xs font-bold text-[#0F172A]">
          <FileText className="w-4 h-4" />
          <span>Audit_Log Entries ({filtered.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-slate-600 text-[11px] uppercase">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Target Entity</th>
                <th className="py-2.5 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((log) => (
                <tr key={log.log_id} className="hover:bg-[#F8F9FA]">
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {log.timestamp.slice(0, 19).replace('T', ' ')}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px]">
                    {log.user_id} ({log.user_role})
                  </td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#0F172A]">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600">
                    {log.target_entity}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
