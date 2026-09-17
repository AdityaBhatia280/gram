export interface MatchScoutingState {
  event_key?: string; // Current event key (e.g. '2026txfar')
  match_number: string;
  team_number: string; // Autofilled from TBA based on match_number
  
  // Auton (Pure factual actions - no point values shown to prevent bias)
  auto_moved: boolean; // Left starting line
  movement_status?: 'yes' | 'partial' | 'no'; // 'yes' = fully moved, 'partial' = moved a little / twitch, 'no' = did not move
  auto_climbed_lvl1: boolean; // Level 1 climb during autonomous
  auto_picked_up_fuel: boolean; // Picked up fuel during autonomous
  auto_fuel_scored: number; // Rough estimate of fuel pieces scored
  
  // Teleop
  teleop_climbed: boolean; // Successful climb achieved
  teleop_climb_level: number; // 0 = None, 1 = Level 1, 2 = Level 2, 3 = Level 3
  teleop_fuel_scored: number; // Rough estimate of fuel pieces scored
  
  // Subjective & Performance Ratings
  // Reliability: 1 = Dead on field, 2 = Moving then stopped / cant shoot, 3 = Moderate issues, 4 = Minimal hesitation, 5 = Flawless no issues
  reliability: number; 
  // Driver Skill: 1 = New drivers, 2 = Inconsistent, 3 = Like us (Radicubs), 4 = Fast/agile, 5 = World class elite
  driver_skill: number;
  // Defense Rating: 1 = Ineffective/none, 2 = Basic pushing, 3 = Solid, 4 = Strong, 5 = Elite lockdown
  defense_rating: number; 

  playstyle: 'Cycles' | 'Feeds' | 'Defense'; // Segmented Control
  ground_pickup: boolean;
  outpost_pickup: boolean;
  
  // Notes
  is_disabled: boolean; // Boolean flag for breakdown/damage
  breakdown_status?: 'none' | 'partial' | 'dead'; // 'none' = ran smoothly, 'partial' = mechanism broke / impaired, 'dead' = completely stopped
  comments: string;
}

export const initialMatchState: MatchScoutingState = {
  event_key: '2026txfar',
  match_number: '',
  team_number: '',
  
  // Auton
  auto_moved: true,
  movement_status: 'yes',
  auto_climbed_lvl1: false,
  auto_picked_up_fuel: false,
  auto_fuel_scored: 0,
  
  // Teleop
  teleop_climbed: false,
  teleop_climb_level: 0,
  teleop_fuel_scored: 0,
  
  // Subjective Ratings
  reliability: 5,
  driver_skill: 3,
  defense_rating: 1,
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
}

export function calculateOverallRating(state: MatchScoutingState): number {
  let score = 0;
  
  // Did they move ('yes' = 20, 'partial' = 10, 'no' = 0)
  if (state.movement_status === 'yes' || (!state.movement_status && state.auto_moved)) {
    score += 20;
  } else if (state.movement_status === 'partial') {
    score += 10;
  }

  // Driver Skill (1-5 stars -> up to 35 pts)
  const driverStars = Math.min(5, Math.max(1, Number(state.driver_skill) || 3));
  score += driverStars * 7;
  
  // Defense Rating (1-5 stars -> up to 25 pts)
  const defenseStars = Math.min(5, Math.max(1, Number(state.defense_rating) || 1));
  score += defenseStars * 5;
  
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
  pathing: PickListItem[]; // Best pathing / cycle flow robots
  updated_at?: number;
  updated_by?: string;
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
  movement_rate?: number;
  breakdown_rate?: number;
  breakdowns_reported?: number;
}

export type UserRole = 'admin' | 'strategist' | 'pit' | 'scouter' | 'pending';
export type UserStatus = 'approved' | 'pending' | 'rejected';

export const SUPER_ADMIN_EMAIL = 'adityabhatia280@gmail.com';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  status: UserStatus;
  requestedRole?: UserRole;
  canViewPickList?: boolean; // Admin can toggle access for specific scouts/strategists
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
  canAccessPickList: boolean;
  canManagePermissions: boolean;
  badgeLabel: string;
  missionDescription: string;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissionConfig> = {
  admin: {
    canAccessScout: true,
    canAccessPit: true,
    canAccessStrategy: true,
    canAccessPickList: true,
    canManagePermissions: true,
    badgeLabel: 'Strategist',
    missionDescription: 'Full access: match scouting, pit monitor, telemetry, picklist ranking, and team roster management.'
  },
  strategist: {
    canAccessScout: true,
    canAccessPit: true,
    canAccessStrategy: true,
    canAccessPickList: false, // By default restricted to admin unless admin grants access
    canManagePermissions: false,
    badgeLabel: 'Strategist',
    missionDescription: 'Analytics access: match scouting, pit monitor, team comparisons, and telemetry.'
  },
  pit: {
    canAccessScout: false,
    canAccessPit: true,
    canAccessStrategy: false,
    canAccessPickList: false,
    canManagePermissions: false,
    badgeLabel: 'Pit Crew',
    missionDescription: 'Pit Station: real-time event webcast, live leaderboard, and team schedule tracking.'
  },
  scouter: {
    canAccessScout: true,
    canAccessPit: false,
    canAccessStrategy: false,
    canAccessPickList: false,
    canManagePermissions: false,
    badgeLabel: 'Scouter',
    missionDescription: 'Stand Scouting Station: rapid match scouting and scoring entry.'
  },
  pending: {
    canAccessScout: false,
    canAccessPit: false,
    canAccessStrategy: false,
    canAccessPickList: false,
    canManagePermissions: false,
    badgeLabel: 'Pending Approval',
    missionDescription: 'Awaiting role authorization from team leadership.'
  }
};
