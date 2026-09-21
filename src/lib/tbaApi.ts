import { TBATeam, TBAMatch, TBATeamStatus, TBAEventSummary, TBAEventRankings, TBAEventOPRs } from '../types';

export const DEFAULT_EVENT_KEY = '2026txfar';
const EVENT_KEY_STORAGE = 'radicubs_active_event_key';
const CUSTOM_EVENTS_STORAGE = 'radicubs_custom_events';
const CLIENT_TBA_KEY_STORAGE = 'radicubs_client_tba_key';

// Quick reference of known official events for Team 7503 Radicubs
export const OFFICIAL_EVENTS_CATALOG: TBAEventSummary[] = [
  {
    key: '2026txcmp1',
    name: 'FIRST In Texas District Championship - Mercury Division',
    short_name: 'Mercury Division',
    event_type_string: 'District Championship',
    year: 2026,
    start_date: '2026-04-15',
    end_date: '2026-04-18',
    city: 'Houston',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2026txfar',
    name: 'FIT District Farmersville Event',
    short_name: 'Farmersville',
    event_type_string: 'District',
    year: 2026,
    start_date: '2026-03-27',
    end_date: '2026-03-29',
    city: 'Farmersville',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2026txfor',
    name: 'FIT District Fort Worth Event',
    short_name: 'Fort Worth',
    event_type_string: 'District',
    year: 2026,
    start_date: '2026-03-19',
    end_date: '2026-03-21',
    city: 'Fort Worth',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2025txfor',
    name: 'FIT District Fort Worth Event',
    short_name: 'Fort Worth',
    event_type_string: 'District',
    year: 2025,
    start_date: '2025-03-20',
    end_date: '2025-03-22',
    city: 'Fort Worth',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2025txbel',
    name: 'FIT District Belton Event',
    short_name: 'Belton',
    event_type_string: 'District',
    year: 2025,
    start_date: '2025-03-06',
    end_date: '2025-03-08',
    city: 'Belton',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2024txntx',
    name: 'NTX Tournament of Robots',
    short_name: 'NTX Tournament of Robots',
    event_type_string: 'Offseason',
    year: 2024,
    start_date: '2024-09-29',
    end_date: '2024-09-29',
    city: 'Dallas',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2024txsg',
    name: 'STEM Gals',
    short_name: 'STEM Gals',
    event_type_string: 'Offseason',
    year: 2024,
    start_date: '2024-09-28',
    end_date: '2024-09-28',
    city: 'Dallas',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2024txcmp1',
    name: 'FIRST In Texas District Championship - Mercury Division',
    short_name: 'Mercury Division',
    event_type_string: 'District Championship',
    year: 2024,
    start_date: '2024-04-03',
    end_date: '2024-04-06',
    city: 'Houston',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2024txfor',
    name: 'FIT District Fort Worth Event',
    short_name: 'Fort Worth',
    event_type_string: 'District',
    year: 2024,
    start_date: '2024-03-14',
    end_date: '2024-03-16',
    city: 'Fort Worth',
    state_prov: 'TX',
    country: 'USA'
  },
  {
    key: '2024txpla',
    name: 'FIT District Plano Event',
    short_name: 'Plano',
    event_type_string: 'District',
    year: 2024,
    start_date: '2024-03-08',
    end_date: '2024-03-10',
    city: 'Plano',
    state_prov: 'TX',
    country: 'USA'
  }
];

export const INVALID_LEGACY_KEYS = new Set([
  '2026cmp',
  '2026txwac',
  '2026txpla',
  '2026txbel',
  '2026txcmp',
  '2025txwac',
  '2025txpla',
  '2025txcmp1'
]);

export interface TBASyncState {
  lastSync: Date | null;
  isLoading: boolean;
  error: string | null;
  teamsCount: number;
  matchesCount: number;
  hasRankings: boolean;
  hasOPRs: boolean;
  eventKey: string;
}

// Global in-memory sync state
let currentSyncState: TBASyncState = {
  lastSync: null,
  isLoading: false,
  error: null,
  teamsCount: 0,
  matchesCount: 0,
  hasRankings: false,
  hasOPRs: false,
  eventKey: DEFAULT_EVENT_KEY
};

