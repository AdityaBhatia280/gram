import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { db, sanitizeForFirestore } from './firebase';
import { 
  ScoutingRecord, 
  MatchScoutingState, 
  calculateOverallRating, 
  TBATeam, 
  TeamAggregatedStats,
  EventPickLists,
  TBAEventRankings,
  TBAEventOPRs,
  TBARankingItem,
  ScoutAssignment,
  RobotArchetype,
  MovementOption,
  PitDisplayConfig
} from '../types';
import { getActiveEventKey } from './tbaApi';

export const SCOUTING_COLLECTION = 'scouting_data_2026';
export const PICKLISTS_COLLECTION = 'alliance_picklists_2026';
export const ASSIGNMENTS_COLLECTION = 'scouting_assignments_2026';
const LOCAL_STORAGE_KEY = 'radicubs_scouting_records_v2';
const ASSIGNMENTS_LOCAL_KEY = 'radicubs_scouting_assignments_v1';
const IMPERSONATION_KEY = 'radicubs_test_team_impersonation';

// App-wide testing mode: Impersonate another team
export function getImpersonatedTeam(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(IMPERSONATION_KEY) || null;
}

export function setImpersonatedTeam(teamNumber: string | null): void {
  if (typeof window === 'undefined') return;
  if (!teamNumber || !teamNumber.trim()) {
    localStorage.removeItem(IMPERSONATION_KEY);
  } else {
    localStorage.setItem(IMPERSONATION_KEY, teamNumber.trim().replace(/\D/g, ''));
  }
  window.dispatchEvent(new CustomEvent('teamImpersonationChanged', { detail: teamNumber }));
}

export function getActiveHomeTeam(): string {
  const imp = getImpersonatedTeam();
  return imp && imp.trim() ? imp.trim() : '7503';
}

export function isImpersonating(): boolean {
  const imp = getImpersonatedTeam();
  return Boolean(imp && imp.trim() && imp.trim() !== '7503');
}

export const KNOWN_TEAM_NICKNAMES: Record<string, string> = {
  '7503': 'Radicubs',
  '254': 'The Cheesy Poofs',
  '118': 'The Robonauts',
  '148': 'Robowranglers',
  '1678': 'Citrus Circuits',
  '3310': 'Black Hawk Robotics',
  '6357': 'The Spring Konstant',
  '2056': 'OP Robotics',
  '1690': 'Orbit',
  '1323': 'MadTown Robotics',
  '971': 'Spartan Robotics',
  '973': 'Greybots',
  '27': 'Team RUSH',
  '33': 'Killer Bees',
  '67': 'The HOT Team',
  '111': 'WildStang',
  '2481': 'Roboteers',
  '179': 'Children of the Swamp',
  '4414': 'HighTide',
  '2910': 'Jack in the Bot'
};

export function getActiveHomeTeamName(): string {
  const home = getActiveHomeTeam();
  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem(`team_name_${home}`);
    if (cached) return cached;
  }
  return KNOWN_TEAM_NICKNAMES[home] || `Team ${home}`;
}

export function setActiveHomeTeamName(teamNumber: string, nickname: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(`team_name_${teamNumber}`, nickname);
}

// Pit Monitor Display Widgets & Configurations
const PIT_CONFIG_KEY = 'frcscout_pit_display_config';

export const DEFAULT_PIT_DISPLAY_CONFIG: PitDisplayConfig = {
  slot1: { widget: 'current_qual_match', isPinned: false },
  slot2: { widget: 'our_next_match', isPinned: true },
  slot3: { widget: 'next_qual_match', isPinned: false },
  cycleIntervalSeconds: 8,
};

