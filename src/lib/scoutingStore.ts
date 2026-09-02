import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  getDocs,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from './firebase';
import { 
  ScoutingRecord, 
  MatchScoutingState, 
  calculateOverallRating, 
  TBATeam, 
  TeamAggregatedStats 
} from '../types';

export const SCOUTING_COLLECTION = 'scouting_data_2026';
const LOCAL_STORAGE_KEY = 'radicubs_scouting_records_v1';
const PENDING_STORAGE_KEY = 'radicubs_pending_sync_v1';

// Seed demo data for rapid testing & immediate rich pit/dashboard display
export const INITIAL_DEMO_RECORDS: ScoutingRecord[] = [
  {
    id: 'demo-7503-1',
    match_number: 'Q3',
    team_number: '7503',
    auto_moved: true,
    auto_climbed_lvl1: true,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 8,
    teleop_climbed: true,
    teleop_fuel_scored: 24,
    driver_skill: 5,
    defense_rating: 4,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'Flawless swerve autonomous. High release rate into upper hub. Reliable 6-second endgame traverse.',
    overall_rating: 94,
    scouted_by: 'Austin B. (Lead Scouter)',
    timestamp: Date.now() - 3600000 * 5,
    alliance_color: 'red',
    alliance_station: 'Red 1'
  },
  {
    id: 'demo-7503-2',
    match_number: 'Q7',
    team_number: '7503',
    auto_moved: true,
    auto_climbed_lvl1: true,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 10,
    teleop_climbed: true,
    teleop_fuel_scored: 26,
    driver_skill: 5,
    defense_rating: 4,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'High-speed cycle times under 14s. Outstanding intake durability under bumper contact.',
    overall_rating: 98,
    scouted_by: 'Sarah M.',
    timestamp: Date.now() - 3600000 * 3,
    alliance_color: 'red',
    alliance_station: 'Red 1'
  },
  {
    id: 'demo-7503-3',
    match_number: 'Q12',
    team_number: '7503',
    auto_moved: true,
    auto_climbed_lvl1: true,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 7,
    teleop_climbed: true,
    teleop_fuel_scored: 22,
    driver_skill: 4,
    defense_rating: 5,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'Played smart counter-defense when pin-trapped, still achieved level 2 climb.',
    overall_rating: 91,
    scouted_by: 'Kyle T.',
    timestamp: Date.now() - 3600000 * 1,
    alliance_color: 'blue',
    alliance_station: 'Blue 2'
  },
  {
    id: 'demo-148-1',
    match_number: 'Q1',
    team_number: '148',
    auto_moved: true,
    auto_climbed_lvl1: true,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 9,
    teleop_climbed: true,
    teleop_fuel_scored: 28,
    driver_skill: 5,
    defense_rating: 4,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'Robowranglers classic black aesthetic. Blazing fast turret target lock.',
    overall_rating: 97,
    scouted_by: 'Sarah M.',
    timestamp: Date.now() - 3600000 * 6,
    alliance_color: 'red',
    alliance_station: 'Red 2'
  },
  {
    id: 'demo-148-2',
    match_number: 'Q6',
    team_number: '148',
    auto_moved: true,
    auto_climbed_lvl1: true,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 8,
    teleop_climbed: true,
    teleop_fuel_scored: 25,
    driver_skill: 5,
    defense_rating: 4,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'Very consistent shooting from wing line. Clean autonomous routine.',
    overall_rating: 93,
    scouted_by: 'Austin B.',
    timestamp: Date.now() - 3600000 * 4,
    alliance_color: 'blue',
    alliance_station: 'Blue 1'
  },
  {
    id: 'demo-118-1',
    match_number: 'Q2',
    team_number: '118',
    auto_moved: true,
    auto_climbed_lvl1: true,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 10,
    teleop_climbed: true,
    teleop_fuel_scored: 30,
    driver_skill: 5,
    defense_rating: 4,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'Robonauts signature gold finish. Incredible shooter accuracy.',
    overall_rating: 99,
    scouted_by: 'Kyle T.',
    timestamp: Date.now() - 3600000 * 5,
    alliance_color: 'blue',
    alliance_station: 'Blue 3'
  },
  {
    id: 'demo-3310-1',
    match_number: 'Q2',
    team_number: '3310',
    auto_moved: true,
    auto_climbed_lvl1: false,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 6,
    teleop_climbed: true,
    teleop_fuel_scored: 20,
    driver_skill: 4,
    defense_rating: 4,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: false,
    is_disabled: false,
    comments: 'Solid cycles, consistent mid-range shooter.',
    overall_rating: 83,
    scouted_by: 'Sarah M.',
    timestamp: Date.now() - 3600000 * 5,
    alliance_color: 'red',
    alliance_station: 'Red 1'
  },
  {
    id: 'demo-5417-1',
    match_number: 'Q4',
    team_number: '5417',
    auto_moved: true,
    auto_climbed_lvl1: true,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 5,
    teleop_climbed: true,
    teleop_fuel_scored: 18,
    driver_skill: 4,
    defense_rating: 5,
    playstyle: 'Defense',
    ground_pickup: true,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'Heavy defensive pushing power, pinned opposing alliance scorer in neutral zone.',
    overall_rating: 84,
    scouted_by: 'Austin B.',
    timestamp: Date.now() - 3600000 * 4,
    alliance_color: 'blue',
    alliance_station: 'Blue 2'
  },
  {
    id: 'demo-6357-1',
    match_number: 'Q5',
    team_number: '6357',
    auto_moved: true,
    auto_climbed_lvl1: false,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 4,
    teleop_climbed: true,
    teleop_fuel_scored: 16,
    driver_skill: 4,
    defense_rating: 4,
    playstyle: 'Feeds',
    ground_pickup: true,
    outpost_pickup: false,
    is_disabled: false,
    comments: 'Great feeding capability across source line to alliance partner.',
    overall_rating: 79,
    scouted_by: 'Kyle T.',
    timestamp: Date.now() - 3600000 * 3,
    alliance_color: 'red',
    alliance_station: 'Red 3'
  },
  {
    id: 'demo-2714-1',
    match_number: 'Q3',
    team_number: '2714',
    auto_moved: true,
    auto_climbed_lvl1: false,
    auto_picked_up_fuel: false,
    auto_fuel_scored: 2,
    teleop_climbed: false,
    teleop_fuel_scored: 12,
    driver_skill: 3,
    defense_rating: 4,
    playstyle: 'Defense',
    ground_pickup: false,
    outpost_pickup: true,
    is_disabled: false,
    comments: 'Effective half-court defense, bumped intake late game.',
    overall_rating: 61,
    scouted_by: 'Sarah M.',
    timestamp: Date.now() - 3600000 * 5,
    alliance_color: 'blue',
    alliance_station: 'Blue 1'
  },
  {
    id: 'demo-4206-1',
    match_number: 'Q8',
    team_number: '4206',
    auto_moved: true,
    auto_climbed_lvl1: false,
    auto_picked_up_fuel: true,
    auto_fuel_scored: 3,
    teleop_climbed: true,
    teleop_fuel_scored: 14,
    driver_skill: 3,
    defense_rating: 3,
    playstyle: 'Cycles',
    ground_pickup: true,
    outpost_pickup: false,
    is_disabled: false,
    comments: 'Good intake mechanism, slightly cautious driving around congested amp zone.',
    overall_rating: 71,
    scouted_by: 'Austin B.',
    timestamp: Date.now() - 3600000 * 2,
    alliance_color: 'red',
    alliance_station: 'Red 2'
  },
  {
    id: 'demo-9140-1',
    match_number: 'Q7',
    team_number: '9140',
    auto_moved: false,
    auto_climbed_lvl1: false,
    auto_picked_up_fuel: false,
    auto_fuel_scored: 0,
    teleop_climbed: false,
    teleop_fuel_scored: 4,
    driver_skill: 2,
    defense_rating: 2,
    playstyle: 'Defense',
    ground_pickup: false,
    outpost_pickup: false,
    is_disabled: true,
    comments: 'Bumper fabric tore on collision, lost CAN bus communication midway through teleop.',
    overall_rating: 15,
    scouted_by: 'Kyle T.',
    timestamp: Date.now() - 3600000 * 3,
    alliance_color: 'blue',
    alliance_station: 'Blue 3'
  }
];

