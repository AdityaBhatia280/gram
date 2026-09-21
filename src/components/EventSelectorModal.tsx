import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  MapPin, 
  Search, 
  Check, 
  X, 
  ExternalLink, 
  RefreshCw, 
  Globe2, 
  Plus, 
  Sparkles, 
  Key, 
  ShieldCheck,
  Lock,
  ArrowDownNarrowWide
} from 'lucide-react';
import { TBAEventSummary, AppUser, isPrimaryAdmin, SUPER_ADMIN_EMAIL } from '../types';
import { 
  getTeamEvents, 
  getActiveEventKey, 
  setActiveEventKey, 
  OFFICIAL_EVENTS_CATALOG, 
  getUserCustomEvents, 
  saveUserCustomEvent, 
  getClientTBAKey, 
  setClientTBAKey 
} from '../lib/tbaApi';
import { getActiveHomeTeam } from '../lib/scoutingStore';
import { sortEventsByDateDesc, setGlobalActiveEvent } from '../lib/globalEventService';
import { getClientMatch13Key, setClientMatch13Key, testMatch13Ping, safeStringifyMessage } from '../lib/match13Api';

interface EventSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEventSelected?: (eventKey: string) => void;
  onSelectEvent?: (eventKey: string) => void;
  activeEventKey?: string;
  currentUser?: AppUser | null;
}

