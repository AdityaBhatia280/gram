export type MovementOption = 'no_issues' | 'minor_stutter' | 'stuttering' | 'limited_movement' | 'didnt_move';

export const MOVEMENT_OPTIONS: {
  id: MovementOption;
  level: number; // 1 (least issues) to 5 (max severity: didn't move)
  label: string;
  desc: string;
}[] = [
  { id: 'no_issues', level: 1, label: 'No issues', desc: 'Flawless autonomous movement' },
  { id: 'minor_stutter', level: 2, label: 'Minor stuttering', desc: 'Slight hesitation or brief wheel spin' },
  { id: 'stuttering', level: 3, label: 'Stuttering', desc: 'Noticeable jittering, stops and starts' },
  { id: 'limited_movement', level: 4, label: 'Limited movement', desc: 'Barely moved or stalled halfway' },
  { id: 'didnt_move', level: 5, label: "Didn't move", desc: 'Remained completely stationary' }
];

export type RobotArchetype = 'turret' | 'big_drum' | 'small_drum' | 'single_shooter' | 'drive_base';

export const ROBOT_ARCHETYPES: {
  id: RobotArchetype;
  label: string;
  detail: string;
}[] = [
  { id: 'turret', label: 'Turret', detail: 'Rotational turret shooter' },
  { id: 'big_drum', label: 'Big Drum', detail: '3+ ball width shooter' },
  { id: 'small_drum', label: 'Small Drum', detail: '<3 ball width shooter' },
  { id: 'single_shooter', label: 'Single Shooter', detail: 'Single channel shooter' },
  { id: 'drive_base', label: 'Drive Base', detail: 'Drive base only' }
];

export interface ScoutAssignment {
  id: string;
  event_key: string;
  user_uid: string;
  user_name: string;
  match_number: string;
  team_number: string;
  alliance_color?: 'red' | 'blue';
  alliance_station?: string;
  assigned_by: string;
  assigned_at: number;
  completed?: boolean;
}

export interface MatchScoutingState {
  event_key?: string; // Current event key (e.g. '2026txfar')
  match_number: string;
  team_number: string; // Autofilled from TBA based on match_number
  
  // Auton Movement - 5 Levels (1 = No issues, 2 = Minor stuttering, 3 = Stuttering, 4 = Limited movement, 5 = Didn't move)
  auto_moved: boolean; // Left starting line
  movement_status?: MovementOption | 'yes' | 'partial' | 'no';
  movement_level?: number; // 1 to 5
  auto_climbed_lvl1: boolean; // Level 1 climb during autonomous
  auto_picked_up_fuel: boolean; // Picked up fuel during autonomous
  auto_fuel_scored: number; // Rough estimate of fuel pieces scored
  
  // Robot Architecture & Subsystems
  robot_archetype?: RobotArchetype;
  bump_only?: boolean; // Bump only robot

  // Teleop
  teleop_climbed: boolean; // Successful climb achieved
  teleop_climb_level: number; // 0 = None, 1 = Level 1, 2 = Level 2, 3 = Level 3
  teleop_fuel_scored: number; // Rough estimate of fuel pieces scored
  
  // Subjective & Performance Ratings
  reliability: number; 
  driver_skill: number;
  // Defense Rating: 1-5 stars or No Defense Played toggle
  defense_rating: number; 
  no_defense_played?: boolean; // Checkbox indicating no defense was played (does not count any stars)

  playstyle: 'Cycles' | 'Feeds' | 'Defense'; // Segmented Control
  ground_pickup: boolean;
  outpost_pickup: boolean;
  
  // Notes
  is_disabled: boolean; // Boolean flag for breakdown/damage
  breakdown_status?: 'none' | 'partial' | 'dead'; // 'none' = ran smoothly, 'partial' = mechanism broke / impaired, 'dead' = completely stopped
  comments: string;
  scouter_name?: string;
}

export const initialMatchState: MatchScoutingState = {
  event_key: '2026txfar',
  match_number: '',
  team_number: '',
  
  // Auton
  auto_moved: true,
  movement_status: 'no_issues',
  movement_level: 1,
  auto_climbed_lvl1: false,
  auto_picked_up_fuel: false,
  auto_fuel_scored: 0,

  // Archetype
  robot_archetype: 'turret',
  bump_only: false,
  
  // Teleop
  teleop_climbed: false,
  teleop_climb_level: 0,
  teleop_fuel_scored: 0,
  
  // Subjective Ratings
  reliability: 5,
  driver_skill: 3,
  defense_rating: 1,
  no_defense_played: false,
  playstyle: 'Cycles',
  ground_pickup: false,
  outpost_pickup: false,
  
  // Notes
  is_disabled: false,
  breakdown_status: 'none',
  comments: ''
};

