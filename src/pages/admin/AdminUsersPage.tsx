import React, { useState } from 'react';
import { Shield, UserPlus } from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';
import type { UserRole } from '../../types/uml';

export const AdminUsersPage: React.FC = () => {
  const { snapshot, createUser, toggleUserStatus, adminResetPassword, currentUser } = usePothSheba();

  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('officer123');
  const [role, setRole] = useState<UserRole>('TrafficOfficer');
  const [adminLevel, setAdminLevel] = useState(2);
  const [badgeNumber, setBadgeNumber] = useState('BD-TRF-601');
  const [assignedZone, setAssignedZone] = useState('Farmgate & Shahbagh');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await createUser({
        full_name: fullName,
        email,
        password_hash: password,
        role,
        admin_level: role === 'Administrator' ? adminLevel : undefined,
        badge_number: role === 'TrafficOfficer' ? badgeNumber : undefined,
        assigned_zone: role === 'TrafficOfficer' ? assignedZone : undefined,
      });
      setFullName('');
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">
          User Management &amp; Role Permissions
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Manage Administrator and Traffic Officer accounts and access permissions.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Create User Form */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] mb-4">
            <UserPlus className="w-4 h-4" />
            <span>Create Operator Account</span>
          </div>

          {error && (
            <div className="mb-3 p-2.5 rounded bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Insp. Farhana Kabir"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@pothsheba.gov.bd"
                className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-2.5 py-2 border border-[#E2E8F0] rounded bg-white"
                >
                  <option value="TrafficOfficer">TrafficOfficer</option>
                  <option value="Administrator">Administrator</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Password</label>
                <input
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-2.5 py-2 border border-[#E2E8F0] rounded"
                />
              </div>
            </div>

            {role === 'Administrator' ? (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Admin Level</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={adminLevel}
                  onChange={(e) => setAdminLevel(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Badge #</label>
                  <input
                    type="text"
                    required
                    value={badgeNumber}
                    onChange={(e) => setBadgeNumber(e.target.value)}
                    className="w-full px-2.5 py-2 border border-[#E2E8F0] rounded"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Assigned Zone</label>
                  <select
                    value={assignedZone}
                    onChange={(e) => setAssignedZone(e.target.value)}
                    className="w-full px-2 py-2 border border-[#E2E8F0] rounded bg-white"
                  >
                    <option value="Farmgate & Shahbagh">Farmgate &amp; Shahbagh</option>
                    <option value="Dhanmondi 27 & Mirpur 10">Dhanmondi 27 &amp; Mirpur 10</option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-[#111111] hover:bg-[#27272A] text-white font-semibold rounded cursor-pointer"
            >
              Create User Account
            </button>
          </form>
        </div>

        {/* Users Table */}
        <div className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] font-bold text-sm text-[#0F172A]">
            Registered System Accounts ({snapshot.users.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-slate-600 text-[11px] uppercase">
                  <th className="py-2.5 px-4">Operator</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Scope / Level</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {snapshot.users.map((u) => (
                  <tr key={u.user_id} className="hover:bg-[#F8F9FA]">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0F172A]">{u.full_name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono">{u.role}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-600">
                      {u.role === 'Administrator'
                        ? `adminLevel: ${u.admin_level ?? 1}`
                        : `${u.badge_number} • ${u.assigned_zone}`}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold ${
                          u.account_status === 'ACTIVE'
                            ? 'bg-[#15803D]/10 text-[#15803D]'
                            : 'bg-[#DC2626]/10 text-[#DC2626]'
                        }`}
                      >
                        {u.account_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(u.user_id);
                          setResetPasswordValue('');
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium border border-[#E2E8F0] rounded hover:bg-slate-100 cursor-pointer"
                      >
                        Reset Password
                      </button>
                      {u.user_id !== currentUser?.user_id && (
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u.user_id)}
                          className="px-2.5 py-1 text-[11px] font-medium border border-[#E2E8F0] rounded hover:bg-slate-100 cursor-pointer"
                        >
                          {u.account_status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Read-only RBAC Permission Matrix */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] mb-3">
          <Shield className="w-4 h-4" />
          <span>Role Permission Matrix</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-slate-600 text-[11px] uppercase">
                <th className="py-2 px-3">Capability / Route</th>
                <th className="py-2 px-3">Administrator</th>
                <th className="py-2 px-3">TrafficOfficer</th>
                <th className="py-2 px-3">External Actors (Emergency / Road Maint.)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              <tr>
                <td className="py-2 px-3 font-medium">Live Map, Live Video, Alerts, Reports</td>
                <td className="py-2 px-3 text-[#15803D] font-semibold">Full Access</td>
                <td className="py-2 px-3 text-[#15803D] font-semibold">Full Access (Zone-Scoped Override)</td>
                <td className="py-2 px-3 text-slate-500">No Login Portal (Receives Routed Alerts Only)</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-medium">Acknowledge / Resolve / Close Incidents</td>
                <td className="py-2 px-3 text-[#15803D] font-semibold">Allowed</td>
                <td className="py-2 px-3 text-[#15803D] font-semibold">Allowed</td>
                <td className="py-2 px-3 text-slate-500">N/A</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-medium">/admin/* (Users, ROI, Thresholds, Audit Logs)</td>
                <td className="py-2 px-3 text-[#15803D] font-semibold">Allowed</td>
                <td className="py-2 px-3 text-[#DC2626] font-semibold">Blocked (403 Access Denied)</td>
                <td className="py-2 px-3 text-slate-500">N/A</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {resetTargetId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-lg max-w-sm w-full p-5 space-y-3 text-xs">
            <div className="font-bold text-sm text-[#0F172A]">Reset Account Password</div>
            <p className="text-slate-600">
              Enter a new password (minimum 6 characters) for{' '}
              <span className="font-mono font-semibold text-[#0F172A]">
                {snapshot.users.find((u) => u.user_id === resetTargetId)?.email}
              </span>
              .
            </p>
            <input
              type="password"
              minLength={6}
              value={resetPasswordValue}
              onChange={(e) => setResetPasswordValue(e.target.value)}
              placeholder="New password..."
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetTargetId(null)}
                className="px-3 py-1.5 border border-[#E2E8F0] rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetPasswordValue.trim().length < 6}
                onClick={async () => {
                  await adminResetPassword(resetTargetId, resetPasswordValue);
                  setResetTargetId(null);
                }}
                className="px-3.5 py-1.5 bg-[#111111] hover:bg-[#27272A] disabled:opacity-40 text-white font-semibold rounded cursor-pointer"
              >
                Save Password
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
