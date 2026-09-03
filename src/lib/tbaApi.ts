import { TBATeam, TBAMatch, TBATeamStatus, TBAEventSummary } from '../types';

export const DEFAULT_EVENT_KEY = '2026txfar';
const EVENT_KEY_STORAGE = 'radicubs_active_event_key';

export function getActiveEventKey(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(EVENT_KEY_STORAGE);
    if (saved && saved.trim()) return saved.trim();
  }
  return DEFAULT_EVENT_KEY;
}

export function setActiveEventKey(key: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(EVENT_KEY_STORAGE, key.trim());
    window.dispatchEvent(new CustomEvent('eventKeyChanged', { detail: { eventKey: key.trim() } }));
  }
}

export async function getTeamEvents(teamKey = 'frc7503'): Promise<TBAEventSummary[]> {
  try {
    const res = await fetch(`/api/tba/team/${teamKey}/events`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return data || [];
  } catch (err) {
    console.warn('Failed to load team events from API', err);
    return [];
  }
}

export async function getEventDetails(eventKey = getActiveEventKey()): Promise<TBAEventSummary | null> {
  try {
    const res = await fetch(`/api/tba/event/${eventKey}`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('Failed to load event details', err);
    return null;
  }
}

export async function getEventTeams(eventKey = getActiveEventKey()): Promise<TBATeam[]> {
  try {
    const res = await fetch(`/api/tba/event/${eventKey}/teams`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return data || [];
  } catch (err) {
    console.warn('Failed to load teams from API, falling back', err);
    return [];
  }
}

export async function getEventMatches(eventKey = getActiveEventKey()): Promise<TBAMatch[]> {
  try {
    const res = await fetch(`/api/tba/event/${eventKey}/matches`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return data || [];
  } catch (err) {
    console.warn('Failed to load matches from API, falling back', err);
    return [];
  }
}

export async function getTeamEventStatus(teamKey = 'frc7503', eventKey = getActiveEventKey()): Promise<TBATeamStatus | null> {
  try {
    const res = await fetch(`/api/tba/team/${teamKey}/event/${eventKey}/status`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn('Failed to load team status from API', err);
    return null;
  }
}

export async function getTBAStatus(): Promise<{ hasKey: boolean; eventKey: string; source: string }> {
  try {
    const res = await fetch('/api/tba/status');
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch {
    return { hasKey: false, eventKey: getActiveEventKey(), source: 'fallback' };
  }
}