export function getPitDisplayConfig(): PitDisplayConfig {
  if (typeof window === 'undefined') return DEFAULT_PIT_DISPLAY_CONFIG;
  try {
    const raw = localStorage.getItem(PIT_CONFIG_KEY);
    if (!raw) return DEFAULT_PIT_DISPLAY_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      slot1: parsed.slot1 || DEFAULT_PIT_DISPLAY_CONFIG.slot1,
      slot2: parsed.slot2 || DEFAULT_PIT_DISPLAY_CONFIG.slot2,
      slot3: parsed.slot3 || DEFAULT_PIT_DISPLAY_CONFIG.slot3,
      cycleIntervalSeconds: parsed.cycleIntervalSeconds || 8
    };
  } catch {
    return DEFAULT_PIT_DISPLAY_CONFIG;
  }
}

export function savePitDisplayConfig(config: PitDisplayConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PIT_CONFIG_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent('pitDisplayConfigChanged', { detail: config }));
  } catch (err) {
    console.error('Failed to save pit display config', err);
  }
}

// Clean local cache storage (strictly for fast immediate UI rendering without demo clutter)
export function getLocalRecords(): ScoutingRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to parse local scouting cache', err);
    return [];
  }
}

export function saveLocalRecords(records: ScoutingRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.error('Failed to save local scouting cache', err);
  }
}

export function clearLocalScoutingRecords(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(LOCAL_STORAGE_KEY);
}

// Cloud-first stubs (all records sync instantly to Firestore; offline queue is retired)
export function getPendingSyncRecords(): ScoutingRecord[] {
  return [];
}
export async function syncPendingRecords(): Promise<number> {
  return 0;
}

/**
 * Real-time listener for scouting data in Firestore
 * Real-time Firestore sync with local fallback cache
 */
export function subscribeToScoutingData(
  eventKeyOrCb: string | ((records: ScoutingRecord[]) => void),
  callbackOrError?: ((records: ScoutingRecord[]) => void) | ((err: Error) => void),
  onError?: (err: Error) => void
): () => void {
  let eventKey: string = '';
  let onUpdate: (records: ScoutingRecord[]) => void;
  let errorHandler: ((err: Error) => void) | undefined = onError;

  if (typeof eventKeyOrCb === 'function') {
    onUpdate = eventKeyOrCb;
    errorHandler = callbackOrError as any;
    eventKey = getActiveEventKey();
  } else {
    eventKey = eventKeyOrCb || getActiveEventKey();
    onUpdate = (callbackOrError as (records: ScoutingRecord[]) => void) || (() => {});
  }

  // Always emit current local cache immediately
  const local = getLocalRecords();
  const filteredLocal = eventKey 
    ? local.filter(r => !r.event_key || r.event_key === eventKey) 
    : local;
  onUpdate(filteredLocal);

  try {
    const q = query(
      collection(db, SCOUTING_COLLECTION),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const cloudRecords: ScoutingRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as ScoutingRecord;
          cloudRecords.push({
            ...data,
            id: docSnap.id,
            synced_to_cloud: true
          });
        });

        // Filter by active event key if present
        const filtered = eventKey
          ? cloudRecords.filter(r => !r.event_key || r.event_key === eventKey)
          : cloudRecords;

        // Update local cache
        saveLocalRecords(cloudRecords);
        onUpdate(filtered);
      },
      (err) => {
        console.warn('Firestore live listener notice (falling back to cache):', err);
        if (errorHandler) errorHandler(err);
      }
    );

    return unsubscribe;
  } catch (err: any) {
    console.warn('Error setting up Firestore subscription:', err);
    return () => {};
  }
}

/**
 * Direct cloud submission for match scouting
 */
