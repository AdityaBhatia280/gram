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
  ShieldCheck
} from 'lucide-react';
import { TBAEventSummary } from '../types';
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
import { getActiveHomeTeam, getActiveHomeTeamName } from '../lib/scoutingStore';

interface EventSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEventSelected?: (eventKey: string) => void;
  onSelectEvent?: (eventKey: string) => void;
  activeEventKey?: string;
}

export const EventSelectorModal: React.FC<EventSelectorModalProps> = ({
  isOpen,
  onClose,
  onEventSelected,
  onSelectEvent,
  activeEventKey
}) => {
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
  const [clientKeyInput, setClientKeyInput] = useState<string>(() => getClientTBAKey());
  const [savedKeyMsg, setSavedKeyMsg] = useState<string | null>(null);

  const handleSaveClientKey = (e: React.FormEvent) => {
    e.preventDefault();
    setClientTBAKey(clientKeyInput);
    setSavedKeyMsg(clientKeyInput.trim() ? 'Direct Client TBA API Key applied!' : 'Client key cleared. Using server proxy.');
    setTimeout(() => setSavedKeyMsg(null), 3000);
    loadEvents();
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

  const handleSelect = (key: string, name?: string) => {
    const cleanKey = key.trim().toLowerCase();
    if (!cleanKey) return;
    
    // Persist and register custom event if applicable
    saveUserCustomEvent(cleanKey, name);
    setActiveEventKey(cleanKey, name);
    setCurrentActiveKey(cleanKey);

    // Update internal events state so it shows immediately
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

  const popularShortcuts = [
    { key: '2026txfar', label: '2026 Farmersville' },
    { key: '2026txfor', label: '2026 Fort Worth' },
    { key: '2026txcmp1', label: '2026 Mercury Div' },
    { key: '2025txbel', label: '2025 Belton' },
    { key: '2025txfor', label: '2025 Fort Worth' },
    { key: '2024txpla', label: '2024 Plano' },
    { key: '2024txfor', label: '2024 Fort Worth' },
    { key: '2024txcmp1', label: '2024 Mercury Div' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div 
        id="event-selector-modal"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between bg-[#F7F6F2] dark:bg-[#1E2422]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold">
                  Competition Event
                </h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-medium uppercase">
                  ACTIVE: {activeKey}
                </span>
              </div>
              <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                Select from the official Texas schedule or enter any TBA event key
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Custom Event Key Input & Shortcuts */}
        <div className="p-4 border-b border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] space-y-3">
          <form onSubmit={handleCustomSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Globe2 className="w-4 h-4 text-[#68736D] absolute left-3 top-2.5" />
              <input
                type="text"
                value={customKeyInput}
                onChange={(e) => setCustomKeyInput(e.target.value)}
                placeholder="Enter any TBA event key (e.g. 2026txfar, 2026txfor, 2026txcmp)..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A]"
              />
            </div>
            <button
              type="submit"
              disabled={!customKeyInput.trim()}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#174A3A] hover:bg-[#133E31] disabled:opacity-50 text-white transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Set Event</span>
            </button>
          </form>

          {/* Quick Shortcuts */}
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <span className="text-[11px] font-mono text-[#68736D] mr-1">Quick:</span>
            {popularShortcuts.map(sc => (
              <button
                key={sc.key}
                type="button"
                onClick={() => handleSelect(sc.key, sc.label)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                  activeKey.toLowerCase() === sc.key.toLowerCase()
                    ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8] font-medium'
                    : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] hover:text-[#1F2522]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Live TBA Transparency & Client Key Drawer Toggle */}
          <div className="pt-2 border-t border-[#E3E4DF] dark:border-[#29312E] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-[#68736D]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Direct TBA:</span>
              <a
                href={`https://www.thebluealliance.com/event/${activeKey}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[#174A3A] dark:text-[#A8C7B8] hover:underline flex items-center gap-0.5"
              >
                thebluealliance.com/event/{activeKey}
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>

            <button
              type="button"
              onClick={() => setShowKeyConfig(!showKeyConfig)}
              className="text-[#68736D] hover:text-[#174A3A] dark:hover:text-[#A8C7B8] flex items-center gap-1 font-mono text-[10px]"
            >
              <Key className="w-3 h-3" />
              <span>{getClientTBAKey() ? 'Client Key: Active' : 'Configure TBA Key'}</span>
            </button>
          </div>

          {/* Expandable Client TBA Auth Key Drawer */}
          {showKeyConfig && (
            <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] space-y-2">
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
                  className="px-3 py-1 rounded bg-[#174A3A] text-white text-xs font-medium hover:bg-[#133E31] transition-colors"
                >
                  Save
                </button>
                {clientKeyInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setClientKeyInput('');
                      setClientTBAKey('');
                      setSavedKeyMsg('Client key removed.');
                      setTimeout(() => setSavedKeyMsg(null), 3000);
                      loadEvents();
                    }}
                    className="px-2 py-1 rounded border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#68736D] hover:bg-stone-200"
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
        </div>

        {/* Filter Bar: Season Tabs & Search */}
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422]">
          {/* Season Filter Chips */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
            {(['all', '2026', '2025', '2024', '2023'] as const).map(season => (
              <button
                key={season}
                type="button"
                onClick={() => setSeasonFilter(season)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  seasonFilter === season
                    ? 'bg-[#174A3A] text-white'
                    : 'text-[#68736D] hover:text-[#1F2522] dark:hover:text-[#E7ECE9]'
                }`}
              >
                {season === 'all' ? 'All Seasons' : `${season}`}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#68736D] absolute left-3 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search event or city..."
                className="w-full pl-8 pr-3 py-1 text-xs rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A]"
              />
            </div>
            <button
              onClick={loadEvents}
              disabled={loading}
              className="p-1 text-[#68736D] hover:text-[#1F2522] rounded-md transition-colors"
              title="Refresh events"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#174A3A]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Events List */}
        <div className="p-4 overflow-y-auto max-h-[420px] space-y-2">
          {filteredEvents.length === 0 ? (
            <div className="py-8 px-4 text-center space-y-3 bg-[#F7F6F2] dark:bg-[#1E2422] rounded-lg border border-dashed border-[#E3E4DF] dark:border-[#29312E]">
              <p className="text-xs text-[#68736D] font-mono">
                No events matched your search "{searchQuery}".
              </p>
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => handleSelect(searchQuery.trim().toLowerCase())}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#174A3A] text-white text-xs font-medium hover:bg-[#133E31] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add "{searchQuery.trim()}" as Active Event</span>
                </button>
              )}
            </div>
          ) : (
            filteredEvents.map((event) => {
              const isSelected = event.key.toLowerCase() === activeKey.toLowerCase();
              return (
                <div
                  key={event.key}
                  onClick={() => handleSelect(event.key, event.name)}
                  className={`p-3 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-[#174A3A] bg-[#E7F0EA] dark:bg-[#1A2E26] shadow-xs'
                      : 'border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#F7F6F2] dark:hover:bg-[#1E2422] bg-white dark:bg-[#181D1B]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-xs text-[#1F2522] dark:text-[#E7ECE9]">
                        {event.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]">
                        {event.key}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-[#174A3A] text-white flex items-center gap-1">
                          <Check className="w-2.5 h-2.5" />
                          <span>ACTIVE</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[#68736D] flex-wrap">
                      {(event.city || event.state_prov) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#174A3A] dark:text-[#A8C7B8]" />
                          {[event.city, event.state_prov, event.country].filter(Boolean).join(', ')}
                        </span>
                      )}
                      {event.start_date && (
                        <span className="flex items-center gap-1 font-mono text-[10px]">
                          <Calendar className="w-3 h-3 text-[#68736D]" />
                          {event.start_date} {event.end_date ? `to ${event.end_date}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 pl-2">
                    {isSelected ? (
                      <div className="w-6 h-6 rounded-full bg-[#174A3A] text-white flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-[#174A3A] dark:text-[#A8C7B8] hover:underline">
                        Select
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] flex items-center justify-between text-xs text-[#68736D]">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
            <span>Active: <strong className="font-mono text-[#1F2522] dark:text-[#E7ECE9]">{activeKey}</strong></span>
          </div>
          <a
            href={`https://www.thebluealliance.com/team/${getActiveHomeTeam()}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[#174A3A] dark:text-[#A8C7B8] hover:underline"
          >
            <span>Team {getActiveHomeTeam()} on TBA</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};
