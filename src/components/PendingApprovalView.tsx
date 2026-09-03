import React, { useState } from 'react';
import { 
  Clock, 
  ShieldAlert, 
  LogOut, 
  CheckCircle2, 
  Users, 
  Tv, 
  BarChart3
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
    <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#121715] flex flex-col justify-between text-[#1F2522] dark:text-[#E7ECE9] transition-colors">
      
      {/* Top Bar */}
      <header className="w-full max-w-4xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-1 flex items-center justify-center">
            <img 
              src="/Radicubs%20Robotics.png" 
              alt="Radicubs 7503" 
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[#174A3A] dark:text-[#A8C7B8] uppercase tracking-wider font-mono">
                Radicubs
              </span>
              <span className="font-mono text-xs text-[#68736D] dark:text-[#8B9892]">
                #7503
              </span>
            </div>
            <span className="text-xs text-[#68736D] dark:text-[#8B9892]">
              Scouting & Telemetry
            </span>
          </div>
        </div>

        <button
          id="signout-pending-btn"
          onClick={() => logOut()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#68736D] hover:text-rose-600 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Center Status Card */}
      <main className="max-w-lg w-full mx-auto px-4 py-6">
        <div 
          id="pending-status-card"
          className="rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-7 sm:p-8 space-y-6 text-center"
        >
          {/* Avatar & Icon */}
          <div className="relative inline-block mx-auto">
            {user.photoURL ? (
              <img 
                src={user.photoURL} 
                alt={user.displayName}
                className="w-16 h-16 rounded-xl object-cover border border-[#E3E4DF] dark:border-[#29312E] mx-auto"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-semibold text-xl flex items-center justify-center mx-auto">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className={`absolute -bottom-1 -right-1 p-1 rounded-md text-white ${
              isRejected ? 'bg-rose-600' : 'bg-amber-600'
            }`}>
              {isRejected ? <ShieldAlert className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
            </div>
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
              {isRejected ? 'Access Restricted' : 'Awaiting Approval'}
            </h1>
            <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
              Signed in as <strong className="text-[#1F2522] dark:text-[#E7ECE9] font-medium">{user.displayName}</strong> ({user.email})
            </p>
          </div>

          {/* Explanation Box */}
          <div className={`p-3.5 rounded-lg text-xs leading-relaxed text-left border ${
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
            <div className="space-y-2.5 pt-2 text-left">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider block">
                  Select Your Assigned Mission
                </span>
                {updatedSuccess && (
                  <span className="text-[11px] text-[#174A3A] dark:text-[#A8C7B8] font-medium flex items-center gap-1 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Preference Saved
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {/* Scouter */}
                <button
                  type="button"
                  onClick={() => handleRoleSelection('scouter')}
                  disabled={updating}
                  className={`p-3 rounded-lg border text-left flex items-center justify-between transition-colors ${
                    selectedRole === 'scouter'
                      ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A]'
                      : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#174A3A]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`p-1.5 rounded-md ${
                      selectedRole === 'scouter'
                        ? 'bg-[#174A3A] text-white'
                        : 'bg-white dark:bg-[#181D1B] text-[#68736D]'
                    }`}>
                      <Users className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <strong className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] block">
                        Stand Scouter
                      </strong>
                      <span className="text-[11px] text-[#68736D] block">
                        Match scoring entry & scouter QR transfers
                      </span>
                    </div>
                  </div>
                  {selectedRole === 'scouter' && (
                    <CheckCircle2 className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                  )}
                </button>

                {/* Pit Crew */}
                <button
                  type="button"
                  onClick={() => handleRoleSelection('pit')}
                  disabled={updating}
                  className={`p-3 rounded-lg border text-left flex items-center justify-between transition-colors ${
                    selectedRole === 'pit'
                      ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A]'
                      : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#174A3A]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`p-1.5 rounded-md ${
                      selectedRole === 'pit'
                        ? 'bg-[#174A3A] text-white'
                        : 'bg-white dark:bg-[#181D1B] text-[#68736D]'
                    }`}>
                      <Tv className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <strong className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] block">
                        Pit Crew Monitor
                      </strong>
                      <span className="text-[11px] text-[#68736D] block">
                        Field livestream & rolling leaderboard for pit desk
                      </span>
                    </div>
                  </div>
                  {selectedRole === 'pit' && (
                    <CheckCircle2 className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                  )}
                </button>

                {/* Strategist */}
                <button
                  type="button"
                  onClick={() => handleRoleSelection('strategist')}
                  disabled={updating}
                  className={`p-3 rounded-lg border text-left flex items-center justify-between transition-colors ${
                    selectedRole === 'strategist'
                      ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A]'
                      : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] hover:border-[#174A3A]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`p-1.5 rounded-md ${
                      selectedRole === 'strategist'
                        ? 'bg-[#174A3A] text-white'
                        : 'bg-white dark:bg-[#181D1B] text-[#68736D]'
                    }`}>
                      <BarChart3 className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <strong className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] block">
                        Strategist / Drive Team
                      </strong>
                      <span className="text-[11px] text-[#68736D] block">
                        Full analytics, picklist builder, and match prep
                      </span>
                    </div>
                  </div>
                  {selectedRole === 'strategist' && (
                    <CheckCircle2 className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Sync Notice */}
          <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-[#68736D]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#174A3A] dark:bg-[#A8C7B8]" />
            <span>Real-time sync active • Will unlock automatically when approved</span>
          </div>
        </div>
      </main>

      <footer className="w-full text-center py-6 text-xs text-[#68736D] font-mono">
        Team 7503 Radicubs
      </footer>
    </div>
  );
};
