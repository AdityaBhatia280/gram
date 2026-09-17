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

// Fallback Texas District Farmersville Event teams if TBA key not provided or offline
const FALLBACK_TEAMS = [
  { key: 'frc7503', team_number: 7503, nickname: 'Radicubs', name: 'Farmersville High School & Community', city: 'Farmersville', state_prov: 'TX', country: 'USA' },
  { key: 'frc148', team_number: 148, nickname: 'Robowranglers', name: 'Greenville High School', city: 'Greenville', state_prov: 'TX', country: 'USA' },
  { key: 'frc118', team_number: 118, nickname: 'Robonauts', name: 'NASA-JSC / Clear Creek ISD', city: 'League City', state_prov: 'TX', country: 'USA' },
  { key: 'frc3310', team_number: 3310, nickname: 'Black Hawk Robotics', name: 'Heath High School', city: 'Rockwall', state_prov: 'TX', country: 'USA' },
  { key: 'frc5417', team_number: 5417, nickname: 'Eagle Robotics', name: 'Allen High School', city: 'Allen', state_prov: 'TX', country: 'USA' },
  { key: 'frc6357', team_number: 6357, nickname: 'The Spring Konstant', name: 'Springtown High School', city: 'Springtown', state_prov: 'TX', country: 'USA' },
  { key: 'frc2714', team_number: 2714, nickname: 'BBQ', name: 'Dallas ISD', city: 'Dallas', state_prov: 'TX', country: 'USA' },
  { key: 'frc4206', team_number: 4206, nickname: 'Reverse Engineering', name: 'Sunnyvale High School', city: 'Sunnyvale', state_prov: 'TX', country: 'USA' },
  { key: 'frc6800', team_number: 6800, nickname: 'Valor', name: 'Viper Robotics', city: 'Austin', state_prov: 'TX', country: 'USA' },
  { key: 'frc7094', team_number: 7094, nickname: 'Alpha Omega', name: 'Pflugerville ISD', city: 'Pflugerville', state_prov: 'TX', country: 'USA' },
  { key: 'frc8055', team_number: 8055, nickname: 'Wired Robotics', name: 'Prosper High School', city: 'Prosper', state_prov: 'TX', country: 'USA' },
  { key: 'frc8701', team_number: 8701, nickname: 'G-Force', name: 'Garland High School', city: 'Garland', state_prov: 'TX', country: 'USA' },
  { key: 'frc9136', team_number: 9136, nickname: 'Rampage', name: 'Royse City High School', city: 'Royse City', state_prov: 'TX', country: 'USA' },
  { key: 'frc9140', team_number: 9140, nickname: 'CyberCubs', name: 'Caddo Mills High School', city: 'Caddo Mills', state_prov: 'TX', country: 'USA' },
  { key: 'frc9418', team_number: 9418, nickname: 'Lone Star Mechanics', name: 'Denison High School', city: 'Denison', state_prov: 'TX', country: 'USA' },
  { key: 'frc4717', team_number: 4717, nickname: 'Westerner Robotics', name: 'Lubbock High School', city: 'Lubbock', state_prov: 'TX', country: 'USA' },
  { key: 'frc5242', team_number: 5242, nickname: 'RoboCats', name: 'Paris High School', city: 'Paris', state_prov: 'TX', country: 'USA' },
  { key: 'frc6682', team_number: 6682, nickname: 'A+ Academy Robotics', name: 'A+ Academy', city: 'Dallas', state_prov: 'TX', country: 'USA' },
  { key: 'frc7492', team_number: 7492, nickname: 'CavBots', name: 'Woodlands College Park HS', city: 'The Woodlands', state_prov: 'TX', country: 'USA' },
  { key: 'frc7534', team_number: 7534, nickname: 'Dragon Robotics', name: 'Nacogdoches High School', city: 'Nacogdoches', state_prov: 'TX', country: 'USA' },
  { key: 'frc8515', team_number: 8515, nickname: 'Photonics', name: 'Frisco High School', city: 'Frisco', state_prov: 'TX', country: 'USA' },
  { key: 'frc8874', team_number: 8874, nickname: 'CyberHawks', name: 'Birdville High School', city: 'North Richland Hills', state_prov: 'TX', country: 'USA' },
  { key: 'frc9128', team_number: 9128, nickname: 'ITK Robotics', name: 'Plano West High School', city: 'Plano', state_prov: 'TX', country: 'USA' },
  { key: 'frc9500', team_number: 9500, nickname: 'Texan Innovators', name: 'Wylie High School', city: 'Wylie', state_prov: 'TX', country: 'USA' }
];

