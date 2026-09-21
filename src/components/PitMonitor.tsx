import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { 
  Radio, 
  Trophy, 
  Maximize2, 
  Minimize2,
  Tv,
  Clock, 
  Settings, 
  Timer
} from 'lucide-react';
import { TeamAggregatedStats, TBATeamStatus, TBATeam, TBAMatch, StatboticsMatch, Match13Match } from '../types';
import { getTeamEventStatus, getActiveEventKey } from '../lib/tbaApi';
import { getActiveHomeTeam, getActiveHomeTeamName, isImpersonating } from '../lib/scoutingStore';
import { PitInfoSquares } from './PitInfoSquares';

interface PitMonitorProps {
  teamsData: TeamAggregatedStats[];
  tbaTeams: TBATeam[];
  matches: TBAMatch[];
  onSelectTeam: (team: TeamAggregatedStats) => void;
  onOpenEventSelector?: () => void;
  activeEventKey?: string;
  statboticsMatches?: Record<string, StatboticsMatch>;
  statboticsDisabled?: boolean;
  match13Matches?: Record<string, Match13Match>;
  match13Disabled?: boolean;
}

export const PitMonitor: React.FC<PitMonitorProps> = ({
  teamsData,
  matches,
  onSelectTeam,
  onOpenEventSelector,
  activeEventKey,
  statboticsMatches,
  statboticsDisabled = false,
  match13Matches,
  match13Disabled
}) => {
  const isFeatureDisabled = match13Disabled !== undefined ? match13Disabled : statboticsDisabled;
  const currentEventKey = activeEventKey || getActiveEventKey();
  const homeTeam = getActiveHomeTeam();
  const homeTeamName = getActiveHomeTeamName();
  const [teamStatus, setTeamStatus] = useState<TBATeamStatus | null>(null);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [streamUrl, setStreamUrl] = useState<string>('https://www.youtube.com/embed/live_stream?channel=FITRobotics');
  const [customStreamInput, setCustomStreamInput] = useState<string>('');
  const [showStreamSettings, setShowStreamSettings] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isMonitorDisplayMode, setIsMonitorDisplayMode] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync fullscreen state with document fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      const activeFs = Boolean(document.fullscreenElement);
      setIsFullscreen(activeFs);
      if (!activeFs) {
        setIsMonitorDisplayMode(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Fetch Team status dynamically for active event and active home team
  useEffect(() => {
    let isMounted = true;
    const fetchStatus = async () => {
      const data = await getTeamEventStatus(`frc${homeTeam}`, currentEventKey);
      if (isMounted && data) {
        setTeamStatus(data);
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [currentEventKey, homeTeam]);

  // Update real-time clock & match countdown timer every second
  const [nowTimestamp, setNowTimestamp] = useState<number>(Date.now());
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setNowTimestamp(now.getTime());
      setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Find next qualification match for US (active home team)
  const nextMatchForUs = useMemo(() => {
    return matches.find(m => {
      const hasUs = m.alliances.red.team_keys.includes(`frc${homeTeam}`) || m.alliances.blue.team_keys.includes(`frc${homeTeam}`);
      return hasUs && (m.alliances.red.score === null || m.alliances.red.score === -1);
    });
  }, [matches, homeTeam]);

  const nextGeneralMatch = useMemo(() => {
    return matches.find(m => m.alliances.red.score === null || m.alliances.red.score === -1);
  }, [matches]);

  const activeUpcomingMatch = nextMatchForUs || nextGeneralMatch;

  const matchCountdownStr = useMemo(() => {
    if (!activeUpcomingMatch) return null;
    const matchTime = (activeUpcomingMatch.predicted_time || activeUpcomingMatch.time || 0) * 1000;
    if (matchTime <= 0) return 'Scheduled Soon';
    const diff = matchTime - nowTimestamp;
    if (diff <= 0) return 'Queuing on Field';
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  }, [activeUpcomingMatch, nowTimestamp]);

  const sortedLeaderboard = useMemo(() => {
    return [...teamsData].sort((a, b) => {
      // Prioritize TBA Rank (1 is top)
      const rankA = a.tba_rank && a.tba_rank > 0 ? a.tba_rank : 9999;
      const rankB = b.tba_rank && b.tba_rank > 0 ? b.tba_rank : 9999;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      // If ranks tied or not present, sort by TBA OPR descending
      const oprA = a.tba_opr || 0;
      const oprB = b.tba_opr || 0;
      if (oprB !== oprA) {
        return oprB - oprA;
      }
      // Then by driver skill descending
      return (b.avg_driver_skill || 0) - (a.avg_driver_skill || 0);
    });
  }, [teamsData]);

  const homeTeamData = useMemo(() => teamsData.find(t => t.team_number === homeTeam), [teamsData, homeTeam]);
  const rank = teamStatus?.qual?.ranking?.rank ?? (homeTeamData?.tba_rank && homeTeamData.tba_rank > 0 ? homeTeamData.tba_rank : '—');
  const recordStr = teamStatus?.qual?.ranking?.record 
    ? `${teamStatus.qual.ranking.record.wins}-${teamStatus.qual.ranking.record.losses}-${teamStatus.qual.ranking.record.ties}`
    : (homeTeamData?.tba_record || '—');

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

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const toggleMonitorDisplayMode = () => {
    const target = containerRef.current || document.documentElement;
    if (!document.fullscreenElement) {
      setIsMonitorDisplayMode(true);
      target.requestFullscreen().catch(() => {
        setIsMonitorDisplayMode(false);
      });
    } else {
      document.exitFullscreen().catch(() => {});
      setIsMonitorDisplayMode(false);
    }
  };

  return (
    <div 
      ref={containerRef}
      className={`w-full flex flex-col gap-5 max-w-[1920px] mx-auto transition-all ${
        isFullscreen || isMonitorDisplayMode
          ? 'fixed inset-0 z-50 p-4 sm:p-6 bg-[#f5f5f7] dark:bg-[#000000] overflow-y-auto h-screen'
          : 'min-h-[calc(100vh-4rem)] p-4 sm:p-6'
      }`}
    >
      
      {/* 1. TOP STATUS BAR */}
      <header 
        id="pit-monitor-header"
        className="px-6 py-4 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 shrink-0 shadow-xs"
      >
        {/* Left: Radicubs / US Status & Active Event */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex items-center justify-center w-11 h-11 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] font-mono font-bold text-base shadow-xs">
            {homeTeam}
          </div>

          <div className="flex flex-col">
            <div className="flex items-center flex-wrap gap-2">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center gap-2">
                <span>{homeTeamName} #{homeTeam}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#0071e3] text-white text-[10px] font-mono font-bold tracking-wider">
                  RADICUBS!
                </span>
                <span className="text-[#d6d6d6] dark:text-white/20">|</span>
                <span className="text-[#86868b] font-normal text-xs sm:text-sm">
                  Rank: <strong className="text-[#0071e3] dark:text-[#3898ec] font-mono font-semibold">{rank}</strong>
                </span>
                <span className="text-[#d6d6d6] dark:text-white/20">|</span>
                <span className="text-[#86868b] font-normal text-xs sm:text-sm">
                  Record: <strong className="text-[#1d1d1f] dark:text-[#f5f5f7] font-mono">{recordStr}</strong>
                </span>
              </h1>
            </div>
            
            <div className="flex items-center gap-2 mt-0.5 text-xs text-[#86868b]">
              <span>Event:</span>
              <button
                type="button"
                onClick={onOpenEventSelector}
                className="font-mono font-medium text-[#0071e3] dark:text-[#3898ec] hover:underline uppercase"
              >
                {currentEventKey}
              </button>
              <span>•</span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync
              </span>
            </div>
          </div>
        </div>

        {/* Right: Next Match Countdown & Clock & Fullscreen */}
        <div className="flex items-center gap-3 flex-wrap">
          {activeUpcomingMatch && (
            <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 text-xs">
              <Timer className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#3898ec]" />
              <div>
                <span className="text-[10px] text-[#86868b] block">
                  {nextMatchForUs ? `Next Match for RADICUBS! (#${homeTeam})` : 'Upcoming Match'}
                </span>
                <div className="flex items-center gap-1.5">
                  <strong className="text-[#1d1d1f] dark:text-[#f5f5f7] font-mono font-medium">
                    Q{activeUpcomingMatch.match_number}
                  </strong>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec]">
                    {matchCountdownStr}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 text-xs text-[#1d1d1f] dark:text-[#f5f5f7] font-mono font-medium">
            <Clock className="w-3.5 h-3.5 text-[#86868b]" />
            <span>{currentTime || 'LIVE'}</span>
          </div>

          {/* Dedicated Fullscreen / Pit Display Mode Button */}
          <button
            id="pit-monitor-display-mode-btn"
            type="button"
            onClick={toggleMonitorDisplayMode}
            className={`px-4 py-2 rounded-full border text-xs font-medium flex items-center gap-2 transition-all shadow-xs cursor-pointer ${
              isFullscreen || isMonitorDisplayMode
                ? 'bg-[#0071e3] text-white border-[#0071e3]'
                : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-[#f5f5f7] border-[#d6d6d6]/50 dark:border-white/10 hover:border-[#0071e3]'
            }`}
            title="Toggle Monitor Display Mode (Full Screen kiosk for Pit TVs & Monitors)"
          >
            {isFullscreen || isMonitorDisplayMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Exit Display Mode</span>
                <span className="sm:hidden">Exit</span>
              </>
            ) : (
              <>
                <Tv className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#3898ec] shrink-0" />
                <span className="hidden sm:inline">Display Mode (Full Screen)</span>
                <span className="sm:hidden">Display Mode</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* 2. MAIN GRID (16:9 STREAM & 3 INFO SQUARES + LIVE LEADERBOARD) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-[580px]">
        
        {/* LEFT COLUMN: 1920x1080 Aspect Feed + 3 Interchanging Squares (8 Cols) */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          
          {/* STREAM PANEL */}
          <main className="flex flex-col rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 overflow-hidden shadow-xs">
            
            {/* Stream Header */}
            <div className="px-5 py-3.5 bg-white dark:bg-[#1d1d1f] border-b border-[#d6d6d6]/40 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                <span className="text-xs font-mono font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                  Live Competition Feed ({currentEventKey.toUpperCase()})
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#86868b]">
                  16:9 Webcast
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="toggle-stream-settings-btn"
                  onClick={() => setShowStreamSettings(prev => !prev)}
                  className="px-3 py-1.5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Settings className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                  <span>Change Stream</span>
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="p-2 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
                  title="Fullscreen Window Mode"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Stream Settings */}
            {showStreamSettings && (
              <div className="p-3.5 bg-[#f5f5f7] dark:bg-[#2c2c2e] border-b border-[#d6d6d6]/40 dark:border-white/10 flex items-center gap-2">
                <input
                  type="text"
                  value={customStreamInput}
                  onChange={(e) => setCustomStreamInput(e.target.value)}
                  placeholder="Paste YouTube or Twitch stream URL..."
                  className="flex-1 px-4 py-2 rounded-full bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/50 dark:border-white/10 text-xs text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
                />
                <button
                  onClick={handleApplyStream}
                  className="px-4 py-2 rounded-full bg-[#0071e3] text-white font-medium text-xs hover:bg-[#0077ed] transition-colors cursor-pointer shadow-xs"
                >
                  Apply
                </button>
              </div>
            )}

            {/* 1920x1080 (16:9) Proportioned Video Stream Container */}
            <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
              <iframe
                id="tba-livestream-iframe"
                src={streamUrl}
                title="FRC Event Webcast"
                className="w-full h-full border-0 absolute inset-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />

              <div className="pointer-events-none absolute bottom-3.5 left-3.5 px-3.5 py-1.5 rounded-full bg-[#1d1d1f]/80 backdrop-blur-md border border-white/10 text-xs text-white flex items-center gap-2">
                <Radio className="w-3 h-3 text-[#3898ec]" />
                <span className="font-mono text-[11px]">Field Webcast • {currentEventKey.toUpperCase()}</span>
              </div>
            </div>

            {/* Next Match strip or Event Completion Summary */}
            {activeUpcomingMatch ? (
              <div className="p-3.5 bg-white dark:bg-[#1d1d1f] border-t border-[#d6d6d6]/40 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                    Match Q{activeUpcomingMatch.match_number}:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 font-mono text-[10px] font-semibold">RED</span>
                    <span className="font-mono text-xs text-rose-600">
                      {activeUpcomingMatch.alliances.red.team_keys.map(k => k.replace('frc', '')).join(', ')}
                    </span>
                  </div>
                  <span className="text-[#86868b]">vs</span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] font-mono text-[10px] font-semibold">BLUE</span>
                    <span className="font-mono text-xs text-[#0071e3] dark:text-[#3898ec]">
                      {activeUpcomingMatch.alliances.blue.team_keys.map(k => k.replace('frc', '')).join(', ')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {(() => {
                    if (isFeatureDisabled) return null;
                    const m13 = match13Matches?.[activeUpcomingMatch.key];
                    const sb = statboticsMatches?.[activeUpcomingMatch.key];
                    if (!m13 && !sb?.pred) return null;

                    let isRed = false;
                    let prob = 50;
                    let rScore = 0;
                    let bScore = 0;
                    let label = 'Match 13';

                    if (m13) {
                      const m13Any = m13 as any;
                      const rProb = m13Any.red_win_prob ?? m13Any.pred?.red_win_prob ?? (m13Any.winner === 'red' ? (m13Any.win_prob ?? 0.5) : 1 - (m13Any.win_prob ?? 0.5));
                      const bProb = m13Any.blue_win_prob ?? m13Any.pred?.blue_win_prob ?? (1 - rProb);
                      isRed = (m13Any.winner ?? m13Any.pred?.winner) === 'red' || rProb >= bProb;
                      prob = Math.round((isRed ? rProb : bProb) * 100);
                      rScore = m13Any.red_score_pred ?? m13Any.pred?.red_score ?? m13Any.pred?.redScore ?? 0;
                      bScore = m13Any.blue_score_pred ?? m13Any.pred?.blue_score ?? m13Any.pred?.blueScore ?? 0;
                      label = 'Match 13';
                    } else if (sb?.pred) {
                      const sbPred = sb.pred as any;
                      isRed = sbPred.winner === 'red';
                      prob = Math.round(((isRed ? sbPred.red_win_prob : sbPred.blue_win_prob) || 0.5) * 100);
                      rScore = sbPred.red_score ?? sbPred.redScore ?? 0;
                      bScore = sbPred.blue_score ?? sbPred.blueScore ?? 0;
                      label = 'Pred';
                    }

                    return (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-mono text-[10px] font-semibold border border-emerald-500/20">
                        {label}: {isRed ? 'RED' : 'BLUE'} {prob}% {rScore > 0 || bScore > 0 ? `(${rScore.toFixed(0)}-${bScore.toFixed(0)})` : ''}
                      </span>
                    );
                  })()}
                  <div className="text-[11px] font-mono text-[#86868b]">
                    Countdown: <strong className="text-[#0071e3] dark:text-[#3898ec]">{matchCountdownStr}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 bg-white dark:bg-[#1d1d1f] border-t border-[#d6d6d6]/40 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] font-mono text-[10px] font-bold uppercase">
                    Event Status
                  </span>
                  <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {matches.length > 0 ? `All ${matches.length} Scheduled Qualification Matches Finished` : 'Standings Synced'}
                  </span>
                </div>
              </div>
            )}
          </main>

          {/* 3 EQUALLY SHAPED SQUARES UNDER THE FEED (Interchanging / Pinnable) */}
          <PitInfoSquares
            matches={matches}
            teamsData={teamsData}
            teamStatus={teamStatus}
            currentEventKey={currentEventKey}
            activeHomeTeam={homeTeam}
            activeHomeTeamName={homeTeamName}
            onSelectTeam={onSelectTeam}
            nowTimestamp={nowTimestamp}
            statboticsMatches={statboticsDisabled ? {} : statboticsMatches}
            match13Matches={isFeatureDisabled ? {} : match13Matches}
            match13Disabled={match13Disabled}
            statboticsDisabled={statboticsDisabled}
          />
        </div>

        {/* SIDEBAR: Live Leaderboard (4 Cols) */}
        <aside className="lg:col-span-4 flex flex-col rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 overflow-hidden shadow-xs">
          
          {/* Header */}
          <div className="p-4 bg-white dark:bg-[#1d1d1f] border-b border-[#d6d6d6]/40 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#1d1d1f] dark:text-[#f5f5f7]">
                Live Standings
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                id="pause-scroll-btn"
                onClick={() => setIsPaused(prev => !prev)}
                className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
              >
                {isPaused ? '▶ Resume' : '⏸ Pause'}
              </button>
              <span className="text-[11px] text-[#0071e3] dark:text-[#3898ec] font-mono font-medium">
                {sortedLeaderboard.length} TEAMS
              </span>
            </div>
          </div>

          {/* Scrolling List */}
          <div 
            className="relative flex-1 overflow-hidden h-[480px] bg-white dark:bg-[#1d1d1f] select-none"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            {scrollingItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#86868b] font-mono">
                No scouting data recorded yet.
              </div>
            ) : (
              <motion.div
                className="space-y-2 p-3.5"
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

                  const displayRank = team.tba_rank && team.tba_rank > 0 ? team.tba_rank : rankPos;

                  return (
                    <div
                      key={`${team.team_number}-${index}`}
                      onClick={() => onSelectTeam(team)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                        isRadicubs
                          ? 'bg-[#0071e3]/10 dark:bg-[#0071e3]/20 border-[#0071e3]/40'
                          : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/40 dark:border-white/10 hover:border-[#0071e3]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 font-mono text-xs font-semibold text-[#0071e3] dark:text-[#3898ec] text-center">
                            #{displayRank}
                          </span>

                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-xs text-[#1d1d1f] dark:text-[#f5f5f7] font-mono">
                                {team.team_number}
                              </span>
                              <span className="text-[#1d1d1f] dark:text-[#f5f5f7] text-xs font-medium truncate max-w-[120px]">
                                {team.team_name}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#86868b] mt-0.5 font-mono flex items-center gap-1">
                              {team.tba_record && <span>{team.tba_record}</span>}
                              {team.tba_record && <span>•</span>}
                              <span>{team.matches_scouted} scouted</span>
                              {(team.breakdowns_reported || 0) > 0 && (
                                <>
                                  <span>•</span>
                                  <span className="text-rose-600 font-semibold">{team.breakdowns_reported} broke</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono">
                          <div className="text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                            {team.tba_opr && team.tba_opr > 0 ? (
                              <span>{team.tba_opr.toFixed(1)} <span className="text-[10px] font-normal text-[#86868b]">OPR</span></span>
                            ) : (
                              <span>{team.matches_scouted > 0 ? `${team.avg_driver_skill}★` : '—'}</span>
                            )}
                          </div>
                          <span className="text-[10px] text-[#86868b] block">
                            ★ {team.avg_driver_skill > 0 ? team.avg_driver_skill.toFixed(1) : '—'} • Def: {team.avg_defense_rating > 0 ? team.avg_defense_rating.toFixed(1) : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </div>

          <div className="p-3 bg-[#f5f5f7] dark:bg-[#2c2c2e] border-t border-[#d6d6d6]/40 dark:border-white/10 text-[10px] font-mono text-[#86868b] text-center">
            Click team card to view telemetry
          </div>
        </aside>

      </div>

    </div>
  );
};
