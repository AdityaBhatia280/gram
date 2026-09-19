import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from './lib/firebase';
import { 
  syncUserProfile, 
  subscribeToUserProfile, 
  subscribeToAllTeamUsers, 
  logOut 
} from './lib/authService';
import { Navbar } from './components/Navbar';
import { ScoutForm } from './components/ScoutForm';
import { StrategyDashboard } from './components/StrategyDashboard';
import { PitMonitor } from './components/PitMonitor';
import { AlliancePickLists } from './components/AlliancePickLists';
import { StrategyWhiteboard } from './components/StrategyWhiteboard';
import { EventSelectorModal } from './components/EventSelectorModal';
import { QRCodeModal } from './components/QRCodeModal';
import { TeamDetailModal } from './components/TeamDetailModal';
import { LoginPage } from './components/LoginPage';
import { PendingApprovalView } from './components/PendingApprovalView';
import { AdminPermissionsModal } from './components/AdminPermissionsModal';
import { 
  ScoutingRecord, 
  TBATeam, 
  TBAMatch, 
  TeamAggregatedStats,
  AppUser,
  ROLE_PERMISSIONS,
  SUPER_ADMIN_EMAIL,
  TBAEventRankings,
  TBAEventOPRs,
  StatboticsEventPayload
} from './types';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { 
  subscribeToScoutingData, 
  aggregateTeamStats, 
  getLocalRecords 
} from './lib/scoutingStore';
import { 
  getEventTeams, 
  getEventMatches, 
  getEventRankings, 
  getEventOPRs, 
  getActiveEventKey 
} from './lib/tbaApi';
import { subscribeToGlobalActiveEvent } from './lib/globalEventService';
import {
  fetchStatboticsEventData,
  getCachedStatboticsEvent,
  getStatboticsTeamMap,
  getStatboticsMatchMap,
  fetchStatboticsTeamsArchive,
  deriveMatchPredictions,
  convertNormEpaToMatchEpa,
  StatboticsArchiveTeam,
  isStatboticsDisabled,
  subscribeToStatboticsDisabled
} from './lib/statboticsApi';