const syncListeners: Set<(state: TBASyncState) => void> = new Set();

export function getTBASyncState(): TBASyncState {
  return { ...currentSyncState };
}

export function subscribeTBASyncState(listener: (state: TBASyncState) => void): () => void {
  syncListeners.add(listener);
  listener(getTBASyncState());
  return () => syncListeners.delete(listener);
}

function updateSyncState(patch: Partial<TBASyncState>) {
  currentSyncState = { ...currentSyncState, ...patch };
  syncListeners.forEach(fn => fn(currentSyncState));
}

// Client-side TBA Read API Key management
export function getClientTBAKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(CLIENT_TBA_KEY_STORAGE) || '';
}

export function setClientTBAKey(key: string): void {
  if (typeof window === 'undefined') return;
  const clean = key.trim();
  if (clean) {
    localStorage.setItem(CLIENT_TBA_KEY_STORAGE, clean);
  } else {
    localStorage.removeItem(CLIENT_TBA_KEY_STORAGE);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tbaKeyChanged'));
  }
}

/**
 * Executes a live request to The Blue Alliance API.
 * Supports direct browser requests if a client key is configured,
 * or routes through the server proxy if not.
 * Strictly live: returns the exact payload, or reports that no data was received.
 */
async function fetchTBA(endpoint: string): Promise<{ data?: any; error?: string; status: number }> {
  const clientKey = getClientTBAKey();
  
  // 1. Direct browser fetch if user provided client key
  if (clientKey) {
    try {
      const res = await fetch(`https://www.thebluealliance.com/api/v3${endpoint}`, {
        headers: {
          'X-TBA-Auth-Key': clientKey,
          'User-Agent': 'Radicubs-Client/1.0'
        }
      });
      if (!res.ok) {
        return { 
          error: `The Blue Alliance returned HTTP ${res.status}: ${res.statusText}`, 
          status: res.status 
        };
      }
      const data = await res.json();
      return { data, status: 200 };
    } catch (err: any) {
      return { 
        error: `Client network error connecting to The Blue Alliance: ${err?.message || err}`, 
        status: 502 
      };
    }
  }

  // 2. Server proxy fetch
  try {
    const res = await fetch(`/api/tba${endpoint}`);
    const json = await res.json();
    if (!res.ok) {
      return {
        error: json?.error || `The Blue Alliance returned HTTP ${res.status}`,
        status: res.status
      };
    }
    return { data: json, status: 200 };
  } catch (err: any) {
    return {
      error: `Failed to communicate with TBA proxy: ${err?.message || err}`,
      status: 502
    };
  }
}

export function getUserCustomEvents(): TBAEventSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_EVENTS_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(e => {
      const k = (e.key || '').toLowerCase().trim();
      return k && !INVALID_LEGACY_KEYS.has(k);
    });
  } catch {
    return [];
  }
}

export function saveUserCustomEvent(key: string, name?: string): TBAEventSummary | null {
  const cleanKey = key.trim().toLowerCase();
  if (!cleanKey || INVALID_LEGACY_KEYS.has(cleanKey)) return null;

  const existing = getUserCustomEvents();
  const yearMatch = cleanKey.match(/^(\d{4})/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
  
  let readableName = name;
  if (!readableName) {
    const rawSuffix = cleanKey.replace(/^\d{4}/, '').toUpperCase();
    readableName = `${year} ${rawSuffix} Event`;
  }

  const newEvent: TBAEventSummary = {
    key: cleanKey,
    name: readableName,
    short_name: cleanKey.replace(/^\d{4}/, '').toUpperCase(),
    year,
    event_type_string: 'TBA Event',
    city: 'Event Venue',
    state_prov: 'TX',
    country: 'USA'
  };

  const filtered = existing.filter(e => e.key.toLowerCase() !== cleanKey);
  const updated = [newEvent, ...filtered];
  if (typeof window !== 'undefined') {
    localStorage.setItem(CUSTOM_EVENTS_STORAGE, JSON.stringify(updated));
  }
  return newEvent;
}

export function getActiveEventKey(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(EVENT_KEY_STORAGE);
    if (saved && saved.trim()) {
      const clean = saved.trim().toLowerCase();
      if (!INVALID_LEGACY_KEYS.has(clean)) {
        return clean;
      }
      localStorage.setItem(EVENT_KEY_STORAGE, DEFAULT_EVENT_KEY);
    }
  }
  return DEFAULT_EVENT_KEY;
}