// Helper: load local storage
export function getLocalRecords(): ScoutingRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      // Seed default demo records to localStorage on first run
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_RECORDS));
      return INITIAL_DEMO_RECORDS;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading local scouting records', err);
    return INITIAL_DEMO_RECORDS;
  }
}

export function saveLocalRecords(records: ScoutingRecord[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.error('Failed to save to local storage', err);
  }
}

export function getPendingSyncRecords(): ScoutingRecord[] {
  try {
    const raw = localStorage.getItem(PENDING_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function savePendingSyncRecords(records: ScoutingRecord[]) {
  try {
    localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.error('Failed to save pending records', err);
  }
}

// Real-time Firestore subscriber for /dashboard and /pit
export function subscribeToScoutingData(
  onUpdate: (records: ScoutingRecord[]) => void,
  onError?: (error: Error) => void
) {
  let isUnsubscribed = false;
  
  try {
    const q = query(collection(db, SCOUTING_COLLECTION), orderBy('timestamp', 'desc'));
    
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (isUnsubscribed) return;
        const firestoreRecords: ScoutingRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as any;
          firestoreRecords.push({
            ...data,
            id: docSnap.id,
            timestamp: typeof data.timestamp === 'number' 
              ? data.timestamp 
              : data.timestamp?.toMillis ? data.timestamp.toMillis() : Date.now()
          });
        });

        // Merge with local records (avoiding duplicates by id or match+team)
        const local = getLocalRecords();
        const mergedMap = new Map<string, ScoutingRecord>();
        
        // Add fallback / local records first
        local.forEach((rec) => {
          const key = rec.id || `${rec.match_number}_${rec.team_number}_${rec.timestamp}`;
          mergedMap.set(key, rec);
        });

        // Overlay real Firestore records
        firestoreRecords.forEach((rec) => {
          const key = rec.id || `${rec.match_number}_${rec.team_number}_${rec.timestamp}`;
          mergedMap.set(key, { ...rec, synced_to_cloud: true });
        });

        const combined = Array.from(mergedMap.values()).sort((a, b) => b.timestamp - a.timestamp);
        saveLocalRecords(combined);
        onUpdate(combined);
      },
      (err) => {
        console.warn('Firestore onSnapshot listener error, falling back to local store:', err);
        // Fallback to local store if offline
        const local = getLocalRecords();
        onUpdate(local);
        if (onError) onError(err);
      }
    );

    return () => {
      isUnsubscribed = true;
      unsubscribe();
    };
  } catch (err: any) {
    console.warn('Could not establish Firestore listener, using local store:', err);
    const local = getLocalRecords();
    onUpdate(local);
    return () => {};
  }
}

