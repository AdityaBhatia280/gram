import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  MapPin, 
  Search, 
  Check, 
  X, 
  ExternalLink, 
  RefreshCw, 
  Globe2
} from 'lucide-react';
import { TBAEventSummary } from '../types';
import { getTeamEvents, getActiveEventKey, setActiveEventKey } from '../lib/tbaApi';

interface EventSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEventSelected?: (eventKey: string) => void;
  onSelectEvent?: (eventKey: string) => void;
}

export const EventSelectorModal: React.FC<EventSelectorModalProps> = ({
  isOpen,
  onClose,
  onEventSelected,
  onSelectEvent
}) => {
  const [events, setEvents] = useState<TBAEventSummary[]>([]);
  const [activeKey, setCurrentActiveKey] = useState<string>(getActiveEventKey());
  const [customKeyInput, setCustomKeyInput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setCurrentActiveKey(getActiveEventKey());
      loadEvents();
    }
  }, [isOpen]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const data = await getTeamEvents('frc7503');
      setEvents(data);
    } catch (err) {
      console.error('Error loading events:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleSelect = (key: string) => {
    const cleanKey = key.trim().toLowerCase();
    if (!cleanKey) return;
    setActiveEventKey(cleanKey);
    setCurrentActiveKey(cleanKey);
    onEventSelected?.(cleanKey);
    onSelectEvent?.(cleanKey);
    onClose();
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customKeyInput.trim()) {
      handleSelect(customKeyInput.trim());
    }
  };

  const filteredEvents = events.filter(e => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      e.name.toLowerCase().includes(q) ||
      e.key.toLowerCase().includes(q) ||
      (e.city && e.city.toLowerCase().includes(q)) ||
      (e.state_prov && e.state_prov.toLowerCase().includes(q)) ||
      String(e.year).includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div 
        id="event-selector-modal"
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shadow-xl overflow-hidden"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between bg-[#F7F6F2] dark:bg-[#1E2422]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                Active Competition Event
              </h2>
              <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                Select from Team 7503's season schedule or enter a custom TBA event key
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-[#68736D] hover:text-[#1F2522] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Custom Event Key Input */}
        <div className="p-4 border-b border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B]">
          <form onSubmit={handleCustomSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Globe2 className="w-4 h-4 text-[#68736D] absolute left-3 top-3" />
              <input
                type="text"
                value={customKeyInput}
                onChange={(e) => setCustomKeyInput(e.target.value)}
                placeholder="Enter any TBA Event Key (e.g. 2026txfar, 2025txwac)..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] focus:outline-none focus:border-[#174A3A]"
              />
            </div>
            <button
              type="submit"
              disabled={!customKeyInput.trim()}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#174A3A] hover:bg-[#133E31] disabled:opacity-50 text-white transition-colors cursor-pointer"
            >
              Set Event
            </button>
          </form>
        </div>

        {/* Filter Search */}
        <div className="px-4 py-2.5 flex items-center justify-between gap-3 border-b border-[#E3E4DF] dark:border-[#29312E]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#68736D] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search schedule..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] focus:outline-none focus:border-[#174A3A]"
            />
          </div>
          <button
            onClick={loadEvents}
            disabled={loading}
            className="p-1.5 text-[#68736D] hover:text-[#1F2522] rounded-md transition-colors"
            title="Refresh schedule"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#174A3A]' : ''}`} />
          </button>
        </div>

        {/* Events List */}
        <div className="p-4 overflow-y-auto max-h-[420px] space-y-2">
          {loading && events.length === 0 ? (
            <div className="py-8 text-center text-[#68736D] text-xs font-mono">
              Loading events from The Blue Alliance...
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="py-8 text-center text-[#68736D] text-xs font-mono">
              No matching events found. You can enter any event key above.
            </div>
          ) : (
            filteredEvents.map((event) => {
              const isSelected = event.key.toLowerCase() === activeKey.toLowerCase();
              return (
                <div
                  key={event.key}
                  onClick={() => handleSelect(event.key)}
                  className={`p-3 rounded-lg border transition-colors cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'border-[#174A3A] bg-[#E7F0EA] dark:bg-[#1A2E26]'
                      : 'border-[#E3E4DF] dark:border-[#29312E] hover:bg-[#F7F6F2] dark:hover:bg-[#1E2422] bg-white dark:bg-[#181D1B]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-[#1F2522] dark:text-[#E7ECE9]">
                        {event.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]">
                        {event.key}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-[#174A3A] text-white">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[#68736D]">
                      {(event.city || event.state_prov) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {[event.city, event.state_prov, event.country].filter(Boolean).join(', ')}
                        </span>
                      )}
                      {event.start_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {event.start_date} {event.end_date ? `to ${event.end_date}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pl-3">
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
          <span>Active context: <strong className="font-mono text-[#1F2522] dark:text-[#E7ECE9]">{activeKey}</strong></span>
          <a
            href={`https://www.thebluealliance.com/team/7503`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[#174A3A] dark:text-[#A8C7B8] hover:underline"
          >
            Team 7503 on TBA <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};
