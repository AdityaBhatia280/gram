import { inflate } from 'pako';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { StatboticsTeamEvent, StatboticsMatch, StatboticsEventPayload, TBAMatch, TeamAggregatedStats } from '../types';

export type { StatboticsEventPayload };

export interface StatboticsArchiveTeam {
  norm_epa: number;
  norm_epa_recent?: number;
  winrate?: number;
}

const STORAGE_PREFIX = 'statbotics_event_';
const TEAMS_ARCHIVE_STORAGE_KEY = 'statbotics_teams_archive_v3';
export const STATBOTICS_DISABLED_KEY = 'radicubs_statbotics_disabled_v1';

/**
 * Checks if Statbotics features have been completely disabled by an admin.
 */
export function isStatboticsDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(STATBOTICS_DISABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Sets the Statbotics disabled state both in local storage and in Firestore (syncing across devices).
 */
export async function setStatboticsDisabled(disabled: boolean): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (disabled) {
      localStorage.setItem(STATBOTICS_DISABLED_KEY, 'true');
    } else {
      localStorage.removeItem(STATBOTICS_DISABLED_KEY);
    }
    window.dispatchEvent(new CustomEvent('statboticsDisabledChanged', { detail: { disabled } }));
  } catch (e) {
    console.warn('Failed to save Statbotics disabled state to localStorage:', e);
  }

  // Also sync to Firestore system_config_2026
  try {
    const configDocRef = doc(db, 'system_config_2026', 'features');
    await setDoc(configDocRef, { statbotics_disabled: disabled, updatedAt: Date.now() }, { merge: true });
  } catch (err) {
    console.warn('Could not sync Statbotics disabled state to Firestore:', err);
  }
}

/**
 * Subscribes to changes to the Statbotics disabled state (local events + Firestore real-time sync).
 */
export function subscribeToStatboticsDisabled(callback: (disabled: boolean) => void): () => void {
  // Emit current state immediately
  callback(isStatboticsDisabled());

  if (typeof window === 'undefined') return () => {};

  const localHandler = (e: Event) => {
    const custom = e as CustomEvent<{ disabled: boolean }>;
    if (custom.detail && typeof custom.detail.disabled === 'boolean') {
      callback(custom.detail.disabled);
    } else {
      callback(isStatboticsDisabled());
    }
  };

  window.addEventListener('statboticsDisabledChanged', localHandler);

  let unsubFirestore: (() => void) | null = null;
  try {
    const configDocRef = doc(db, 'system_config_2026', 'features');
    unsubFirestore = onSnapshot(configDocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (typeof data.statbotics_disabled === 'boolean') {
          const remoteDisabled = data.statbotics_disabled;
          if (remoteDisabled) {
            localStorage.setItem(STATBOTICS_DISABLED_KEY, 'true');
          } else {
            localStorage.removeItem(STATBOTICS_DISABLED_KEY);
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
    window.removeEventListener('statboticsDisabledChanged', localHandler);
    if (unsubFirestore) {
      unsubFirestore();
    }
  };
}

/**
 * Reads cached Statbotics event data directly from user's localStorage.
 */
export function getCachedStatboticsEvent(eventKey: string): StatboticsEventPayload | null {
  if (isStatboticsDisabled()) return null;
  if (typeof window === 'undefined') return null;
  const cleanKey = (eventKey || '').trim().toLowerCase();
  if (!cleanKey) return null;

  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${cleanKey}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Failed to parse cached Statbotics data:', err);
    return null;
  }
}

/**
 * Reads cached Statbotics teams archive from localStorage.
 */
export function getCachedTeamsArchive(): Record<string, StatboticsArchiveTeam> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(TEAMS_ARCHIVE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Converts Statbotics Normalized EPA (mean 1500, std 250) into expected game points.
 * For modern FRC seasons, an average team produces ~30-32 pts, top teams 60+ pts.
 */
export function convertNormEpaToMatchEpa(normEpa: number): number {
  if (!normEpa || isNaN(normEpa)) return 30;
  const points = ((normEpa - 1500) / 250) * 16 + 32;
  return Math.max(2, Math.round(points * 10) / 10);
}

/**
 * Fetches the official Statbotics CSV archive from GitHub if the public REST API is experiencing an outage (e.g. 500 DB error).
 * Caches in localStorage so subsequent queries take 0ms.
 */
export async function fetchStatboticsTeamsArchive(): Promise<Record<string, StatboticsArchiveTeam>> {
  if (isStatboticsDisabled()) {
    return {};
  }
  const cached = getCachedTeamsArchive();
  if (cached && Object.keys(cached).length > 0) {
    return cached;
  }

  try {
    const res = await fetch('https://raw.githubusercontent.com/avgupta456/statbotics-csvs/main/v3/teams.csv');
    if (!res.ok) return cached || {};

    const csvText = await res.text();
    const lines = csvText.split('\n');
    const result: Record<string, StatboticsArchiveTeam> = {};

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i]?.trim();
      if (!line) continue;
      // CSV format: team,name,country,state,rookie_year,offseason,district,active,primary_color,secondary_color,wins,losses,ties,count,winrate,full_wins,full_losses,full_ties,full_count,full_winrate,norm_epa,norm_epa_recent,norm_epa_mean,norm_epa_max
      const parts = line.split(',');
      const teamNum = parts[0];
      if (!teamNum) continue;

      const normEpa = parseFloat(parts[20]);
      const normEpaRecent = parseFloat(parts[21]);
      const winrate = parseFloat(parts[14]);

      if (!isNaN(normEpa)) {
        result[teamNum] = {
          norm_epa: normEpa,
          norm_epa_recent: !isNaN(normEpaRecent) ? normEpaRecent : undefined,
          winrate: !isNaN(winrate) ? winrate : undefined
        };
      }
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(TEAMS_ARCHIVE_STORAGE_KEY, JSON.stringify(result));
      } catch (e) {
        console.warn('Could not cache Statbotics teams archive to localStorage:', e);
      }
    }

    return result;
  } catch (err) {
    console.warn('Failed to fetch Statbotics teams archive:', err);
    return cached || {};
  }
}