// Submits a single scouting entry
export async function submitScoutingData(
  state: MatchScoutingState,
  scouterName = 'Radicubs Scouter',
  stationInfo?: { color?: 'red' | 'blue'; station?: string }
): Promise<{ success: boolean; mode: 'cloud' | 'offline'; overallRating: number; record: ScoutingRecord }> {
  const overallRating = calculateOverallRating(state);
  
  const record: ScoutingRecord = {
    ...state,
    overall_rating: overallRating,
    scouted_by: scouterName,
    timestamp: Date.now(),
    alliance_color: stationInfo?.color,
    alliance_station: stationInfo?.station,
    synced_to_cloud: false
  };

  // 1. Always write to local history first for 100% offline safety
  const currentLocal = getLocalRecords();
  const updatedLocal = [record, ...currentLocal];
  saveLocalRecords(updatedLocal);

  // 2. Attempt Firestore cloud sync
  if (navigator.onLine) {
    try {
      const docRef = await addDoc(collection(db, SCOUTING_COLLECTION), {
        ...record,
        timestamp: record.timestamp,
        created_at_server: serverTimestamp()
      });
      record.id = docRef.id;
      record.synced_to_cloud = true;

      // Update in local records with Firestore ID
      const syncedLocal = updatedLocal.map(r => r.timestamp === record.timestamp ? { ...r, id: docRef.id, synced_to_cloud: true } : r);
      saveLocalRecords(syncedLocal);

      return { success: true, mode: 'cloud', overallRating, record };
    } catch (err) {
      console.warn('Firestore cloud write failed (offline or network error), queued locally:', err);
    }
  }

  // 3. If offline or failed, add to pending queue
  const pending = getPendingSyncRecords();
  savePendingSyncRecords([record, ...pending]);

  return { success: true, mode: 'offline', overallRating, record };
}

// Sync pending offline records when online
export async function syncPendingRecords(): Promise<number> {
  const pending = getPendingSyncRecords();
  if (!pending.length || !navigator.onLine) return 0;

  let syncedCount = 0;
  const remaining: ScoutingRecord[] = [];

  for (const item of pending) {
    try {
      await addDoc(collection(db, SCOUTING_COLLECTION), {
        ...item,
        created_at_server: serverTimestamp()
      });
      syncedCount++;
    } catch (err) {
      console.warn('Failed to sync item:', item, err);
      remaining.push(item);
    }
  }

  savePendingSyncRecords(remaining);
  return syncedCount;
}

