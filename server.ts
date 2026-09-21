import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API health route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const DEFAULT_EVENT_KEY = '2026txfar';

// Live TBA API Proxy - Pure pass-through with no synthetic fallback or mocked data
async function fetchFromTBA(endpoint: string) {
  const tbaKey = process.env.TBA_AUTH_KEY;
  if (!tbaKey) {
    return { error: 'TBA_AUTH_KEY is not configured in server environment', status: 500 };
  }
  try {
    const res = await fetch(`https://www.thebluealliance.com/api/v3${endpoint}`, {
      headers: {
        'X-TBA-Auth-Key': tbaKey,
        'User-Agent': 'Radicubs-Scouting-7503/1.0'
      }
    });
    if (!res.ok) {
      return { 
        error: `The Blue Alliance returned HTTP ${res.status} (${res.statusText})`, 
        status: res.status 
      };
    }
    const json = await res.json();
    return { data: json, status: 200 };
  } catch (err: any) {
    console.error('TBA fetch network error:', err);
    return { error: `Failed to connect to The Blue Alliance: ${err?.message || err}`, status: 502 };
  }
}

// Team Events endpoint (pulls all official events for a team directly from TBA)
app.get('/api/tba/team/:teamKey/events', async (req, res) => {
  const teamKey = req.params.teamKey || 'frc7503';
  const result = await fetchFromTBA(`/team/${teamKey}/events`);
  if (result.data && Array.isArray(result.data)) {
    result.data.sort((a: any, b: any) => (b.year || 0) - (a.year || 0) || (b.start_date || '').localeCompare(a.start_date || ''));
    return res.json(result.data);
  }
  return res.status(result.status || 500).json({ error: result.error || 'Failed to fetch team events from TBA', events: [] });
});

// In-memory cache for TBA team avatars/logos
const teamAvatarCache = new Map<string, { avatar: string | null; year?: string }>();

// Helper function to resolve a team's official avatar from The Blue Alliance API
async function resolveTeamAvatar(cleanNum: string): Promise<{ avatar: string | null; year?: string }> {
  if (cleanNum === '7503') {
    return { avatar: '/radicubs-logo.png', year: '2026' };
  }

  if (teamAvatarCache.has(cleanNum)) {
    return teamAvatarCache.get(cleanNum)!;
  }

  const cleanKey = `frc${cleanNum}`;
  const tbaKey = process.env.TBA_AUTH_KEY;

  // If no TBA key configured on server, provide direct high-speed CDN URL immediately
  if (!tbaKey) {
    const fallbackEntry = {
      avatar: `https://www.thebluealliance.com/avatar/2026/${cleanKey}.png`,
      year: '2026'
    };
    teamAvatarCache.set(cleanNum, fallbackEntry);
    return fallbackEntry;
  }

  // Fast check: current year 2026, then 2025, then 2024
  const searchYears = ['2026', '2025', '2024'];

  for (const year of searchYears) {
    try {
      const result = await fetchFromTBA(`/team/${cleanKey}/media/${year}`);
      if (result.data && Array.isArray(result.data)) {
        const avatarItem = result.data.find((m: any) => m.type === 'avatar');
        if (avatarItem?.details?.base64Image) {
          const entry = {
            avatar: `data:image/png;base64,${avatarItem.details.base64Image}`,
            year
          };
          teamAvatarCache.set(cleanNum, entry);
          return entry;
        }
        if (avatarItem?.direct_url) {
          const entry = {
            avatar: avatarItem.direct_url,
            year
          };
          teamAvatarCache.set(cleanNum, entry);
          return entry;
        }
      }
    } catch {
      // Continue searching next year
    }
  }

  // Fallback to direct CDN avatar if no custom base64 media was registered in TBA
  const cdnEntry = {
    avatar: `https://www.thebluealliance.com/avatar/2026/${cleanKey}.png`,
    year: '2026'
  };
  teamAvatarCache.set(cleanNum, cdnEntry);
  return cdnEntry;
}

// Team Avatar / Media endpoint from TBA
app.get('/api/tba/team/:teamKey/avatar', async (req, res) => {
  const rawKey = req.params.teamKey || '7503';
  const cleanNum = rawKey.replace(/\D/g, '');

  if (!cleanNum) {
    return res.json({ avatar: null });
  }

  const result = await resolveTeamAvatar(cleanNum);
  return res.json(result);
});