export async function submitScoutingData(
  state: MatchScoutingState,
  scouterName: string,
  stationInfo?: { station: string; color: 'red' | 'blue' }
): Promise<{ success: boolean; overallRating: number; record: ScoutingRecord }> {
  const currentEventKey = state.event_key || getActiveEventKey();
  const overallRating = calculateOverallRating(state);

  const record: ScoutingRecord = {
    ...state,
    event_key: currentEventKey,
    reliability: Number(state.reliability) || 5,
    driver_skill: Number(state.driver_skill) || 3,
    defense_rating: Number(state.defense_rating) || 3,
    overall_rating: overallRating,
    scouted_by: scouterName.trim() || 'Radicubs Scouter',
    timestamp: Date.now(),
    alliance_station: stationInfo?.station,
    alliance_color: stationInfo?.color,
    synced_to_cloud: true
  };

  // 1. Submit directly to Firestore
  try {
    const docRef = await addDoc(collection(db, SCOUTING_COLLECTION), sanitizeForFirestore({
      ...record,
      created_at_server: serverTimestamp()
    }));
    record.id = docRef.id;
  } catch (err) {
    console.error('Firestore submission error:', err);
    record.synced_to_cloud = false;
  }

  // 2. Update local storage cache
  const existing = getLocalRecords();
  const updated = [record, ...existing.filter(r => r.timestamp !== record.timestamp)];
  saveLocalRecords(updated);

  return { success: true, overallRating, record };
}

/**
 * Calculate team aggregated statistics for Strategy Dashboard & Pit Leaderboard
 */
