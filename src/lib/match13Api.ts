import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { 
  Match13TeamEvent, 
  Match13Match, 
  Match13EventSim, 
  Match13EventPayload, 
  Match13MatchPrediction,
  Match13SimTeam,
  TBAMatch, 
  TeamAggregatedStats 
} from '../types';

export type { 
  Match13TeamEvent, 
  Match13Match, 
  Match13EventSim, 
  Match13EventPayload, 
  Match13MatchPrediction,
  Match13SimTeam 
};

const STORAGE_PREFIX = 'match13_event_';
export const CLIENT_MATCH13_KEY_STORAGE = 'radicubs_client_match13_key';
export const MATCH13_DISABLED_KEY = 'radicubs_match13_disabled_v1';
export const LEGACY_STATBOTICS_DISABLED_KEY = 'radicubs_statbotics_disabled_v1';

/**
 * Gets the custom client-side Match 13 Authorization key if configured by the user.
 */
export function getClientMatch13Key(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(CLIENT_MATCH13_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

/**
 * Sets or removes the custom client-side Match 13 Authorization key.
 */
export function setClientMatch13Key(key: string): void {
  if (typeof window === 'undefined') return;
  const clean = key.trim().replace(/^Bearer\s+/i, '').replace(/^['"]|['"]$/g, '').trim();
  try {
    if (clean) {
      localStorage.setItem(CLIENT_MATCH13_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(CLIENT_MATCH13_KEY_STORAGE);
    }
  } catch (e) {
    console.warn('Could not save Match 13 key to localStorage:', e);
  }
  window.dispatchEvent(new CustomEvent('match13KeyChanged', { detail: { key: clean } }));
}

/**
 * Checks if Match 13 features have been completely disabled by an admin.
 */
export function isMatch13Disabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = localStorage.getItem(MATCH13_DISABLED_KEY);
    if (val !== null) return val === 'true';
    return localStorage.getItem(LEGACY_STATBOTICS_DISABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Sets the Match 13 disabled state both in local storage and in Firestore (syncing across devices).
 */
export async function setMatch13Disabled(disabled: boolean): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (disabled) {
      localStorage.setItem(MATCH13_DISABLED_KEY, 'true');
      localStorage.setItem(LEGACY_STATBOTICS_DISABLED_KEY, 'true');
    } else {
      localStorage.removeItem(MATCH13_DISABLED_KEY);
      localStorage.removeItem(LEGACY_STATBOTICS_DISABLED_KEY);
    }
    window.dispatchEvent(new CustomEvent('match13DisabledChanged', { detail: { disabled } }));
    window.dispatchEvent(new CustomEvent('statboticsDisabledChanged', { detail: { disabled } }));
  } catch (e) {
    console.warn('Failed to save Match 13 disabled state to localStorage:', e);
  }

  // Also sync to Firestore system_config_2026/features
  try {
    const configDocRef = doc(db, 'system_config_2026', 'features');
    await setDoc(
      configDocRef, 
      { 
        match13_disabled: disabled, 
        statbotics_disabled: disabled, 
        updatedAt: Date.now() 
      }, 
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not sync Match 13 disabled state to Firestore:', err);
  }
}

/**
 * Subscribes to changes to the Match 13 disabled state (local events + Firestore real-time sync).
 */
export function subscribeToMatch13Disabled(callback: (disabled: boolean) => void): () => void {
  // Emit current state immediately
  callback(isMatch13Disabled());

  if (typeof window === 'undefined') return () => {};

  const localHandler = (e: Event) => {
    const custom = e as CustomEvent<{ disabled: boolean }>;
    if (custom.detail && typeof custom.detail.disabled === 'boolean') {
      callback(custom.detail.disabled);
    } else {
      callback(isMatch13Disabled());
    }
  };

  window.addEventListener('match13DisabledChanged', localHandler);
  window.addEventListener('statboticsDisabledChanged', localHandler);

  let unsubFirestore: (() => void) | null = null;
  try {
    const configDocRef = doc(db, 'system_config_2026', 'features');
    unsubFirestore = onSnapshot(configDocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const remoteDisabled = typeof data.match13_disabled === 'boolean' 
          ? data.match13_disabled 
          : typeof data.statbotics_disabled === 'boolean' 
          ? data.statbotics_disabled 
          : null;

        if (remoteDisabled !== null) {
          if (remoteDisabled) {
            localStorage.setItem(MATCH13_DISABLED_KEY, 'true');
            localStorage.setItem(LEGACY_STATBOTICS_DISABLED_KEY, 'true');
          } else {
            localStorage.removeItem(MATCH13_DISABLED_KEY);
            localStorage.removeItem(LEGACY_STATBOTICS_DISABLED_KEY);
          }
          callback(remoteDisabled);
        }
      }
    }, (err) => {
      console.warn('Firestore system config subscription notice:', err);
    });
  } catch (err) {
    console.warn('Failed to initiate Firestore system config listener:', err);
  }

  return () => {
    window.removeEventListener('match13DisabledChanged', localHandler);
    window.removeEventListener('statboticsDisabledChanged', localHandler);
    if (unsubFirestore) {
      unsubFirestore();
    }
  };
}

/**
 * Reads cached Match 13 event data directly from user's localStorage.
 */
export function getCachedMatch13Event(eventKey: string): Match13EventPayload | null {
  if (isMatch13Disabled()) return null;
  if (typeof window === 'undefined') return null;
  const cleanKey = (eventKey || '').trim().toLowerCase();
  if (!cleanKey) return null;

  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${cleanKey}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Failed to parse cached Match 13 data:', err);
    return null;
  }
}

/**
 * Fetches real-time Match 13 Expected Points (xP) data, match predictions, and simulations via server-side proxy.
 * Automatically transmits the user's custom Match 13 Authorization key if configured.
 * Falls back to local storage cache if offline.
 */
export async function fetchMatch13EventData(
  eventKey: string,
  customKey?: string
): Promise<Match13EventPayload | null> {
  if (isMatch13Disabled()) {
    return null;
  }
  const cleanKey = (eventKey || '').trim().toLowerCase();
  if (!cleanKey) return null;

  const clientKey = (customKey !== undefined ? customKey : getClientMatch13Key()).trim();

  try {
    const headers: Record<string, string> = {
      'Accept': 'application/json'
    };
    if (clientKey) {
      headers['X-Match13-Auth-Key'] = clientKey;
      headers['Authorization'] = `Bearer ${clientKey}`;
    }

    const res = await fetch(`/api/match13/event/${cleanKey}`, { headers });
    if (res.ok) {
      const data = await res.json();
      const teams: Match13TeamEvent[] = Array.isArray(data.teams) ? data.teams : [];
      const matches: Match13Match[] = Array.isArray(data.matches) ? data.matches : [];
      const sim: Match13EventSim | null = data.sim && Array.isArray(data.sim.teams) ? data.sim : null;

      if (teams.length > 0 || matches.length > 0) {
        const payload: Match13EventPayload = {
          eventKey: cleanKey,
          teams,
          matches,
          sim,
          fetchedAt: Date.now()
        };

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(`${STORAGE_PREFIX}${cleanKey}`, JSON.stringify(payload));
          } catch (e) {
            console.warn('Could not cache Match 13 payload to localStorage:', e);
          }
        }

        return payload;
      }
    }
  } catch (err) {
    console.warn('Match 13 server proxy fetch error, checking cache:', err);
  }

  // Fallback: check localStorage for previously fetched event payload
  const cached = getCachedMatch13Event(cleanKey);
  if (cached) return cached;

  return null;
}