export interface ScoutingRecord extends MatchScoutingState {
  id?: string;
  overall_rating: number;
  scouted_by: string;
  timestamp: number;
  alliance_station?: string; // e.g. "Red 1", "Blue 2"
  alliance_color?: 'red' | 'blue';
  synced_to_cloud?: boolean;
  did_move?: boolean;
  did_break?: boolean;
}

export function calculateOverallRating(state: MatchScoutingState): number {
  let score = 0;
  
  // 5-Level Movement Rating (1 = No issues to 5 = Didn't move)
  if (state.movement_status === 'no_issues' || state.movement_level === 1 || state.movement_status === 'yes') {
    score += 20;
  } else if (state.movement_status === 'minor_stutter' || state.movement_level === 2) {
    score += 16;
  } else if (state.movement_status === 'stuttering' || state.movement_level === 3 || state.movement_status === 'partial') {
    score += 11;
  } else if (state.movement_status === 'limited_movement' || state.movement_level === 4) {
    score += 5;
  } else if (state.movement_status === 'didnt_move' || state.movement_level === 5 || state.movement_status === 'no') {
    score += 0;
  } else if (state.auto_moved) {
    score += 20;
  }

  // Driver Skill (1-5 stars -> up to 35 pts)
  const driverStars = Math.min(5, Math.max(1, Number(state.driver_skill) || 3));
  score += driverStars * 7;
  
  // Defense Rating (If no defense played was checked, do not penalize - award neutral 15 pts)
  if (state.no_defense_played) {
    score += 15;
  } else {
    const defenseStars = Math.min(5, Math.max(1, Number(state.defense_rating) || 1));
    score += defenseStars * 5;
  }
  
  // Robot Intact vs Partial vs Broken
  if (state.breakdown_status === 'dead' || (!state.breakdown_status && state.is_disabled)) {
    score -= 25;
  } else if (state.breakdown_status === 'partial') {
    score += 5; // impaired / mechanism broke but moving
  } else {
    score += 20; // ran smoothly
  }

  // Support legacy fields if present in older records
  if (state.auto_climbed_lvl1) score += 5;
  score += (Number(state.auto_fuel_scored) || 0) * 1.5;
  if (state.teleop_climbed) {
    const lvl = Number(state.teleop_climb_level) || 1;
    score += lvl === 3 ? 15 : lvl === 2 ? 10 : 5;
  }
  score += (Number(state.teleop_fuel_scored) || 0) * 0.5;
  
  // Clamp total between 0 and 100
  return Math.min(100, Math.max(0, Math.round(score)));
}

export interface PickListItem {
  team_number: string;
  team_name?: string;
  rank: number;
  tier?: 'Tier 1' | 'Tier 2' | 'Tier 3' | 'DNP';
  status?: 'available' | 'picked';
  notes?: string;
}

export interface EventPickLists {
  event_key: string;
  scoring: PickListItem[]; // Best scoring robots
  defense: PickListItem[]; // Defensive bots
  pathing: PickListItem[]; // Passing Only specialist robots
  updated_at?: number;
  updated_by?: string;
}

// Pit Monitor Display Widgets & Configurations
export type PitWidgetType = 
  | 'current_qual_match'     // Current / Latest On-Field Match (Live scores, alliances, breakdown)
  | 'next_qual_match'        // Next Qual Match (General upcoming match on field)
  | 'our_next_match'         // Our Team's Next Match (Alliance station, partners, opponents, countdown)
  | 'our_team_status'        // Our Team Rankings, Record & OPR
  | 'event_progress'         // Event Progress & Qualification Matches Count
  | 'top_scorer_snapshot'    // Top Scoring Bot / Cycles Leader
  | 'playoff_alliance_alert';// Playoff & Alliance Outlook

export interface PitSlotConfig {
  widget: PitWidgetType;
  isPinned: boolean;
}

