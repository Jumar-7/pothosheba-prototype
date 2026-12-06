import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Camera,
  Database,
  FileBarChart2,
  FileText,
  LogOut,
  MapPin,
  Settings,
  Shield,
  Sliders,
  TrafficCone,
  UserCircle2,
  Users,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import { usePothSheba } from '../../context/PothShebaContext';
import { SitlDemoDrawer } from '../sitl/SitlDemoDrawer';

export const AppShell: React.FC = () => {
  const {
    currentUser,
    logout,
    updateProfile,
    changePassword,
    offlineMode,
    snapshot,
    lastToast,
    clearToast,
    providerMode,
  } = usePothSheba();
  const navigate = useNavigate();

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<'profile' | 'password'>('profile');
  const [fullName, setFullName] = useState(currentUser?.full_name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [assignedZone, setAssignedZone] = useState(currentUser?.assigned_zone || '');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);

  const openProfile = () => {
    setFullName(currentUser?.full_name || '');
    setEmail(currentUser?.email || '');
    setAssignedZone(currentUser?.assigned_zone || '');
    setProfileTab('profile');
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setPwError(null);
    setPwSuccess(false);
    setProfileOpen(true);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(false);
    if (newPw !== confirmPw) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    const res = await changePassword(currentPw, newPw);
    if (!res.success) {
      setPwError(res.error || 'Could not change password.');
    } else {
      setPwSuccess(true);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      full_name: fullName,
      email,
      assigned_zone: currentUser?.role === 'TrafficOfficer' ? assignedZone : undefined,
    });
    setProfileOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const activeAlertsCount = snapshot.alerts.filter(
    (a) => a.resolution_status !== 'Incident Closed'
  ).length;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
      isActive
        ? 'bg-white text-[#0F172A]'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Top Bar (Deep Navy #0F172A) */}
      <header className="h-14 bg-[#0F172A] text-white border-b border-slate-800 px-4 lg:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-white text-[#0F172A] flex items-center justify-center">
            <TrafficCone className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-sm tracking-tight leading-none">PothSheba</div>
            <div className="text-[11px] text-slate-400">
              Smart Traffic &amp; Incident Control
            </div>
          </div>
          <span className="hidden sm:inline-block ml-2 text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
            {providerMode === 'mock' ? 'ENGINE: LOCAL' : 'ENGINE: CLOUD'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openProfile}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-100 cursor-pointer"
          >
            <UserCircle2 className="w-4 h-4 text-slate-300" />
            <span className="hidden sm:inline font-medium">{currentUser?.full_name}</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700">
              {currentUser?.role}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-700 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Offline Resilience Banner */}
      {offlineMode && (
        <div className="bg-[#D97706] text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4" />
          <span>Connection Lost — Displaying Cached Data</span>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Sidebar (Deep Navy #0F172A) */}
        <aside className="w-60 bg-[#0F172A] text-white border-r border-slate-800 p-3 flex flex-col justify-between shrink-0">
          <div className="space-y-5">
            <div>
              <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Traffic Operations
              </div>
              <nav className="space-y-1">
                <NavLink to="/map" className={navLinkClass}>
                  <MapPin className="w-4 h-4" />
                  <span>Live Map</span>
                </NavLink>
                <NavLink to="/video" className={navLinkClass}>
                  <Video className="w-4 h-4" />
                  <span>Live Video &amp; Signals</span>
                </NavLink>
                <NavLink to="/alerts" className={navLinkClass}>
                  <Bell className="w-4 h-4" />
                  <span className="flex-1">Alerts &amp; Incidents</span>
                  {activeAlertsCount > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#DC2626] text-white">
                      {activeAlertsCount}
                    </span>
                  )}
                </NavLink>
                <NavLink to="/reports" className={navLinkClass}>
                  <FileBarChart2 className="w-4 h-4" />
                  <span>History &amp; Reports</span>
                </NavLink>
              </nav>
            </div>

            {currentUser?.role === 'Administrator' && (
              <div>
                <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Administration
                </div>
                <nav className="space-y-1">
                  <NavLink to="/admin/users" className={navLinkClass}>
                    <Users className="w-4 h-4" />
                    <span>User Management</span>
                  </NavLink>
                  <NavLink to="/admin/roi" className={navLinkClass}>
                    <Camera className="w-4 h-4" />
                    <span>Cameras &amp; Zones</span>
                  </NavLink>
                  <NavLink to="/admin/thresholds" className={navLinkClass}>
                    <Sliders className="w-4 h-4" />
                    <span>System Thresholds</span>
                  </NavLink>
                  <NavLink to="/admin/audit" className={navLinkClass}>
                    <FileText className="w-4 h-4" />
                    <span>Audit Logs</span>
                  </NavLink>
                  <NavLink to="/admin/pipeline" className={navLinkClass}>
                    <Activity className="w-4 h-4" />
                    <span>AI &amp; Decision Engine</span>
                  </NavLink>
                  <NavLink to="/admin/database" className={navLinkClass}>
                    <Database className="w-4 h-4" />
                    <span>Database &amp; Export</span>
                  </NavLink>
                </nav>
              </div>
            )}
          </div>

          <div className="p-3 rounded bg-slate-900/70 border border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-200 font-medium">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {currentUser?.role === 'Administrator'
                  ? `Admin Level ${currentUser.admin_level ?? 1}`
                  : `Badge ${currentUser?.badge_number}`}
              </span>
            </div>
            {currentUser?.assigned_zone && (
              <div className="text-[10px] text-slate-400">
                Zone: {currentUser.assigned_zone}
              </div>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 overflow-y-auto p-5 lg:p-6">
          {lastToast && (
            <div
              className={`mb-4 px-4 py-2.5 rounded-md border text-xs font-medium flex items-center justify-between ${
                lastToast.tone === 'danger'
                  ? 'bg-[#DC2626]/10 border-[#DC2626]/30 text-[#DC2626]'
                  : lastToast.tone === 'warning'
                    ? 'bg-[#D97706]/10 border-[#D97706]/30 text-[#D97706]'
                    : lastToast.tone === 'success'
                      ? 'bg-[#15803D]/10 border-[#15803D]/30 text-[#15803D]'
                      : 'bg-white border-[#E2E8F0] text-[#0F172A]'
              }`}
            >
              <span>{lastToast.text}</span>
              <button
                type="button"
                onClick={clearToast}
                className="p-0.5 hover:opacity-70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>

      {/* Profile Settings Modal (User.updateProfile & User.logout) */}
      {profileOpen && currentUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 font-bold text-[#0F172A]">
                <Settings className="w-4 h-4" />
                <span>Operator Profile Settings</span>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="text-slate-400 hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2 mb-4 border-b border-[#E2E8F0] pb-2 text-xs">
              <button
                type="button"
                onClick={() => setProfileTab('profile')}
                className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                  profileTab === 'profile'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-[#F8F9FA]'
                }`}
              >
                Profile Details
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('password')}
                className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                  profileTab === 'password'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-[#F8F9FA]'
                }`}
              >
                Change Password
              </button>
            </div>

            {profileTab === 'profile' ? (
              <form onSubmit={handleSaveProfile} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                {currentUser.role === 'TrafficOfficer' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Assigned Zone
                    </label>
                    <select
                      value={assignedZone}
                      onChange={(e) => setAssignedZone(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md bg-white"
                    >
                      <option value="Farmgate & Shahbagh">Farmgate &amp; Shahbagh</option>
                      <option value="Dhanmondi 27 & Mirpur 10">Dhanmondi 27 &amp; Mirpur 10</option>
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setProfileOpen(false)}
                    className="px-3.5 py-2 text-xs font-medium border border-[#E2E8F0] rounded-md hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer"
                  >
                    Save Profile
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-3.5">
                {pwError && (
                  <div className="p-2.5 rounded bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] text-xs">
                    {pwError}
                  </div>
                )}
                {pwSuccess && (
                  <div className="p-2.5 rounded bg-[#15803D]/10 border border-[#15803D]/30 text-[#15803D] text-xs">
                    Password updated successfully.
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    New Password (min 6 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-md"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => setProfileOpen(false)}
                    className="px-3.5 py-2 text-xs font-medium border border-[#E2E8F0] rounded-md hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[#111111] hover:bg-[#27272A] text-white rounded-md cursor-pointer"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <SitlDemoDrawer />
    </div>
  );
};