/**
 * Helper to safely extract a clean readable string from any error, detail, or message object.
 * Prevents React child rendering errors (e.g. Minified React Error #31 with objects like {code, message}).
 */
export function safeStringifyMessage(val: any): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'object') {
    if (typeof val.message === 'string') {
      const codeStr = val.code != null && (typeof val.code === 'string' || typeof val.code === 'number') ? `[${val.code}] ` : '';
      return `${codeStr}${val.message}`;
    }
    if (val.message && typeof val.message === 'object') {
      return safeStringifyMessage(val.message);
    }
    if (typeof val.detail === 'string') return val.detail;
    if (val.detail && typeof val.detail === 'object') {
      return safeStringifyMessage(val.detail);
    }
    if (typeof val.error === 'string') return val.error;
    if (val.error && typeof val.error === 'object') {
      return safeStringifyMessage(val.error);
    }
    if (typeof val.title === 'string') return val.title;
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  }
  return String(val);
}

/**
 * Pings the Match 13 API test endpoint to verify if the Authorization key works.
 */
export async function testMatch13Ping(
  eventKey: string = '2026txirv',
  customKey?: string
): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    const key = (customKey !== undefined ? customKey : getClientMatch13Key()).trim();
    const headers: Record<string, string> = {
      'Accept': 'application/json'
    };
    if (key) {
      headers['X-Match13-Auth-Key'] = key;
      headers['Authorization'] = `Bearer ${key}`;
    }

    const res = await fetch(`/api/match13/test?eventKey=${encodeURIComponent(eventKey)}`, {
      headers
    });

    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if ((res.ok || res.status === 200) && data?.status === 'ok') {
      const okMsg = safeStringifyMessage(data?.message) || `Match 13 Authorization valid! Connected to event ${eventKey}.`;
      return {
        success: true,
        message: String(okMsg),
        data
      };
    } else {
      let extracted = safeStringifyMessage(data?.message) || safeStringifyMessage(data?.error) || safeStringifyMessage(data?.detail) || (data ? safeStringifyMessage(data) : '');
      
      // If 404 specifically
      if (res.status === 404 && (!extracted || extracted.includes('not be found') || extracted.includes('not found'))) {
        extracted = `Event "${eventKey}" is not yet published in Match 13. Your key was received.`;
      }
      
      const fallback = `Match 13 returned HTTP ${res.status}: ${res.statusText || 'Error'}`;
      return {
        success: false,
        message: String(extracted || fallback),
        data
      };
    }
  } catch (err: any) {
    const errText = safeStringifyMessage(err?.message) || safeStringifyMessage(err) || 'Failed to connect to Match 13 endpoint.';
    return {
      success: false,
      message: String(`Network error contacting Match 13 API: ${errText}`)
    };
  }
}

