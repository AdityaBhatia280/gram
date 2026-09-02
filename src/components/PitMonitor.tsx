import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  Tv, 
  Radio, 
  Trophy, 
  Flame, 
  Star, 
  Maximize2, 
  ExternalLink, 
  Clock, 
  Sparkles, 
  Volume2, 
  VolumeX,
  Play,
  Settings,
  RefreshCw,
  Activity,
  Calendar
} from 'lucide-react';
import { TeamAggregatedStats, TBATeamStatus, TBATeam, TBAMatch } from '../types';
import { getTeamEventStatus } from '../lib/tbaApi';

interface PitMonitorProps {
  teamsData: TeamAggregatedStats[];
  tbaTeams: TBATeam[];
  matches: TBAMatch[];
  onSelectTeam: (team: TeamAggregatedStats) => void;
}

export const PitMonitor: React.FC<PitMonitorProps> = ({
  teamsData,
  tbaTeams,
  matches,
  onSelectTeam
}) => {
  const [teamStatus, setTeamStatus] = useState<TBATeamStatus | null>(null);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [streamUrl, setStreamUrl] = useState<string>('https://www.youtube.com/embed/live_stream?channel=FITRobotics');
  const [customStreamInput, setCustomStreamInput] = useState<string>('');
  const [showStreamSettings, setShowStreamSettings] = useState<boolean>(false);

  // Fetch Team 7503 status
  useEffect(() => {
    let isMounted = true;
    const fetchStatus = async () => {
      const data = await getTeamEventStatus('frc7503', '2026txfar');
      if (isMounted && data) {
        setTeamStatus(data);
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 30000); // refresh every 30s
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Update real-time clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sort teams by overall rating descending for the pit leaderboard
  const sortedLeaderboard = useMemo(() => {
    return [...teamsData].sort((a, b) => {
      if (b.avg_overall_rating !== a.avg_overall_rating) {
        return b.avg_overall_rating - a.avg_overall_rating;
      }
      return b.total_fuel_scored - a.total_fuel_scored;
    });
  }, [teamsData]);

  // Find next match for 7503
  const nextMatchFor7503 = useMemo(() => {
    return matches.find(m => {
      const has7503 = m.alliances.red.team_keys.includes('frc7503') || m.alliances.blue.team_keys.includes('frc7503');
      return has7503 && m.alliances.red.score === null;
    });
  }, [matches]);

  // Rank and Record display formatting
  const rank = teamStatus?.qual?.ranking?.rank ?? 4;
  const record = teamStatus?.qual?.ranking?.record ?? { wins: 7, losses: 1, ties: 0 };
  const recordStr = `${record.wins}-${record.losses}-${record.ties}`;

  // Double list for smooth infinite looping with Framer Motion
  const scrollingItems = useMemo(() => {
    if (sortedLeaderboard.length === 0) return [];
    return [...sortedLeaderboard, ...sortedLeaderboard];
  }, [sortedLeaderboard]);

  const handleApplyStream = () => {
    if (!customStreamInput.trim()) return;
    let url = customStreamInput.trim();
    if (url.includes('youtube.com/watch?v=')) {
      const v = url.split('watch?v=')[1]?.split('&')[0];
      url = `https://www.youtube.com/embed/${v}?autoplay=1`;
    } else if (url.includes('twitch.tv/')) {
      const channel = url.split('twitch.tv/')[1]?.split('?')[0];
      url = `https://player.twitch.tv/?channel=${channel}&parent=${window.location.hostname}`;
    }
    setStreamUrl(url);
    setShowStreamSettings(false);
  };

  return (
    <div className="w-full min-h-[calc(100vh-4rem)] p-3 sm:p-5 flex flex-col gap-4">
      
      {/* 1. TOP BANNER: Fixed header fetching from TBA */}
      <header 
        id="pit-monitor-header"
        className="px-4 sm:px-6 py-3.5 rounded-2xl bg-slate-900/70 dark:bg-slate-900/70 light:bg-white border border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-sm shrink-0"
      >
        {/* Left: Radicubs Status */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-md shadow-indigo-500/20 font-mono font-black text-sm">
            7503
          </div>

          <div className="flex flex-col">
            <div className="flex items-center flex-wrap gap-2">
              <h1 className="text-sm sm:text-base md:text-lg font-extrabold tracking-tight text-slate-100 dark:text-slate-100 light:text-slate-900 flex items-center gap-2">
                <span className="text-indigo-400">Radicubs 7503</span>
                <span className="text-slate-600 dark:text-slate-600 light:text-slate-300">|</span>
                <span className="text-slate-300 dark:text-slate-300 light:text-slate-700 font-medium">
                  Current Rank: <strong className="text-emerald-400 font-mono font-bold">{rank}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-600 light:text-slate-300">|</span>
                <span className="text-slate-300 dark:text-slate-300 light:text-slate-700 font-medium">
                  Record: <strong className="text-slate-100 dark:text-slate-100 light:text-slate-900 font-mono">{recordStr}</strong>
                </span>
              </h1>
            </div>
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
              <span>FIT District Farmersville Event 2026</span>
              <span>•</span>
              <span className="text-emerald-400 font-medium">Live TBA Feed</span>
            </span>
          </div>
        </div>

        {/* Right: Next Match & Local Time */}
        <div className="flex items-center gap-2.5 sm:gap-4">
          {nextMatchFor7503 && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/60 dark:bg-slate-950/60 light:bg-slate-100 border border-slate-800 dark:border-slate-800 light:border-slate-200 text-xs text-slate-200 dark:text-slate-200 light:text-slate-800 shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Next: <strong className="text-indigo-400 font-mono font-bold">Match Q{nextMatchFor7503.match_number}</strong></span>
            </div>
          )}

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/60 dark:bg-slate-950/60 light:bg-slate-100 border border-slate-800 dark:border-slate-800 light:border-slate-200 text-xs text-emerald-400 font-bold font-mono shadow-sm">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            <span>{currentTime || 'LIVE'}</span>
          </div>
        </div>
      </header>

      {/* 2. 16:9 GRID LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-[560px]">
        
        {/* MAIN VIEW (Center/Left): 8 Columns on Desktop for 16:9 Display */}
        <main className="lg:col-span-8 flex flex-col rounded-2xl bg-slate-900/60 dark:bg-slate-900/60 light:bg-white border border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 overflow-hidden shadow-sm">
          
          {/* Stream Header Bar */}
          <div className="px-4 py-3 bg-slate-950/80 dark:bg-slate-950/80 light:bg-slate-100 border-b border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-100 dark:text-slate-100 light:text-slate-900">
                Live Event Webcast (Farmersville Field)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                id="toggle-stream-settings-btn"
                onClick={() => setShowStreamSettings(prev => !prev)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-900 light:bg-white border border-slate-800 dark:border-slate-800 light:border-slate-300 text-slate-300 dark:text-slate-300 light:text-slate-700 hover:text-white text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                title="Change Stream Source"
              >
                <Settings className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline font-medium">Stream URL</span>
              </button>
            </div>
          </div>

          {/* Stream URL Config Drawer */}
          {showStreamSettings && (
            <div className="p-3 bg-slate-950 dark:bg-slate-950 light:bg-slate-50 border-b border-slate-800 dark:border-slate-800 light:border-slate-200 flex items-center gap-2">
              <input
                type="text"
                value={customStreamInput}
                onChange={(e) => setCustomStreamInput(e.target.value)}
                placeholder="Enter YouTube or Twitch livestream link..."
                className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-900 light:bg-white border border-slate-800 dark:border-slate-800 light:border-slate-300 text-xs text-slate-100 dark:text-slate-100 light:text-slate-900 focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={handleApplyStream}
                className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 transition-colors shadow-sm"
              >
                Apply
              </button>
            </div>
          )}

          {/* Livestream Iframe Container */}
          <div className="relative flex-1 bg-black min-h-[380px] flex items-center justify-center overflow-hidden">
            <iframe
              id="tba-livestream-iframe"
              src={streamUrl}
              title="FRC Farmersville Webcast"
              className="w-full h-full border-0 absolute inset-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />

            {/* Overlay badge */}
            <div className="pointer-events-none absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-slate-800 text-[11px] text-slate-300 flex items-center gap-2 shadow-lg">
              <Radio className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span>TBA Webcast Feed • FIT District Farmersville</span>
            </div>
          </div>

          {/* Bottom Stream Status Strip */}
          <div className="p-3.5 bg-slate-950/90 dark:bg-slate-950/90 light:bg-slate-50 border-t border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-slate-300 dark:text-slate-300 light:text-slate-700 font-medium">
              <span>Host: <strong className="text-slate-100 dark:text-slate-100 light:text-slate-900">Farmersville High School</strong></span>
              <span>•</span>
              <span>Division: <strong className="text-indigo-400">Texas District</strong></span>
            </div>
            <div className="flex items-center gap-2 text-slate-400 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Real-time Stand Scouting Updates Active</span>
            </div>
          </div>
        </main>

        {/* SIDEBAR (Right): 4 Columns on Desktop with Smooth Scrolling */}
        <aside className="lg:col-span-4 flex flex-col rounded-2xl bg-slate-900/60 dark:bg-slate-900/60 light:bg-white border border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 overflow-hidden shadow-sm">
          
          {/* Leaderboard Header */}
          <div className="p-3.5 bg-slate-950/80 dark:bg-slate-950/80 light:bg-slate-100 border-b border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100 dark:text-slate-100 light:text-slate-900">
                Live Pit Leaderboard
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                id="pause-scroll-btn"
                onClick={() => setIsPaused(prev => !prev)}
                className="px-2.5 py-1 rounded-lg text-[11px] bg-slate-900 dark:bg-slate-900 light:bg-white border border-slate-800 dark:border-slate-800 light:border-slate-300 text-slate-300 dark:text-slate-300 light:text-slate-700 hover:text-white transition-colors"
              >
                {isPaused ? '▶ Resume' : '⏸ Pause'}
              </button>
              <span className="text-[11px] text-indigo-400 font-bold font-mono">
                {sortedLeaderboard.length} TEAMS
              </span>
            </div>
          </div>

          {/* Scrolling Container with Framer Motion */}
          <div 
            className="relative flex-1 overflow-hidden h-[480px] bg-slate-950/30 select-none"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            {scrollingItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading team aggregates from Firestore...
              </div>
            ) : (
              <motion.div
                className="space-y-2.5 p-3"
                animate={isPaused ? {} : { y: ['0%', '-50%'] }}
                transition={{
                  y: {
                    repeat: Infinity,
                    repeatType: 'loop',
                    duration: Math.max(25, sortedLeaderboard.length * 2.2),
                    ease: 'linear',
                  },
                }}
              >
                {scrollingItems.map((team, index) => {
                  const rankPos = (index % sortedLeaderboard.length) + 1;
                  const isRadicubs = team.team_number === '7503';

                  return (
                    <div
                      key={`${team.team_number}-${index}`}
                      onClick={() => onSelectTeam(team)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer shadow-sm ${
                        isRadicubs
                          ? 'bg-indigo-950/40 border-indigo-500/60 ring-1 ring-indigo-500/30'
                          : 'bg-slate-950/80 dark:bg-slate-950/80 light:bg-slate-50 border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        {/* Rank and Team Number */}
                        <div className="flex items-center gap-2.5">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-mono font-bold text-xs ${
                            rankPos === 1 
                              ? 'bg-amber-400/20 text-amber-400 border border-amber-400/40' 
                              : rankPos === 2
                                ? 'bg-slate-300/20 text-slate-300 border border-slate-300/40'
                                : rankPos === 3
                                  ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40'
                                  : 'bg-slate-900 text-slate-400 border border-slate-800'
                          }`}>
                            {rankPos}
                          </span>

                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm text-indigo-400 font-mono">
                                #{team.team_number}
                              </span>
                              <span className="text-slate-100 dark:text-slate-100 light:text-slate-900 text-xs font-semibold truncate max-w-[130px]">
                                {team.team_name}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              {team.dominant_playstyle} • {team.matches_scouted} scouted
                            </span>
                          </div>
                        </div>

                        {/* Overall Rating & Fuel */}
                        <div className="text-right">
                          <div className="flex items-baseline justify-end gap-1">
                            <span className="text-lg font-black font-mono text-emerald-400">
                              {team.avg_overall_rating}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">pts</span>
                          </div>
                          <span className="text-[10px] text-amber-400 font-bold block">
                            ★ {team.avg_driver_skill} • {team.total_fuel_scored} fuel
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            )}

            {/* Gradient Mask Top/Bottom for smooth scroll fade */}
            <div className="pointer-events-none absolute top-0 inset-x-0 h-6 bg-gradient-to-b from-slate-950/80 to-transparent" />
            <div className="pointer-events-none absolute bottom-0 inset-x-0 h-6 bg-gradient-to-t from-slate-950/80 to-transparent" />
          </div>

          {/* Leaderboard Footer */}
          <div className="p-2.5 bg-slate-950/80 dark:bg-slate-950/80 light:bg-slate-100 border-t border-slate-800/80 dark:border-slate-800/80 light:border-slate-200 text-[10px] text-slate-400 text-center">
            Auto-scrolling telemetry • Hover card to freeze
          </div>
        </aside>

      </div>

    </div>
  );
};

