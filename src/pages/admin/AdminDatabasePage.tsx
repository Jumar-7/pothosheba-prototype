import React, { useMemo, useState } from 'react';
import { Database, Download, FileJson, FileSpreadsheet, Search } from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';

type CollectionKey =
  | 'User'
  | 'Junction_Camera'
  | 'Restricted_Zone'
  | 'Traffic_Signal_Log'
  | 'Detection_Incident'
  | 'Alert'
  | 'System_Threshold'
  | 'Audit_Log';

export const AdminDatabasePage: React.FC = () => {
  const { snapshot } = usePothSheba();
  const [selectedCollection, setSelectedCollection] = useState<CollectionKey>('Detection_Incident');
  const [search, setSearch] = useState('');

  const collections: Record<CollectionKey, unknown[]> = useMemo(
    () => ({
      User: snapshot.users.map(({ password_hash: _pw, ...rest }) => rest),
      Junction_Camera: snapshot.cameras,
      Restricted_Zone: snapshot.restrictedZones,
      Traffic_Signal_Log: snapshot.signalLogs,
      Detection_Incident: snapshot.incidents,
      Alert: snapshot.alerts,
      System_Threshold: [snapshot.thresholds],
      Audit_Log: snapshot.auditLogs,
    }),
    [snapshot]
  );

  const activeRows = useMemo(() => {
    const rows = collections[selectedCollection] || [];
    if (!search.trim()) return rows;
    const q = search.trim().toLowerCase();
    return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  }, [collections, selectedCollection, search]);

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportCollectionJSON = () => {
    downloadFile(
      JSON.stringify(activeRows, null, 2),
      `pothsheba-${selectedCollection}-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json;charset=utf-8;'
    );
  };

  const exportAllJSON = () => {
    downloadFile(
      JSON.stringify(collections, null, 2),
      `pothsheba-full-database-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json;charset=utf-8;'
    );
  };

  const exportCollectionCSV = () => {
    if (activeRows.length === 0) return;
    const keys = Array.from(
      activeRows.reduce<Set<string>>((set, row) => {
        Object.keys(row as Record<string, unknown>).forEach((k) => set.add(k));
        return set;
      }, new Set())
    );

    const escapeCell = (val: unknown) => {
      const str =
        val === null || val === undefined
          ? ''
          : typeof val === 'object'
            ? JSON.stringify(val)
            : String(val);
      return str.includes(',') || str.includes('"') || str.includes('\n')
        ? `"${str.replace(/"/g, '""')}"`
        : str;
    };

    const lines = [
      keys.join(','),
      ...activeRows.map((row) =>
        keys.map((k) => escapeCell((row as Record<string, unknown>)[k])).join(',')
      ),
    ];

    downloadFile(
      lines.join('\n'),
      `pothsheba-${selectedCollection}-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const columns = useMemo(() => {
    if (activeRows.length === 0) return [];
    return Object.keys(activeRows[0] as Record<string, unknown>);
  }, [activeRows]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            Database Explorer &amp; Data Extractor
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Inspect any system collection and extract filtered or full datasets in JSON or CSV format.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCollectionCSV}
            disabled={activeRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#E2E8F0] bg-white hover:bg-[#F8F9FA] disabled:opacity-50 rounded-md cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Extract {selectedCollection} (CSV)</span>
          </button>
          <button
            type="button"
            onClick={exportCollectionJSON}
            disabled={activeRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#E2E8F0] bg-white hover:bg-[#F8F9FA] disabled:opacity-50 rounded-md cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Extract {selectedCollection} (JSON)</span>
          </button>
          <button
            type="button"
            onClick={exportAllJSON}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Extract Full Database (JSON)</span>
          </button>
        </div>
      </div>

      {/* Collection Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(collections) as CollectionKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setSelectedCollection(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
              selectedCollection === key
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F8F9FA]'
            }`}
          >
            {key}{' '}
            <span className="ml-1 font-mono text-[10px] opacity-75">
              ({collections[key].length})
            </span>
          </button>
        ))}
      </div>

      {/* Search + Data Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <Database className="w-4 h-4" />
            <span>
              {selectedCollection} ({activeRows.length} records)
            </span>
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter records..."
              className="w-full pl-8 pr-3 py-1 text-xs border border-[#E2E8F0] rounded"
            />
          </div>
        </div>

        {activeRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No matching records in {selectedCollection}.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-slate-600 text-[11px] uppercase">
                  {columns.map((col) => (
                    <th key={col} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {activeRows.map((row, idx) => {
                  const rec = row as Record<string, unknown>;
                  return (
                    <tr key={idx} className="hover:bg-[#F8F9FA]">
                      {columns.map((col) => {
                        const val = rec[col];
                        const display =
                          val === null || val === undefined
                            ? '-'
                            : typeof val === 'object'
                              ? JSON.stringify(val)
                              : String(val);
                        return (
                          <td
                            key={col}
                            className="py-2 px-3 font-mono text-[11px] max-w-xs truncate"
                            title={display}
                          >
                            {col === 'snapshot_url' ? '[Image Data URL]' : display}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
