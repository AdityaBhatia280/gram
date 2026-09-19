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
      imageDataUrl
    } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please set GEMINI_API_KEY in environment variables.',
        isConfigured: false
      });
    }

    const ai = getGeminiClient();

    const systemPrompt = `You are the Lead FRC Strategy Analyst & Drive Coach for Team 7503 Radicubs in the 2025/2026 REEFSCAPE season.
Your job is to analyze alliance match strategy whiteboard drawings, driver station assignments, autonomous path plans, and team telemetry to provide an actionable, high-precision tactical playbook.

Key REEFSCAPE rules & features to keep in mind:
- Auto (0:00-0:20): Leave starting line (3 pts), Coral scoring (L1=3, L2=4, L3=6, L4=7), Algae removal/net (4 pts), Barge cage park/pre-position.
- Teleop (0:20-2:15): Coral cycling on Reef branches A-L (L1=2, L2=3, L3=4, L4=5), Algae to Processor (6 pts) & Net (4 pts), Human Player coral feeding lanes.
- Endgame (2:15-2:30): Deep Cage (12 pts), Shallow Cage (6 pts), Park (2 pts).
- Critical issues: Autonomous path cross-overs causing robot collisions, driver station blind spots, Reef branch queuing bottlenecks, and opponent counter-defense.

You will receive:
- Match #${matchNumber || 'N/A'} at event ${eventKey || '2026'}
- Our Alliance (${allianceColor || 'Red'}): Driver Stations 1, 2, 3 with team stats
- Opposing Alliance: Driver Stations 1, 2, 3 with team stats
- Whiteboard contents: ${waypoints?.length || 0} waypoints, ${tokens?.length || 0} placed robot positions, ${annotations?.length || 0} text notes, path strokes data, and drive coach discussion notes.

Produce a structured, comprehensive JSON response with these EXACT keys:
{
  "summary": "Executive 2-3 sentence overview of this alliance game plan",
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

    const prompt = `You are the Lead FRC Strategy AI Coach for Team 7503 Radicubs.
Current Match Strategy Context:
${JSON.stringify(strategyContext || {}, null, 2)}

User Question: "${question}"

Provide a concise, tactically sharp answer (2-4 bullet points or short paragraphs) directly addressing their tactical query for the drive team, with realistic FRC REEFSCAPE game knowledge.`;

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