export const EventSelectorModal: React.FC<EventSelectorModalProps> = ({
  isOpen,
  onClose,
  onEventSelected,
  onSelectEvent,
  activeEventKey,
  currentUser
}) => {
  // Primary admin check: Only adityabhatia280@gmail.com is authorized to switch the event
  const canChangeEvent = isPrimaryAdmin(currentUser);

  // Seed immediately with local catalog and saved custom events so the list is never empty
  const [events, setEvents] = useState<TBAEventSummary[]>(() => {
    const saved = getUserCustomEvents();
    const map = new Map<string, TBAEventSummary>();
    saved.forEach(e => map.set(e.key.toLowerCase(), e));
    OFFICIAL_EVENTS_CATALOG.forEach(e => {
      if (!map.has(e.key.toLowerCase())) map.set(e.key.toLowerCase(), e);
    });
    return Array.from(map.values());
  });

  const [activeKey, setCurrentActiveKey] = useState<string>(activeEventKey || getActiveEventKey());
  const [customKeyInput, setCustomKeyInput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [seasonFilter, setSeasonFilter] = useState<'all' | '2026' | '2025' | '2024' | '2023'>('all');
  const [showKeyConfig, setShowKeyConfig] = useState<boolean>(false);
  const [keyConfigTab, setKeyConfigTab] = useState<'tba' | 'match13'>('tba');
  const [clientKeyInput, setClientKeyInput] = useState<string>(() => getClientTBAKey());
  const [match13KeyInput, setMatch13KeyInput] = useState<string>(() => getClientMatch13Key());
  const [savedKeyMsg, setSavedKeyMsg] = useState<string | null>(null);
  const [savedMatch13KeyMsg, setSavedMatch13KeyMsg] = useState<string | null>(null);
  const [isTestingMatch13, setIsTestingMatch13] = useState<boolean>(false);
  const [match13TestResult, setMatch13TestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);

  const handleSaveClientKey = (e: React.FormEvent) => {
    e.preventDefault();
    setClientTBAKey(clientKeyInput);
    setSavedKeyMsg(clientKeyInput.trim() ? 'Direct Client TBA API Key applied!' : 'Client key cleared. Using server proxy.');
    setTimeout(() => setSavedKeyMsg(null), 3000);
    loadEvents();
  };

  const handleSaveMatch13Key = (e: React.FormEvent) => {
    e.preventDefault();
    setClientMatch13Key(match13KeyInput);
    setSavedMatch13KeyMsg(match13KeyInput.trim() ? 'Match 13 Authorization Key applied!' : 'Match 13 key cleared. Using server default.');
    setMatch13TestResult(null);
    setTimeout(() => setSavedMatch13KeyMsg(null), 3000);
  };

  const handleTestMatch13Key = async () => {
    setIsTestingMatch13(true);
    setMatch13TestResult(null);
    try {
      const targetEvent = activeKey || activeEventKey || '2026txirv';
      const res = await testMatch13Ping(targetEvent, match13KeyInput);
      const cleanMessage = typeof res?.message === 'string' ? res.message : safeStringifyMessage(res?.message);
      setMatch13TestResult({
        success: Boolean(res?.success),
        message: cleanMessage || (res?.success ? 'Connected successfully!' : 'Connection failed')
      });
      if (res?.success && match13KeyInput.trim()) {
        setClientMatch13Key(match13KeyInput);
      }
    } catch (err: any) {
      const errText = typeof err?.message === 'string' ? err.message : (safeStringifyMessage(err?.message) || safeStringifyMessage(err) || 'Connection failed');
      setMatch13TestResult({
        success: false,
        message: `Connection failed: ${errText}`
      });
    } finally {
      setIsTestingMatch13(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCurrentActiveKey(activeEventKey || getActiveEventKey());
      loadEvents();
    }
  }, [isOpen, activeEventKey]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const homeTeam = getActiveHomeTeam();
      const data = await getTeamEvents(`frc${homeTeam}`);
      if (data && data.length > 0) {
        setEvents(data);
      }
    } catch (err) {
      console.warn('Error loading events:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleSelect = async (key: string, name?: string) => {
    const cleanKey = key.trim().toLowerCase();
    if (!cleanKey) return;

    if (!canChangeEvent) {
      setPermissionNotice(`Only the Primary Admin (${SUPER_ADMIN_EMAIL}) is permitted to switch the active competition event for the team.`);
      setTimeout(() => setPermissionNotice(null), 5000);
      return;
    }
    
    // 1. Persist locally
    saveUserCustomEvent(cleanKey, name);
    setActiveEventKey(cleanKey, name);
    setCurrentActiveKey(cleanKey);

    // 2. Sync to Firestore system_config_2026 so it updates for everyone in real time!
    try {
      await setGlobalActiveEvent(cleanKey, name, currentUser);
    } catch (err) {
      console.warn('Error broadcasting global active event:', err);
    }

    // 3. Update internal events state if new custom event
    setEvents(prev => {
      if (!prev.some(e => e.key.toLowerCase() === cleanKey)) {
        const yearMatch = cleanKey.match(/^(\d{4})/);
        const year = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
        const newEvent: TBAEventSummary = {
          key: cleanKey,
          name: name || `${year} ${cleanKey.toUpperCase()} Event`,
          short_name: cleanKey.toUpperCase(),
          year,
          event_type_string: 'Custom Event',
          city: 'Texas',
          state_prov: 'TX',
          country: 'USA'
        };
        return [newEvent, ...prev];
      }
      return prev;
    });

    onEventSelected?.(cleanKey);
    onSelectEvent?.(cleanKey);
    onClose();
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canChangeEvent) {
      setPermissionNotice(`Only the Primary Admin (${SUPER_ADMIN_EMAIL}) can add or set custom event keys.`);
      setTimeout(() => setPermissionNotice(null), 5000);
      return;
    }
    if (customKeyInput.trim()) {
      handleSelect(customKeyInput.trim());
      setCustomKeyInput('');
    }
  };

  const filteredEvents = events.filter(e => {
    // Season filter
    if (seasonFilter !== 'all') {
      if (String(e.year) !== seasonFilter) return false;
    }

    // Search query
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      e.name.toLowerCase().includes(q) ||
      e.key.toLowerCase().includes(q) ||
      (e.short_name && e.short_name.toLowerCase().includes(q)) ||
      (e.city && e.city.toLowerCase().includes(q)) ||
      (e.state_prov && e.state_prov.toLowerCase().includes(q)) ||
      String(e.year).includes(q)
    );
  });

  // Sort competition dates strictly from most recent to oldest
  const sortedAndFilteredEvents = sortEventsByDateDesc(filteredEvents);

  // Quick shortcuts ordered by date from most recent to oldest
  const popularShortcuts = [
    { key: '2026txcmp1', label: '2026 Mercury Div (Apr 15)' },
    { key: '2026txfar', label: '2026 Farmersville (Mar 27)' },
    { key: '2026txfor', label: '2026 Fort Worth (Mar 19)' },
    { key: '2025txfor', label: '2025 Fort Worth (Mar 20)' },
    { key: '2025txbel', label: '2025 Belton (Mar 06)' },
    { key: '2024txpla', label: '2024 Plano' },
    { key: '2024txfor', label: '2024 Fort Worth' },
    { key: '2024txcmp1', label: '2024 Mercury Div' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fadeIn">
      <div 
        id="event-selector-modal"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 text-[#1d1d1f] dark:text-[#f5f5f7] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#d6d6d6]/40 dark:border-white/10 flex items-center justify-between bg-white dark:bg-[#1d1d1f]">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                  Competition Event
                </h2>
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] font-semibold uppercase">
                  ACTIVE: {activeKey}
                </span>
              </div>
              <p className="text-xs text-[#86868b]">
                Official FRC schedule sorted chronologically from newest to oldest
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Admin Notice or Read-Only Lock Banner */}
        {canChangeEvent ? (
          <div className="mx-6 mt-4 px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-200 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                <strong>Primary Admin Authority:</strong> Changing the event here will automatically change the competition for <strong>everyone</strong> across the team in real time.
              </span>
            </div>
            <span className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 px-2.5 py-0.5 rounded-full shrink-0">
              TEAM SYNC ACTIVE
            </span>
          </div>
        ) : (
          <div className="mx-6 mt-4 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold">Event Switching Restricted</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-200">
                  READ ONLY
                </span>
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                Only the Primary Admin (<code className="font-mono">{SUPER_ADMIN_EMAIL}</code>) can change the active competition event. You can review the competition dates and schedule below.
              </p>
            </div>
          </div>
        )}

        {/* Transient Permission Alert if non-admin attempted to change */}
        {permissionNotice && (
          <div className="mx-6 mt-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-800 dark:text-rose-300 text-xs flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{permissionNotice}</span>
          </div>
        )}

        {/* Custom Event Key Input & Shortcuts */}
        <div className="p-6 border-b border-[#d6d6d6]/40 dark:border-white/10 bg-white dark:bg-[#1d1d1f] space-y-3.5">
          <form onSubmit={handleCustomSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Globe2 className="w-4 h-4 text-[#86868b] absolute left-3.5 top-3" />
              <input
                type="text"
                value={customKeyInput}
                onChange={(e) => setCustomKeyInput(e.target.value)}
                disabled={!canChangeEvent}
                placeholder={canChangeEvent ? "Enter any TBA event key (e.g. 2026txfar, 2026txfor, 2026txcmp)..." : "Only Primary Admin can enter custom event keys"}
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-full border border-[#d6d6d6]/60 dark:border-white/10 bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>
            <button
              type="submit"
              disabled={!canChangeEvent || !customKeyInput.trim()}
              className="h-10 px-5 text-xs font-medium rounded-full bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-50 text-white transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 shadow-xs"
              title={canChangeEvent ? "Set event for everyone" : "Only Primary Admin can change event"}
            >
              {canChangeEvent ? <Plus className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>Set Event</span>
            </button>
          </form>

          {/* Quick Shortcuts */}
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <span className="text-[11px] font-mono text-[#86868b] mr-1">Quick:</span>
            {popularShortcuts.map(sc => (
              <button
                key={sc.key}
                type="button"
                onClick={() => canChangeEvent ? handleSelect(sc.key, sc.label) : setPermissionNotice(`Only the Primary Admin (${SUPER_ADMIN_EMAIL}) can switch events.`)}
                className={`px-3 py-1 rounded-full text-[11px] font-mono border transition-colors ${
                  activeKey.toLowerCase() === sc.key.toLowerCase()
                    ? 'bg-[#0071e3] border-[#0071e3] text-white font-medium shadow-xs'
                    : canChangeEvent
                    ? 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/60 dark:border-white/10 text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-[#e8e8ed] dark:hover:bg-[#38383a] cursor-pointer'
                    : 'bg-[#f5f5f7] dark:bg-[#2c2c2e] border-[#d6d6d6]/60 dark:border-white/10 text-[#86868b] opacity-60 cursor-not-allowed'
                }`}
                title={canChangeEvent ? `Switch to ${sc.label} for all scouters` : `Locked (Primary Admin only)`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Live TBA Transparency & Client Key Drawer Toggle */}
          <div className="pt-2.5 border-t border-[#d6d6d6]/40 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-[#86868b]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Direct TBA:</span>
              <a
                href={`https://www.thebluealliance.com/event/${activeKey}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[#0071e3] dark:text-[#3898ec] hover:underline flex items-center gap-0.5"
              >
                thebluealliance.com/event/{activeKey}
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKeyConfig(!showKeyConfig)}
                className="text-[#86868b] hover:text-[#0071e3] dark:hover:text-[#3898ec] flex items-center gap-1.5 font-mono text-[10px] cursor-pointer px-3 py-1 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/60 dark:border-white/10 transition-colors"
              >
                <Key className="w-3 h-3 text-[#0071e3] dark:text-[#3898ec]" />
                <span>API Keys</span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] ${getClientTBAKey() ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300' : 'bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-400'}`}>
                  TBA: {getClientTBAKey() ? 'Custom' : 'Proxy'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] ${getClientMatch13Key() ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300' : 'bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-400'}`}>
                  M13: {getClientMatch13Key() ? 'Custom' : 'Default'}
                </span>
              </button>
            </div>
          </div>

          {/* Expandable Client API Keys Drawer (TBA & Match 13) */}
          {showKeyConfig && (
            <div className="p-3 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2.5">
              {/* Tab Selector */}
              <div className="flex items-center gap-1 border-b border-[#E3E4DF] dark:border-[#29312E] pb-2">
                <button
                  type="button"
                  onClick={() => setKeyConfigTab('tba')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md font-mono transition-colors cursor-pointer flex items-center gap-1.5 ${
                    keyConfigTab === 'tba'
                      ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs border border-[#E3E4DF] dark:border-[#29312E]'
                      : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
                  }`}
                >
                  <span>The Blue Alliance</span>
                  {getClientTBAKey() && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                </button>

                <button
                  type="button"
                  onClick={() => setKeyConfigTab('match13')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md font-mono transition-colors cursor-pointer flex items-center gap-1.5 ${
                    keyConfigTab === 'match13'
                      ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs border border-[#E3E4DF] dark:border-[#29312E]'
                      : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
                  }`}
                >
                  <span>Match 13 (xP)</span>
                  {getClientMatch13Key() && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                </button>
              </div>

              {/* TBA Key Config Tab */}
              {keyConfigTab === 'tba' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-[#68736D]">
                    Enter your optional read key from <a href="https://www.thebluealliance.com/account" target="_blank" rel="noreferrer" className="text-[#174A3A] dark:text-[#A8C7B8] underline">thebluealliance.com/account</a> to query TBA directly from your browser. Leave blank to use server proxy.
                  </div>
                  <form onSubmit={handleSaveClientKey} className="flex gap-1.5">
                    <input
                      type="password"
                      value={clientKeyInput}
                      onChange={(e) => setClientKeyInput(e.target.value)}
                      placeholder="Paste X-TBA-Auth-Key..."
                      className="flex-1 px-2.5 py-1 text-xs rounded border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] font-mono text-[#1F2522] dark:text-[#E7ECE9]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 rounded bg-[#174A3A] text-white text-xs font-medium hover:bg-[#133E31] transition-colors cursor-pointer"
                    >
                      Save
                    </button>
                    {clientKeyInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setClientKeyInput('');
                          setClientTBAKey('');
                          setSavedKeyMsg('Client TBA key removed.');
                          setTimeout(() => setSavedKeyMsg(null), 3000);
                          loadEvents();
                        }}
                        className="px-2 py-1 rounded border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#68736D] hover:bg-stone-200 dark:hover:bg-[#2A332F] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </form>
                  {savedKeyMsg && (
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                      ✓ {savedKeyMsg}
                    </div>
                  )}
                </div>
              )}

              {/* Match 13 Key Config Tab */}
              {keyConfigTab === 'match13' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-[#68736D]">
                    Enter your Match 13 Bearer / Authorization key to power team Expected Points (xP), telemetry breakdowns, and simulation win probabilities. Leave blank to default to server configuration.
                  </div>
                  <form onSubmit={handleSaveMatch13Key} className="flex gap-1.5 flex-wrap sm:flex-nowrap">
                    <input
                      type="password"
                      value={match13KeyInput}
                      onChange={(e) => {
                        setMatch13KeyInput(e.target.value);
                        setMatch13TestResult(null);
                      }}
                      placeholder="Paste Match 13 Authorization key..."
                      className="flex-1 min-w-[180px] px-2.5 py-1 text-xs rounded border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] font-mono text-[#1F2522] dark:text-[#E7ECE9]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 rounded bg-[#174A3A] text-white text-xs font-medium hover:bg-[#133E31] transition-colors cursor-pointer shrink-0"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      disabled={isTestingMatch13}
                      onClick={handleTestMatch13Key}
                      className="px-2.5 py-1 rounded border border-[#174A3A]/30 text-[#174A3A] dark:text-emerald-400 hover:bg-[#174A3A]/10 text-xs font-medium transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {isTestingMatch13 ? 'Testing...' : 'Test Connection'}
                    </button>
                    {match13KeyInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setMatch13KeyInput('');
                          setClientMatch13Key('');
                          setMatch13TestResult(null);
                          setSavedMatch13KeyMsg('Match 13 key removed. Using server configuration.');
                          setTimeout(() => setSavedMatch13KeyMsg(null), 3000);
                        }}
                        className="px-2 py-1 rounded border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#68736D] hover:bg-stone-200 dark:hover:bg-[#2A332F] cursor-pointer shrink-0"
                      >
                        Clear
                      </button>
                    )}
                  </form>
                  {savedMatch13KeyMsg && (
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                      ✓ {savedMatch13KeyMsg}
                    </div>
                  )}
                  {match13TestResult && (
                    <div className={`p-2 rounded text-[11px] leading-tight font-medium ${
                      match13TestResult.success 
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50' 
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50'
                    }`}>
                      {match13TestResult.success ? '✓ ' : '✕ '}
                      {typeof match13TestResult.message === 'string' ? match13TestResult.message : safeStringifyMessage(match13TestResult.message)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Filter Bar: Season Tabs & Search */}
        <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#d6d6d6]/40 dark:border-white/10 bg-white dark:bg-[#1d1d1f]">
          {/* Season Filter Chips */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10 text-xs">
            {(['all', '2026', '2025', '2024', '2023'] as const).map(season => (
              <button
                key={season}
                type="button"
                onClick={() => setSeasonFilter(season)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                  seasonFilter === season
                    ? 'bg-[#0071e3] text-white shadow-xs'
                    : 'text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                }`}
              >
                {season === 'all' ? 'All Seasons' : `${season}`}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#86868b] absolute left-3.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search event or city..."
                className="w-full pl-9 pr-4 py-2 text-xs rounded-full border border-[#d6d6d6]/60 dark:border-white/10 bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3]"
              />
            </div>
            <button
              onClick={loadEvents}
              disabled={loading}
              className="p-2 text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] transition-colors cursor-pointer"
              title="Refresh events"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0071e3]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Date Ordering Notice */}
        <div className="px-6 py-2 bg-[#f5f5f7]/60 dark:bg-[#2c2c2e]/60 border-b border-[#d6d6d6]/40 dark:border-white/10 flex items-center justify-between text-[11px] text-[#86868b] font-mono">
          <div className="flex items-center gap-1.5">
            <ArrowDownNarrowWide className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#3898ec]" />
            <span className="font-semibold uppercase tracking-wider text-[#0071e3] dark:text-[#3898ec]">
              Sorted by date:
            </span>
            <span>Most recent to oldest</span>
          </div>
          <span>{sortedAndFilteredEvents.length} events</span>
        </div>

        {/* Events List */}
        <div className="p-6 overflow-y-auto max-h-[420px] space-y-2.5">
          {sortedAndFilteredEvents.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3 bg-[#f5f5f7] dark:bg-[#2c2c2e] rounded-2xl border border-dashed border-[#d6d6d6]/80 dark:border-white/10">
              <p className="text-xs text-[#86868b] font-mono">
                No events matched your search "{searchQuery}".
              </p>
              {searchQuery.trim() && canChangeEvent && (
                <button
                  type="button"
                  onClick={() => handleSelect(searchQuery.trim().toLowerCase())}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#0071e3] text-white text-xs font-medium hover:bg-[#0077ed] transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add "{searchQuery.trim()}" as Active Event for Team</span>
                </button>
              )}
            </div>
          ) : (
            sortedAndFilteredEvents.map((event) => {
              const isSelected = event.key.toLowerCase() === activeKey.toLowerCase();
              const dateRange = event.start_date 
                ? `${event.start_date}${event.end_date && event.end_date !== event.start_date ? ` to ${event.end_date}` : ''}`
                : `Season ${event.year}`;

              return (
                <div
                  key={event.key}
                  onClick={() => canChangeEvent ? handleSelect(event.key, event.name) : setPermissionNotice(`Only Primary Admin (${SUPER_ADMIN_EMAIL}) can change the active competition.`)}
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-[#0071e3] bg-[#0071e3]/5 dark:bg-[#0071e3]/10 shadow-xs'
                      : canChangeEvent
                      ? 'border-[#d6d6d6]/60 dark:border-white/10 hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] bg-white dark:bg-[#1d1d1f] cursor-pointer'
                      : 'border-[#d6d6d6]/60 dark:border-white/10 bg-white dark:bg-[#1d1d1f] opacity-85 cursor-not-allowed'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-xs text-[#1d1d1f] dark:text-[#f5f5f7]">
                        {event.name}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/50 dark:border-white/10 text-[#86868b]">
                        {event.key}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-[#0071e3] text-white flex items-center gap-1 shadow-xs">
                          <Check className="w-2.5 h-2.5" />
                          <span>ACTIVE FOR TEAM</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 text-[11px] text-[#86868b] flex-wrap">
                      {/* Prominent Date Badge */}
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#0071e3] dark:text-[#3898ec] bg-[#0071e3]/10 px-2 py-0.5 rounded-full">
                        <Calendar className="w-3 h-3" />
                        {dateRange}
                      </span>

                      {(event.city || event.state_prov) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#86868b]" />
                          {[event.city, event.state_prov, event.country].filter(Boolean).join(', ')}
                        </span>
                      )}

                      {event.event_type_string && (
                        <span className="text-[10px] text-[#86868b] border-l border-[#d6d6d6]/60 dark:border-white/10 pl-2 font-mono">
                          {event.event_type_string}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 pl-2">
                    {isSelected ? (
                      <div className="w-7 h-7 rounded-full bg-[#0071e3] text-white flex items-center justify-center shadow-xs">
                        <Check className="w-4 h-4" />
                      </div>
                    ) : canChangeEvent ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelect(event.key, event.name);
                        }}
                        className="h-8 px-4 text-xs font-medium rounded-full bg-[#0071e3]/10 hover:bg-[#0071e3] text-[#0071e3] hover:text-white dark:text-[#3898ec] dark:hover:text-white transition-all cursor-pointer"
                      >
                        Select
                      </button>
                    ) : (
                      <div 
                        className="flex items-center gap-1 text-[11px] text-[#86868b] px-2.5 py-1 rounded-full bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/60 dark:border-white/10"
                        title={`Only Primary Admin (${SUPER_ADMIN_EMAIL}) can switch events`}
                      >
                        <Lock className="w-3 h-3 text-[#86868b]" />
                        <span>Admin Only</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#d6d6d6]/40 dark:border-white/10 bg-white dark:bg-[#1d1d1f] flex items-center justify-between text-xs text-[#86868b]">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#3898ec]" />
            <span>Active Event: <strong className="font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">{activeKey}</strong></span>
          </div>
          <a
            href={`https://www.thebluealliance.com/team/${getActiveHomeTeam()}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[#0071e3] dark:text-[#3898ec] hover:underline"
          >
            <span>Team {getActiveHomeTeam()} on TBA</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};

