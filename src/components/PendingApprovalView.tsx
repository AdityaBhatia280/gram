import React from 'react';
import { 
  Clock, 
  ShieldAlert, 
  LogOut, 
  ShieldQuestion
} from 'lucide-react';
import { AppUser } from '../types';
import { logOut } from '../lib/authService';

interface PendingApprovalViewProps {
  user: AppUser;
}

export const PendingApprovalView: React.FC<PendingApprovalViewProps> = ({ user }) => {
  const isRejected = user.status === 'rejected';

  return (
    <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#121715] flex flex-col justify-between text-[#1F2522] dark:text-[#E7ECE9] transition-colors">
      
      {/* Top Bar */}
      <header className="w-full max-w-3xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-1 flex items-center justify-center shadow-xs">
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
          type="button"
          onClick={() => logOut()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#68736D] hover:text-rose-600 transition-colors shadow-xs cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Center Status Card */}
      <main className="max-w-md w-full mx-auto px-4 py-8">
        <div 
          id="pending-status-card"
          className="rounded-2xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-8 space-y-6 text-center shadow-sm"
        >
          {/* Avatar & Status Icon */}
          <div className="relative inline-block mx-auto">
            {user.photoURL ? (
              <img 
                src={user.photoURL} 
                alt={user.displayName}
                className="w-16 h-16 rounded-2xl object-cover border border-[#E3E4DF] dark:border-[#29312E] mx-auto shadow-xs"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-bold text-xl flex items-center justify-center mx-auto shadow-xs">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className={`absolute -bottom-1 -right-1 p-1 rounded-lg text-white shadow-xs ${
              isRejected ? 'bg-rose-600' : 'bg-amber-600'
            }`}>
              {isRejected ? <ShieldAlert className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-lg sm:text-xl font-semibold text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
              {isRejected 
                ? 'Account Access Suspended' 
                : 'Waiting for admin to approve your account. Come back later.'}
            </h1>
            <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
              Signed in as <strong className="text-[#1F2522] dark:text-[#E7ECE9] font-medium">{user.displayName}</strong> ({user.email})
            </p>
          </div>

          {/* Clean Message Box */}
          <div className={`p-4 rounded-xl text-xs leading-relaxed text-center border ${
            isRejected
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
              : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] dark:text-[#8B9892]'
          }`}>
            <p>
              {isRejected
                ? 'Your access request was declined or suspended. Please contact team leadership in the pit if you believe this is in error.'
                : 'Your account request is submitted. An admin or team captain will grant you access. When approved, this page will update automatically.'}
            </p>
          </div>

          {/* Live Sync Pulse */}
          <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-[#68736D] dark:text-[#8B9892] pt-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>Listening for approval updates in real-time</span>
          </div>
        </div>
      </main>

      <footer className="w-full text-center py-6 text-xs text-[#68736D] dark:text-[#8B9892] font-mono">
        Team 7503 Radicubs Robotics
      </footer>
    </div>
  );
};