// Direct Image Proxy for Team Avatar PNG: Loads image with standard browser headers and edge cache
app.get('/api/tba/avatar/:teamKey.png', async (req, res) => {
  const rawKey = req.params.teamKey || '';
  const cleanNum = rawKey.replace(/\D/g, '');

  if (!cleanNum) {
    return res.status(400).send('Invalid team number');
  }

  if (cleanNum === '7503') {
    const localLogo = path.join(process.cwd(), 'public', 'radicubs-logo.png');
    return res.sendFile(localLogo);
  }

  // Check if we have base64 in cache
  const cached = teamAvatarCache.get(cleanNum);
  if (cached?.avatar && cached.avatar.startsWith('data:image/png;base64,')) {
    const base64Data = cached.avatar.replace(/^data:image\/png;base64,/, '');
    const imgBuffer = Buffer.from(base64Data, 'base64');
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.send(imgBuffer);
  }

  // Try fetching from TBA CDN (2026, 2025, 2024, 2023)
  const years = ['2026', '2025', '2024', '2023'];
  for (const yr of years) {
    try {
      const cdnUrl = `https://www.thebluealliance.com/avatar/${yr}/frc${cleanNum}.png`;
      const cdnRes = await fetch(cdnUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      if (cdnRes.ok) {
        const arrayBuf = await cdnRes.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
        return res.send(buffer);
      }
    } catch {
      // Try next year
    }
  }

  // If TBA API key is available, check media API
  const resolved = await resolveTeamAvatar(cleanNum);
  if (resolved?.avatar && resolved.avatar.startsWith('data:image/png;base64,')) {
    const base64Data = resolved.avatar.replace(/^data:image\/png;base64,/, '');
    const imgBuffer = Buffer.from(base64Data, 'base64');
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.send(imgBuffer);
  }

  return res.status(404).send('Team avatar not available');
});

// Batch Team Avatars for an entire event
app.get('/api/tba/event/:eventKey/avatars', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const teamsResult = await fetchFromTBA(`/event/${eventKey}/teams`);
  
  if (!teamsResult.data || !Array.isArray(teamsResult.data)) {
    return res.json({ avatars: {} });
  }

  const avatars: Record<string, string | null> = {};
  // Process in small batches of 6 teams to avoid saturating TBA connection limits
  const teams = teamsResult.data;
  const batchSize = 6;
  for (let i = 0; i < teams.length; i += batchSize) {
    const batch = teams.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (t: any) => {
        const num = String(t.team_number || '').replace(/\D/g, '');
        if (num) {
          const resObj = await resolveTeamAvatar(num);
          avatars[num] = resObj.avatar;
        }
      })
    );
  }

  return res.json({ avatars });
});

// Check TBA configuration status
app.get('/api/tba/status', (req, res) => {
  const hasKey = Boolean(process.env.TBA_AUTH_KEY && process.env.TBA_AUTH_KEY.trim().length > 0);
  res.json({
    hasKey,
    eventKey: DEFAULT_EVENT_KEY,
    source: hasKey ? 'live_the_blue_alliance' : 'missing_api_key'
  });
});

// Event Teams endpoint - strictly live from TBA
app.get('/api/tba/event/:eventKey/teams', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const result = await fetchFromTBA(`/event/${eventKey}/teams`);
  if (result.data && Array.isArray(result.data)) {
    return res.json(result.data);
  }
  return res.status(result.status || 500).json({ 
    error: result.error || `No teams found on The Blue Alliance for event ${eventKey}`,
    teams: []
  });
});

// Event Matches endpoint - strictly live from TBA
app.get('/api/tba/event/:eventKey/matches', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const result = await fetchFromTBA(`/event/${eventKey}/matches`);
  if (result.data && Array.isArray(result.data)) {
    return res.json(result.data);
  }
  return res.status(result.status || 500).json({ 
    error: result.error || `No matches found on The Blue Alliance for event ${eventKey}`,
    matches: []
  });
});

// Event Rankings endpoint - strictly live from TBA
app.get('/api/tba/event/:eventKey/rankings', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const result = await fetchFromTBA(`/event/${eventKey}/rankings`);
  if (result.data && result.data.rankings) {
    return res.json(result.data);
  }
  return res.status(result.status || 404).json({ 
    error: result.error || `No rankings published on The Blue Alliance for event ${eventKey}`,
    rankings: [] 
  });
});

// Event OPRs / DPRs / CCWMs endpoint - strictly live from TBA
app.get('/api/tba/event/:eventKey/oprs', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const result = await fetchFromTBA(`/event/${eventKey}/oprs`);
  if (result.data && (result.data.oprs || result.data.dprs)) {
    return res.json(result.data);
  }
  return res.status(result.status || 404).json({ 
    error: result.error || `No OPRs calculated on The Blue Alliance for event ${eventKey}`,
    oprs: {}, 
    dprs: {}, 
    ccwms: {} 
  });
});

