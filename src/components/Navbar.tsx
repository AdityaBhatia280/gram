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
  Radio
} from 'lucide-react';
import { getPendingSyncRecords, syncPendingRecords } from '../lib/scoutingStore';
import { getTBAStatus } from '../lib/tbaApi';

interface NavbarProps {
  currentView: 'scout' | 'dashboard' | 'pit';
  onViewChange: (view: 'scout' | 'dashboard' | 'pit') => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenScanner: () => void;
  recordCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onViewChange,
  isDark,
  onToggleTheme,
  onOpenScanner,
  recordCount
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [tbaInfo, setTbaInfo] = useState<{ hasKey: boolean; source: string }>({ hasKey: false, source: 'loading' });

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
    <header className="sticky top-0 z-40 border-b backdrop-blur-xl transition-colors duration-200 border-slate-800/70 bg-[#0B0E14]/85 text-slate-100 dark:border-slate-800/70 dark:bg-[#0B0E14]/85 light:bg-white/90 light:border-slate-200 light:text-slate-900 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        
        {/* Left: Radicubs Modern Branding */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/25">
            <span className="font-mono font-black text-xs tracking-tight">7503</span>
            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0B0E14] animate-pulse" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-base sm:text-lg bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent dark:from-white dark:via-slate-100 dark:to-slate-400 light:from-slate-900 light:via-slate-800 light:to-slate-600">
                RADICUBS
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 hidden sm:inline-block">
                SCOUT 2026
              </span>
            </div>
            <span className="text-[11px] text-slate-400 -mt-0.5 hidden xs:inline-block font-medium">
              FIT Farmersville Event
            </span>
          </div>
        </div>

        {/* Center: Module Segmented Switcher */}
        <nav className="flex items-center p-1 rounded-xl bg-slate-900/90 dark:bg-slate-900/90 light:bg-slate-100 border border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 gap-1 text-xs font-semibold shadow-inner">
          <button
            id="nav-scout-btn"
            onClick={() => onViewChange('scout')}
            className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg transition-all duration-150 ${
              currentView === 'scout'
                ? 'bg-indigo-600 text-white font-bold shadow-sm shadow-indigo-500/30'
                : 'text-slate-400 hover:text-white dark:hover:text-white light:hover:text-slate-900 hover:bg-slate-800/50'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Scout</span>
          </button>

          <button
            id="nav-dashboard-btn"
            onClick={() => onViewChange('dashboard')}
            className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg transition-all duration-150 ${
              currentView === 'dashboard'
                ? 'bg-indigo-600 text-white font-bold shadow-sm shadow-indigo-500/30'
                : 'text-slate-400 hover:text-white dark:hover:text-white light:hover:text-slate-900 hover:bg-slate-800/50'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span className="hidden sm:inline">Strategy</span>
            <span className="sm:hidden">Board</span>
            {recordCount > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                currentView === 'dashboard' 
                  ? 'bg-white/20 text-white' 
                  : 'bg-slate-800 text-slate-300'
              }`}>
                {recordCount}
              </span>
            )}
          </button>

          <button
            id="nav-pit-btn"
            onClick={() => onViewChange('pit')}
            className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg transition-all duration-150 ${
              currentView === 'pit'
                ? 'bg-indigo-600 text-white font-bold shadow-sm shadow-indigo-500/30'
                : 'text-slate-400 hover:text-white dark:hover:text-white light:hover:text-slate-900 hover:bg-slate-800/50'
            }`}
          >
            <Tv className="w-4 h-4" />
            <span>Pit Monitor</span>
          </button>
        </nav>

        {/* Right: Connectivity, Sync, Scanner & Theme */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Pending Sync Button */}
          {pendingCount > 0 && (
            <button
              id="sync-pending-btn"
              onClick={triggerAutoSync}
              disabled={isSyncing || !isOnline}
              title={`${pendingCount} record(s) pending sync`}
              className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 transition-all"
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
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
            <span className="hidden md:inline font-mono text-[11px] font-semibold">{isOnline ? 'LIVE' : 'OFFLINE'}</span>
          </div>

          {/* QR Import / Scanner */}
          <button
            id="qr-scanner-trigger-btn"
            onClick={onOpenScanner}
            title="Import Match via QR Code"
            className="p-2 rounded-xl bg-slate-900/80 dark:bg-slate-900/80 light:bg-slate-100 border border-slate-800 dark:border-slate-800 light:border-slate-200 text-slate-300 hover:text-white dark:hover:text-white light:hover:text-slate-900 hover:border-slate-700 transition-colors"
          >
            <QrCode className="w-4 h-4" />
          </button>

          {/* Theme Toggle */}
          <button
            id="theme-toggle-btn"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl bg-slate-900/80 dark:bg-slate-900/80 light:bg-slate-100 border border-slate-800 dark:border-slate-800 light:border-slate-200 text-slate-300 hover:text-white dark:hover:text-white light:hover:text-slate-900 hover:border-slate-700 transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>

      </div>
    </header>
  );
};

