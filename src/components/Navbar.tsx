import React, { useState, useEffect } from 'react';
import { 
  Tv, 
  BarChart3, 
  ClipboardCheck, 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  QrCode, 
  Sun, 
  Moon,
  Zap,
  Radio,
  ShieldCheck,
  LogOut,
  UserCheck
} from 'lucide-react';
import { getPendingSyncRecords, syncPendingRecords } from '../lib/scoutingStore';
import { getTBAStatus } from '../lib/tbaApi';
import { AppUser, ROLE_PERMISSIONS } from '../types';

interface NavbarProps {
  currentView: 'scout' | 'dashboard' | 'pit';
  onViewChange: (view: 'scout' | 'dashboard' | 'pit') => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenScanner: () => void;
  recordCount: number;
  user: AppUser;
  onSignOut: () => void;
  onOpenAdminModal?: () => void;
  pendingUsersCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onViewChange,
  isDark,
  onToggleTheme,
  onOpenScanner,
  recordCount,
  user,
  onSignOut,
  onOpenAdminModal,
  pendingUsersCount = 0
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [tbaInfo, setTbaInfo] = useState<{ hasKey: boolean; source: string }>({ hasKey: false, source: 'loading' });

  const roleConfig = ROLE_PERMISSIONS[user.role] || ROLE_PERMISSIONS.scouter;

  // Monitor network status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      triggerAutoSync();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check for pending records
    updatePendingCount();
    const interval = setInterval(updatePendingCount, 4000);

    // Check TBA status
    getTBAStatus().then(info => {
      setTbaInfo({ hasKey: info.hasKey, source: info.source });
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const updatePendingCount = () => {
    const pending = getPendingSyncRecords();
    setPendingCount(pending.length);
  };

  const triggerAutoSync = async () => {
    if (!navigator.onLine) return;
    setIsSyncing(true);
    try {
      await syncPendingRecords();
      updatePendingCount();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b backdrop-blur-xl transition-colors duration-200 bg-white/90 dark:bg-[#0B0E14]/90 border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-slate-100 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        
        {/* Left: Radicubs Modern Branding */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 shadow-xs overflow-hidden">
            <img 
              src="/Radicubs%20Robotics.png" 
              alt="Radicubs 7503"
              className="w-full h-full object-contain"
            />
            <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-[#0B0E14] animate-pulse" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-base sm:text-lg text-slate-900 dark:text-white">
                RADICUBS
              </span>
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 hidden sm:inline">
                7503
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border hidden sm:inline-block ${
                user.role === 'admin'
                  ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                  : user.role === 'strategist'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : user.role === 'pit'
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              }`}>
                {roleConfig.badgeLabel}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 -mt-0.5 hidden xs:inline-block font-medium">
              FIT Farmersville Event
            </span>
          </div>
        </div>

        {/* Center: Module Segmented Switcher (Filtered by Role Mission) */}
        <nav className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800/80 gap-1 text-xs font-semibold shadow-inner">
          {/* Scout Form: accessible to Scouter, Strategist, Admin */}
          {roleConfig.canAccessScout && (
            <button
              id="nav-scout-btn"
              onClick={() => onViewChange('scout')}
              className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg transition-all duration-150 ${
                currentView === 'scout'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm shadow-emerald-600/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/50'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Scout</span>
            </button>
          )}

          {/* Strategy Dashboard: accessible to Strategist, Admin */}
          {roleConfig.canAccessStrategy && (
            <button
              id="nav-dashboard-btn"
              onClick={() => onViewChange('dashboard')}
              className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg transition-all duration-150 ${
                currentView === 'dashboard'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm shadow-emerald-600/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/50'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">Strategy</span>
              <span className="sm:hidden">Board</span>
              {recordCount > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                  currentView === 'dashboard' 
                    ? 'bg-white/20 text-white' 
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}>
                  {recordCount}
                </span>
              )}
            </button>
          )}

          {/* Pit Monitor: accessible to Pit Crew, Strategist, Admin */}
          {roleConfig.canAccessPit && (
            <button
              id="nav-pit-btn"
              onClick={() => onViewChange('pit')}
              className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg transition-all duration-150 ${
                currentView === 'pit'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm shadow-emerald-600/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/50'
              }`}
            >
              <Tv className="w-4 h-4" />
              <span>Pit Monitor</span>
            </button>
          )}
        </nav>

        {/* Right: Connectivity, Admin, User Profile, Theme & Sign Out */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Admin Management Button (Only for Admin role) */}
          {roleConfig.canManagePermissions && onOpenAdminModal && (
            <button
              id="open-admin-permissions-btn"
              onClick={onOpenAdminModal}
              title="Team Access & Role Permissions"
              className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors text-xs font-bold shadow-xs cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="hidden md:inline">Permissions</span>
              {pendingUsersCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-black animate-pulse">
                  {pendingUsersCount}
                </span>
              )}
            </button>
          )}

          {/* Pending Sync Button */}
          {pendingCount > 0 && (
            <button
              id="sync-pending-btn"
              onClick={triggerAutoSync}
              disabled={isSyncing || !isOnline}
              title={`${pendingCount} record(s) pending sync`}
              className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline font-mono">{pendingCount} Pending</span>
              <span className="sm:hidden font-mono">{pendingCount}</span>
            </button>
          )}

          {/* Network Indicator */}
          <div 
            title={isOnline ? 'Online • Realtime Sync Active' : 'Offline • Local & QR Mode Active'}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              isOnline 
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-400' 
                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/20 dark:text-rose-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 dark:bg-emerald-400 animate-pulse' : 'bg-rose-500 dark:bg-rose-400'}`} />
            <span className="hidden lg:inline font-mono text-[11px] font-semibold">{isOnline ? 'LIVE' : 'OFFLINE'}</span>
          </div>

          {/* QR Import / Scanner (If user can access scout or strategy) */}
          {(roleConfig.canAccessScout || roleConfig.canAccessStrategy) && (
            <button
              id="qr-scanner-trigger-btn"
              onClick={onOpenScanner}
              title="Import Match via QR Code"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shadow-xs"
            >
              <QrCode className="w-4 h-4" />
            </button>
          )}

          {/* Theme Toggle */}
          <button
            id="theme-toggle-btn"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shadow-xs"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-emerald-600" />}
          </button>

          {/* User Profile Pill & Sign Out */}
          <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-200 dark:border-slate-800">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="w-7 h-7 rounded-lg object-cover border border-slate-300 dark:border-slate-700"
                referrerPolicy="no-referrer"
                title={`${user.displayName} (${user.email})`}
              />
            ) : (
              <div 
                className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center border border-emerald-200 dark:border-emerald-800"
                title={`${user.displayName} (${user.email})`}
              >
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <button
              id="navbar-signout-btn"
              onClick={onSignOut}
              title="Sign Out"
              className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-900/80 dark:hover:bg-rose-950/50 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors shadow-xs"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </header>
  );
};