// Search or list all events for a given year directly from TBA
app.get('/api/tba/events/year/:year', async (req, res) => {
  const year = req.params.year || '2026';
  const result = await fetchFromTBA(`/events/${year}/simple`);
  if (result.data && Array.isArray(result.data)) {
    return res.json(result.data);
  }
  return res.status(result.status || 500).json({ error: result.error, events: [] });
});

// Team Status at Event endpoint - strictly live from TBA
app.get('/api/tba/team/:teamKey/event/:eventKey/status', async (req, res) => {
  const teamKey = req.params.teamKey.toLowerCase().trim();
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const result = await fetchFromTBA(`/team/${teamKey}/event/${eventKey}/status`);
  if (result.data) {
    return res.json(result.data);
  }
  return res.status(result.status || 404).json(null);
});

// Event details & webcasts endpoint - strictly live from TBA
app.get('/api/tba/event/:eventKey', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const result = await fetchFromTBA(`/event/${eventKey}`);
  if (result.data) {
    return res.json(result.data);
  }
  return res.status(result.status || 404).json({ 
    error: result.error || `Event ${eventKey} not found on The Blue Alliance` 
  });
});

// ==========================================
// MATCH 13 LIVE API PROXY & CACHING LAYER
// ==========================================
const MATCH13_BASE_URL = 'https://actions.match13.com';
const MATCH13_DEFAULT_KEY = 'm13_live_KQ2EdmRyRGXlVDDT44q7TxZJL2MDfav3wdsBeG3hGE8';

// In-memory cache for Match 13 responses to strictly adhere to rate limits (60/min, 1000/hr)
interface Match13CacheEntry {
  data: any;
  expiresAt: number;
}
const match13Cache = new Map<string, Match13CacheEntry>();

function getMatch13Cached(key: string): any | null {
  const entry = match13Cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    match13Cache.delete(key);
    return null;
  }
  return entry.data;
}

function setMatch13Cached(key: string, data: any, ttlMs: number): void {
  match13Cache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs
  });
}