export function setActiveEventKey(key: string, eventName?: string): void {
  const cleanKey = key.trim().toLowerCase();
  if (!cleanKey || INVALID_LEGACY_KEYS.has(cleanKey)) return;
  
  saveUserCustomEvent(cleanKey, eventName);

  if (typeof window !== 'undefined') {
    localStorage.setItem(EVENT_KEY_STORAGE, cleanKey);
    window.dispatchEvent(new CustomEvent('eventKeyChanged', { detail: { eventKey: cleanKey } }));
  }
}

function getEffectiveHomeTeamKey(): string {
  if (typeof window !== 'undefined') {
    const imp = localStorage.getItem('radicubs_test_team_impersonation') || localStorage.getItem('radicubs_impersonated_team');
    if (imp && imp.trim()) return `frc${imp.trim().replace(/\D/g, '')}`;
  }
  return 'frc7503';
}

/**
 * Activates full Testing Mode for another team (e.g. 254).
 * Fetches their official name, their events from TBA, and switches the app's
 * active event and data to match that team's competition.
 */
export async function activateTeamTestingMode(targetTeamNumber: string | null): Promise<{
  team: string;
  eventKey: string;
  eventName: string;
  nickname: string;
}> {
  if (typeof window === 'undefined') {
    return { team: '7503', eventKey: DEFAULT_EVENT_KEY, eventName: 'FIT District Farmersville Event', nickname: 'Radicubs' };
  }

  if (!targetTeamNumber || !targetTeamNumber.trim()) {
    localStorage.removeItem('radicubs_test_team_impersonation');
    localStorage.removeItem('radicubs_impersonated_team');
    setActiveEventKey(DEFAULT_EVENT_KEY, 'FIT District Farmersville Event');
    window.dispatchEvent(new CustomEvent('teamImpersonationChanged', { detail: null }));
    return {
      team: '7503',
      eventKey: DEFAULT_EVENT_KEY,
      eventName: 'FIT District Farmersville Event',
      nickname: 'Radicubs'
    };
  }

  const cleanNum = targetTeamNumber.trim().replace(/\D/g, '');
  localStorage.setItem('radicubs_test_team_impersonation', cleanNum);
  localStorage.setItem('radicubs_impersonated_team', cleanNum);

  // 1. Fetch team nickname
  let nickname = `Team ${cleanNum}`;
  try {
    const info = await fetchTeamInfo(cleanNum);
    if (info && info.nickname) {
      nickname = info.nickname;
      localStorage.setItem(`team_name_${cleanNum}`, nickname);
    }
  } catch (err) {
    console.warn('Could not fetch team info for testing:', err);
  }

  // 2. Fetch team's events
  let targetEventKey = DEFAULT_EVENT_KEY;
  let targetEventName = `${cleanNum} Competition`;

  try {
    const events = await getTeamEvents(`frc${cleanNum}`);
    if (events && events.length > 0) {
      // Sort: highest year first, then latest start_date
      const sorted = [...events].sort((a, b) => {
        if ((b.year || 0) !== (a.year || 0)) {
          return (b.year || 0) - (a.year || 0);
        }
        return (b.start_date || '').localeCompare(a.start_date || '');
      });

      // Prefer a 2026 or 2025 event if available
      const best = sorted[0];
      if (best && best.key) {
        targetEventKey = best.key.toLowerCase().trim();
        targetEventName = best.name || best.short_name || targetEventKey.toUpperCase();
        saveUserCustomEvent(targetEventKey, targetEventName);
      }
    }
  } catch (err) {
    console.warn('Could not fetch team events for testing mode:', err);
  }

  // 3. Switch event key and dispatch
  setActiveEventKey(targetEventKey, targetEventName);
  window.dispatchEvent(new CustomEvent('teamImpersonationChanged', { detail: cleanNum }));

  return {
    team: cleanNum,
    eventKey: targetEventKey,
    eventName: targetEventName,
    nickname
  };
}

/**
 * Loads all events for a team directly from TBA
 */