/**
 * Fetches real-time Statbotics Expected Points Added (EPA) data and match predictions directly on the user's end.
 * If the live API is unavailable (e.g. Statbotics upstream 500 error), falls back to cached data and the official archive.
 */
export async function fetchStatboticsEventData(
  eventKey: string
): Promise<StatboticsEventPayload | null> {
  if (isStatboticsDisabled()) {
    return null;
  }
  const cleanKey = (eventKey || '').trim().toLowerCase();
  if (!cleanKey) return null;

  // 1. First attempt: Statbotics CDN
  try {
    const cdnUrl = `https://storage.googleapis.com/site_v1/event/${cleanKey}?t=${Math.floor(Date.now() / 60000)}`;
    const res = await fetch(cdnUrl, {
      headers: { 'Accept': 'application/octet-stream' }
    });

    if (res.ok) {
      const buffer = await res.arrayBuffer();
      const inflatedBytes = inflate(new Uint8Array(buffer));
      const decompressed = new TextDecoder().decode(inflatedBytes);
      const parsed = JSON.parse(decompressed);

      const teamEvents: StatboticsTeamEvent[] = Array.isArray(parsed.team_events) ? parsed.team_events : [];
      const matches: StatboticsMatch[] = Array.isArray(parsed.matches) ? parsed.matches : [];

      if (teamEvents.length > 0 || matches.length > 0) {
        const payload: StatboticsEventPayload = {
          teamEvents,
          matches,
          eventKey: cleanKey,
          fetchedAt: Date.now()
        };

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(`${STORAGE_PREFIX}${cleanKey}`, JSON.stringify(payload));
          } catch (e) {
            console.warn('Could not cache Statbotics payload to localStorage:', e);
          }
        }

        return payload;
      }
    }
  } catch (err) {
    console.log('Statbotics CDN check bypassed, trying REST API:', err);
  }

  // 2. Second attempt: Public Statbotics REST API v3 endpoints
  try {
    const [teamsRes, matchesRes] = await Promise.allSettled([
      fetch(`https://api.statbotics.io/v3/team_events?event=${cleanKey}`),
      fetch(`https://api.statbotics.io/v3/matches?event=${cleanKey}`)
    ]);

    let teamEvents: StatboticsTeamEvent[] = [];
    let matches: StatboticsMatch[] = [];

    if (teamsRes.status === 'fulfilled' && teamsRes.value.ok) {
      const data = await teamsRes.value.json();
      if (Array.isArray(data)) {
        teamEvents = data;
      }
    }

    if (matchesRes.status === 'fulfilled' && matchesRes.value.ok) {
      const data = await matchesRes.value.json();
      if (Array.isArray(data)) {
        matches = data;
      }
    }

    if (teamEvents.length > 0 || matches.length > 0) {
      const payload: StatboticsEventPayload = {
        teamEvents,
        matches,
        eventKey: cleanKey,
        fetchedAt: Date.now()
      };

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(`${STORAGE_PREFIX}${cleanKey}`, JSON.stringify(payload));
        } catch (e) {
          console.warn('Could not cache Statbotics payload to localStorage:', e);
        }
      }

      return payload;
    }
  } catch (err) {
    console.log('Statbotics REST API unavailable:', err);
  }

  // 3. Fallback: check localStorage for previously fetched event payload
  const cached = getCachedStatboticsEvent(cleanKey);
  if (cached) return cached;

  return null;
}

