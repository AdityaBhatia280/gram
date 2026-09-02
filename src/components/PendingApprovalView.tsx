import React, { useState } from 'react';
import { 
  Clock, 
  ShieldAlert, 
  LogOut, 
  CheckCircle2, 
  Users, 
  Tv, 
  BarChart3, 
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { AppUser, UserRole } from '../types';
import { logOut, requestRoleUpdate } from '../lib/authService';

interface PendingApprovalViewProps {
  user: AppUser;
}

export const PendingApprovalView: React.FC<PendingApprovalViewProps> = ({ user }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.requestedRole || 'scouter');
  const [updatedSuccess, setUpdatedSuccess] = useState(false);
  const [updating, setUpdating] = useState(false);

  const handleRoleSelection = async (role: UserRole) => {
    setSelectedRole(role);
    setUpdating(true);
    setUpdatedSuccess(false);
    try {
      await requestRoleUpdate(user.uid, role);
      setUpdatedSuccess(true);
      setTimeout(() => setUpdatedSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to request role:', err);
    } finally {
      setUpdating(false);
    }
  };

  const isRejected = user.status === 'rejected';

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 flex flex-col justify-between text-slate-900 dark:text-slate-100 transition-colors">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:28px_28px] pointer-events-none" />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-4xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 p-1 shadow-xs overflow-hidden flex items-center justify-center">
            <img 
              src="/Radicubs%20Robotics.png" 
              alt="Radicubs 7503" 
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block font-mono">
                Radicubs FRC
              </span>
              <span className="font-mono text-xs font-extrabold text-slate-500 dark:text-slate-400">
                7503
              </span>
            </div>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Scouting & Telemetry
            </span>
          </div>
        </div>

        <button
          id="signout-pending-btn"
          onClick={() => logOut()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 transition-colors shadow-xs"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Center Status Card */}
      <main className="relative z-10 max-w-lg w-full mx-auto px-4 py-6">
        <div 
          id="pending-status-card"
          className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-9 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6 text-center"
        >
          {/* Avatar & Icon */}
          <div className="relative inline-block mx-auto">
            {user.photoURL ? (
              <img 
                src={user.photoURL} 
                alt={user.displayName}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-500 shadow-md mx-auto"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-bold text-2xl flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className={`absolute -bottom-1 -right-1 p-1.5 rounded-lg text-white shadow-sm ${
              isRejected ? 'bg-rose-500' : 'bg-amber-500 animate-pulse'
            }`}>
              {isRejected ? <ShieldAlert className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
            </div>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {isRejected ? 'Access Restricted' : 'Awaiting Mission Approval'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Signed in as <strong className="text-slate-800 dark:text-slate-200">{user.displayName}</strong> ({user.email})
            </p>
          </div>

          {/* Explanation Box */}
          <div className={`p-4 rounded-2xl text-xs leading-relaxed text-left border ${
            isRejected
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
              : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200'
          }`}>
            <p>
              {isRejected
                ? 'Your access request was declined or suspended. If you believe this is in error, please contact team leadership in the pit.'
                : 'Your Google account has been registered. Team leadership will review your request and assign your station role before you can view team data.'}
            </p>
          </div>

          {/* Desired Station Request Selector */}
          {!isRejected && (
            <div className="space-y-3 pt-2 text-left">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Select Your Assigned Mission
                </span>
                {updatedSuccess && (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Preference Saved
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {/* Scouter */}
                <button
                  type="button"
                  onClick={() => handleRoleSelection('scouter')}
                  disabled={updating}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                    selectedRole === 'scouter'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${
                      selectedRole === 'scouter'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}>
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                        Stand Scouter
                      </strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Match scoring entry & scouter QR transfers
                      </span>
                    </div>
                  </div>
                  {selectedRole === 'scouter' && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  )}
                </button>

                {/* Pit Crew */}
                <button
                  type="button"
                  onClick={() => handleRoleSelection('pit')}
                  disabled={updating}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                    selectedRole === 'pit'
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-500/20'
                      : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${
                      selectedRole === 'pit'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}>
                      <Tv className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                        Pit Crew Monitor
                      </strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Field livestream & rolling leaderboard for pit desk
                      </span>
                    </div>
                  </div>
                  {selectedRole === 'pit' && (
                    <CheckCircle2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  )}
                </button>

                {/* Strategist */}
                <button
                  type="button"
                  onClick={() => handleRoleSelection('strategist')}
                  disabled={updating}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                    selectedRole === 'strategist'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${
                      selectedRole === 'strategist'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}>
                      <BarChart3 className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                        Strategist / Drive Team
                      </strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Full analytics, picklist builder, and match prep
                      </span>
                    </div>
                  </div>
                  {selectedRole === 'strategist' && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Realtime Live Listener Notice */}
          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Real-time sync active • Will unlock automatically when approved</span>
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full text-center py-6 text-xs text-slate-400 dark:text-slate-600">
        Team 7503 Radicubs • Farmersville Robotics 2026
      </footer>
    </div>
  );
};
