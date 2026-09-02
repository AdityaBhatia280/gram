export interface MatchScoutingState {
  match_number: string;
  team_number: string; // Autofilled from TBA based on match_number
  
  // Auton
  auto_moved: boolean; // Checkbox/Toggle
  auto_climbed_lvl1: boolean; // Checkbox/Toggle
  auto_picked_up_fuel: boolean; // Checkbox/Toggle
  auto_fuel_scored: number; // Modified via 1/5/10 buttons
  
  // Teleop
  teleop_climbed: boolean; // Checkbox/Toggle
  teleop_fuel_scored: number; // Modified via 1/5/10 buttons
  
  // Subjective Ratings
  driver_skill: number; // 5-Star Rating component
  defense_rating: number; // 5-Star Rating component
  playstyle: 'Cycles' | 'Feeds' | 'Defense'; // Segmented Control
  ground_pickup: boolean;
  outpost_pickup: boolean;
  
  // Notes
  is_disabled: boolean; // Boolean flag for breakdown/damage
  comments: string;
}

export const initialMatchState: MatchScoutingState = {
  match_number: '',
  team_number: '',
  
  // Auton
  auto_moved: false,
  auto_climbed_lvl1: false,
  auto_picked_up_fuel: false,
  auto_fuel_scored: 0,
  
  // Teleop
  teleop_climbed: false,
  teleop_fuel_scored: 0,
  
  // Subjective Ratings
  driver_skill: 3,
  defense_rating: 3,
  playstyle: 'Cycles',
  ground_pickup: false,
  outpost_pickup: false,
  
  // Notes
  is_disabled: false,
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
  
  // Auton
  if (state.auto_moved) score += 5;
  if (state.auto_climbed_lvl1) score += 5;
  score += (Number(state.auto_fuel_scored) || 0) * 2;
  
  // Teleop
  if (state.teleop_climbed) score += 15;
  score += (Number(state.teleop_fuel_scored) || 0) * 1;
  
  // Subjective Ratings
  // Driver Skill: (stars * 6) pts (Max 30)
  const driverStars = Math.min(5, Math.max(1, Number(state.driver_skill) || 3));
  score += driverStars * 6;
  
  // Defense Rating: (stars * 4) pts (Max 20)
  const defenseStars = Math.min(5, Math.max(1, Number(state.defense_rating) || 3));
  score += defenseStars * 4;
  
  // Disabled/Broken: -25 pts
  if (state.is_disabled) {
    score -= 25;
  }
  
  // Clamp total between 0 and 100
  return Math.min(100, Math.max(0, Math.round(score)));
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

export interface TeamAggregatedStats {
  team_number: string;
  team_name: string;
  city?: string;
  state_prov?: string;
  matches_scouted: number;
  avg_overall_rating: number;
  highest_overall_rating: number;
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
  createdAt: number;
  lastLoginAt?: number;
  approvedAt?: number;
  approvedBy?: string;
}

export interface RolePermissionConfig {
  canAccessScout: boolean;
  canAccessPit: boolean;
  canAccessStrategy: boolean;
  canManagePermissions: boolean;
  badgeLabel: string;
  missionDescription: string;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissionConfig> = {
  admin: {
    canAccessScout: true,
    canAccessPit: true,
    canAccessStrategy: true,
    canManagePermissions: true,
    badgeLabel: 'Admin / Lead',
    missionDescription: 'Full access: manage team roles, approve access, review strategy & pit telemetry.'
  },
  strategist: {
    canAccessScout: true,
    canAccessPit: true,
    canAccessStrategy: true,
    canManagePermissions: false,
    badgeLabel: 'Strategist',
    missionDescription: 'Full analytics access: match scouting, pit monitor, picklist ranking, and telemetry.'
  },
  pit: {
    canAccessScout: false,
    canAccessPit: true,
    canAccessStrategy: false,
    canManagePermissions: false,
    badgeLabel: 'Pit Crew',
    missionDescription: 'Pit Station: real-time event webcast, live leaderboard, and team schedule tracking.'
  },
  scouter: {
    canAccessScout: true,
    canAccessPit: false,
    canAccessStrategy: false,
    canManagePermissions: false,
    badgeLabel: 'Scouter',
    missionDescription: 'Stand Scouting Station: rapid match scouting, scoring entry, and offline QR sync.'
  },
  pending: {
    canAccessScout: false,
    canAccessPit: false,
    canAccessStrategy: false,
    canManagePermissions: false,
    badgeLabel: 'Pending Approval',
    missionDescription: 'Awaiting role authorization from team leadership.'
  }
};