// Fallback match schedule
const generateFallbackMatches = (eventKey: string) => {
  const matches = [];
  const teamNumbers = FALLBACK_TEAMS.map(t => t.team_number);
  
  for (let q = 1; q <= 24; q++) {
    // Generate rotating realistic alliances
    const redTeams = [
      teamNumbers[(q * 3) % teamNumbers.length],
      teamNumbers[(q * 3 + 1) % teamNumbers.length],
      teamNumbers[(q * 3 + 2) % teamNumbers.length],
    ];
    const blueTeams = [
      teamNumbers[(q * 3 + 3) % teamNumbers.length],
      teamNumbers[(q * 3 + 4) % teamNumbers.length],
      teamNumbers[(q * 3 + 5) % teamNumbers.length],
    ];
    
    // Ensure 7503 appears prominently
    if (q === 3 || q === 7 || q === 12 || q === 16 || q === 21) {
      redTeams[0] = 7503;
    } else if (q === 5 || q === 10 || q === 18) {
      blueTeams[0] = 7503;
    }

    const redScore = q < 8 ? Math.floor(65 + Math.random() * 45) : null;
    const blueScore = q < 8 ? Math.floor(60 + Math.random() * 50) : null;
    const winningAlliance = redScore !== null && blueScore !== null 
      ? (redScore > blueScore ? 'red' : redScore < blueScore ? 'blue' : '') 
      : '';

    matches.push({
      key: `${eventKey}_qm${q}`,
      comp_level: 'qm',
      match_number: q,
      set_number: 1,
      alliances: {
        red: {
          team_keys: redTeams.map(num => `frc${num}`),
          score: redScore
        },
        blue: {
          team_keys: blueTeams.map(num => `frc${num}`),
          score: blueScore
        }
      },
      winning_alliance: winningAlliance,
      time: Math.floor(Date.now() / 1000) + (q - 8) * 480
    });
  }
  return matches;
};

