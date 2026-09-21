import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  where, 
  orderBy,
  getDocs
} from 'firebase/firestore';
import { db, sanitizeForFirestore } from './firebase';
import { StrategyBoardDoc, AIStrategyAnalysis } from '../types';

const STRATEGY_COLLECTION = 'strategy_boards_2026';
const LOCAL_STORAGE_KEY_PREFIX = 'radicubs_strategy_board_';

/**
 * Real-time subscription to all strategy playbooks for a specific event
 */
export function subscribeToEventStrategyBoards(
  eventKey: string,
  callback: (boards: StrategyBoardDoc[]) => void
): () => void {
  try {
    const q = query(
      collection(db, STRATEGY_COLLECTION),
      where('event_key', '==', eventKey)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const boards: StrategyBoardDoc[] = [];
        snapshot.forEach((docSnap) => {
          boards.push({
            id: docSnap.id,
            ...docSnap.data()
          } as StrategyBoardDoc);
        });
        // Sort in memory by updated_at descending
        boards.sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));
        callback(boards);
      },
      (error) => {
        console.warn('Firestore strategy boards subscription error, falling back to local cache:', error);
        const cached = getLocalCachedBoards(eventKey);
        callback(cached);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.error('Failed to initialize strategy boards listener:', err);
    const cached = getLocalCachedBoards(eventKey);
    callback(cached);
    return () => {};
  }
}

/**
 * Save or update a strategy board in Firestore with offline local cache fallback
 */
export async function saveStrategyBoard(board: StrategyBoardDoc): Promise<string> {
  const boardId = board.id || `strat_${board.event_key}_${board.match_number.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`;
  const docPayload: StrategyBoardDoc = {
    ...board,
    id: boardId,
    updated_at: Date.now()
  };

  // 1. Always update local storage for instant offline access
  try {
    const localKey = `${LOCAL_STORAGE_KEY_PREFIX}${board.event_key}`;
    const raw = localStorage.getItem(localKey);
    const list: StrategyBoardDoc[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex(b => b.id === boardId);
    if (idx >= 0) {
      list[idx] = docPayload;
    } else {
      list.unshift(docPayload);
    }
    localStorage.setItem(localKey, JSON.stringify(list));
  } catch (e) {
    console.warn('Local storage write warning:', e);
  }

  // 2. Persist to Firestore
  try {
    const docRef = doc(db, STRATEGY_COLLECTION, boardId);
    const sanitizedPayload = sanitizeForFirestore(docPayload);
    await setDoc(docRef, sanitizedPayload, { merge: true });
  } catch (err) {
    console.error('Firestore save strategy board error:', err);
  }

  return boardId;
}

/**
 * Delete a strategy board from Firestore and local cache
 */
export async function deleteStrategyBoard(boardId: string, eventKey: string): Promise<void> {
  // 1. Remove from local storage
  try {
    const localKey = `${LOCAL_STORAGE_KEY_PREFIX}${eventKey}`;
    const raw = localStorage.getItem(localKey);
    if (raw) {
      const list: StrategyBoardDoc[] = JSON.parse(raw);
      const filtered = list.filter(b => b.id !== boardId);
      localStorage.setItem(localKey, JSON.stringify(filtered));
    }
  } catch (e) {
    console.warn('Local storage delete warning:', e);
  }

  // 2. Remove from Firestore
  try {
    const docRef = doc(db, STRATEGY_COLLECTION, boardId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Firestore delete strategy board error:', err);
  }
}

/**
 * Fetch all historical strategy boards involving a specific team number across matches
 */
export async function fetchStrategyBoardsForTeam(
  teamNumber: string,
  eventKey?: string
): Promise<StrategyBoardDoc[]> {
  try {
    const cleanTeam = teamNumber.replace(/\D/g, '');
    let q = query(
      collection(db, STRATEGY_COLLECTION),
      where('teams_involved', 'array-contains', cleanTeam)
    );

    const snapshot = await getDocs(q);
    const results: StrategyBoardDoc[] = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data() as StrategyBoardDoc;
      if (!eventKey || data.event_key === eventKey) {
        results.push({ id: docSnap.id, ...data });
      }
    });

    results.sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));
    return results;
  } catch (err) {
    console.warn('Error querying team strategy boards from Firestore:', err);
    return [];
  }
}

/**
 * Call Server-Side Gemini API to analyze the current strategy board & autonomous paths
 */
export async function analyzeStrategyWithAI(payload: {
  matchNumber: string;
  eventKey: string;
  allianceColor: 'red' | 'blue';
  driverStations: any[];
  opposingStations: any[];
  phase: string;
  strokesSummary: any[];
  waypoints: any[];
  tokens: any[];
  annotations: any[];
  customNotes?: string;
  imageDataUrl?: string;
  audioRecordingsSummary?: any[];
}): Promise<{ success: boolean; analysis?: AIStrategyAnalysis; error?: string }> {
  try {
    const res = await fetch('/api/gemini/analyze-strategy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      return {
        success: false,
        error: errJson.error || `AI server returned HTTP ${res.status}`
      };
    }

    const data = await res.json();
    return {
      success: true,
      analysis: data.analysis
    };
  } catch (err: any) {
    console.error('AI strategy analysis request failed:', err);
    return {
      success: false,
      error: `Network error connecting to Gemini AI strategy engine: ${err?.message || err}`
    };
  }
}

/**
 * Ask follow-up question to the AI Strategy Coach
 */
export async function askStrategyAICoach(
  question: string,
  strategyContext: any
): Promise<{ success: boolean; answer?: string; error?: string }> {
  try {
    const res = await fetch('/api/gemini/strategy-chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        question,
        strategyContext
      })
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      return {
        success: false,
        error: errJson.error || `AI coach returned HTTP ${res.status}`
      };
    }

    const data = await res.json();
    return {
      success: true,
      answer: data.answer
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Failed to contact AI Coach: ${err?.message || err}`
    };
  }
}

function getLocalCachedBoards(eventKey: string): StrategyBoardDoc[] {
  try {
    const localKey = `${LOCAL_STORAGE_KEY_PREFIX}${eventKey}`;
    const raw = localStorage.getItem(localKey);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
