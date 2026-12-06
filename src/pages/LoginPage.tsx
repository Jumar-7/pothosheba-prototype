import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, ShieldCheck, TrafficCone, UserCheck } from 'lucide-react';
import { usePothSheba } from '../context/PothShebaContext';

export const LoginPage: React.FC = () => {
  const { login, currentUser } = usePothSheba();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (currentUser) {
      navigate('/map', { replace: true });
    }
  }, [currentUser, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.success) {
        setError(res.error || 'Authentication failed.');
      } else {
        navigate('/map', { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    setSubmitting(true);
    try {
      const res = await login(demoEmail, demoPassword);
      if (res.success) {
        navigate('/map', { replace: true });
      } else {
        setError(res.error || 'Authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col justify-between">
      <header className="bg-[#0F172A] text-white border-b border-slate-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-white text-[#0F172A] flex items-center justify-center">
              <TrafficCone className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold tracking-tight text-lg leading-none">PothSheba</div>
              <div className="text-xs text-slate-400 mt-0.5">
                AI Smart Traffic &amp; Road Incident Management
              </div>
            </div>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700">
            CONTROL CENTER
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Login Form */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-7">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">
              <Lock className="w-3.5 h-3.5" />
              Authorized Personnel Sign-In
            </div>
            <h1 className="text-2xl font-bold text-[#0F172A] mb-1">Operator Login</h1>
            <p className="text-sm text-slate-600 mb-6">
              Sign in with your Administrator or Traffic Officer credentials.
            </p>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-md border border-[#DC2626]/30 bg-[#DC2626]/5 text-[#DC2626] text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Authentication Error</div>
                  <div className="text-xs mt-0.5">{error}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] uppercase tracking-wide mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@pothsheba.gov.bd"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F172A] bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] uppercase tracking-wide mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F172A] bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#111111] hover:bg-[#27272A] disabled:opacity-50 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Verifying Credentials...' : 'Sign In to Control Center'}
              </button>
            </form>
          </div>

          {/* Quick-Demo Login Cards (Strictly 2 Roles Only) */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-7 flex flex-col justify-between">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">
                Quick Sign-In
              </div>
              <h2 className="text-lg font-bold text-[#0F172A] mb-1">
                One-Click Role Access
              </h2>
              <p className="text-xs text-slate-600 mb-4">
                External agencies (Emergency Services &amp; Road Maintenance) are alert recipients, not login roles.
              </p>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => quickLogin('admin@pothsheba.gov.bd', 'admin123')}
                  className="w-full text-left p-3.5 rounded-md border border-[#E2E8F0] hover:border-[#0F172A] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                      <ShieldCheck className="w-4 h-4 text-[#0F172A]" />
                      System Administrator
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#0F172A] text-white">
                      adminLevel: 1
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1 font-mono">
                    admin@pothsheba.gov.bd / admin123
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Full access: ROI Config, Thresholds, User Management, Audit Logs
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => quickLogin('officer.a@pothsheba.gov.bd', 'officer123')}
                  className="w-full text-left p-3.5 rounded-md border border-[#E2E8F0] hover:border-[#0F172A] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                      <UserCheck className="w-4 h-4 text-[#15803D]" />
                      Traffic Officer — Zone A
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      BD-TRF-402
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1 font-mono">
                    officer.a@pothsheba.gov.bd / officer123
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Assigned Zone: Farmgate &amp; Shahbagh
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => quickLogin('officer.b@pothsheba.gov.bd', 'officer123')}
                  className="w-full text-left p-3.5 rounded-md border border-[#E2E8F0] hover:border-[#0F172A] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                      <UserCheck className="w-4 h-4 text-[#1D4ED8]" />
                      Traffic Officer — Zone B
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      BD-TRF-518
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1 font-mono">
                    officer.b@pothsheba.gov.bd / officer123
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Assigned Zone: Dhanmondi 27 &amp; Mirpur 10
                  </div>
                </button>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E2E8F0] text-[11px] text-slate-500">
              Enter your assigned credentials or select a quick sign-in profile above.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