/**
 * Creates an index map of teams for instant O(1) lookup by team number.
 */
export function getStatboticsTeamMap(
  teamEvents: StatboticsTeamEvent[]
): Record<string, StatboticsTeamEvent> {
  const map: Record<string, StatboticsTeamEvent> = {};
  if (!teamEvents || !Array.isArray(teamEvents)) return map;

  for (const te of teamEvents) {
    if (te && te.team != null) {
      map[String(te.team)] = te;
    }
  }
  return map;
}

/**
 * Creates an index map of matches for instant O(1) lookup by match key and qualification number.
 */
export function getStatboticsMatchMap(
  matches: StatboticsMatch[]
): Record<string, StatboticsMatch> {
  const map: Record<string, StatboticsMatch> = {};
  if (!matches || !Array.isArray(matches)) return map;

  for (const m of matches) {
    if (m && m.key) {
      map[m.key] = m;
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
 * Derives real-time match predictions and win probabilities when the Statbotics match prediction API is down.
 * Uses the exact logistic CDF model based on alliance EPA / OPR sums.
 */
export function deriveMatchPredictions(
  tbaMatches: TBAMatch[],
  teams: TeamAggregatedStats[]
): Record<string, StatboticsMatch> {
  const teamEpaMap: Record<string, number> = {};
  for (const t of teams) {
    const val = t.statbotics_epa ?? t.tba_opr ?? (t.matches_scouted > 0 ? t.avg_total_fuel : 30);
    teamEpaMap[t.team_number] = val;
  }

  const result: Record<string, StatboticsMatch> = {};

  for (const m of tbaMatches) {
    const redTeams = (m.alliances?.red?.team_keys || []).map(k => k.replace('frc', ''));
    const blueTeams = (m.alliances?.blue?.team_keys || []).map(k => k.replace('frc', ''));

    let redSum = 0;
    for (const num of redTeams) {
      redSum += teamEpaMap[num] ?? 30;
    }

    let blueSum = 0;
    for (const num of blueTeams) {
      blueSum += teamEpaMap[num] ?? 30;
    }

    const redScore = Math.round(redSum);
    const blueScore = Math.round(blueSum);
    const diff = redSum - blueSum;

    // Logistic CDF probability model:
    const redProb = 1 / (1 + Math.pow(10, -diff / 30));
    const winner: 'red' | 'blue' = redScore >= blueScore ? 'red' : 'blue';

    const synthMatch: StatboticsMatch = {
      key: m.key,
      match_number: m.match_number,
      comp_level: m.comp_level,
      pred: {
        winner,
        red_win_prob: Math.min(0.99, Math.max(0.01, Math.round(redProb * 100) / 100)),
        red_score: redScore,
        blue_score: blueScore
      }
    };

    result[m.key] = synthMatch;
    if (m.match_number != null) {
      result[`q${m.match_number}`] = synthMatch;
      result[`qm${m.match_number}`] = synthMatch;
      result[String(m.match_number)] = synthMatch;
    }
  }

  return result;
}