export async function getTeamEvents(teamKey?: string): Promise<TBAEventSummary[]> {
  const targetKey = teamKey || getEffectiveHomeTeamKey();
  const res = await fetchTBA(`/team/${targetKey}/events`);
  if (res.data && Array.isArray(res.data) && res.data.length > 0) {
    return res.data;
  }
  // Return user custom events if any
  return getUserCustomEvents();
}

/**
 * Loads detailed team information directly from TBA
 */
export async function fetchTeamInfo(teamNumber: string): Promise<TBATeam | null> {
  const cleanNum = teamNumber.replace(/\D/g, '');
  if (!cleanNum) return null;
  const res = await fetchTBA(`/team/frc${cleanNum}`);
  if (res.data && res.data.team_number) {
    if (res.data.nickname && typeof window !== 'undefined') {
      localStorage.setItem(`team_name_${cleanNum}`, res.data.nickname);
    }
    return res.data;
  }
  return null;
}

/**
 * Loads detailed event information directly from TBA
 */
export async function getEventDetails(eventKey = getActiveEventKey()): Promise<TBAEventSummary | null> {
  const cleanKey = eventKey.toLowerCase().trim();
  const res = await fetchTBA(`/event/${cleanKey}`);
  if (res.data && res.data.key) {
    return res.data;
  }
  return null;
}

/**
 * Loads official event team roster directly from TBA.
 * NO FALLBACK: If TBA has no teams or errors, returns empty array.
 */
export async function getEventTeams(eventKey = getActiveEventKey()): Promise<TBATeam[]> {
  const cleanKey = eventKey.toLowerCase().trim();
  const res = await fetchTBA(`/event/${cleanKey}/teams`);
  if (res.data && Array.isArray(res.data)) {
    updateSyncState({ teamsCount: res.data.length, error: null, eventKey: cleanKey });
    // Prefetch all team avatars in the background for this event
    fetchEventAvatars(cleanKey).catch(() => {});
    return res.data;
  }
  updateSyncState({ 
    teamsCount: 0, 
    error: res.error || `No teams found on The Blue Alliance for event "${cleanKey}"`,
    eventKey: cleanKey 
  });
  return [];
}

/**
 * Loads official match schedule directly from TBA.
 * NO FALLBACK: If TBA has not published a schedule, returns empty array.
 */
export async function getEventMatches(eventKey = getActiveEventKey()): Promise<TBAMatch[]> {
  const cleanKey = eventKey.toLowerCase().trim();
  const res = await fetchTBA(`/event/${cleanKey}/matches`);
  if (res.data && Array.isArray(res.data)) {
    updateSyncState({ matchesCount: res.data.length });
    return res.data;
  }
  updateSyncState({ matchesCount: 0 });
  return [];
}

/**
 * Loads official event rankings directly from TBA.
 * NO FALLBACK: If rankings not yet generated on TBA, returns null.
 */
export async function getEventRankings(eventKey = getActiveEventKey()): Promise<TBAEventRankings | null> {
  const cleanKey = eventKey.toLowerCase().trim();
  const res = await fetchTBA(`/event/${cleanKey}/rankings`);
  if (res.data && Array.isArray(res.data.rankings) && res.data.rankings.length > 0) {
    updateSyncState({ hasRankings: true });
    return res.data;
  }
  updateSyncState({ hasRankings: false });
  return null;
}

/**
 * Loads official event OPRs/DPRs directly from TBA.
 * NO FALLBACK: If OPRs not yet calculated on TBA, returns null.
 */
export async function getEventOPRs(eventKey = getActiveEventKey()): Promise<TBAEventOPRs | null> {
  const cleanKey = eventKey.toLowerCase().trim();
  const res = await fetchTBA(`/event/${cleanKey}/oprs`);
  if (res.data && (res.data.oprs || res.data.dprs)) {
    updateSyncState({ hasOPRs: true });
    return res.data;
  }
  updateSyncState({ hasOPRs: false });
  return null;
}

/**
 * Loads team status at an event directly from TBA.
 * NO FALLBACK: If not available, returns null.
 */