export function aggregateTeamStats(
  records: ScoutingRecord[], 
  teamsList: TBATeam[] = [],
  tbaRankings?: TBAEventRankings | null,
  tbaOPRs?: TBAEventOPRs | null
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

  // Also include teams from teamsList that haven't been scouted yet
  teamsList.forEach((t) => {
    const tNum = String(t.team_number).trim();
    if (tNum && !teamRecordsMap.has(tNum)) {
      teamRecordsMap.set(tNum, []);
    }
  });

  // Also ensure any team present in TBA rankings is included
  if (tbaRankings?.rankings) {
    tbaRankings.rankings.forEach(r => {
      const cleanNum = r.team_key.replace(/^frc/, '').trim();
      if (cleanNum && !teamRecordsMap.has(cleanNum)) {
        teamRecordsMap.set(cleanNum, []);
      }
    });
  }

  // Also ensure any team present in TBA OPRs is included
  if (tbaOPRs?.oprs) {
    Object.keys(tbaOPRs.oprs).forEach(k => {
      const cleanNum = k.replace(/^frc/, '').trim();
      if (cleanNum && !teamRecordsMap.has(cleanNum)) {
        teamRecordsMap.set(cleanNum, []);
      }
    });
  }

  const teamNameLookup = new Map<string, { nickname: string; city: string; state: string }>();
  teamsList.forEach((t) => {
    teamNameLookup.set(String(t.team_number), {
      nickname: t.nickname || t.name,
      city: t.city,
      state: t.state_prov
    });
  });

  // Build ranking and OPR lookup maps
  const rankMap = new Map<string, TBARankingItem>();
  if (tbaRankings?.rankings) {
    tbaRankings.rankings.forEach(r => {
      const cleanNum = r.team_key.replace(/^frc/, '').trim();
      rankMap.set(cleanNum, r);
    });
  }

  const oprMap = new Map<string, number>();
  const dprMap = new Map<string, number>();
  if (tbaOPRs) {
    if (tbaOPRs.oprs) {
      Object.entries(tbaOPRs.oprs).forEach(([k, v]) => {
        oprMap.set(k.replace(/^frc/, '').trim(), Math.round(v * 10) / 10);
      });
    }
    if (tbaOPRs.dprs) {
      Object.entries(tbaOPRs.dprs).forEach(([k, v]) => {
        dprMap.set(k.replace(/^frc/, '').trim(), Math.round(v * 10) / 10);
      });
    }
  }

  const results: TeamAggregatedStats[] = [];

  teamRecordsMap.forEach((teamRecords, teamNum) => {
    const tbaInfo = teamNameLookup.get(teamNum);
    const teamName = tbaInfo?.nickname || (teamNum === '7503' ? 'Radicubs' : `Team ${teamNum}`);

    const rankObj = rankMap.get(teamNum);
    const tbaRank = rankObj?.rank;
    const tbaRecord = rankObj?.record 
      ? `${rankObj.record.wins}-${rankObj.record.losses}-${rankObj.record.ties}`
      : undefined;
    const tbaMatchesPlayed = rankObj?.matches_played;
    const tbaRP = rankObj?.sort_orders?.[0];
    const tbaOPR = oprMap.get(teamNum);
    const tbaDPR = dprMap.get(teamNum);

    if (teamRecords.length === 0) {
      results.push({
        team_number: teamNum,
        team_name: teamName,
        city: tbaInfo?.city,
        state_prov: tbaInfo?.state,
        matches_scouted: 0,
        avg_overall_rating: 0,
        highest_overall_rating: 0,
        avg_reliability: 0,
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
        breakdowns_reported: 0,
        ground_pickup_rate: 0,
        outpost_pickup_rate: 0,
        dominant_playstyle: 'Cycles',
        records: [],
        tba_rank: tbaRank,
        tba_record: tbaRecord,
        tba_opr: tbaOPR,
        tba_dpr: tbaDPR,
        tba_matches_played: tbaMatchesPlayed,
        tba_ranking_points: tbaRP,
        movement_rate: 0,
        breakdown_rate: 0
      });
      return;
    }

    const n = teamRecords.length;
    let sumOverall = 0;
    let maxOverall = 0;
    let sumReliability = 0;
    let sumDriver = 0;
    let sumDefense = 0;
    let defenseMatchesCount = 0;
    let noDefenseMatchesCount = 0;
    let sumAutoFuel = 0;
    let sumTeleopFuel = 0;
    let autoMoveCount = 0;
    let autoClimbCount = 0;
    let teleopClimbCount = 0;
    let disabledCount = 0;
    let groundPickupCount = 0;
    let outpostPickupCount = 0;
    let bumpOnlyCount = 0;

    const playstyles: Record<string, number> = { Cycles: 0, Feeds: 0, Defense: 0 };
    const archetypes: Record<RobotArchetype, number> = { turret: 0, big_drum: 0, small_drum: 0, single_shooter: 0, drive_base: 0 };

    teamRecords.forEach((r) => {
      const overall = r.overall_rating ?? calculateOverallRating(r);
      sumOverall += overall;
      if (overall > maxOverall) maxOverall = overall;
      sumReliability += Number(r.reliability) || 5;
      sumDriver += Number(r.driver_skill) || 3;
      
      // Defense rating: ignore matches where "no defense was played"
      if (r.no_defense_played) {
        noDefenseMatchesCount++;
      } else if (Number(r.defense_rating) > 0) {
        sumDefense += Number(r.defense_rating);
        defenseMatchesCount++;
      }

      sumAutoFuel += Number(r.auto_fuel_scored) || 0;
      sumTeleopFuel += Number(r.teleop_fuel_scored) || 0;

      // Auton movement: 1-4 or yes/partial count as moved; 5 or 'no' count as didn't move
      const didNotMove = r.movement_status === 'didnt_move' || r.movement_level === 5 || r.movement_status === 'no';
      if (!didNotMove) autoMoveCount++;

      if (r.auto_climbed_lvl1) autoClimbCount++;
      if (r.teleop_climbed) teleopClimbCount++;
      const didBreak = r.breakdown_status === 'dead' || (!r.breakdown_status && r.is_disabled);
      if (didBreak) disabledCount++;
      if (r.ground_pickup) groundPickupCount++;
      if (r.outpost_pickup) outpostPickupCount++;
      if (r.bump_only) bumpOnlyCount++;

      if (r.robot_archetype && archetypes[r.robot_archetype] !== undefined) {
        archetypes[r.robot_archetype]++;
      }

      if (r.playstyle) {
        playstyles[r.playstyle] = (playstyles[r.playstyle] || 0) + 1;
      }
    });

    let dominant: 'Cycles' | 'Feeds' | 'Defense' = 'Cycles';
    let maxPlayCount = -1;
    (['Cycles', 'Feeds', 'Defense'] as const).forEach((ps) => {
      if ((playstyles[ps] || 0) > maxPlayCount) {
        maxPlayCount = playstyles[ps];
        dominant = ps;
      }
    });

    let dominantArch: RobotArchetype | undefined = undefined;
    let maxArchCount = 0;
    (Object.keys(archetypes) as RobotArchetype[]).forEach(arch => {
      if (archetypes[arch] > maxArchCount) {
        maxArchCount = archetypes[arch];
        dominantArch = arch;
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
      avg_reliability: Math.round((sumReliability / n) * 10) / 10,
      avg_driver_skill: Math.round((sumDriver / n) * 10) / 10,
      avg_defense_rating: defenseMatchesCount > 0 ? Math.round((sumDefense / defenseMatchesCount) * 10) / 10 : 0,
      total_fuel_scored: totalFuel,
      avg_total_fuel: Math.round((totalFuel / n) * 10) / 10,
      avg_auto_fuel: Math.round((sumAutoFuel / n) * 10) / 10,
      avg_teleop_fuel: Math.round((sumTeleopFuel / n) * 10) / 10,
      auto_move_rate: Math.round((autoMoveCount / n) * 100),
      auto_climb_rate: Math.round((autoClimbCount / n) * 100),
      teleop_climb_rate: Math.round((teleopClimbCount / n) * 100),
      disabled_count: disabledCount,
      breakdowns_reported: disabledCount,
      ground_pickup_rate: Math.round((groundPickupCount / n) * 100),
      outpost_pickup_rate: Math.round((outpostPickupCount / n) * 100),
      dominant_playstyle: dominant,
      dominant_archetype: dominantArch,
      is_bump_only: bumpOnlyCount > 0 && (bumpOnlyCount / n) >= 0.5,
      no_defense_matches_count: noDefenseMatchesCount,
      records: teamRecords.sort((a, b) => b.timestamp - a.timestamp),
      tba_rank: tbaRank,
      tba_record: tbaRecord,
      tba_opr: tbaOPR,
      tba_dpr: tbaDPR,
      tba_matches_played: tbaMatchesPlayed,
      tba_ranking_points: tbaRP,
      movement_rate: Math.round((autoMoveCount / n) * 100),
      breakdown_rate: Math.round((disabledCount / n) * 100)
    });
  });

  return results;
}

/**
 * Real-time subscription to Alliance Pick Lists for an event
 */
export function subscribeToEventPickLists(
  eventKey: string,
  onUpdate: (picklists: EventPickLists) => void
): () => void {
  const initialEmpty: EventPickLists = {
    event_key: eventKey,
    scoring: [],
    defense: [],
    pathing: [],
    updated_at: Date.now()
  };

  try {
    const docRef = doc(db, PICKLISTS_COLLECTION, eventKey);
    return onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          onUpdate(docSnap.data() as EventPickLists);
        } else {
          onUpdate(initialEmpty);
        }
      },
      (err) => {
        console.warn('Picklists listener notice:', err);
        onUpdate(initialEmpty);
      }
    );
  } catch (err) {
    console.warn('Error subscribing to picklists:', err);
    onUpdate(initialEmpty);
    return () => {};
  }
}

