import React, { useState, useEffect, useMemo } from 'react';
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
import { QRCodeModal } from './components/QRCodeModal';
import { QRScannerModal } from './components/QRScannerModal';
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
  ROLE_PERMISSIONS
} from './types';
import { 
  subscribeToScoutingData, 
  aggregateTeamStats, 
  getLocalRecords 
} from './lib/scoutingStore';
import { getEventTeams, getEventMatches } from './lib/tbaApi';

export default function App() {
  // Authentication State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  // Admin Pending Users tracking
  const [pendingUsersCount, setPendingUsersCount] = useState<number>(0);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false);

  const [currentView, setCurrentView] = useState<'scout' | 'dashboard' | 'pit'>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '').replace('/', '');
      if (hash === 'scout' || hash === 'dashboard' || hash === 'pit') {
        return hash;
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
    return false; // Default: White & Green
  });
  const [scoutingRecords, setScoutingRecords] = useState<ScoutingRecord[]>(() => getLocalRecords());
  const [tbaTeams, setTbaTeams] = useState<TBATeam[]>([]);
  const [tbaMatches, setTbaMatches] = useState<TBAMatch[]>([]);
  const [isLoadingTBA, setIsLoadingTBA] = useState<boolean>(true);

  // Modals
  const [activeQRRecord, setActiveQRRecord] = useState<ScoutingRecord | null>(null);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState<boolean>(false);
  const [selectedTeamDetail, setSelectedTeamDetail] = useState<TeamAggregatedStats | null>(null);

  // Listen to Firebase Auth state
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          // Sync or create profile document
          const initialProfile = await syncUserProfile(user);
          setAppUser(initialProfile);

          // Real-time listener on user's permission doc
          unsubProfile = subscribeToUserProfile(user.uid, (profile) => {
            if (profile) {
              setAppUser(profile);
            }
          });
        } catch (err) {
          console.error('Error syncing user profile:', err);
        } finally {
          setIsAuthLoading(false);
        }
      } else {
        if (unsubProfile) unsubProfile();
        setAppUser(null);
        setIsAuthLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  // If logged-in user is admin, listen to all team members for pending approval count
  useEffect(() => {
    if (appUser?.role === 'admin') {
      const unsub = subscribeToAllTeamUsers((users) => {
        const pending = users.filter(u => u.status === 'pending').length;
        setPendingUsersCount(pending);
      });
      return () => unsub();
    } else {
      setPendingUsersCount(0);
    }
  }, [appUser?.role]);

  // Enforce role-based station view rules
  useEffect(() => {
    if (!appUser || appUser.status !== 'approved') return;

    const perms = ROLE_PERMISSIONS[appUser.role];
    if (appUser.role === 'scouter' && currentView !== 'scout') {
      handleViewChange('scout');
    } else if (appUser.role === 'pit' && currentView !== 'pit') {
      handleViewChange('pit');
    } else if (appUser.role === 'strategist' || appUser.role === 'admin') {
      // Allowed on all views
    }
  }, [appUser?.role, appUser?.status, currentView]);

  // Sync hash routing with view state
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').replace('/', '');
      if (hash === 'scout' || hash === 'dashboard' || hash === 'pit') {
        // Only switch if user has permission
        if (appUser && appUser.status === 'approved') {
          const perms = ROLE_PERMISSIONS[appUser.role];
          if (hash === 'scout' && !perms.canAccessScout) return;
          if (hash === 'pit' && !perms.canAccessPit) return;
          if (hash === 'dashboard' && !perms.canAccessStrategy) return;
        }
        setCurrentView(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [appUser]);

  const handleViewChange = (view: 'scout' | 'dashboard' | 'pit') => {
    // Check permission
    if (appUser && appUser.status === 'approved') {
      const perms = ROLE_PERMISSIONS[appUser.role];
      if (view === 'scout' && !perms.canAccessScout) return;
      if (view === 'pit' && !perms.canAccessPit) return;
      if (view === 'dashboard' && !perms.canAccessStrategy) return;
    }

    setCurrentView(view);
    if (typeof window !== 'undefined') {
      window.location.hash = view;
    }
  };

  // Register PWA service worker
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(err => {
        console.warn('SW registration skipped:', err);
      });
    }
  }, []);

  // Set up real-time listener on Firestore collection 'scouting_data_2026'
  useEffect(() => {
    const unsubscribe = subscribeToScoutingData((records) => {
      setScoutingRecords(records);
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Fetch TBA event teams and match schedule
  useEffect(() => {
    let isMounted = true;
    async function loadTBAData() {
      setIsLoadingTBA(true);
      try {
        const [teams, matches] = await Promise.all([
          getEventTeams(),
          getEventMatches()
        ]);
        if (isMounted) {
          setTbaTeams(teams);
          setTbaMatches(matches);
        }
      } catch (err) {
        console.warn('TBA load error:', err);
      } finally {
        if (isMounted) setIsLoadingTBA(false);
      }
    }

    loadTBAData();
    return () => { isMounted = false; };
  }, []);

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

  // Compute aggregated team stats reactively
  const teamsAggregated = useMemo(() => {
    return aggregateTeamStats(scoutingRecords, tbaTeams);
  }, [scoutingRecords, tbaTeams]);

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
        isDark ? 'bg-[#0B0E14] text-slate-100' : 'bg-white text-slate-900'
      }`}>
        <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 p-2 shadow-lg shadow-emerald-600/15 mb-4 flex items-center justify-center">
          <img 
            src="/Radicubs%20Robotics.png" 
            alt="Radicubs 7503" 
            className="w-full h-full object-contain animate-pulse"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
          <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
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
      isDark ? 'bg-[#0B0E14] text-slate-100' : 'bg-white text-slate-900'
    }`}>
      
      {/* Universal Radicubs Header Navigation */}
      <Navbar
        currentView={currentView}
        onViewChange={handleViewChange}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenScanner={() => setIsQRScannerOpen(true)}
        recordCount={scoutingRecords.length}
        user={appUser}
        onSignOut={() => logOut()}
        onOpenAdminModal={() => setIsAdminModalOpen(true)}
        pendingUsersCount={pendingUsersCount}
      />

      {/* Main View Switcher (Enforced by Role Permissions) */}
      <div className="flex-1">
        {currentView === 'scout' && ROLE_PERMISSIONS[appUser.role]?.canAccessScout && (
          <ScoutForm
            matches={tbaMatches}
            teams={tbaTeams}
            defaultScouterName={appUser.displayName}
            onOpenQR={(record) => setActiveQRRecord(record)}
            onRecordSaved={(record) => {
              setScoutingRecords(prev => [record, ...prev.filter(r => r.id !== record.id)]);
            }}
          />
        )}

        {currentView === 'dashboard' && ROLE_PERMISSIONS[appUser.role]?.canAccessStrategy && (
          <StrategyDashboard
            teamsData={teamsAggregated}
            onSelectTeam={(team) => setSelectedTeamDetail(team)}
            onScoutTeam={handleScoutSpecificTeam}
          />
        )}

        {currentView === 'pit' && ROLE_PERMISSIONS[appUser.role]?.canAccessPit && (
          <PitMonitor
            teamsData={teamsAggregated}
            tbaTeams={tbaTeams}
            matches={tbaMatches}
            onSelectTeam={(team) => setSelectedTeamDetail(team)}
          />
        )}
      </div>

      {/* Offline QR Code Display Modal */}
      <QRCodeModal
        isOpen={Boolean(activeQRRecord)}
        onClose={() => setActiveQRRecord(null)}
        record={activeQRRecord}
      />

      {/* Pit Lead QR Scanner / Import Modal */}
      <QRScannerModal
        isOpen={isQRScannerOpen}
        onClose={() => setIsQRScannerOpen(false)}
        onImportSuccess={(newRecord) => {
          setScoutingRecords(prev => [newRecord, ...prev.filter(r => r.id !== newRecord.id)]);
        }}
      />

      {/* Team Deep Dive Detail Modal */}
      <TeamDetailModal
        team={selectedTeamDetail}
        onClose={() => setSelectedTeamDetail(null)}
        onScoutTeam={handleScoutSpecificTeam}
        onAddToPicklist={() => {
          if (ROLE_PERMISSIONS[appUser.role]?.canAccessStrategy) {
            handleViewChange('dashboard');
          }
        }}
      />

      {/* Admin Permissions & Team Access Management Modal */}
      {isAdminModalOpen && appUser.role === 'admin' && (
        <AdminPermissionsModal
          currentUser={appUser}
          onClose={() => setIsAdminModalOpen(false)}
        />
      )}

    </div>
  );
}

