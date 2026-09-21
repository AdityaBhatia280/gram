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
  Lock,
  Settings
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
  onOpenSettings?: () => void;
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
  onOpenSettings,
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
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState<boolean>(false);
  const profileMenuRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    if (isProfileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isProfileMenuOpen]);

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
    <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#1d1d1f]/85 backdrop-blur-xl border-b border-[#d6d6d6]/60 dark:border-white/10 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        
        {/* Left: App Logo, Name & Event Badge */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-full bg-white dark:bg-[#2c2c2e] border border-[#d6d6d6]/70 dark:border-white/10 p-1 flex items-center justify-center shadow-xs shrink-0">
            <img 
              src="/Radicubs%20Robotics.png" 
              alt="Radicubs 7503" 
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-[#1d1d1f] dark:text-white tracking-tight">
              {impersonatedTeam ? getActiveHomeTeamName() : 'Radicubs'}
            </span>
            <span className="text-[11px] font-mono font-medium text-[#707070] dark:text-[#a1a1a6] bg-[#f5f5f7] dark:bg-white/5 px-2 py-0.5 rounded-full">
              #{impersonatedTeam || '7503'}
            </span>

            {impersonatedTeam && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30">
                TEST MODE
              </span>
            )}

            <span className="text-[#d6d6d6] dark:text-white/20 mx-0.5">•</span>

            {/* Apple Ghost Pill: Active Event */}
            <button
              type="button"
              onClick={onOpenEventSelector}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-[#1d1d1f] dark:text-white bg-[#f5f5f7] dark:bg-white/5 hover:bg-[#e8e8ed] dark:hover:bg-white/10 border border-[#d6d6d6]/50 dark:border-white/10 transition-all cursor-pointer shadow-xs"
              title={
                isPrimaryAdmin(user)
                  ? "Primary Admin: Change competition event (updates for all team members)"
                  : "Active competition event (Controlled by Primary Admin). Click to view dates and schedule."
              }
            >
              <Calendar className="w-3.5 h-3.5 text-[#707070] dark:text-[#a1a1a6]" />
              <span className="font-mono uppercase text-[11px] font-semibold tracking-wide">{activeEventKey}</span>
              {isPrimaryAdmin(user) ? (
                <ChevronDown className="w-3 h-3 text-[#707070] dark:text-[#a1a1a6]" />
              ) : (
                <Lock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
              )}
            </button>

            {/* TBA Live Indicator & Manual Refresh */}
            {onRefreshTBA && (
              <div className="flex items-center gap-1 pl-0.5">
                <button
                  type="button"
                  onClick={onRefreshTBA}
                  disabled={isLoadingTBA}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium border border-[#d6d6d6]/50 dark:border-white/10 bg-[#f5f5f7] dark:bg-white/5 hover:bg-[#e8e8ed] dark:hover:bg-white/10 text-[#1d1d1f] dark:text-white transition-all cursor-pointer shadow-xs"
                  title={
                    isLoadingTBA
                      ? 'Fetching live data directly from The Blue Alliance...'
                      : tbaTeamsCount > 0
                      ? `TBA Live: ${tbaTeamsCount} teams loaded directly from The Blue Alliance. Auto-updates every 30s. Click to refresh now.`
                      : `TBA: No teams found for ${activeEventKey}. Click to retry.`
                  }
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                    isLoadingTBA 
                      ? 'bg-amber-500 animate-ping' 
                      : tbaTeamsCount > 0 
                      ? 'bg-[#34c759]' 
                      : 'bg-[#ff9500]'
                  }`} />
                  <span className="hidden sm:inline font-semibold">TBA</span>
                  <RefreshCw className={`w-2.5 h-2.5 text-[#707070] dark:text-[#a1a1a6] ${isLoadingTBA ? 'animate-spin' : ''}`} />
                </button>
              </div>
            )}

            {/* Persistent Match 13 xP Offline / Online Indicator */}
            {!isFeatureDisabled && (
              <div className="flex items-center gap-1 pl-0.5">
                <span
                  id="navbar-match13-status-indicator"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium border border-[#d6d6d6]/50 dark:border-white/10 bg-[#f5f5f7] dark:bg-white/5 text-[#1d1d1f] dark:text-white select-none shadow-xs"
                  title={
                    isFeatureLoading
                      ? 'Fetching Match 13 data...'
                      : isFeatureOffline
                      ? `Match 13 xP metrics are currently offline (event unpopulated for ${activeEventKey}). Using calibrated OPR/historical fallbacks.`
                      : 'Match 13 live xP & predictions connected'
                  }
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                    isFeatureLoading
                      ? 'bg-amber-500 animate-ping'
                      : isFeatureOffline
                      ? 'bg-[#ff9500] animate-pulse'
                      : 'bg-[#34c759]'
                  }`} />
                  <span className="font-semibold tracking-tight">
                    {isFeatureOffline ? 'xP Offline' : 'xP Live'}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Center: Apple Segmented Pill Navigation Tabs */}
        <nav className="hidden md:inline-flex items-center gap-0.5 bg-[#e8e8ed]/80 dark:bg-white/10 p-1 rounded-full border border-[#d6d6d6]/40 dark:border-white/5 shadow-xs">
          {/* Scout Form */}
          {roleConfig.canAccessScout && (
            <button
              id="nav-scout-btn"
              onClick={() => onViewChange('scout')}
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                currentView === 'scout'
                  ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                  : 'text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 font-medium'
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
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                currentView === 'dashboard'
                  ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                  : 'text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 font-medium'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Strategy</span>
              {recordCount > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-semibold ${
                  currentView === 'dashboard'
                    ? 'bg-[#0071e3]/10 text-[#0071e3] dark:bg-[#0071e3]/25 dark:text-[#64b5f6]'
                    : 'bg-[#d6d6d6]/60 text-[#707070] dark:bg-white/10 dark:text-[#a1a1a6]'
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
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                currentView === 'strategy-board'
                  ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                  : 'text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 font-medium'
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
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                currentView === 'picklists'
                  ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                  : 'text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 font-medium'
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
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                currentView === 'pit'
                  ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                  : 'text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 font-medium'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Pit Monitor</span>
            </button>
          )}
        </nav>

        {/* Right: Thoughtfully Balanced Apple-style Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Team Roster & Administration Link */}
          {onOpenAdminModal && (
            <button
              id="open-admin-permissions-btn"
              onClick={onOpenAdminModal}
              title={roleConfig.canManagePermissions ? "Team Roster & Administration" : "Team Roster Directory"}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#d6d6d6]/60 dark:border-white/10 bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white hover:bg-[#f5f5f7] dark:hover:bg-[#38383a] text-xs font-medium transition-all shadow-xs cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#707070] dark:text-[#a1a1a6]" />
              <span className="hidden sm:inline">Roster</span>
              {roleConfig.canManagePermissions && pendingUsersCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#0071e3] text-white text-[10px] font-mono font-bold">
                  {pendingUsersCount}
                </span>
              )}
            </button>
          )}

          {/* Online Indicator (Minimal, Quiet) */}
          <div 
            className="flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium text-[#707070] dark:text-[#a1a1a6]"
            title={isOnline ? 'Online • Real-time cloud sync' : 'Offline • Local cache active'}
          >
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-[#34c759]' : 'bg-[#ff9500]'}`} />
            <span className="hidden lg:inline">{isOnline ? 'Synced' : 'Offline'}</span>
          </div>

          {/* Testing Mode Impersonation Pill */}
          {impersonatedTeam && (
            <div 
              id="testing-mode-active-pill"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-mono font-semibold"
              title={`Testing Mode active: Impersonating Team #${impersonatedTeam}`}
            >
              <FlaskConical className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>TEST: #{impersonatedTeam}</span>
              <button
                type="button"
                onClick={() => setImpersonatedTeam(null)}
                className="ml-1 p-0.5 rounded-full hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                title="Exit Testing Mode"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Settings Button */}
          <button
            id="navbar-settings-btn"
            onClick={onOpenSettings}
            title="Settings & Audio Preferences"
            className="w-8 h-8 rounded-full border border-[#d6d6d6]/60 dark:border-white/10 bg-white dark:bg-[#2c2c2e] text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-[#f5f5f7] dark:hover:bg-[#38383a] transition-all flex items-center justify-center shadow-xs cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          {/* Theme Toggle */}
          <button
            id="theme-toggle-btn"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-8 h-8 rounded-full border border-[#d6d6d6]/60 dark:border-white/10 bg-white dark:bg-[#2c2c2e] text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-[#f5f5f7] dark:hover:bg-[#38383a] transition-all flex items-center justify-center shadow-xs cursor-pointer"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {/* Divider */}
          <div className="h-4 w-px bg-[#d6d6d6]/60 dark:border-white/10 mx-0.5" />

          {/* User Profile & Dropdown Menu */}
          <div className="relative flex items-center" ref={profileMenuRef}>
            <button
              id="navbar-profile-btn"
              onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
              className="flex items-center gap-1.5 p-0.5 rounded-full hover:ring-2 hover:ring-[#0071e3]/30 transition-all cursor-pointer focus:outline-none"
              title={`${user.displayName} (${user.email}) • Click for Profile & Settings`}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  className="w-7 h-7 rounded-full object-cover border border-[#d6d6d6]/60 dark:border-white/10 shadow-xs"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div 
                  className="w-7 h-7 rounded-full bg-[#0071e3] text-white font-medium text-xs flex items-center justify-center shadow-xs"
                >
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}
            </button>

            {/* Profile Dropdown Popover */}
            {isProfileMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-[#1d1d1f] rounded-[22px] border border-[#d6d6d6]/70 dark:border-white/10 shadow-xl py-2 z-50 animate-in fade-in duration-150">
                {/* User Identity Header */}
                <div className="px-4 py-2.5 border-b border-[#d6d6d6]/40 dark:border-white/5">
                  <div className="text-xs font-bold text-[#1d1d1f] dark:text-white truncate">
                    {user.displayName}
                  </div>
                  <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6] truncate">
                    {user.email}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#0071e3]/10 text-[#0071e3]">
                    <span>Role: {user.role.toUpperCase()}</span>
                  </div>
                </div>

                {/* Menu Items */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onOpenSettings?.();
                    }}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-[#1d1d1f] dark:text-white hover:bg-[#f5f5f7] dark:hover:bg-white/5 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#0071e3]" />
                    <span>Settings & Audio</span>
                  </button>

                  {(user.role === 'admin' || user.role === 'captain') && onOpenAdminModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        onOpenAdminModal();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-[#1d1d1f] dark:text-white hover:bg-[#f5f5f7] dark:hover:bg-white/5 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#ff9500]" />
                      <span>Admin Console</span>
                    </button>
                  )}

                  {onOpenEventSelector && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        onOpenEventSelector();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-[#1d1d1f] dark:text-white hover:bg-[#f5f5f7] dark:hover:bg-white/5 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#34c759]" />
                      <span>Change Active Event</span>
                    </button>
                  )}

                  <div className="h-px bg-[#d6d6d6]/40 dark:border-white/5 my-1" />

                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-[#ff3b30] hover:bg-[#ff3b30]/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}

            <button
              id="navbar-signout-btn"
              onClick={onSignOut}
              title="Sign Out"
              className="ml-1 w-8 h-8 rounded-full text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-[#e8e8ed] dark:hover:bg-white/10 transition-all flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>

      </div>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden border-t border-[#d6d6d6]/60 dark:border-white/10 px-3 py-1.5 flex items-center justify-around gap-1 bg-white/90 dark:bg-[#1d1d1f]/90 backdrop-blur-xl">
        {roleConfig.canAccessScout && (
          <button
            onClick={() => onViewChange('scout')}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium text-center transition-all ${
              currentView === 'scout'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white shadow-xs font-semibold'
                : 'text-[#707070] dark:text-[#a1a1a6]'
            }`}
          >
            Scout
          </button>
        )}
        {roleConfig.canAccessStrategy && (
          <button
            onClick={() => onViewChange('dashboard')}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium text-center transition-all ${
              currentView === 'dashboard'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white shadow-xs font-semibold'
                : 'text-[#707070] dark:text-[#a1a1a6]'
            }`}
          >
            Analytics
          </button>
        )}
        {roleConfig.canAccessStrategyBoard && (
          <button
            onClick={() => onViewChange('strategy-board')}
            className={`flex-1 py-1.5 rounded-full text-xs font-bold text-center transition-all ${
              currentView === 'strategy-board'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white shadow-xs font-semibold'
                : 'text-[#707070] dark:text-[#a1a1a6]'
            }`}
          >
            Playbook
          </button>
        )}
        {canViewPickLists && (
          <button
            onClick={() => onViewChange('picklists')}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium text-center transition-all ${
              currentView === 'picklists'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white shadow-xs font-semibold'
                : 'text-[#707070] dark:text-[#a1a1a6]'
            }`}
          >
            Pick Lists
          </button>
        )}
        {roleConfig.canAccessPit && (
          <button
            onClick={() => onViewChange('pit')}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium text-center transition-all ${
              currentView === 'pit'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white shadow-xs font-semibold'
                : 'text-[#707070] dark:text-[#a1a1a6]'
            }`}
          >
            Pit Monitor
          </button>
        )}
      </div>
    </header>
  );
};