/**
 * Save Alliance Pick Lists for an event to Firestore
 */
export async function saveEventPickLists(
  eventKey: string,
  picklists: {
    scoring: EventPickLists['scoring'];
    defense: EventPickLists['defense'];
    pathing: EventPickLists['pathing'];
  },
  userEmail: string
): Promise<void> {
  const docRef = doc(db, PICKLISTS_COLLECTION, eventKey);
  const dataToSave: EventPickLists = {
    event_key: eventKey,
    scoring: picklists.scoring,
    defense: picklists.defense,
    pathing: picklists.pathing,
    updated_at: Date.now(),
    updated_by: userEmail
  };

  await setDoc(docRef, sanitizeForFirestore(dataToSave), { merge: true });
}

// -------------------------------------------------------------
// SCOUT ASSIGNMENT MANAGEMENT
// -------------------------------------------------------------

export function getLocalAssignments(eventKey?: string): ScoutAssignment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ASSIGNMENTS_LOCAL_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as ScoutAssignment[];
    if (!Array.isArray(list)) return [];
    return eventKey ? list.filter(a => a.event_key === eventKey) : list;
  } catch (err) {
    console.error('Error reading local assignments:', err);
    return [];
  }
}

export function saveLocalAssignments(assignments: ScoutAssignment[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ASSIGNMENTS_LOCAL_KEY, JSON.stringify(assignments));
  } catch (err) {
    console.error('Error saving local assignments:', err);
  }
}