export interface PitDisplayConfig {
  slot1: PitSlotConfig;
  slot2: PitSlotConfig;
  slot3: PitSlotConfig;
  cycleIntervalSeconds: number;
}

export interface TBAEventSummary {
  key: string;
  name: string;
  short_name?: string;
  event_type_string?: string;
  year: number;
  start_date?: string;
  end_date?: string;
  city?: string;
  state_prov?: string;
  country?: string;
}

export interface TBATeam {
  key: string;
  team_number: number;
  nickname: string;
  name: string;
  city: string;
  state_prov: string;
  country: string;
}

export interface TBAMatch {
  key: string;
  comp_level: string;
  match_number: number;
  set_number: number;
  alliances: {
    red: {
      team_keys: string[];
      score: number | null;
    };
    blue: {
      team_keys: string[];
      score: number | null;
    };
  };
  winning_alliance: string;
  time?: number;
  predicted_time?: number;
}

export interface TBATeamStatus {
  qual?: {
    ranking?: {
      rank?: number;
      record?: {
        wins: number;
        losses: number;
        ties: number;
      };
      matches_played?: number;
      qual_average?: number;
    };
  };
  alliance?: {
    name?: string;
    number?: number;
    pick?: number;
  };
  playoff_status_str?: string;
  overall_status_str?: string;
}

export interface TBARankingItem {
  rank: number;
  team_key: string;
  record?: {
    wins: number;
    losses: number;
    ties: number;
  };
  matches_played?: number;
  qual_average?: number | null;
  sort_orders?: number[];
  extra_stats?: number[];
}

export interface TBAEventRankings {
  rankings: TBARankingItem[];
  sort_order_info?: { name: string; precision: number }[];
  extra_stats_info?: { name: string; precision: number }[];
}

export interface TBAEventOPRs {
  oprs: Record<string, number>;
  dprs: Record<string, number>;
  ccwms: Record<string, number>;
}

export interface TeamAggregatedStats {
  team_number: string;
  team_name: string;
  city?: string;
  state_prov?: string;
  matches_scouted: number;
  avg_overall_rating: number;
  highest_overall_rating: number;
  avg_reliability: number;
  avg_driver_skill: number;
  avg_defense_rating: number;
  total_fuel_scored: number;
  avg_total_fuel: number;
  avg_auto_fuel: number;
  avg_teleop_fuel: number;
  auto_move_rate: number;
  auto_climb_rate: number;
  teleop_climb_rate: number;
  disabled_count: number;
  ground_pickup_rate: number;
  outpost_pickup_rate: number;
  dominant_playstyle: 'Cycles' | 'Feeds' | 'Defense';
  records: ScoutingRecord[];
  tba_rank?: number;
  tba_record?: string;
  tba_opr?: number;
  tba_dpr?: number;
  tba_matches_played?: number;
  tba_ranking_points?: number;
  statbotics_epa?: number;
  statbotics_auto_epa?: number;
  statbotics_teleop_epa?: number;
  statbotics_endgame_epa?: number;
  statbotics_rank?: number;
  statbotics_winrate?: number;
  statbotics_source?: 'live' | 'opr' | 'archive' | 'scouted';
  // Match 13 Advanced Analytics (xP, Auto xP, Teleop xP, Endgame xP, Simulation)
  match13_xp?: number;
  match13_auto_xp?: number;
  match13_teleop_xp?: number;
  match13_endgame_xp?: number;
  match13_rank?: number;
  match13_percentile?: number;
  match13_norm_xp?: number;
  match13_sim_rank?: number;
  match13_sim_rps?: number;
  match13_source?: 'live' | 'opr' | 'archive' | 'scouted';
  movement_rate?: number;
  breakdown_rate?: number;
  breakdowns_reported?: number;
  dominant_archetype?: RobotArchetype;
  is_bump_only?: boolean;
  no_defense_matches_count?: number;
  feed_rate?: number;
  avg_fuel_scored?: number;
  stats?: any;
  scouting_data?: any;
}

export type UserRole = 'captain' | 'admin' | 'strategist' | 'viewer' | 'pit' | 'scouter' | 'pending';
export type UserStatus = 'approved' | 'pending' | 'rejected';

export const SUPER_ADMIN_EMAIL = 'adityabhatia280@gmail.com';

