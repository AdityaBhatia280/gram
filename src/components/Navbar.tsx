import React, { useState, useEffect } from 'react';
import { 
  Tv, 
  BarChart2, 
  ClipboardList, 
  RefreshCw, 
  Sun, 
  Moon,
  LogOut,
  Users,
  Trophy,
  Calendar,
  ChevronDown,
  FlaskConical,
  X,
  Layers,
  Sparkles,
  Lock
} from 'lucide-react';
import { getActiveEventKey } from '../lib/tbaApi';
import { AppUser, ROLE_PERMISSIONS, isPrimaryAdmin } from '../types';
import { getImpersonatedTeam, setImpersonatedTeam, getActiveHomeTeamName } from '../lib/scoutingStore';

interface NavbarProps {
  currentView: 'scout' | 'dashboard' | 'strategy-board' | 'pit' | 'picklists';
  onViewChange: (view: 'scout' | 'dashboard' | 'strategy-board' | 'pit' | 'picklists') => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenScanner?: () => void;
  recordCount: number;
  user: AppUser;
  onSignOut: () => void;
  onOpenAdminModal?: () => void;
  pendingUsersCount?: number;
  onOpenEventSelector?: () => void;
  activeEventKey?: string;
  onRefreshTBA?: () => void;
  isLoadingTBA?: boolean;
  lastSyncTime?: Date | null;
  tbaTeamsCount?: number;
  tbaError?: string | null;
  isStatboticsOffline?: boolean;
  isLoadingStatbotics?: boolean;
  statboticsDisabled?: boolean;
  isMatch13Offline?: boolean;
  isLoadingMatch13?: boolean;
  match13Disabled?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onViewChange,
  isDark,
  onToggleTheme,
  recordCount,
  user,
  onSignOut,
  onOpenAdminModal,
  pendingUsersCount = 0,
  onOpenEventSelector,
  activeEventKey: activeEventKeyProp,
  onRefreshTBA,
  isLoadingTBA = false,
  lastSyncTime = null,
  tbaTeamsCount = 0,
  tbaError = null,
  isStatboticsOffline = false,
  isLoadingStatbotics = false,
  statboticsDisabled = false,
  isMatch13Offline,
  isLoadingMatch13,
  match13Disabled
}) => {
  const isFeatureDisabled = match13Disabled !== undefined ? match13Disabled : statboticsDisabled;
  const isFeatureOffline = isMatch13Offline !== undefined ? isMatch13Offline : isStatboticsOffline;
  const isFeatureLoading = isLoadingMatch13 !== undefined ? isLoadingMatch13 : isLoadingStatbotics;

  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [impersonatedTeam, setImpersonatedTeamState] = useState<string | null>(getImpersonatedTeam());

  useEffect(() => {
    const handleImpChange = () => {
      setImpersonatedTeamState(getImpersonatedTeam());
    };
    window.addEventListener('teamImpersonationChanged', handleImpChange);
    return () => window.removeEventListener('teamImpersonationChanged', handleImpChange);
  }, []);

  const roleConfig = ROLE_PERMISSIONS[user.role] || ROLE_PERMISSIONS.scouter;
  const canViewPickLists = roleConfig.canAccessPickList || user.role === 'admin' || user.role === 'captain' || user.role === 'strategist' || user.role === 'viewer' || user.canViewPickList;
  const [activeEventKey, setActiveEventKey] = useState<string>(activeEventKeyProp || getActiveEventKey());

  useEffect(() => {
    if (activeEventKeyProp) {
      setActiveEventKey(activeEventKeyProp);
    }
  }, [activeEventKeyProp]);

  useEffect(() => {
    const handleEventKeyChanged = (e: Event) => {
      const custom = e as CustomEvent<{ eventKey: string }>;
      if (custom.detail?.eventKey) {
        setActiveEventKey(custom.detail.eventKey);
      } else {
        setActiveEventKey(getActiveEventKey());
      }
    };

    window.addEventListener('eventKeyChanged', handleEventKeyChanged);
    return () => window.removeEventListener('eventKeyChanged', handleEventKeyChanged);
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-[#F7F6F2] dark:bg-[#121514] border-b border-[#E3E4DF] dark:border-[#29312E] transition-colors duration-150">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        
        {/* Left: App Logo, Name & Event Badge */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] p-1 flex items-center justify-center">
            <img 
              src="/Radicubs%20Robotics.png" 
              alt="Radicubs 7503" 
              className="w-full h-full object-contain"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-[#1F2522] dark:text-[#E7ECE9] tracking-tight">
              {impersonatedTeam ? getActiveHomeTeamName() : 'Radicubs'}
            </span>
            <span className="text-xs font-mono text-[#68736D] dark:text-[#8B9892]">
              #{impersonatedTeam || '7503'}
            </span>

            {impersonatedTeam && (
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/40">
                TEST MODE
              </span>
            )}

            <span className="text-[#E3E4DF] dark:text-[#29312E] mx-0.5">•</span>

            {/* Subtle Active Event Pill */}
            <button
              type="button"
              onClick={onOpenEventSelector}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium text-[#68736D] hover:text-[#174A3A] dark:text-[#8B9892] dark:hover:text-[#A8C7B8] hover:bg-[#E7F0EA]/60 dark:hover:bg-[#1A2E26]/60 transition-colors cursor-pointer"
              title={
                isPrimaryAdmin(user)
                  ? "Primary Admin: Change competition event (updates for all team members)"
                  : "Active competition event (Controlled by Primary Admin). Click to view dates and schedule."
              }
            >
              <Calendar className="w-3.5 h-3.5 opacity-70" />
              <span className="font-mono uppercase text-[11px] font-semibold">{activeEventKey}</span>
              {isPrimaryAdmin(user) ? (
                <ChevronDown className="w-3 h-3 opacity-60" />
              ) : (
                <Lock className="w-2.5 h-2.5 opacity-60 text-amber-600 dark:text-amber-400" />
              )}
            </button>

            {/* TBA Live Indicator & Manual Refresh */}
            {onRefreshTBA && (
              <div className="flex items-center gap-1 pl-1">
                <button
                  type="button"
                  onClick={onRefreshTBA}
                  disabled={isLoadingTBA}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                    tbaTeamsCount > 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                  }`}
                  title={
                    isLoadingTBA
                      ? 'Fetching live data directly from The Blue Alliance...'
                      : tbaTeamsCount > 0
                      ? `TBA Live: ${tbaTeamsCount} teams loaded directly from The Blue Alliance. Auto-updates every 30s. Click to refresh now.`
                      : `TBA: No teams found for ${activeEventKey}. Click to retry.`
                  }
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    isLoadingTBA 
                      ? 'bg-amber-500 animate-ping' 
                      : tbaTeamsCount > 0 
                      ? 'bg-emerald-500' 
                      : 'bg-amber-500'
                  }`} />
                  <span className="hidden sm:inline font-semibold">TBA</span>
                  <RefreshCw className={`w-2.5 h-2.5 ${isLoadingTBA ? 'animate-spin' : ''}`} />
                </button>
              </div>
            )}

            {/* Persistent Match 13 xP Offline / Online Indicator */}
            {!isFeatureDisabled && (
              <div className="flex items-center gap-1 pl-1">
                <span
                  id="navbar-match13-status-indicator"
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono border transition-colors select-none ${
                    isFeatureOffline
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800/70 text-amber-900 dark:text-amber-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                  }`}
                  title={
                    isFeatureLoading
                      ? 'Fetching Match 13 data...'
                      : isFeatureOffline
                      ? `Match 13 xP metrics are currently offline (event unpopulated for ${activeEventKey}). Using calibrated OPR/historical fallbacks.`
                      : 'Match 13 live xP & predictions connected'
                  }
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isFeatureLoading
                      ? 'bg-amber-500 animate-ping'
                      : isFeatureOffline
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-emerald-500'
                  }`} />
                  <span className="font-semibold tracking-tight">
                    {isFeatureOffline ? 'xP Offline' : 'xP Live'}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Center: Main Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 bg-[#EBEAE5] dark:bg-[#1E2422] p-1 rounded-lg">
          {/* Scout Form */}
          {roleConfig.canAccessScout && (
            <button
              id="nav-scout-btn"
              onClick={() => onViewChange('scout')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                currentView === 'scout'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522] dark:text-[#8B9892] dark:hover:text-[#E7ECE9]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Scout</span>
            </button>
          )}

          {/* Strategy Dashboard */}
          {roleConfig.canAccessStrategy && (
            <button
              id="nav-dashboard-btn"
              onClick={() => onViewChange('dashboard')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                currentView === 'dashboard'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522] dark:text-[#8B9892] dark:hover:text-[#E7ECE9]'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Strategy</span>
              {recordCount > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-medium ${
                  currentView === 'dashboard'
                    ? 'bg-[#E7F0EA] text-[#174A3A] dark:bg-[#2F6B55]/30 dark:text-[#A8C7B8]'
                    : 'text-[#68736D] dark:text-[#8B9892]'
                }`}>
                  {recordCount}
                </span>
              )}
            </button>
          )}

          {/* Strategy Whiteboard */}
          {roleConfig.canAccessStrategyBoard && (
            <button
              id="nav-strategy-board-btn"
              onClick={() => onViewChange('strategy-board')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                currentView === 'strategy-board'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] font-bold shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522] dark:text-[#8B9892] dark:hover:text-[#E7ECE9]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Strategy Board</span>
            </button>
          )}

          {/* Alliance Pick Lists */}
          {canViewPickLists && (
            <button
              id="nav-picklists-btn"
              onClick={() => onViewChange('picklists')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                currentView === 'picklists'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522] dark:text-[#8B9892] dark:hover:text-[#E7ECE9]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Pick Lists</span>
            </button>
          )}

          {/* Pit Monitor */}
          {roleConfig.canAccessPit && (
            <button
              id="nav-pit-btn"
              onClick={() => onViewChange('pit')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                currentView === 'pit'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522] dark:text-[#8B9892] dark:hover:text-[#E7ECE9]'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Pit Monitor</span>
            </button>
          )}
        </nav>

        {/* Right: Thoughtfully Balanced Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Team Roster & Administration Link (Available for all logged-in members) */}
          {onOpenAdminModal && (
            <button
              id="open-admin-permissions-btn"
              onClick={onOpenAdminModal}
              title={roleConfig.canManagePermissions ? "Team Roster & Administration" : "Team Roster Directory"}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#F2F1EC] dark:hover:bg-[#222825] text-xs font-medium transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#68736D] dark:text-[#8B9892]" />
              <span className="hidden sm:inline">Roster</span>
              {roleConfig.canManagePermissions && pendingUsersCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#174A3A] text-white text-[10px] font-mono">
                  {pendingUsersCount}
                </span>
              )}
            </button>
          )}

          {/* Online Indicator (Minimal, Quiet) */}
          <div 
            className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium text-[#68736D] dark:text-[#8B9892]"
            title={isOnline ? 'Online • Real-time cloud sync' : 'Offline • Local cache active'}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#2F6B55]' : 'bg-amber-600'}`} />
            <span className="hidden lg:inline">{isOnline ? 'Synced' : 'Offline'}</span>
          </div>

          {/* Testing Mode Impersonation Pill */}
          {impersonatedTeam && (
            <div 
              id="testing-mode-active-pill"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs font-mono font-semibold animate-pulse"
              title={`Testing Mode active: Impersonating Team #${impersonatedTeam}`}
            >
              <FlaskConical className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>TEST: #{impersonatedTeam}</span>
              <button
                type="button"
                onClick={() => setImpersonatedTeam(null)}
                className="ml-1 p-0.5 rounded hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                title="Exit Testing Mode"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Theme Toggle */}
          <button
            id="theme-toggle-btn"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-1.5 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] text-[#68736D] hover:text-[#1F2522] dark:text-[#8B9892] dark:hover:text-[#E7ECE9] hover:bg-[#F2F1EC] dark:hover:bg-[#222825] transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Divider */}
          <div className="h-4 w-px bg-[#E3E4DF] dark:bg-[#29312E] mx-0.5" />

          {/* User Profile & Sign Out */}
          <div className="flex items-center gap-1.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="w-7 h-7 rounded-full object-cover border border-[#E3E4DF] dark:border-[#29312E]"
                referrerPolicy="no-referrer"
                title={`${user.displayName} (${user.email})`}
              />
            ) : (
              <div 
                className="w-7 h-7 rounded-full bg-[#174A3A] text-white font-medium text-xs flex items-center justify-center"
                title={`${user.displayName} (${user.email})`}
              >
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <button
              id="navbar-signout-btn"
              onClick={onSignOut}
              title="Sign Out"
              className="p-1.5 rounded-lg text-[#68736D] hover:text-[#1F2522] dark:text-[#8B9892] dark:hover:text-[#E7ECE9] hover:bg-[#F2F1EC] dark:hover:bg-[#222825] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>

      </div>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden border-t border-[#E3E4DF] dark:border-[#29312E] px-3 py-1.5 flex items-center justify-around gap-1 bg-[#F7F6F2] dark:bg-[#121514]">
        {roleConfig.canAccessScout && (
          <button
            onClick={() => onViewChange('scout')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium text-center ${
              currentView === 'scout'
                ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                : 'text-[#68736D] dark:text-[#8B9892]'
            }`}
          >
            Scout
          </button>
        )}
        {roleConfig.canAccessStrategy && (
          <button
            onClick={() => onViewChange('dashboard')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium text-center ${
              currentView === 'dashboard'
                ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                : 'text-[#68736D] dark:text-[#8B9892]'
            }`}
          >
            Analytics
          </button>
        )}
        {roleConfig.canAccessStrategyBoard && (
          <button
            onClick={() => onViewChange('strategy-board')}
            className={`flex-1 py-1.5 rounded-md text-xs font-bold text-center ${
              currentView === 'strategy-board'
                ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                : 'text-[#68736D] dark:text-[#8B9892]'
            }`}
          >
            Strategy Board
          </button>
        )}
        {canViewPickLists && (
          <button
            onClick={() => onViewChange('picklists')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium text-center ${
              currentView === 'picklists'
                ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                : 'text-[#68736D] dark:text-[#8B9892]'
            }`}
          >
            Pick Lists
          </button>
        )}
        {roleConfig.canAccessPit && (
          <button
            onClick={() => onViewChange('pit')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium text-center ${
              currentView === 'pit'
                ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#E7ECE9] shadow-xs'
                : 'text-[#68736D] dark:text-[#8B9892]'
            }`}
          >
            Pit Monitor
          </button>
        )}
      </div>
    </header>
  );
};