export async function getTeamEventStatus(teamKey?: string, eventKey = getActiveEventKey()): Promise<TBATeamStatus | null> {
  const targetKey = teamKey || getEffectiveHomeTeamKey();
  const cleanKey = eventKey.toLowerCase().trim();
  const res = await fetchTBA(`/team/${targetKey}/event/${cleanKey}/status`);
  if (res.data && res.data.qual) {
    return res.data;
  }
  return null;
}

/**
 * Loads list of all events for a year directly from TBA.
 */
export async function getYearEvents(year: number | string = 2026): Promise<TBAEventSummary[]> {
  const res = await fetchTBA(`/events/${year}/simple`);
  if (res.data && Array.isArray(res.data)) {
    return res.data;
  }
  return [];
}

/**
 * Check TBA API connection and credentials
 */
export async function getTBAStatus(): Promise<{ hasKey: boolean; eventKey: string; source: string; error?: string }> {
  const clientKey = getClientTBAKey();
  if (clientKey) {
    return {
      hasKey: true,
      eventKey: getActiveEventKey(),
      source: 'client_direct_tba_key'
    };
  }

  try {
    const res = await fetch('/api/tba/status');
    if (res.ok) {
      return await res.json();
    }
  } catch (err: any) {
    return {
      hasKey: false,
      eventKey: getActiveEventKey(),
      source: 'unreachable',
      error: err?.message
    };
  }
  return { hasKey: false, eventKey: getActiveEventKey(), source: 'missing_key' };
}

/**
 * Returns direct CDN avatar URL from The Blue Alliance for a team
 */
export function getTBAAvatarUrl(teamNumber: string | number, year: number = 2026): string {
  const num = String(teamNumber).replace(/\D/g, '');
  if (num === '7503') return '/radicubs-logo.png';
  return `https://www.thebluealliance.com/avatar/${year}/frc${num}.png`;
}

/**
 * Fetches base64 avatar or avatar URL from TBA API proxy or direct CDN
 */
export async function fetchTeamAvatar(teamNumber: string | number): Promise<string | null> {
  const num = String(teamNumber).replace(/\D/g, '');
  if (!num) return null;
  if (num === '7503') return '/radicubs-logo.png';

  // Check sessionStorage cache first
  if (typeof window !== 'undefined') {
    try {
      const cached = sessionStorage.getItem(`frc_avatar_${num}`);
      if (cached) return cached;
    } catch {}
  }

  // Try backend proxy endpoint first
  try {
    const res = await fetch(`/api/tba/team/frc${num}/avatar`);
    if (res.ok) {
      const data = await res.json();
      if (data?.avatar) {
        try {
          sessionStorage.setItem(`frc_avatar_${num}`, data.avatar);
        } catch {}
        return data.avatar;
      }
    }
  } catch (e) {
    // Backend fetch failed, proceed to direct CDN URL
  }

  // Direct CDN candidate fallback
  const cdnCandidate = `https://www.thebluealliance.com/avatar/2026/frc${num}.png`;
  return cdnCandidate;
}

/**
 * Prefetches all avatars for teams at an event and caches them in session storage
 */
export async function fetchEventAvatars(eventKey: string): Promise<Record<string, string | null>> {
  const cleanKey = eventKey.toLowerCase().trim();
  if (!cleanKey) return {};
  try {
    const res = await fetch(`/api/tba/event/${cleanKey}/avatars`);
    if (res.ok) {
      const data = await res.json();
      if (data?.avatars) {
        if (typeof window !== 'undefined') {
          Object.entries(data.avatars).forEach(([teamNum, avatarUrl]) => {
            if (avatarUrl && typeof avatarUrl === 'string') {
              try {
                const clean = teamNum.replace(/\D/g, '');
                sessionStorage.setItem(`frc_avatar_${clean}`, avatarUrl);
                window.dispatchEvent(new CustomEvent('frc-avatar-updated', { detail: { teamNumber: clean, avatar: avatarUrl } }));
              } catch {}
            }
          });
        }
        return data.avatars;
      }
    }
  } catch (e) {
    console.warn('Failed to prefetch event avatars:', e);
  }
  return {};
}

/**
 * Clears cached TBA and API event data from local storage
 */
export function clearTbaCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('tba_') || k.startsWith('radicubs_tba_') || k.startsWith('statbotics_') || k.startsWith('match13_'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch (e) {
    console.warn('Failed clearing cache:', e);
  }
}