export default function App() {
  // Authentication State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  // Admin Pending Users tracking
  const [pendingUsersCount, setPendingUsersCount] = useState<number>(0);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false);
  const [isEventSelectorOpen, setIsEventSelectorOpen] = useState<boolean>(false);

  const [currentView, setCurrentView] = useState<'scout' | 'dashboard' | 'strategy-board' | 'pit' | 'picklists'>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '').replace('/', '');
      if (hash === 'scout' || hash === 'dashboard' || hash === 'strategy-board' || hash === 'pit' || hash === 'picklists') {
        return hash as any;
      }
      // On mobile devices, default to scout form
      if (window.innerWidth < 768) {
        return 'scout';
      }
    }
    return 'dashboard';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('radicubs_theme');
      if (saved) return saved === 'dark';
    }
    return false; // Default: White & Blue / Light Mode
  });
  const [activeEventKey, setActiveEventKey] = useState<string>(() => getActiveEventKey());
  const [scoutingRecords, setScoutingRecords] = useState<ScoutingRecord[]>(() => getLocalRecords());
  const [tbaTeams, setTbaTeams] = useState<TBATeam[]>([]);
  const [tbaMatches, setTbaMatches] = useState<TBAMatch[]>([]);
  const [tbaRankings, setTbaRankings] = useState<TBAEventRankings | null>(null);
  const [tbaOPRs, setTbaOPRs] = useState<TBAEventOPRs | null>(null);
  const [isLoadingTBA, setIsLoadingTBA] = useState<boolean>(true);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [tbaError, setTbaError] = useState<string | null>(null);
  const [statboticsDisabled, setStatboticsDisabledState] = useState<boolean>(() => isStatboticsDisabled());
  const [statboticsData, setStatboticsData] = useState<StatboticsEventPayload | null>(() => isStatboticsDisabled() ? null : getCachedStatboticsEvent(getActiveEventKey()));
  const [statboticsArchiveMap, setStatboticsArchiveMap] = useState<Record<string, StatboticsArchiveTeam>>({});
  const [isLoadingStatbotics, setIsLoadingStatbotics] = useState<boolean>(false);

  // Subscribe to real-time Statbotics killswitch toggle
  useEffect(() => {
    const unsub = subscribeToStatboticsDisabled((disabled) => {
      setStatboticsDisabledState(disabled);
      if (disabled) {
        setStatboticsData(null);
        setStatboticsArchiveMap({});
      }
    });
    return () => unsub();
  }, []);

  // Determine if Statbotics live data is unavailable or empty (strictly false if Statbotics features are disabled)
  const isStatboticsOffline = useMemo(() => {
    if (statboticsDisabled) return false;
    return !statboticsData || !Array.isArray(statboticsData.teamEvents) || statboticsData.teamEvents.length === 0;
  }, [statboticsData, statboticsDisabled]);

  // Pre-load Statbotics Historical Archive for resilient EPA calculation fallback
  useEffect(() => {
    if (statboticsDisabled) return;
    fetchStatboticsTeamsArchive()
      .then(map => {
        if (map && Object.keys(map).length > 0) {
          setStatboticsArchiveMap(map);
        }
      })
      .catch(e => console.warn('Statbotics archive sync notice:', e));
  }, [statboticsDisabled]);

  // Modals
  const [activeQRRecord, setActiveQRRecord] = useState<ScoutingRecord | null>(null);
  const [selectedTeamDetail, setSelectedTeamDetail] = useState<TeamAggregatedStats | null>(null);

  // Listen to Firebase Auth state
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsAuthLoading(true);
        try {
          // Sync or create profile document in Firestore
          const initialProfile = await syncUserProfile(user);
          setAppUser(initialProfile);

          // Real-time listener on user's permission doc
          unsubProfile = subscribeToUserProfile(user.uid, (profile) => {
            if (profile) {
              setAppUser(profile);
            }
          });
        } catch (err) {
          console.warn('Notice syncing user profile (using local user profile):', err);
          const email = (user.email || '').toLowerCase().trim();
          const isSuperAdmin = email === SUPER_ADMIN_EMAIL.toLowerCase().trim();
          setAppUser({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || (email ? email.split('@')[0] : 'FRC Team Member'),
            photoURL: user.photoURL || '',
            role: isSuperAdmin ? 'admin' : 'pending',
            status: isSuperAdmin ? 'approved' : 'pending',
            requestedRole: 'scouter',
            canViewPickList: isSuperAdmin,
            createdAt: Date.now(),
            lastLoginAt: Date.now()
          });
        } finally {
          setIsAuthLoading(false);
        }
      } else {
        if (unsubProfile) unsubProfile();
        // Check if demo session is active in this browser tab
        if (typeof window !== 'undefined' && sessionStorage.getItem('radicubs_demo_active') === 'true') {
          const demoAdmin: AppUser = {
            uid: 'demo_lead_7503',
            email: 'adityabhatia280@gmail.com',
            displayName: 'Aditya (Lead Admin)',
            role: 'admin',
            status: 'approved',
            canViewPickList: true,
            createdAt: Date.now(),
            updatedAt: Date.now()
          };
          setAppUser(demoAdmin);
        } else {
          setAppUser(null);
        }
        setIsAuthLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const handleDemoLogin = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('radicubs_demo_active', 'true');
    }
    const demoAdmin: AppUser = {
      uid: 'demo_lead_7503',
      email: 'adityabhatia280@gmail.com',
      displayName: 'Aditya (Lead Admin)',
      role: 'admin',
      status: 'approved',
      canViewPickList: true,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setAppUser(demoAdmin);
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('radicubs_demo_active');
    }
    setAppUser(null);
    logOut();
  };

  // If logged-in user is admin/captain/super-admin, listen to all team members for pending approval count
  useEffect(() => {
    if (appUser?.role === 'admin' || appUser?.role === 'captain' || appUser?.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
      const unsub = subscribeToAllTeamUsers((users) => {
        const pending = users.filter(u => u.status === 'pending').length;
        setPendingUsersCount(pending);
      });
      return () => unsub();
    } else {
      setPendingUsersCount(0);
    }
  }, [appUser?.role, appUser?.email]);

  // Enforce role-based station view rules
  useEffect(() => {
    if (!appUser || appUser.status !== 'approved') return;

    const perms = ROLE_PERMISSIONS[appUser.role];
    const canAccessPicklists = perms?.canManagePickList || appUser.role === 'admin' || appUser.role === 'captain' || appUser.role === 'strategist' || appUser.role === 'viewer' || appUser.canViewPickList;

    if (appUser.role === 'scouter' && currentView !== 'scout') {
      handleViewChange('scout');
    } else if (appUser.role === 'pit' && currentView !== 'pit' && currentView !== 'scout') {
      handleViewChange('pit');
    } else if (appUser.role === 'viewer' && currentView !== 'dashboard' && currentView !== 'strategy-board' && currentView !== 'picklists') {
      handleViewChange('dashboard');
    } else if (currentView === 'picklists' && !canAccessPicklists) {
      handleViewChange('dashboard');
    }
  }, [appUser?.role, appUser?.status, appUser?.canViewPickList, currentView]);

  // Sync hash routing with view state
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').replace('/', '');
      if (hash === 'scout' || hash === 'dashboard' || hash === 'strategy-board' || hash === 'pit' || hash === 'picklists') {
        // Check permissions
        if (appUser && appUser.status === 'approved') {
          const perms = ROLE_PERMISSIONS[appUser.role];
          const canAccessPicklists = perms?.canManagePickList || appUser.role === 'admin' || appUser.role === 'captain' || appUser.role === 'strategist' || appUser.role === 'viewer' || appUser.canViewPickList;

          if (hash === 'scout' && !perms?.canAccessScout) return;
          if (hash === 'pit' && !perms?.canAccessPit) return;
          if (hash === 'dashboard' && !perms?.canAccessStrategy) return;
          if (hash === 'strategy-board' && perms?.canAccessStrategyBoard === false) return;
          if (hash === 'picklists' && !canAccessPicklists) return;
        }
        setCurrentView(hash as any);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [appUser]);

  const handleViewChange = (view: 'scout' | 'dashboard' | 'strategy-board' | 'pit' | 'picklists') => {
    // Check permission
    if (appUser && appUser.status === 'approved') {
      const perms = ROLE_PERMISSIONS[appUser.role];
      const canAccessPicklists = perms?.canManagePickList || appUser.role === 'admin' || appUser.role === 'captain' || appUser.role === 'strategist' || appUser.role === 'viewer' || appUser.canViewPickList;

      if (view === 'scout' && !perms?.canAccessScout) return;
      if (view === 'pit' && !perms?.canAccessPit) return;
      if (view === 'dashboard' && !perms?.canAccessStrategy) return;
      if (view === 'strategy-board' && perms?.canAccessStrategyBoard === false) return;
      if (view === 'picklists' && !canAccessPicklists) return;
    }

    setCurrentView(view);
    if (typeof window !== 'undefined') {
      window.location.hash = view;
    }
  };

  // Set up real-time listener on Firestore collection 'scouting_data_2026' for the active event
  useEffect(() => {
    const unsubscribe = subscribeToScoutingData(activeEventKey, (records) => {
      setScoutingRecords(records);
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [activeEventKey]);

  // Fetch TBA event teams and match schedule dynamically for active event (live directly from TBA and Statbotics)
  const loadTBAData = useCallback(async (eventKeyToLoad?: string) => {
    const key = (eventKeyToLoad || activeEventKey).toLowerCase().trim();
    setIsLoadingTBA(true);
    setIsLoadingStatbotics(true);

    // Fetch Statbotics in parallel if not disabled (client-side cached in localStorage)
    if (!statboticsDisabled) {
      fetchStatboticsEventData(key)
        .then(sb => {
          setStatboticsData(sb);
        })
        .catch(err => {
          console.warn('Statbotics sync notice:', err);
          setStatboticsData(null);
        })
        .finally(() => {
          setIsLoadingStatbotics(false);
        });
    } else {
      setIsLoadingStatbotics(false);
      setStatboticsData(null);
    }

    try {
      const [teams, matches, rankings, oprs] = await Promise.all([
        getEventTeams(key),
        getEventMatches(key),
        getEventRankings(key),
        getEventOPRs(key)
      ]);
      setTbaTeams(teams);
      setTbaMatches(matches);
      setTbaRankings(rankings);
      setTbaOPRs(oprs);
      setLastSyncTime(new Date());

      if (teams.length === 0) {
        setTbaError(`The Blue Alliance returned 0 teams for event "${key}". Roster or schedule may not be published yet.`);
      } else {
        setTbaError(null);
      }
    } catch (err: any) {
      console.warn('TBA live sync error:', err);
      setTbaError(err?.message || 'Could not reach The Blue Alliance API');
    } finally {
      setIsLoadingTBA(false);
    }
  }, [activeEventKey]);

  // Initial load and periodic 30-second auto-update from The Blue Alliance
  useEffect(() => {
    loadTBAData(activeEventKey);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        loadTBAData(activeEventKey);
      }
    }, 30000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadTBAData(activeEventKey);
      }
    };

    const handleTBAKeyChanged = () => {
      loadTBAData(activeEventKey);
    };

    const handleImpersonationChanged = () => {
      const currentKey = getActiveEventKey();
      setActiveEventKey(currentKey);
      loadTBAData(currentKey);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('tbaKeyChanged', handleTBAKeyChanged);
    window.addEventListener('teamImpersonationChanged', handleImpersonationChanged);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('tbaKeyChanged', handleTBAKeyChanged);
      window.removeEventListener('teamImpersonationChanged', handleImpersonationChanged);
    };
  }, [activeEventKey, loadTBAData]);

  // Sync active event key if changed globally in Firestore by Primary Admin or anywhere in the window
  useEffect(() => {
    // 1. Listen to real-time global active event updates from Firestore (changes event for everyone!)
    const unsubGlobal = subscribeToGlobalActiveEvent((remoteKey) => {
      const cleanRemote = remoteKey.trim().toLowerCase();
      if (cleanRemote && cleanRemote !== activeEventKey.toLowerCase()) {
        setActiveEventKey(cleanRemote);
        loadTBAData(cleanRemote);
      }
    });

    // 2. Local window event listener
    const handleKeyChanged = (e: Event) => {
      const custom = e as CustomEvent<{ eventKey: string }>;
      const newKey = custom.detail?.eventKey || getActiveEventKey();
      if (newKey && newKey.toLowerCase() !== activeEventKey.toLowerCase()) {
        setActiveEventKey(newKey);
        loadTBAData(newKey);
      }
    };
    window.addEventListener('eventKeyChanged', handleKeyChanged);

    return () => {
      unsubGlobal();
      window.removeEventListener('eventKeyChanged', handleKeyChanged);
    };
  }, [activeEventKey, loadTBAData]);

  // Manage Dark / Light theme
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0B0E14');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#ffffff');
      }
    }
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('radicubs_theme', next ? 'dark' : 'light');
      }
      return next;
    });
  };

  // Compute Statbotics Team Map from live event payload
  const statboticsTeamMap = useMemo(() => {
    return getStatboticsTeamMap(statboticsData?.teamEvents || []);
  }, [statboticsData]);

  // Compute aggregated team stats reactively (blending Scouting, TBA OPR, and Statbotics EPA)
  const teamsAggregated = useMemo(() => {
    const base = aggregateTeamStats(scoutingRecords, tbaTeams, tbaRankings, tbaOPRs);
    if (statboticsDisabled) {
      return base;
    }
    return base.map(t => {
      const sb = statboticsTeamMap[t.team_number];
      const archiveRecord = statboticsArchiveMap[t.team_number];

      // Tier 1: Live Statbotics API EPA
      let epa = sb?.epa?.breakdown?.total_points ?? sb?.epa?.total_points?.mean;
      let autoEpa = sb?.epa?.breakdown?.auto_points;
      let teleopEpa = sb?.epa?.breakdown?.teleop_points;
      let endgameEpa = sb?.epa?.breakdown?.endgame_points;
      let rank = sb?.record?.qual?.rank;
      let winrate = sb?.record?.qual?.winrate;
      let source: 'live' | 'opr' | 'archive' | 'scouted' | undefined = undefined;

      if (epa != null) {
        source = 'live';
      } else if (t.tba_opr != null && t.tba_opr > 0) {
        // Tier 2: TBA OPR (Empirical Expected Points Added per match at this event)
        epa = Math.round(t.tba_opr * 10) / 10;
        source = 'opr';
      } else if (archiveRecord) {
        // Tier 3: Statbotics Historical Archive EPA
        const bestNorm = archiveRecord.norm_epa_recent || archiveRecord.norm_epa;
        if (bestNorm) {
          epa = convertNormEpaToMatchEpa(bestNorm);
          source = 'archive';
        }
        if (winrate == null && archiveRecord.winrate != null) {
          winrate = archiveRecord.winrate;
        }
      } else if (t.matches_scouted > 0 && t.avg_total_fuel > 0) {
        // Tier 4: Scouted matches avg
        epa = Math.round(t.avg_total_fuel * 10) / 10;
        autoEpa = Math.round(t.avg_auto_fuel * 10) / 10;
        teleopEpa = Math.round(t.avg_teleop_fuel * 10) / 10;
        endgameEpa = Math.round((t.teleop_climb_rate > 50 ? 10 : 0) * 10) / 10;
        source = 'scouted';
      }

      // If overall EPA exists but breakdown was missing (e.g. from OPR or archive), extrapolate typical ratios
      if (epa != null && autoEpa == null && teleopEpa == null) {
        if (t.matches_scouted > 0 && t.avg_total_fuel > 0) {
          autoEpa = Math.round(t.avg_auto_fuel * 10) / 10;
          teleopEpa = Math.round(t.avg_teleop_fuel * 10) / 10;
          endgameEpa = Math.round((t.teleop_climb_rate > 50 ? 10 : 0) * 10) / 10;
        } else {
          autoEpa = Math.round(epa * 0.22 * 10) / 10;
          teleopEpa = Math.round(epa * 0.63 * 10) / 10;
          endgameEpa = Math.round(epa * 0.15 * 10) / 10;
        }
      }

      return {
        ...t,
        statbotics_epa: epa,
        statbotics_auto_epa: autoEpa,
        statbotics_teleop_epa: teleopEpa,
        statbotics_endgame_epa: endgameEpa,
        statbotics_rank: rank,
        statbotics_winrate: winrate,
        statbotics_source: source
      };
    });
  }, [scoutingRecords, tbaTeams, tbaRankings, tbaOPRs, statboticsTeamMap, statboticsArchiveMap, statboticsDisabled]);

  // Compute Statbotics Match Map (using live predictions when available, falling back to derived predictions)
  const statboticsMatchMap = useMemo(() => {
    if (statboticsDisabled) return {};
    const liveMap = getStatboticsMatchMap(statboticsData?.matches || []);
    const hasLivePreds = Object.values(liveMap).some(m => m.pred != null);
    if (hasLivePreds) return liveMap;

    if (tbaMatches.length > 0 && teamsAggregated.length > 0) {
      return deriveMatchPredictions(tbaMatches, teamsAggregated);
    }
    return liveMap;
  }, [statboticsData, tbaMatches, teamsAggregated, statboticsDisabled]);

  // Handle quick action from dashboard to scout a specific team
  const handleScoutSpecificTeam = (teamNumber: string) => {
    if (appUser && ROLE_PERMISSIONS[appUser.role]?.canAccessScout) {
      handleViewChange('scout');
    }
  };

  // 1. Loading Splash Screen
  if (isAuthLoading) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center p-6 ${
        isDark ? 'bg-[#0F172A] text-slate-100' : 'bg-[#FAFAFA] text-[#0F172A]'
      }`}>
        <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 shadow-accent-lg mb-4 flex items-center justify-center">
          <img 
            src="/Radicubs%20Robotics.png" 
            alt="Radicubs 7503" 
            className="w-full h-full object-contain animate-pulse"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
          <div className="w-3.5 h-3.5 border-2 border-[#0052FF] border-t-transparent rounded-full animate-spin" />
          <span>Verifying team credentials...</span>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated: Google Login Portal
  if (!firebaseUser || !appUser) {
    return <LoginPage />;
  }

  // 3. Authenticated but Pending or Suspended Approval
  if (appUser.status !== 'approved') {
    return <PendingApprovalView user={appUser} />;
  }

  // 4. Approved User: Main Station Interface with Role Gating
  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-200 ${
      isDark ? 'bg-[#0F172A] text-slate-100' : 'bg-[#FAFAFA] text-[#0F172A]'
    }`}>
      
      {/* Universal Radicubs Header Navigation */}
      <Navbar
        currentView={currentView}
        onViewChange={handleViewChange}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        recordCount={scoutingRecords.length}
        user={appUser}
        onSignOut={handleSignOut}
        onOpenAdminModal={() => setIsAdminModalOpen(true)}
        pendingUsersCount={pendingUsersCount}
        onOpenEventSelector={() => setIsEventSelectorOpen(true)}
        activeEventKey={activeEventKey}
        onRefreshTBA={() => loadTBAData(activeEventKey)}
        isLoadingTBA={isLoadingTBA}
        lastSyncTime={lastSyncTime}
        tbaTeamsCount={tbaTeams.length}
        tbaError={tbaError}
        isStatboticsOffline={isStatboticsOffline}
        isLoadingStatbotics={isLoadingStatbotics}
        statboticsDisabled={statboticsDisabled}
      />

      {/* TBA Live Empty/Warning Banner - Strict Live Mode: No Mock Data */}
      {tbaTeams.length === 0 && !isLoadingTBA && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>The Blue Alliance live query:</strong> 0 teams or match schedule found for event <code className="font-mono font-bold bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">{activeEventKey}</code>. 
              (No fallback or synthetic data is substituted).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadTBAData(activeEventKey)}
              className="px-2.5 py-1 rounded bg-[#174A3A] hover:bg-[#133E31] text-white font-medium text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry TBA</span>
            </button>
            <button
              onClick={() => setIsEventSelectorOpen(true)}
              className="px-2.5 py-1 rounded border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] hover:bg-stone-50 dark:hover:bg-stone-900 font-medium text-[11px] transition-colors cursor-pointer text-stone-800 dark:text-stone-200"
            >
              Select Another Event
            </button>
          </div>
        </div>
      )}

      {/* Main View Switcher (Enforced by Role Permissions) */}
      <div className="flex-1">
        {currentView === 'scout' && ROLE_PERMISSIONS[appUser.role]?.canAccessScout && (
          <ScoutForm
            matches={tbaMatches}
            teams={tbaTeams}
            teamsData={teamsAggregated}
            currentUser={appUser}
            defaultScouterName={appUser.displayName}
            onOpenQR={(record) => setActiveQRRecord(record)}
            onRecordSaved={(record) => {
              setScoutingRecords(prev => [record, ...prev.filter(r => r.id !== record.id)]);
            }}
            activeEventKey={activeEventKey}
            onOpenEventSelector={() => setIsEventSelectorOpen(true)}
          />
        )}

        {currentView === 'dashboard' && ROLE_PERMISSIONS[appUser.role]?.canAccessStrategy && (
          <StrategyDashboard
            teamsData={teamsAggregated}
            onSelectTeam={(team) => setSelectedTeamDetail(team)}
            onScoutTeam={handleScoutSpecificTeam}
            onRefreshTBA={() => loadTBAData(activeEventKey)}
            isLoadingTBA={isLoadingTBA}
            activeEventKey={activeEventKey}
            matchesCount={tbaMatches.length}
            isStatboticsOffline={isStatboticsOffline}
            isLoadingStatbotics={isLoadingStatbotics}
            statboticsDisabled={statboticsDisabled}
          />
        )}

        {currentView === 'strategy-board' && (ROLE_PERMISSIONS[appUser.role]?.canAccessStrategyBoard ?? true) && (
          <StrategyWhiteboard
            currentUser={appUser}
            activeEventKey={activeEventKey}
            matches={tbaMatches}
            teamsData={teamsAggregated}
            tbaTeams={tbaTeams}
            statboticsData={statboticsData}
          />
        )}

        {currentView === 'picklists' && (ROLE_PERMISSIONS[appUser.role]?.canAccessPickList || appUser.role === 'admin' || appUser.role === 'captain' || appUser.role === 'strategist' || appUser.role === 'viewer' || appUser.canViewPickList) && (
          <AlliancePickLists
            currentUser={appUser}
            teamsData={teamsAggregated}
            tbaTeams={tbaTeams}
            onSelectTeam={(team) => setSelectedTeamDetail(team)}
            activeEventKey={activeEventKey}
            onOpenEventSelector={() => setIsEventSelectorOpen(true)}
          />
        )}

        {currentView === 'pit' && ROLE_PERMISSIONS[appUser.role]?.canAccessPit && (
          <PitMonitor
            teamsData={teamsAggregated}
            tbaTeams={tbaTeams}
            matches={tbaMatches}
            onSelectTeam={(team) => setSelectedTeamDetail(team)}
            onOpenEventSelector={() => setIsEventSelectorOpen(true)}
            activeEventKey={activeEventKey}
            statboticsMatches={statboticsMatchMap}
            statboticsDisabled={statboticsDisabled}
          />
        )}
      </div>

      {/* Dynamic FRC Event Selector Modal */}
      <EventSelectorModal
        isOpen={isEventSelectorOpen}
        activeEventKey={activeEventKey}
        currentUser={appUser}
        onClose={() => setIsEventSelectorOpen(false)}
        onSelectEvent={(newKey) => {
          const clean = newKey.trim().toLowerCase();
          setActiveEventKey(clean);
          setIsEventSelectorOpen(false);
          loadTBAData(clean);
        }}
      />

      {/* Offline QR Code Display Modal */}
      <QRCodeModal
        isOpen={Boolean(activeQRRecord)}
        onClose={() => setActiveQRRecord(null)}
        record={activeQRRecord}
      />

      {/* Team Deep Dive Detail Modal */}
      <TeamDetailModal
        team={selectedTeamDetail}
        onClose={() => setSelectedTeamDetail(null)}
        onScoutTeam={handleScoutSpecificTeam}
        statboticsDisabled={statboticsDisabled}
        onAddToPicklist={() => {
          if (ROLE_PERMISSIONS[appUser.role]?.canAccessPickList || appUser.role === 'admin' || appUser.role === 'captain' || appUser.role === 'strategist' || appUser.role === 'viewer' || appUser.canViewPickList) {
            handleViewChange('picklists');
          } else if (ROLE_PERMISSIONS[appUser.role]?.canAccessStrategy) {
            handleViewChange('dashboard');
          }
        }}
      />

      {/* Admin Permissions & Team Access Management Modal */}
      {isAdminModalOpen && (
        <AdminPermissionsModal
          currentUser={appUser}
          activeEventKey={activeEventKey}
          teams={tbaTeams}
          matches={tbaMatches}
          onClose={() => setIsAdminModalOpen(false)}
          statboticsDisabled={statboticsDisabled}
          onToggleStatboticsDisabled={(disabled) => {
            setStatboticsDisabledState(disabled);
          }}
          onDataReset={() => {
            setScoutingRecords([]);
            loadTBAData(activeEventKey);
          }}
        />
      )}

    </div>
  );
}