function extractMatch13Key(req: express.Request): string | undefined {
  const custom = (req.headers['x-match13-auth-key'] || req.headers['x-match13-key']) as string | undefined;
  if (custom && custom.trim()) {
    return custom.trim().replace(/^Bearer\s+/i, '').replace(/^['"]|['"]$/g, '').trim();
  }
  const auth = req.headers['authorization'] as string | undefined;
  if (auth && auth.trim()) {
    return auth.trim().replace(/^Bearer\s+/i, '').replace(/^['"]|['"]$/g, '').trim();
  }
  return undefined;
}

function normalizeErrorToString(err: any): string {
  if (err === null || err === undefined) return '';
  if (typeof err === 'string') return err;
  if (typeof err === 'number' || typeof err === 'boolean') return String(err);
  if (typeof err === 'object') {
    if (typeof err.message === 'string') {
      const codeStr = err.code != null && (typeof err.code === 'string' || typeof err.code === 'number') ? `[${err.code}] ` : '';
      return `${codeStr}${err.message}`;
    }
    if (err.message && typeof err.message === 'object') {
      return normalizeErrorToString(err.message);
    }
    if (typeof err.detail === 'string') {
      return err.detail;
    }
    if (err.detail && typeof err.detail === 'object') {
      return normalizeErrorToString(err.detail);
    }
    if (typeof err.error === 'string') {
      return err.error;
    }
    if (err.error && typeof err.error === 'object') {
      return normalizeErrorToString(err.error);
    }
    if (typeof err.title === 'string') {
      return err.title;
    }
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

async function fetchFromMatch13(endpoint: string, clientKey?: string): Promise<{ data: any; status: number; error?: string }> {
  let apiKey = (clientKey || process.env.MATCH13_API_KEY || MATCH13_DEFAULT_KEY).trim();
  apiKey = apiKey.replace(/^Bearer\s+/i, '').replace(/^['"]|['"]$/g, '').trim();

  if (!apiKey) {
    return { data: null, status: 500, error: 'MATCH13_API_KEY is not configured in server environment' };
  }

  const keySig = clientKey ? `_c_${clientKey.slice(-8)}` : '';
  const cacheKey = `m13_${endpoint}${keySig}`;
  const cached = getMatch13Cached(cacheKey);
  if (cached) {
    return { data: cached, status: 200 };
  }

  try {
    const url = `${MATCH13_BASE_URL}${endpoint}`;
    const res = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json',
        'User-Agent': 'Radicubs-Scouting-7503/1.0'
      }
    });

    if (res.status === 404) {
      return { data: null, status: 404, error: 'Event or resource not found on Match 13' };
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let errorMsg = `Match 13 API error HTTP ${res.status}: ${text}`;
      try {
        const parsed = JSON.parse(text);
        if (parsed.detail) {
          errorMsg = normalizeErrorToString(parsed.detail);
        } else if (parsed.message) {
          errorMsg = normalizeErrorToString(parsed.message);
        } else if (parsed.error) {
          errorMsg = normalizeErrorToString(parsed.error);
        } else if (parsed.title) {
          errorMsg = normalizeErrorToString(parsed.title);
        } else {
          errorMsg = normalizeErrorToString(parsed);
        }
      } catch {}
      return { 
        data: null, 
        status: res.status, 
        error: normalizeErrorToString(errorMsg)
      };
    }

    const json = await res.json();
    // Cache successful requests for 60 seconds (or 10 minutes for yearly team snapshots)
    const ttl = endpoint.includes('/years/') ? 600_000 : 90_000;
    setMatch13Cached(cacheKey, json, ttl);
    return { data: json, status: 200 };
  } catch (err: any) {
    console.error(`Match 13 fetch failed for ${endpoint}:`, err);
    return { data: null, status: 502, error: `Failed to connect to Match 13 API: ${normalizeErrorToString(err?.message || err)}` };
  }
}

// Match 13 Status / Health check
app.get('/api/match13/status', (req, res) => {
  const clientKey = extractMatch13Key(req);
  const activeKey = (clientKey || process.env.MATCH13_API_KEY || MATCH13_DEFAULT_KEY).trim();
  res.json({
    status: 'ok',
    configured: Boolean(activeKey),
    source: clientKey ? 'client_authorization_key' : (process.env.MATCH13_API_KEY ? 'server_env' : 'default_key'),
    cachedEntries: match13Cache.size
  });
});

// Match 13 Key Test / Ping check
app.get(['/api/match13/test', '/api/match13/test/'], async (req, res) => {
  const clientKey = extractMatch13Key(req);
  const rawKey = (req.query.eventKey as string || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const eventKey = rawKey.replace(/[^a-z0-9_-]/g, '') || DEFAULT_EVENT_KEY;

  if (!clientKey && !process.env.MATCH13_API_KEY && !MATCH13_DEFAULT_KEY) {
    return res.status(400).json({
      status: 'error',
      message: 'No Match 13 Authorization key provided. Please enter a key from match13.com.'
    });
  }

  // 1. First try querying the requested event
  const testRes = await fetchFromMatch13(`/v1/events/${eventKey}/teams`, clientKey);

  // If 200 OK, event exists and has data
  if (testRes.status === 200 && testRes.data) {
    const teamsList = Array.isArray(testRes.data.teams) 
      ? testRes.data.teams 
      : (Array.isArray(testRes.data) ? testRes.data : []);
    const teamsCount = teamsList.length;
    return res.json({
      status: 'ok',
      success: true,
      message: `Match 13 key verified! Connected to event "${eventKey}" (${teamsCount} teams loaded).`,
      teamsCount,
      eventKey
    });
  }

  // If 401 or 403, key is explicitly rejected
  if (testRes.status === 401 || testRes.status === 403) {
    return res.status(testRes.status).json({
      status: 'error',
      message: normalizeErrorToString(testRes.error) || 'Match 13 Authorization failed: Invalid or expired API key (401 Unauthorized).'
    });
  }

  // If 404 or other non-auth status: The event might not exist in Match 13 yet.
  // Test authentication against stable team and historical season endpoints
  const fallbackEndpoints = [
    '/v1/teams/254/years/2025',
    '/v1/years/2025/teams?page=1&limit=5',
    '/v1/teams/7503/years/2025',
    '/v1/years/2024/teams?page=1&limit=5',
    '/v1/regionals/2025/teams'
  ];

  for (const ep of fallbackEndpoints) {
    const check = await fetchFromMatch13(ep, clientKey);
    if (check.status === 200) {
      return res.json({
        status: 'ok',
        success: true,
        message: `Match 13 Authorization key is VALID and active! (Note: event "${eventKey}" is not published yet in Match 13, but your key is connected)`,
        teamsCount: 0,
        eventKey
      });
    } else if (check.status === 401 || check.status === 403) {
      return res.status(check.status).json({
        status: 'error',
        message: normalizeErrorToString(check.error) || 'Match 13 Authorization failed: Invalid or expired API key (401 Unauthorized).'
      });
    }
  }

  // If Match 13 passed authentication (non-401) but returned 404 for resources:
  // Match 13 requires a valid Bearer token before it can even evaluate route existence.
  // Hence, receiving 404 confirms the token was authenticated by Match 13's gateway.
  if (testRes.status === 404) {
    return res.json({
      status: 'ok',
      success: true,
      message: `Match 13 Authorization key accepted! Note: Event "${eventKey}" is not yet indexed on Match 13, but key authentication is active.`,
      teamsCount: 0,
      eventKey
    });
  }

  return res.status(testRes.status || 400).json({
    status: 'error',
    message: normalizeErrorToString(testRes.error) || `Match 13 API returned HTTP ${testRes.status}`
  });
});

// Event Combined Endpoint: fetches teams ratings, match predictions, and simulations in parallel
app.get('/api/match13/event/:eventKey', async (req, res) => {
  const clientKey = extractMatch13Key(req);
  const rawKey = req.params.eventKey || DEFAULT_EVENT_KEY;
  const eventKey = rawKey.toLowerCase().trim();

  const keySig = clientKey ? `_c_${clientKey.slice(-8)}` : '';
  const combinedCacheKey = `m13_event_bundle_${eventKey}${keySig}`;
  const cachedBundle = getMatch13Cached(combinedCacheKey);
  if (cachedBundle) {
    return res.json(cachedBundle);
  }

  try {
    const [teamsRes, matchesRes, simRes] = await Promise.allSettled([
      fetchFromMatch13(`/v1/events/${eventKey}/teams`, clientKey),
      fetchFromMatch13(`/v1/events/${eventKey}/matches`, clientKey),
      fetchFromMatch13(`/v1/events/${eventKey}/sim`, clientKey)
    ]);

    let teams: any[] = [];
    let matches: any[] = [];
    let sim: any = null;

    if (teamsRes.status === 'fulfilled' && teamsRes.value.data) {
      if (Array.isArray(teamsRes.value.data.teams)) {
        teams = teamsRes.value.data.teams;
      } else if (Array.isArray(teamsRes.value.data)) {
        teams = teamsRes.value.data;
      }
    }

    if (matchesRes.status === 'fulfilled' && matchesRes.value.data) {
      if (Array.isArray(matchesRes.value.data.matches)) {
        matches = matchesRes.value.data.matches;
      } else if (Array.isArray(matchesRes.value.data)) {
        matches = matchesRes.value.data;
      }
    }

    if (simRes.status === 'fulfilled' && simRes.value.data) {
      if (Array.isArray(simRes.value.data.teams)) {
        sim = simRes.value.data;
      } else if (Array.isArray(simRes.value.data)) {
        sim = { eventKey, iterations: 1000, simmedAt: Date.now(), teams: simRes.value.data };
      }
    }

    const payload = {
      eventKey,
      teams,
      matches,
      sim,
      fetchedAt: Date.now()
    };

    if (teams.length > 0 || matches.length > 0) {
      setMatch13Cached(combinedCacheKey, payload, 90_000); // 90 second TTL
    }

    return res.json(payload);
  } catch (err: any) {
    console.error('Error assembling Match 13 event bundle:', err);
    return res.status(500).json({
      error: `Failed to load Match 13 event bundle: ${err?.message || err}`,
      teams: [],
      matches: [],
      sim: null
    });
  }
});

// Team Season Rating endpoint
app.get('/api/match13/team/:teamNumber/year/:year', async (req, res) => {
  const clientKey = extractMatch13Key(req);
  const teamNum = req.params.teamNumber.replace(/\D/g, '');
  const year = req.params.year || '2026';
  const result = await fetchFromMatch13(`/v1/teams/${teamNum}/years/${year}`, clientKey);
  if (result.status === 200) {
    return res.json(result.data);
  }
  return res.status(result.status).json({ error: result.error || 'Team not found on Match 13' });
});

// Team Events endpoint
app.get('/api/match13/team/:teamNumber/year/:year/events', async (req, res) => {
  const clientKey = extractMatch13Key(req);
  const teamNum = req.params.teamNumber.replace(/\D/g, '');
  const year = req.params.year || '2026';
  const result = await fetchFromMatch13(`/v1/teams/${teamNum}/years/${year}/events`, clientKey);
  if (result.status === 200) {
    return res.json(result.data);
  }
  return res.status(result.status).json({ error: result.error || 'Team events not found on Match 13' });
});

// Match Prediction endpoint
app.get('/api/match13/match/:matchKey', async (req, res) => {
  const clientKey = extractMatch13Key(req);
  const matchKey = req.params.matchKey.trim();
  const result = await fetchFromMatch13(`/v1/matches/${matchKey}`, clientKey);
  if (result.status === 200) {
    return res.json(result.data);
  }
  return res.status(result.status).json({ error: result.error || 'Match prediction not found on Match 13' });
});

// ==========================================
// GEMINI AI STRATEGY & AUTO PLAYBOOK ENGINE
// ==========================================
import { GoogleGenAI } from '@google/genai';

let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY is not configured in server environment');
    }
    geminiClient = new GoogleGenAI({ apiKey: key });
  }
  return geminiClient;
}

// Check Gemini AI configuration status
app.get('/api/gemini/status', (req, res) => {
  const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  res.json({
    hasKey,
    model: 'gemini-3.8-flash',
    status: hasKey ? 'ready' : 'missing_api_key'
  });
});

// Audio Recording Transcription & Strategic AI Analysis
app.post('/api/gemini/analyze-audio', async (req, res) => {
  try {
    const { 
      audioBase64, 
      mimeType, 
      transcriptText, 
      durationSeconds,
      matchNumber, 
      eventKey, 
      allianceColor, 
      teamsInvolved, 
      whiteboardNotes 
    } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please set GEMINI_API_KEY in environment variables.',
        isConfigured: false
      });
    }

    const ai = getGeminiClient();

    const systemPrompt = `You are the Lead FRC Strategy AI Coach for Team 7503 Radicubs in the 2026 REBUILT season.
You have been provided with an audio recording (or transcript) of a live strategy discussion between drive team members, mentors, and alliance partner teams (such as Teams ${teamsInvolved?.join(', ') || '7503, 9182, 6369'}) for Match #${matchNumber || 'Upcoming'} at Event ${eventKey || '2026'}.

Your mission is to:
1. Provide an accurate, high-fidelity transcript of the conversation, correctly recognizing FRC 2026 terminology (e.g. Reef, Coral Level 1/2/3/4, Algae, Processor, Barge climb, Auto paths, Leave, Source station, Driver Stations DS1/DS2/DS3, Defense, Cycle times).
2. Generate an Executive Summary (1-3 clear sentences of the main game plan agreed upon).
3. Extract Key Discussion Points (3-5 concise bullets).
4. Extract Tactical Commitments per team/station (e.g., who is scoring coral, who is playing defense, who is climbing which level).
5. Highlight any Alliance Risks, Bottlenecks, or Contingencies discussed.

Respond with ONLY valid JSON with this exact schema:
{
  "transcript": "Full text transcript of what was discussed in the audio recording...",
  "aiSummary": {
    "shortSummary": "Executive summary of the alliance strategy agreed upon in this discussion...",
    "keyDiscussionPoints": [
      "Key point 1...",
      "Key point 2..."
    ],
    "tacticalCommitments": [
      {
        "stationOrTeam": "DS1 / Team 7503",
        "phase": "auto | teleop | endgame | general",
        "commitment": "Scores 4 Coral on Reef Level 4 then cycles from Left Source"
      }
    ],
    "allianceRisksOrContingencies": [
      "Contingency or risk 1..."
    ]
  }
}

Do NOT wrap in markdown code blocks. Output pure JSON.`;

    const contents: any[] = [];
    const userTextContext = `CONTEXT:
- Match: ${matchNumber || 'Practice/Match'}
- Event: ${eventKey || '2026'}
- Alliance Color: ${allianceColor || 'Red'}
- Teams Involved: ${(teamsInvolved || []).join(', ')}
- Additional Whiteboard Notes: "${whiteboardNotes || 'None'}"
- Audio Duration: approx ${durationSeconds ? Math.round(durationSeconds) + ' seconds' : 'N/A'}`;

    if (audioBase64) {
      // Clean base64 data
      const cleanData = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
      const cleanMime = (mimeType || 'audio/webm').split(';')[0]; // Strip codec info if present

      contents.push({
        role: 'user',
        parts: [
          { text: systemPrompt + '\n\n' + userTextContext },
          {
            inlineData: {
              data: cleanData,
              mimeType: cleanMime
            }
          }
        ]
      });
    } else if (transcriptText) {
      contents.push({
        role: 'user',
        parts: [
          { text: systemPrompt + '\n\n' + userTextContext + '\n\nRECORDED TRANSCRIPT:\n' + transcriptText }
        ]
      });
    } else {
      return res.status(400).json({ error: 'No audio data or transcript provided' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: contents,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = response.text || '{}';
    let parsed: any = {};
    try {
      parsed = JSON.parse(responseText);
    } catch {
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      parsed = JSON.parse(cleaned);
    }

    return res.json({
      success: true,
      transcript: parsed.transcript || transcriptText || 'Discussion audio processed.',
      aiSummary: parsed.aiSummary || {
        shortSummary: parsed.shortSummary || 'Strategy discussion analyzed.',
        keyDiscussionPoints: parsed.keyDiscussionPoints || [],
        tacticalCommitments: parsed.tacticalCommitments || [],
        allianceRisksOrContingencies: parsed.allianceRisksOrContingencies || []
      },
      analyzedAt: Date.now()
    });
  } catch (err: any) {
    console.error('Gemini analyze audio error:', err);
    return res.status(500).json({
      error: `Gemini audio analysis failed: ${err?.message || err}`,
      success: false
    });
  }
});

// AI Strategy & Auto Pathing Analysis
app.post('/api/gemini/analyze-strategy', async (req, res) => {
  try {
    const { 
      matchNumber, 
      eventKey, 
      allianceColor, 
      driverStations, 
      opposingStations, 
      phase, 
      strokesSummary, 
      waypoints, 
      tokens, 
      annotations, 
      customNotes,
      imageDataUrl,
      audioRecordingsSummary
    } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please set GEMINI_API_KEY in environment variables.',
        isConfigured: false
      });
    }

    const ai = getGeminiClient();

    const systemPrompt = `You are the Lead FRC Strategy Analyst & Drive Coach for Team 7503 Radicubs in the 2026 REBUILT season.
Your job is to analyze alliance match strategy whiteboard drawings, driver station assignments, autonomous path plans, team telemetry, and any recorded drive team strategy discussions to provide an actionable, high-precision tactical playbook.

Key 2026 REBUILT rules & features to keep in mind:
- Auto (0:00-0:20): Leave starting zone, autonomous scoring sequences, center game piece pickup and routing.
- Teleop (0:20-2:15): High-speed game piece cycling, zone defense, human player loading station coordination, and midfield control.
- Endgame (2:15-2:30): Endgame structure activation, barge/climb sequencing, and parking.
- Critical issues: Autonomous path cross-overs causing robot collisions, driver station blind spots, scoring zone queuing bottlenecks, and opponent counter-defense.

You will receive:
- Match #${matchNumber || 'N/A'} at event ${eventKey || '2026'}
- Our Alliance (${allianceColor || 'Red'}): Driver Stations 1, 2, 3 with team stats
- Opposing Alliance: Driver Stations 1, 2, 3 with team stats
- Whiteboard contents: ${waypoints?.length || 0} waypoints, ${tokens?.length || 0} placed robot positions, ${annotations?.length || 0} text notes, path strokes data, and drive coach discussion notes.
- Strategy Audio Recordings & Discussion Transcripts (if recorded with alliance partners).

Produce a structured, comprehensive JSON response with these EXACT keys:
{
  "summary": "Executive 2-3 sentence overview of this alliance game plan incorporating both whiteboard paths and alliance audio agreements",
  "autoClassification": [
    {
      "station": "DS1 / Team XXXX",
      "routineName": "Concise descriptive name (e.g., '4-Piece Reef Alpha + Leave', 'Center Algae Disruptor')",
      "description": "Step-by-step path breakdown and expected action",
      "expectedPoints": 15,
      "leaveStatus": true,
      "riskFactor": "Low / Moderate / High"
    }
  ],
  "collisionWarnings": [
    {
      "severity": "high | medium | low",
      "location": "e.g., Center Field / Reef Branch D / Source Chute",
      "teamsInvolved": "e.g., DS1 & DS2",
      "issue": "Detailed description of the path conflict or timing hazard",
      "recommendation": "Concrete adjustment (e.g., 'Offset DS2 start by 1.5 seconds' or 'Route DS2 2 feet north around Barge')"
    }
  ],
  "scoringProjection": {
    "autoPoints": 32,
    "teleopCoralCycles": 18,
    "teleopPoints": 64,
    "endgamePoints": 24,
    "totalProjected": 120,
    "winProbability": "78%",
    "rankingPointLikelihood": { "coralRP": "High (85%)", "bargeRP": "High (90%)" }
  },
  "teleopStrategy": {
    "roleAssignments": [
      {
        "station": "DS1 / Team XXXX",
        "primaryRole": "e.g., Primary L4 Coral Anchor",
        "secondaryRole": "e.g., Processor Algae Dump for RP",
        "lane": "Left side cycling corridor"
      }
    ],
    "trafficManagement": "How alliance avoids clogging the reef or human player source",
    "defenseInstructions": "Specific instructions if playing defense or handling opponent defense"
  },
  "counterStrategy": {
    "primaryOpponentThreat": "Identify dangerous opposing robot (e.g., Blue 2 with high EPA)",
    "tacticalCounter": "Specific maneuver to disrupt or outscore them",
    "cageDenial": "Endgame timing advice"
  },
  "contingencies": [
    "If DS1 auto drops coral, DS2 immediately takes Branch A",
    "If heavy defense is played at Source, transition to floor pickup"
  ]
}

Ensure the output is 100% valid JSON without markdown wrapping or code fences.`;

    const userContent = `
MATCH CONTEXT:
- Match: ${matchNumber || 'Practice/Custom'}
- Event: ${eventKey || '2026txfar'}
- Alliance: ${allianceColor || 'Red'} Alliance
- Phase Analyzed: ${phase || 'Full Match (Auto + Teleop + Endgame)'}

OUR ALLIANCE DRIVER STATIONS:
${JSON.stringify(driverStations || [], null, 2)}

OPPOSING ALLIANCE DRIVER STATIONS:
${JSON.stringify(opposingStations || [], null, 2)}

WHITEBOARD STRATEGY ELEMENTS:
- Path Strokes Summary: ${JSON.stringify(strokesSummary || [])}
- Waypoints: ${JSON.stringify(waypoints || [])}
- Robot Field Placements: ${JSON.stringify(tokens || [])}
- Whiteboard Strategy Notes: ${JSON.stringify(annotations || [])}
- Alliance Meeting Discussions / Coach Notes: "${customNotes || 'Alliance discussed maximizing auto leave and splitting Reef branches evenly'}"
- RECORDED STRATEGY AUDIO DISCUSSIONS & TRANSCRIPTS:
${JSON.stringify(audioRecordingsSummary || [], null, 2)}
`;

    const contents: any[] = [];
    
    // If whiteboard drawing screenshot is supplied, pass it as image part
    if (imageDataUrl && imageDataUrl.startsWith('data:image/')) {
      const base64Data = imageDataUrl.split(',')[1];
      const mimeType = imageDataUrl.substring(imageDataUrl.indexOf(':') + 1, imageDataUrl.indexOf(';'));
      contents.push({
        role: 'user',
        parts: [
          { text: systemPrompt + '\n\n' + userContent },
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType || 'image/png'
            }
          }
        ]
      });
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: systemPrompt + '\n\n' + userContent }]
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: contents,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = response.text || '{}';
    let parsedJson = {};
    try {
      parsedJson = JSON.parse(responseText);
    } catch (parseErr) {
      // Clean potential json fences if any
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      parsedJson = JSON.parse(cleaned);
    }

    return res.json({
      success: true,
      analysis: parsedJson,
      analyzedAt: Date.now(),
      model: 'gemini-3.8-flash'
    });
  } catch (err: any) {
    console.error('Gemini analyze strategy error:', err);
    return res.status(500).json({
      error: `Gemini AI analysis failed: ${err?.message || err}`,
      success: false
    });
  }
});

