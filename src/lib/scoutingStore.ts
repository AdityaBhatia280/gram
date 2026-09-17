import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp,
  doc,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { db } from './firebase';
import { 
  ScoutingRecord, 
  MatchScoutingState, 
  calculateOverallRating, 
  TBATeam, 
  TeamAggregatedStats,
  EventPickLists,
  TBAEventRankings,
  TBAEventOPRs,
  TBARankingItem
} from '../types';
import { getActiveEventKey } from './tbaApi';

export const SCOUTING_COLLECTION = 'scouting_data_2026';
export const PICKLISTS_COLLECTION = 'alliance_picklists_2026';
const LOCAL_STORAGE_KEY = 'radicubs_scouting_records_v2';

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
    const docRef = await addDoc(collection(db, SCOUTING_COLLECTION), {
      ...record,
      created_at_server: serverTimestamp()
    });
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
      sumReliability += Number(r.reliability) || 5;
      sumDriver += Number(r.driver_skill) || 3;
      sumDefense += Number(r.defense_rating) || 1;
      sumAutoFuel += Number(r.auto_fuel_scored) || 0;
      sumTeleopFuel += Number(r.teleop_fuel_scored) || 0;

      const didMove = r.movement_status === 'yes' || (!r.movement_status && r.auto_moved);
      if (didMove) autoMoveCount++;
      if (r.auto_climbed_lvl1) autoClimbCount++;
      if (r.teleop_climbed) teleopClimbCount++;
      const didBreak = r.breakdown_status === 'dead' || (!r.breakdown_status && r.is_disabled);
      if (didBreak) disabledCount++;
      if (r.ground_pickup) groundPickupCount++;
      if (r.outpost_pickup) outpostPickupCount++;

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
      avg_defense_rating: Math.round((sumDefense / n) * 10) / 10,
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

  await setDoc(docRef, dataToSave, { merge: true });
}