// Calculate team aggregated statistics for Strategy Dashboard & Pit Leaderboard
export function aggregateTeamStats(
  records: ScoutingRecord[], 
  teamsList: TBATeam[] = []
): TeamAggregatedStats[] {
  // Map of team_number string -> list of records
  const teamRecordsMap = new Map<string, ScoutingRecord[]>();

  records.forEach((r) => {
    const tNum = String(r.team_number).trim();
    if (!tNum) return;
    const list = teamRecordsMap.get(tNum) || [];
    list.push(r);
    teamRecordsMap.set(tNum, list);
  });

  // Also include teams from teamsList that haven't been scouted yet (0 matches)
  teamsList.forEach((t) => {
    const tNum = String(t.team_number).trim();
    if (!teamRecordsMap.has(tNum)) {
      teamRecordsMap.set(tNum, []);
    }
  });

  const teamNameLookup = new Map<string, { nickname: string; city: string; state: string }>();
  teamsList.forEach((t) => {
    teamNameLookup.set(String(t.team_number), {
      nickname: t.nickname || t.name,
      city: t.city,
      state: t.state_prov
    });
  });

  const results: TeamAggregatedStats[] = [];

  teamRecordsMap.forEach((teamRecords, teamNum) => {
    const tbaInfo = teamNameLookup.get(teamNum);
    const teamName = tbaInfo?.nickname || (teamNum === '7503' ? 'Radicubs' : `Team ${teamNum}`);

    if (teamRecords.length === 0) {
      results.push({
        team_number: teamNum,
        team_name: teamName,
        city: tbaInfo?.city,
        state_prov: tbaInfo?.state,
        matches_scouted: 0,
        avg_overall_rating: 0,
        highest_overall_rating: 0,
        avg_driver_skill: 0,
        avg_defense_rating: 0,
        total_fuel_scored: 0,
        avg_total_fuel: 0,
        avg_auto_fuel: 0,
        avg_teleop_fuel: 0,
        auto_move_rate: 0,
        auto_climb_rate: 0,
        teleop_climb_rate: 0,
        disabled_count: 0,
        ground_pickup_rate: 0,
        outpost_pickup_rate: 0,
        dominant_playstyle: 'Cycles',
        records: []
      });
      return;
    }

    const n = teamRecords.length;
    let sumOverall = 0;
    let maxOverall = 0;
    let sumDriver = 0;
    let sumDefense = 0;
    let sumAutoFuel = 0;
    let sumTeleopFuel = 0;
    let autoMoveCount = 0;
    let autoClimbCount = 0;
    let teleopClimbCount = 0;
    let disabledCount = 0;
    let groundPickupCount = 0;
    let outpostPickupCount = 0;

    const playstyles: Record<string, number> = { Cycles: 0, Feeds: 0, Defense: 0 };

    teamRecords.forEach((r) => {
      const overall = r.overall_rating ?? calculateOverallRating(r);
      sumOverall += overall;
      if (overall > maxOverall) maxOverall = overall;
      sumDriver += Number(r.driver_skill) || 0;
      sumDefense += Number(r.defense_rating) || 0;
      sumAutoFuel += Number(r.auto_fuel_scored) || 0;
      sumTeleopFuel += Number(r.teleop_fuel_scored) || 0;

      if (r.auto_moved) autoMoveCount++;
      if (r.auto_climbed_lvl1) autoClimbCount++;
      if (r.teleop_climbed) teleopClimbCount++;
      if (r.is_disabled) disabledCount++;
      if (r.ground_pickup) groundPickupCount++;
      if (r.outpost_pickup) outpostPickupCount++;

      if (r.playstyle) {
        playstyles[r.playstyle] = (playstyles[r.playstyle] || 0) + 1;
      }
    });

    // Find dominant playstyle
    let dominant: 'Cycles' | 'Feeds' | 'Defense' = 'Cycles';
    let maxPlayCount = -1;
    (['Cycles', 'Feeds', 'Defense'] as const).forEach((ps) => {
      if ((playstyles[ps] || 0) > maxPlayCount) {
        maxPlayCount = playstyles[ps];
        dominant = ps;
      }
    });

    const totalFuel = sumAutoFuel + sumTeleopFuel;

    results.push({
      team_number: teamNum,
      team_name: teamName,
      city: tbaInfo?.city,
      state_prov: tbaInfo?.state,
      matches_scouted: n,
      avg_overall_rating: Math.round((sumOverall / n) * 10) / 10,
      highest_overall_rating: maxOverall,
      avg_driver_skill: Math.round((sumDriver / n) * 10) / 10,
      avg_defense_rating: Math.round((sumDefense / n) * 10) / 10,
      total_fuel_scored: totalFuel,
      avg_total_fuel: Math.round((totalFuel / n) * 10) / 10,
      avg_auto_fuel: Math.round((sumAutoFuel / n) * 10) / 10,
      avg_teleop_fuel: Math.round((sumTeleopFuel / n) * 10) / 10,
      auto_move_rate: Math.round((autoMoveCount / n) * 100),
      auto_climb_rate: Math.round((autoClimbCount / n) * 100),
      teleop_climb_rate: Math.round((teleopClimbCount / n) * 100),
      disabled_count: disabledCount,
      ground_pickup_rate: Math.round((groundPickupCount / n) * 100),
      outpost_pickup_rate: Math.round((outpostPickupCount / n) * 100),
      dominant_playstyle: dominant,
      records: teamRecords.sort((a, b) => b.timestamp - a.timestamp)
    });
  });

  return results;
}