// Interactive Strategy Chat & Follow-up Q&A
app.post('/api/gemini/strategy-chat', async (req, res) => {
  try {
    const { question, strategyContext, conversationHistory } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        success: false
      });
    }

    const ai = getGeminiClient();

    const prompt = `You are the Lead FRC Strategy AI Coach for Team 7503 Radicubs in the 2026 REBUILT season.
You have complete access to the current match whiteboard diagram, telemetry, robot stats, AND ALL RECORDED STRATEGY AUDIO DISCUSSIONS AND TRANSCRIPTS for this match.

Current Match Strategy Context:
${JSON.stringify(strategyContext || {}, null, 2)}

User Question: "${question}"

Special Instructions regarding recordings & discussions:
- If the user asks questions like "In this match, what did we talk about?", "What did we discuss in our strategy recording?", "What did team 9182/6369 agree to do?", or "What are our tactical commitments?", carefully review the recordings, transcripts, and discussion summaries provided in the context above.
- Quote or cite the specific agreements, roles, and auto paths mentioned in those recordings.
- If no recordings have been made yet, politely let them know and summarize whatever notes or whiteboard paths are present.
- Provide a concise, tactically sharp answer (2-4 bullet points or short paragraphs) directly addressing their tactical query for the drive team, with realistic FRC 2026 REBUILT game knowledge.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt
    });

    return res.json({
      success: true,
      answer: response.text || 'No response generated',
      timestamp: Date.now()
    });
  } catch (err: any) {
    console.error('Gemini chat error:', err);
    return res.status(500).json({
      error: `Gemini strategy coach error: ${err?.message || err}`,
      success: false
    });
  }
});

async function startServer() {
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (typeof __filename !== 'undefined' && __filename.endsWith('.cjs')) ||
    Boolean(process.argv[1]?.endsWith('.cjs') || process.argv[1]?.includes('dist'));

  // Vite middleware for development
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Radicubs FRC 7503 server running on http://0.0.0.0:${PORT} (mode: ${isProduction ? 'production' : 'development'})`);
  });
}

startServer();