export function subscribeToAssignments(
  eventKey: string,
  onUpdate: (assignments: ScoutAssignment[]) => void
): () => void {
  // Emit local cache immediately
  onUpdate(getLocalAssignments(eventKey));

  try {
    const q = query(
      collection(db, ASSIGNMENTS_COLLECTION),
      where('event_key', '==', eventKey)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const list: ScoutAssignment[] = [];
        snapshot.forEach((snap) => {
          list.push({ ...snap.data(), id: snap.id } as ScoutAssignment);
        });
        saveLocalAssignments(list);
        onUpdate(list);
      },
      (err) => {
        console.warn('Assignments subscription notice (using local):', err);
        onUpdate(getLocalAssignments(eventKey));
      }
    );
  } catch (err) {
    console.warn('Error creating assignments subscription:', err);
    onUpdate(getLocalAssignments(eventKey));
    return () => {};
  }
}

export async function saveScoutAssignment(assignment: Omit<ScoutAssignment, 'id' | 'assigned_at'> & { id?: string; assigned_at?: number }): Promise<void> {
  const docId = assignment.id || `${assignment.event_key}_${assignment.user_uid}_${assignment.match_number}_${assignment.team_number}`;
  const docRef = doc(db, ASSIGNMENTS_COLLECTION, docId);
  const data: ScoutAssignment = {
    ...assignment,
    id: docId,
    assigned_at: assignment.assigned_at || Date.now()
  };

  try {
    await setDoc(docRef, sanitizeForFirestore(data), { merge: true });
  } catch (err) {
    console.warn('Could not save assignment to cloud, saving locally:', err);
  }

  // Update local cache
  const local = getLocalAssignments();
  const filtered = local.filter(a => a.id !== docId);
  saveLocalAssignments([data, ...filtered]);
}

export async function deleteScoutAssignment(assignmentId: string): Promise<void> {
  try {
    const docRef = doc(db, ASSIGNMENTS_COLLECTION, assignmentId);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Could not delete assignment from cloud, removing locally:', err);
  }

  const local = getLocalAssignments();
  saveLocalAssignments(local.filter(a => a.id !== assignmentId));
}

/**
 * Save multiple scout assignments in batch (Firestore writeBatch + local cache)
 */
