import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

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

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Radicubs FRC 7503 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