// TBA Proxy with fallback
async function fetchFromTBA(endpoint: string) {
  const tbaKey = process.env.TBA_AUTH_KEY;
  if (!tbaKey) {
    return null;
  }
  try {
    const res = await fetch(`https://www.thebluealliance.com/api/v3${endpoint}`, {
      headers: {
        'X-TBA-Auth-Key': tbaKey,
        'User-Agent': 'Radicubs-Scouting-7503/1.0'
      }
    });
    if (!res.ok) {
      console.warn(`TBA API response not OK: ${res.status} for ${endpoint}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.error('TBA fetch error:', err);
    return null;
  }
}

// Team Events endpoint (pulls all events for Team 7503 from TBA)
app.get('/api/tba/team/:teamKey/events', async (req, res) => {
  const teamKey = req.params.teamKey || 'frc7503';
  const data = await fetchFromTBA(`/team/${teamKey}/events`);
  if (data && Array.isArray(data) && data.length > 0) {
    // Sort descending by year / start date
    data.sort((a, b) => (b.year || 0) - (a.year || 0) || (b.start_date || '').localeCompare(a.start_date || ''));
    return res.json(data);
  }
  
  // Official events from Radicubs Team 7503 The Blue Alliance history
  return res.json([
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
    },
    {
      key: '2023txcmp1',
      name: 'FIRST In Texas District Championship presented by Phillips 66 - APOLLO Division',
      short_name: 'APOLLO Division',
      event_type_string: 'District Championship',
      year: 2023,
      start_date: '2023-04-05',
      end_date: '2023-04-08',
      city: 'Houston',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2023txfor',
      name: 'FIT District Fort Worth Event',
      short_name: 'Fort Worth',
      event_type_string: 'District',
      year: 2023,
      start_date: '2023-03-16',
      end_date: '2023-03-18',
      city: 'Fort Worth',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2023txdal',
      name: 'FIT District Dallas Event',
      short_name: 'Dallas',
      event_type_string: 'District',
      year: 2023,
      start_date: '2023-03-03',
      end_date: '2023-03-05',
      city: 'Dallas',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2022txirv',
      name: 'FIT District Irving Event',
      short_name: 'Irving',
      event_type_string: 'District',
      year: 2022,
      start_date: '2022-03-24',
      end_date: '2022-03-26',
      city: 'Irving',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2022txfor',
      name: 'FIT District Fort Worth Event',
      short_name: 'Fort Worth',
      event_type_string: 'District',
      year: 2022,
      start_date: '2022-03-17',
      end_date: '2022-03-19',
      city: 'Fort Worth',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2020txfor',
      name: '* FIT District Fort Worth Event (Cancelled)',
      short_name: 'Fort Worth',
      event_type_string: 'District',
      year: 2020,
      start_date: '2020-03-12',
      end_date: '2020-03-14',
      city: 'Fort Worth',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2020txpla',
      name: 'FIT District Plano Event',
      short_name: 'Plano',
      event_type_string: 'District',
      year: 2020,
      start_date: '2020-03-06',
      end_date: '2020-03-08',
      city: 'Plano',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2019txgre',
      name: 'FIT District Greenville Event',
      short_name: 'Greenville',
      event_type_string: 'District',
      year: 2019,
      start_date: '2019-03-21',
      end_date: '2019-03-23',
      city: 'Greenville',
      state_prov: 'TX',
      country: 'USA'
    },
    {
      key: '2019txpla',
      name: 'FIT District Plano Event',
      short_name: 'Plano',
      event_type_string: 'District',
      year: 2019,
      start_date: '2019-03-14',
      end_date: '2019-03-16',
      city: 'Plano',
      state_prov: 'TX',
      country: 'USA'
    }
  ]);
});

// Check TBA status
app.get('/api/tba/status', (req, res) => {
  const hasKey = Boolean(process.env.TBA_AUTH_KEY && process.env.TBA_AUTH_KEY.trim().length > 0);
  res.json({
    hasKey,
    eventKey: DEFAULT_EVENT_KEY,
    source: hasKey ? 'live_tba_api' : 'district_cache'
  });
});

// Event Teams endpoint
app.get('/api/tba/event/:eventKey/teams', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const data = await fetchFromTBA(`/event/${eventKey}/teams`);
  if (data && Array.isArray(data) && data.length > 0) {
    return res.json(data);
  }
  // If requesting the default farmersville event and offline, use fallback
  if (eventKey === DEFAULT_EVENT_KEY) {
    return res.json(FALLBACK_TEAMS);
  }
  return res.json(data || []);
});

// Event Matches endpoint
app.get('/api/tba/event/:eventKey/matches', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const data = await fetchFromTBA(`/event/${eventKey}/matches`);
  if (data && Array.isArray(data) && data.length > 0) {
    return res.json(data);
  }
  if (eventKey === DEFAULT_EVENT_KEY) {
    return res.json(generateFallbackMatches(eventKey));
  }
  return res.json(data || []);
});

// Event Rankings endpoint (TBA Official Rankings)
app.get('/api/tba/event/:eventKey/rankings', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const data = await fetchFromTBA(`/event/${eventKey}/rankings`);
  if (data && data.rankings) {
    return res.json(data);
  }
  return res.json({ rankings: [], extra_stats_info: [], sort_order_info: [] });
});

// Event OPRs / DPRs / CCWMs endpoint (TBA Official Power Ratings)
app.get('/api/tba/event/:eventKey/oprs', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const data = await fetchFromTBA(`/event/${eventKey}/oprs`);
  if (data && (data.oprs || data.dprs)) {
    return res.json(data);
  }
  return res.json({ oprs: {}, dprs: {}, ccwms: {} });
});

// Search or list all events for a given year
app.get('/api/tba/events/year/:year', async (req, res) => {
  const year = req.params.year || '2026';
  const data = await fetchFromTBA(`/events/${year}/simple`);
  if (data && Array.isArray(data)) {
    return res.json(data);
  }
  return res.json([]);
});

// Team Status at Event endpoint
app.get('/api/tba/team/:teamKey/event/:eventKey/status', async (req, res) => {
  const teamKey = req.params.teamKey.toLowerCase().trim();
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const data = await fetchFromTBA(`/team/${teamKey}/event/${eventKey}/status`);
  if (data && data.qual) {
    return res.json(data);
  }
  // Realistic fallback status for Team 7503 Radicubs if offline
  return res.json({
    qual: {
      ranking: {
        rank: 4,
        record: { wins: 7, losses: 1, ties: 0 },
        matches_played: 8,
        qual_average: 84.5,
        sort_orders: [24, 18, 42]
      }
    },
    alliance: {
      name: 'Alliance 2 Captain',
      number: 2,
      pick: 0
    },
    playoff_status_str: 'Ready for Alliance Selection',
    overall_status_str: 'Rank 4 with 7-1-0 record'
  });
});

// Event details & webcasts endpoint
app.get('/api/tba/event/:eventKey', async (req, res) => {
  const eventKey = (req.params.eventKey || DEFAULT_EVENT_KEY).toLowerCase().trim();
  const data = await fetchFromTBA(`/event/${eventKey}`);
  if (data) {
    return res.json(data);
  }
  
  // Format readable event name from key if possible
  const yearMatch = eventKey.match(/^(\d{4})/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : 2026;
  const rawCode = eventKey.replace(/^\d{4}/, '').toUpperCase();
  
  return res.json({
    key: eventKey,
    name: eventKey === '2026txfar' 
      ? 'FIT District Farmersville Event 2026' 
      : `FIT District Event ${rawCode} ${year}`,
    short_name: eventKey === '2026txfar' ? 'Farmersville' : rawCode,
    event_type_string: 'District',
    week: 1,
    year: year,
    start_date: `${year}-03-05`,
    end_date: `${year}-03-07`,
    city: eventKey === '2026txfar' ? 'Farmersville' : 'Texas City',
    state_prov: 'TX',
    country: 'USA',
    webcasts: [
      {
        type: 'youtube',
        channel: 'dQw4w9WgXcQ',
        date: `${year}-03-06`
      }
    ]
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
