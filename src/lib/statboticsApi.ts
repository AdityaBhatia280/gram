import { inflate } from 'pako';
import { StatboticsTeamEvent, StatboticsMatch, StatboticsEventPayload } from '../types';

export type { StatboticsEventPayload };

const STORAGE_PREFIX = 'statbotics_event_';

/**
 * Reads cached Statbotics data directly from the user's local storage for instantaneous UI rendering.
 */
export function getCachedStatboticsEvent(eventKey: string): StatboticsEventPayload | null {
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
 * Fetches real-time Statbotics Expected Points Added (EPA) data and match predictions
 * directly on the user's end.
 *
 * It queries Statbotics CDN first (site_v1/event/{key} decompressed via pako) for maximum speed,
 * falling back to the Statbotics REST API (v3/team_events and v3/matches).
 */
export async function fetchStatboticsEventData(
  eventKey: string
): Promise<StatboticsEventPayload | null> {
  const cleanKey = (eventKey || '').trim().toLowerCase();
  if (!cleanKey) return null;

  // 1. First attempt: High-speed Statbotics CDN (contains both team_events and match predictions)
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
    console.log('Statbotics CDN lookup notice, checking REST API fallback:', err);
  }

  // 2. Fallback attempt: Public Statbotics REST API v3 endpoints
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
    console.error('Failed to query Statbotics REST API:', err);
  }

  // If both live network queries return nothing, check if we had any previously stored data on the user's end
  return getCachedStatboticsEvent(cleanKey);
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
