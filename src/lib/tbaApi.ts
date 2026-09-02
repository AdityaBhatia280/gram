import { TBATeam, TBAMatch, TBATeamStatus } from '../types';

export const TARGET_EVENT_KEY = '2026txfar';

export async function getEventTeams(eventKey = TARGET_EVENT_KEY): Promise<TBATeam[]> {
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

export async function getEventMatches(eventKey = TARGET_EVENT_KEY): Promise<TBAMatch[]> {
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

export async function getTeamEventStatus(teamKey = 'frc7503', eventKey = TARGET_EVENT_KEY): Promise<TBATeamStatus | null> {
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
    return { hasKey: false, eventKey: TARGET_EVENT_KEY, source: 'offline' };
  }
}
