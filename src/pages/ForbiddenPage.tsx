import React from 'react';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePothSheba } from '../context/PothShebaContext';

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = usePothSheba();

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-lg p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="text-xs font-mono uppercase tracking-wider text-[#DC2626] font-semibold mb-1">
          HTTP 403 • Access Denied
        </div>
        <h1 className="text-xl font-bold text-[#0F172A] mb-2">
          Administrator Clearance Required
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Your current role (<span className="font-semibold text-[#0F172A]">{currentUser?.role || 'TrafficOfficer'}</span>) does not have permission to access <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">/admin/*</code> configuration routes.
        </p>
        <button
          onClick={() => navigate('/map')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111111] hover:bg-[#27272A] text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Live Map
        </button>
      </div>
    </div>
  );
};