export async function saveScoutAssignmentsBatch(
  assignments: (Omit<ScoutAssignment, 'id' | 'assigned_at'> & { id?: string; assigned_at?: number })[]
): Promise<number> {
  if (!assignments || assignments.length === 0) return 0;

  const now = Date.now();
  const prepared: ScoutAssignment[] = assignments.map((a, idx) => {
    const cleanMatch = (a.match_number || 'QM').replace(/\s+/g, '');
    const cleanTeam = String(a.team_number || '').trim();
    const docId = a.id || `${a.event_key}_${a.user_uid}_${cleanMatch}_${cleanTeam}_${now}_${idx}`;
    return {
      ...a,
      id: docId,
      assigned_at: a.assigned_at || now
    };
  });

  // 1. Write to Firestore in chunks of up to 400
  const CHUNK_SIZE = 400;
  for (let i = 0; i < prepared.length; i += CHUNK_SIZE) {
    const chunk = prepared.slice(i, i + CHUNK_SIZE);
    try {
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        const docRef = doc(db, ASSIGNMENTS_COLLECTION, item.id);
        batch.set(docRef, item, { merge: true });
      });
      await batch.commit();
    } catch (err) {
      console.warn('Batch write failed to cloud, continuing locally:', err);
    }
  }

  // 2. Update local storage cache
  const local = getLocalAssignments();
  const idSet = new Set(prepared.map(p => p.id));
  const remaining = local.filter(l => !idSet.has(l.id));
  saveLocalAssignments([...prepared, ...remaining]);

  return prepared.length;
}

/**
 * Delete all scout assignments for a given event from Firestore & local storage
 */
export async function clearAllEventAssignments(eventKey: string): Promise<number> {
  const cleanKey = eventKey.trim();
  let deletedCount = 0;

  try {
    const q = query(
      collection(db, ASSIGNMENTS_COLLECTION),
      where('event_key', '==', cleanKey)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const CHUNK_SIZE = 400;
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
        const chunk = docs.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
      deletedCount = docs.length;
    }
  } catch (err) {
    console.warn('Could not clear assignments from cloud:', err);
  }

  // Clear local storage cache for this event
  const local = getLocalAssignments();
  const remaining = local.filter(a => a.event_key !== cleanKey);
  saveLocalAssignments(remaining);

  return deletedCount;
}

// -------------------------------------------------------------
// DANGEROUS HIGH-SECURITY: RESET EVENT SCOUTING DATA
// -------------------------------------------------------------

export async function resetEventScoutingData(eventKey: string): Promise<{ deletedRecords: number }> {
  const cleanKey = eventKey.trim().toLowerCase();
  let deletedCount = 0;

  try {
    // 1. Delete all match scouting records for event from Firestore
    const scoutQuery = query(
      collection(db, SCOUTING_COLLECTION),
      where('event_key', '==', cleanKey)
    );
    const scoutSnaps = await getDocs(scoutQuery);
    const deletePromises = scoutSnaps.docs.map(d => deleteDoc(d.ref));
    await Promise.all(deletePromises);
    deletedCount = scoutSnaps.size;

    // 2. Delete alliance picklists document for event
    try {
      const pickDoc = doc(db, PICKLISTS_COLLECTION, cleanKey);
      await deleteDoc(pickDoc);
    } catch (e) {
      console.warn('Could not delete picklists document:', e);
    }

    // 3. Delete assignments for event
    try {
      const assignQuery = query(
        collection(db, ASSIGNMENTS_COLLECTION),
        where('event_key', '==', cleanKey)
      );
      const assignSnaps = await getDocs(assignQuery);
      await Promise.all(assignSnaps.docs.map(d => deleteDoc(d.ref)));
    } catch (e) {
      console.warn('Could not delete assignments:', e);
    }
  } catch (err) {
    console.error('Error in Firestore reset operation:', err);
  }

  // 4. Clean local caches
  try {
    const localRecords = getLocalRecords();
    const remainingRecords = localRecords.filter(r => r.event_key && r.event_key !== cleanKey);
    saveLocalRecords(remainingRecords);

    const localAssignments = getLocalAssignments();
    const remainingAssignments = localAssignments.filter(a => a.event_key !== cleanKey);
    saveLocalAssignments(remainingAssignments);
  } catch (err) {
    console.error('Error clearing local caches:', err);
  }

  // 5. Dispatch global notification event so all components refresh
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('eventDataReset', { detail: { eventKey: cleanKey } }));
  }

  return { deletedRecords: deletedCount };
}
