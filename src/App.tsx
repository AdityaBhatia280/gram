import React, { useState, useEffect, useMemo } from 'react';
import { Navbar } from './components/Navbar';
import { ScoutForm } from './components/ScoutForm';
import { StrategyDashboard } from './components/StrategyDashboard';
import { PitMonitor } from './components/PitMonitor';
import { QRCodeModal } from './components/QRCodeModal';
import { QRScannerModal } from './components/QRScannerModal';
import { TeamDetailModal } from './components/TeamDetailModal';
import { 
  ScoutingRecord, 
  TBATeam, 
  TBAMatch, 
  TeamAggregatedStats 
} from './types';
import { 
  subscribeToScoutingData, 
  aggregateTeamStats, 
  getLocalRecords 
} from './lib/scoutingStore';
import { getEventTeams, getEventMatches } from './lib/tbaApi';

export default function App() {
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

  const [isDark, setIsDark] = useState<boolean>(true);
  const [scoutingRecords, setScoutingRecords] = useState<ScoutingRecord[]>(() => getLocalRecords());
  const [tbaTeams, setTbaTeams] = useState<TBATeam[]>([]);
  const [tbaMatches, setTbaMatches] = useState<TBAMatch[]>([]);
  const [isLoadingTBA, setIsLoadingTBA] = useState<boolean>(true);

  // Modals
  const [activeQRRecord, setActiveQRRecord] = useState<ScoutingRecord | null>(null);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState<boolean>(false);
  const [selectedTeamDetail, setSelectedTeamDetail] = useState<TeamAggregatedStats | null>(null);

  // Sync hash routing with view state
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').replace('/', '');
      if (hash === 'scout' || hash === 'dashboard' || hash === 'pit') {
        setCurrentView(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleViewChange = (view: 'scout' | 'dashboard' | 'pit') => {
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
  const toggleTheme = () => {
    setIsDark(prev => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        if (next) {
          document.documentElement.classList.add('dark');
          document.documentElement.classList.remove('light');
          document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#020617');
        } else {
          document.documentElement.classList.remove('dark');
          document.documentElement.classList.add('light');
          document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f8fafc');
        }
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
    handleViewChange('scout');
    // Pre-populate by focusing or updating form if needed
  };

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-200 ${
      isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      
      {/* Universal Radicubs Header Navigation */}
      <Navbar
        currentView={currentView}
        onViewChange={handleViewChange}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenScanner={() => setIsQRScannerOpen(true)}
        recordCount={scoutingRecords.length}
      />

      {/* Main View Switcher */}
      <div className="flex-1">
        {currentView === 'scout' && (
          <ScoutForm
            matches={tbaMatches}
            teams={tbaTeams}
            onOpenQR={(record) => setActiveQRRecord(record)}
            onRecordSaved={(record) => {
              // Local update immediately
              setScoutingRecords(prev => [record, ...prev.filter(r => r.id !== record.id)]);
            }}
          />
        )}

        {currentView === 'dashboard' && (
          <StrategyDashboard
            teamsData={teamsAggregated}
            onSelectTeam={(team) => setSelectedTeamDetail(team)}
            onScoutTeam={handleScoutSpecificTeam}
          />
        )}

        {currentView === 'pit' && (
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
        onAddToPicklist={(teamNumber) => {
          // Handled inside StrategyDashboard
          handleViewChange('dashboard');
        }}
      />

    </div>
  );
}