/**
 * Creates an index map of teams for instant O(1) lookup by team number.
 */
export function getMatch13TeamMap(
  teams: Match13TeamEvent[]
): Record<string, Match13TeamEvent> {
  const map: Record<string, Match13TeamEvent> = {};
  if (!teams || !Array.isArray(teams)) return map;

  for (const t of teams) {
    if (!t) continue;
    const num = t.teamNumber ?? (t as any).team_number ?? (t as any).team;
    if (num != null) {
      const cleanNum = String(num).replace('frc', '');
      map[cleanNum] = t;
      map[`frc${cleanNum}`] = t;
    }
  }
  return map;
}

/**
 * Creates an index map of matches for instant O(1) lookup by match key and qualification number.
 */
export function getMatch13MatchMap(
  matches: Match13Match[]
): Record<string, Match13Match> {
  const map: Record<string, Match13Match> = {};
  if (!matches || !Array.isArray(matches)) return map;

  for (const m of matches) {
    if (m && m.key) {
      map[m.key] = m;
      // Also index by simple match identifier (e.g. 2026txfar_qm1 -> q1, qm1, 1)
      const matchNumPart = m.key.split('_qm')[1] || m.key.split('_q')[1];
      if (matchNumPart) {
        map[`q${matchNumPart}`] = m;
        map[`qm${matchNumPart}`] = m;
        map[matchNumPart] = m;
      }
      if (m.match_number != null) {
        map[`q${m.match_number}`] = m;
        map[`qm${m.match_number}`] = m;
        map[String(m.match_number)] = m;
      }
    }
  }
  return map;
}

/**
 * Creates an index map of simulation statistics for instant O(1) lookup by team number.
 */
export function getMatch13SimMap(
  sim?: Match13EventSim | null
): Record<string, Match13SimTeam> {
  const map: Record<string, Match13SimTeam> = {};
  if (!sim || !Array.isArray(sim.teams)) return map;

  for (const t of sim.teams) {
    if (t && t.teamNumber != null) {
      map[String(t.teamNumber)] = t;
    }
  }
  return map;
}

/**
 * Derives real-time match predictions and win probabilities when Match 13 match prediction is not yet posted.
 * Uses a logistic CDF model based on alliance expected score sums.
 */
export function deriveMatchPredictions(
  tbaMatches: TBAMatch[],
  teams: TeamAggregatedStats[]
): Record<string, Match13Match> {
  const teamXpMap: Record<string, number> = {};
  for (const t of teams) {
    const val = t.match13_xp ?? t.statbotics_epa ?? t.tba_opr ?? (t.matches_scouted > 0 ? t.avg_total_fuel : 30);
    teamXpMap[t.team_number] = val;
  }

  const result: Record<string, Match13Match> = {};

  for (const m of tbaMatches) {
    const redTeams = (m.alliances?.red?.team_keys || []).map(k => k.replace('frc', ''));
    const blueTeams = (m.alliances?.blue?.team_keys || []).map(k => k.replace('frc', ''));

    let redSum = 0;
    for (const num of redTeams) {
      redSum += teamXpMap[num] ?? 30;
    }

    let blueSum = 0;
    for (const num of blueTeams) {
      blueSum += teamXpMap[num] ?? 30;
    }

    const redScore = Math.round(redSum);
    const blueScore = Math.round(blueSum);
    const diff = redSum - blueSum;

    // Logistic probability model
    const redProb = 1 / (1 + Math.pow(10, -diff / 30));

    const synthMatch: Match13Match = {
      key: m.key,
      match_number: m.match_number,
      comp_level: m.comp_level,
      pred: {
        winProb: Math.min(0.99, Math.max(0.01, Math.round(redProb * 1000) / 1000)),
        redScore,
        blueScore
      }
    };

    result[m.key] = synthMatch;
    const matchNumPart = m.key.split('_qm')[1] || m.key.split('_q')[1];
    if (matchNumPart) {
      result[`q${matchNumPart}`] = synthMatch;
      result[`qm${matchNumPart}`] = synthMatch;
      result[matchNumPart] = synthMatch;
    }
    if (m.match_number != null) {
      result[`q${m.match_number}`] = synthMatch;
      result[`qm${m.match_number}`] = synthMatch;
      result[String(m.match_number)] = synthMatch;
    }
  }

  return result;
}

// ----------------------------------------------------
// BACKWARDS COMPATIBILITY ALIASES (For smooth migration)
// ----------------------------------------------------
export const isStatboticsDisabled = isMatch13Disabled;
export const setStatboticsDisabled = setMatch13Disabled;
export const subscribeToStatboticsDisabled = subscribeToMatch13Disabled;
export const STATBOTICS_DISABLED_KEY = MATCH13_DISABLED_KEY;