export function isPrimaryAdmin(user?: AppUser | null): boolean {
  if (!user) return false;
  const email = (user.email || '').toLowerCase().trim();
  return email === SUPER_ADMIN_EMAIL.toLowerCase().trim();
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  status: UserStatus;
  requestedRole?: UserRole;
  canViewPickList?: boolean; // Explicit toggle for users who need custom picklist access
  createdAt: number;
  updatedAt?: number;
  lastLoginAt?: number;
  approvedAt?: number;
  approvedBy?: string;
}

export interface RolePermissionConfig {
  canAccessScout: boolean;
  canAccessPit: boolean;
  canAccessStrategy: boolean;
  canAccessStrategyBoard: boolean;
  canEditStrategyBoard: boolean;
  canAccessPickList: boolean;
  canEditPickList: boolean;
  canManagePickList?: boolean;
  canManagePermissions: boolean;
  badgeLabel: string;
  missionDescription: string;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissionConfig> = {
  captain: {
    canAccessScout: true,
    canAccessPit: true,
    canAccessStrategy: true,
    canAccessStrategyBoard: true,
    canEditStrategyBoard: true,
    canAccessPickList: true,
    canEditPickList: true,
    canManagePermissions: true,
    badgeLabel: 'Captain',
    missionDescription: 'Team Captain: full access to match scouting, pit monitor, strategy telemetry, strategy board editing, picklists, and team roster.'
  },
  admin: {
    canAccessScout: true,
    canAccessPit: true,
    canAccessStrategy: true,
    canAccessStrategyBoard: true,
    canEditStrategyBoard: true,
    canAccessPickList: true,
    canEditPickList: true,
    canManagePermissions: true,
    badgeLabel: 'Admin',
    missionDescription: 'Administrator: full access to match scouting, pit monitor, strategy telemetry, strategy board editing, picklists, and team roster.'
  },
  strategist: {
    canAccessScout: false,
    canAccessPit: false,
    canAccessStrategy: true,
    canAccessStrategyBoard: true,
    canEditStrategyBoard: true,
    canAccessPickList: true,
    canEditPickList: true,
    canManagePermissions: false,
    badgeLabel: 'Strategist',
    missionDescription: 'Strategist: view strategy telemetry, edit and design the strategy board, and view & edit alliance pick lists.'
  },
  viewer: {
    canAccessScout: false,
    canAccessPit: false,
    canAccessStrategy: true,
    canAccessStrategyBoard: true,
    canEditStrategyBoard: false,
    canAccessPickList: true,
    canEditPickList: false,
    canManagePermissions: false,
    badgeLabel: 'Strategy & Picklist Viewer',
    missionDescription: 'Strategy & Picklist Viewer: read-only access to strategy metrics, strategy whiteboard playbooks, and alliance pick lists.'
  },
  pit: {
    canAccessScout: false,
    canAccessPit: true,
    canAccessStrategy: false,
    canAccessStrategyBoard: false,
    canEditStrategyBoard: false,
    canAccessPickList: false,
    canEditPickList: false,
    canManagePermissions: false,
    badgeLabel: 'Pit Monitor',
    missionDescription: 'Pit Monitor: exclusive access to pit station webcast, match schedule, and live standings.'
  },
  scouter: {
    canAccessScout: true,
    canAccessPit: true,
    canAccessStrategy: false,
    canAccessStrategyBoard: false,
    canEditStrategyBoard: false,
    canAccessPickList: false,
    canEditPickList: false,
    canManagePermissions: false,
    badgeLabel: 'Scouter',
    missionDescription: 'Stand Scouter: access to match scouting data entry and pit monitor.'
  },
  pending: {
    canAccessScout: false,
    canAccessPit: false,
    canAccessStrategy: false,
    canAccessStrategyBoard: false,
    canEditStrategyBoard: false,
    canAccessPickList: false,
    canEditPickList: false,
    canManagePermissions: false,
    badgeLabel: 'Pending Approval',
    missionDescription: 'Waiting for admin to approve your account. Come back later.'
  }
};

// --- STATBOTICS EXPECTED POINTS ADDED (EPA) TYPES ---
export interface StatboticsEPABreakdown {
  total_points: number;
  auto_points: number;
  teleop_points: number;
  endgame_points: number;
  tiebreaker_points?: number;
  rp_1?: number;
  rp_2?: number;
  rp_3?: number;
}

export interface StatboticsTeamEvent {
  team: number;
  year: number;
  event: string;
  team_name?: string;
  event_name?: string;
  epa?: {
    total_points?: { mean: number; sd: number };
    unitless?: number;
    norm?: number;
    breakdown?: StatboticsEPABreakdown;
    stats?: {
      start: number;
      pre_elim: number;
      mean: number;
      max: number;
    };
  };
  record?: {
    qual?: {
      wins: number;
      losses: number;
      ties: number;
      count: number;
      winrate: number;
      rps: number;
      rps_per_match: number;
      rank: number;
      num_teams: number;
    };
  };
  district_points?: number;
}

export interface StatboticsMatch {
  key: string;
  match_number: number;
  comp_level: string;
  pred?: {
    winner: 'red' | 'blue';
    red_win_prob: number;
    red_score: number;
    blue_score: number;
    red_rp_1?: number;
    blue_rp_1?: number;
    red_rp_2?: number;
    blue_rp_2?: number;
  };
  result?: {
    winner: string;
    red_score: number;
    blue_score: number;
  };
}

export interface StatboticsEventPayload {
  teamEvents: StatboticsTeamEvent[];
  matches: StatboticsMatch[];
  eventKey: string;
  fetchedAt: number;
}

// --- MATCH 13 EXPECTED POINTS (XP) & FORECASTING TYPES ---
export interface Match13TeamEvent {
  teamNumber: number;
  xpStart?: number | null;
  xpEnd?: number | null;
  xpMean?: number | null;
  xpMax?: number | null;
  xAuto?: number | null;
  xTele?: number | null;
  xEnd?: number | null;
  opr?: number | null;
  dpr?: number | null;
  epa?: number | null;
  sos?: number | null;
  xRp1?: number | null;
  xRp2?: number | null;
  xRp3?: number | null;
  xVar?: number | null;
  components?: Record<string, number>;
  districtPoints?: {
    total?: number;
    qual?: number;
    alliance?: number;
    elim?: number;
    award?: number;
  } | null;
}

export interface Match13MatchPrediction {
  redScore: number;
  blueScore: number;
  winProb: number; // probability of red alliance winning (0 to 1)
  redRp1?: number;
  redRp2?: number;
  redRp3?: number;
  blueRp1?: number;
  blueRp2?: number;
  blueRp3?: number;
  redVar?: number;
  blueVar?: number;
}

export interface Match13Match {
  key: string;
  match_number?: number;
  comp_level?: string;
  pred?: Match13MatchPrediction;
  teams?: Record<string, {
    xpPre?: number;
    xpPost?: number;
    xAutoPre?: number;
    xAutoPost?: number;
    xTelePre?: number;
    xTelePost?: number;
    xEndPre?: number;
    xEndPost?: number;
  }>;
}

export interface Match13SimTeam {
  teamNumber: number;
  meanRank: number;
  meanRps: number;
  p5: number;
  p50: number;
  p95: number;
}

export interface Match13EventSim {
  eventKey: string;
  iterations: number;
  simmedAt: number;
  teams: Match13SimTeam[];
}

export interface Match13EventPayload {
  eventKey: string;
  teams: Match13TeamEvent[];
  matches: Match13Match[];
  sim?: Match13EventSim | null;
  fetchedAt: number;
}

// ====================================================
// STRATEGY WHITEBOARD, PLAYBOOK & AI ENGINE TYPES
// ====================================================

export type StrategyPhase = 'auto' | 'teleop' | 'endgame' | 'all';

export type RobotStationKey = 'DS1' | 'DS2' | 'DS3' | 'OPP1' | 'OPP2' | 'OPP3' | 'NEUTRAL';

export interface DriverStationInfo {
  station: 'DS1' | 'DS2' | 'DS3';
  team_number: string;
  nickname?: string;
  name?: string;
  color: string;
  epa_total?: number;
  epa_auto?: number;
  epa_teleop?: number;
  epa_endgame?: number;
  xp_total?: number;
  xp_auto?: number;
  xp_teleop?: number;
  xp_endgame?: number;
  xp_source?: string;
  rank?: number;
  scouted_rating?: number;
  playstyle?: string;
}

export interface WhiteboardPoint {
  x: number; // 0 to 1 normalized coordinate or canvas px
  y: number;
}

export interface WhiteboardStroke {
  id: string;
  robotStation: RobotStationKey;
  team_number?: string;
  color: string;
  width: number;
  tool: 'pen' | 'arrow' | 'dotted' | 'highlighter';
  phase: StrategyPhase;
  points: WhiteboardPoint[];
  label?: string;
}

export type WaypointActionType = 
  | 'start' 
  | 'score_coral' 
  | 'score_algae' 
  | 'pickup_source' 
  | 'pickup_ground' 
  | 'climb_deep' 
  | 'climb_shallow' 
  | 'park' 
  | 'defense' 
  | 'custom';

export interface StrategyWaypoint {
  id: string;
  robotStation: RobotStationKey;
  team_number?: string;
  stepNumber: number;
  x: number;
  y: number;
  action: WaypointActionType;
  targetLabel?: string; // e.g. "Reef Branch A", "Leave Line", "Deep Cage"
  timeSeconds?: number;
  phase: StrategyPhase;
}

export interface PlacedRobotToken {
  id: string;
  robotStation: RobotStationKey;
  team_number: string;
  x: number;
  y: number;
  rotation?: number;
  phase: StrategyPhase;
  color?: string;
}

export interface StrategyAnnotation {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  phase: StrategyPhase;
}

export interface AIAutoRoutine {
  station: string;
  routineName: string;
  description: string;
  expectedPoints: number;
  leaveStatus: boolean;
  riskFactor: 'Low' | 'Moderate' | 'High' | string;
}

export interface AICollisionWarning {
  severity: 'high' | 'medium' | 'low';
  location: string;
  teamsInvolved: string;
  issue: string;
  recommendation: string;
}

export interface AIScoringProjection {
  autoPoints: number;
  teleopCoralCycles: number;
  teleopPoints: number;
  endgamePoints: number;
  totalProjected: number;
  winProbability: string;
  rankingPointLikelihood?: {
    coralRP: string;
    bargeRP: string;
  };
}

export interface AITeleopStrategy {
  roleAssignments: Array<{
    station: string;
    primaryRole: string;
    secondaryRole?: string;
    lane?: string;
  }>;
  trafficManagement: string;
  defenseInstructions: string;
}

export interface AICounterStrategy {
  primaryOpponentThreat: string;
  tacticalCounter: string;
  cageDenial?: string;
}

export interface AIStrategyAnalysis {
  summary: string;
  autoClassification: AIAutoRoutine[];
  collisionWarnings: AICollisionWarning[];
  scoringProjection: AIScoringProjection;
  teleopStrategy: AITeleopStrategy;
  counterStrategy: AICounterStrategy;
  contingencies: string[];
}

export interface StrategyBoardDoc {
  id: string;
  event_key: string;
  match_number: string; // e.g. "Qual 14", "Q14", "Playoff 1", "Practice"
  title: string;
  phase: StrategyPhase;
  alliance_color: 'red' | 'blue';
  our_driver_stations: DriverStationInfo[];
  opposing_driver_stations: DriverStationInfo[];
  strokes: WhiteboardStroke[];
  waypoints: StrategyWaypoint[];
  tokens: PlacedRobotToken[];
  annotations: StrategyAnnotation[];
  custom_notes: string;
  ai_analysis?: AIStrategyAnalysis;
  teams_involved: string[]; // For filtering, e.g. ["7503", "9182", "6369"]
  recordings?: StrategyAudioRecording[];
  updated_at: number;
  updated_by: string;
  updated_by_name: string;
}

export interface StrategyAudioTacticalCommitment {
  stationOrTeam: string;
  phase: 'auto' | 'teleop' | 'endgame' | 'general';
  commitment: string;
}

export interface StrategyAudioSummary {
  shortSummary: string;
  keyDiscussionPoints: string[];
  tacticalCommitments: StrategyAudioTacticalCommitment[];
  allianceRisksOrContingencies: string[];
}

export interface StrategyAudioRecording {
  id: string;
  createdAt: number;
  durationSeconds: number;
  matchNumber: string;
  eventKey: string;
  title: string;
  audioBlobUrl?: string; // In-memory playback URL
  audioBase64?: string; // Stored audio base64 or audio data
  mimeType: string;
  fileSizeBytes?: number;
  transcript?: string;
  aiSummary?: StrategyAudioSummary;
  analyzedAt?: number;
  recordedBy?: string;
}



