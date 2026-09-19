import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { AppUser, isPrimaryAdmin, TBAEventSummary } from '../types';
import { saveUserCustomEvent } from './tbaApi';

const EVENT_CONFIG_COLLECTION = 'system_config_2026';
const ACTIVE_EVENT_DOC = 'active_event';
const EVENT_KEY_STORAGE = 'radicubs_active_event_key';
const INVALID_LEGACY_KEYS = new Set(['2025txfar', '2025txfor', '2025txcmp1']);

export interface GlobalActiveEventData {
  eventKey: string;
  eventName?: string;
  updatedAt: number;
  updatedBy: string;
  updatedByName: string;
}

/**
 * Sorts competition events strictly by date from most recent to oldest.
 * 2026 events come first, ordered from latest start_date down to earliest start_date,
 * followed by 2025, 2024, etc.
 */
export function sortEventsByDateDesc(events: TBAEventSummary[]): TBAEventSummary[] {
  return [...events].sort((a, b) => {
    // 1. Compare start_date descending (e.g. 2026-04-15 before 2026-03-27)
    const dateA = a.start_date || (a.year ? `${a.year}-01-01` : '');
    const dateB = b.start_date || (b.year ? `${b.year}-01-01` : '');

    if (dateA && dateB) {
      const cmp = dateB.localeCompare(dateA);
      if (cmp !== 0) return cmp;
    } else if (dateA && !dateB) {
      return -1;
    } else if (!dateA && dateB) {
      return 1;
    }

    // 2. Compare end_date descending
    const endA = a.end_date || '';
    const endB = b.end_date || '';
    if (endA && endB) {
      const cmpEnd = endB.localeCompare(endA);
      if (cmpEnd !== 0) return cmpEnd;
    }

    // 3. Compare year descending
    const yearA = a.year || 0;
    const yearB = b.year || 0;
    if (yearB !== yearA) {
      return yearB - yearA;
    }

    // 4. Alphabetical fallback
    return (a.name || '').localeCompare(b.name || '');
  });
}

/**
 * Persists the active competition event globally in Firestore so it changes for everyone.
 * Only allowed for the Primary Admin.
 */
export async function setGlobalActiveEvent(
  key: string,
  eventName?: string,
  user?: AppUser | null
): Promise<{ success: boolean; error?: string }> {
  // Guard: Only primary admin can change event
  if (!isPrimaryAdmin(user)) {
    return {
      success: false,
      error: 'Permission denied: Only the Primary Admin (adityabhatia280@gmail.com) can change the active competition event.'
    };
  }

  const cleanKey = key.trim().toLowerCase();
  if (!cleanKey || INVALID_LEGACY_KEYS.has(cleanKey)) {
    return {
      success: false,
      error: 'Invalid competition event key.'
    };
  }

  // Update local client storage & custom event catalog immediately
  saveUserCustomEvent(cleanKey, eventName);
  if (typeof window !== 'undefined') {
    localStorage.setItem(EVENT_KEY_STORAGE, cleanKey);
    window.dispatchEvent(new CustomEvent('eventKeyChanged', { detail: { eventKey: cleanKey, eventName } }));
  }

  // Sync to Firestore so it updates for all connected users in real time
  try {
    const docRef = doc(db, EVENT_CONFIG_COLLECTION, ACTIVE_EVENT_DOC);
    const payload: GlobalActiveEventData = {
      eventKey: cleanKey,
      eventName: eventName || cleanKey.toUpperCase(),
      updatedAt: Date.now(),
      updatedBy: user?.email || 'adityabhatia280@gmail.com',
      updatedByName: user?.displayName || 'Primary Admin'
    };

    await setDoc(docRef, payload, { merge: true });
    return { success: true };
  } catch (err: any) {
    console.warn('Could not sync global active event to Firestore:', err);
    return { success: true }; // Local still updated
  }
}

/**
 * Subscribes to real-time updates of the global active competition event.
 * When the Primary Admin changes the event in Firestore, this listener notifies the client
 * and triggers an immediate event reload across the entire application for all users.
 */
export function subscribeToGlobalActiveEvent(
  callback: (eventKey: string, eventName?: string) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  let unsubFirestore: (() => void) | null = null;
  try {
    const docRef = doc(db, EVENT_CONFIG_COLLECTION, ACTIVE_EVENT_DOC);
    unsubFirestore = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<GlobalActiveEventData>;
          if (data.eventKey) {
            const cleanKey = data.eventKey.trim().toLowerCase();
            if (cleanKey && !INVALID_LEGACY_KEYS.has(cleanKey)) {
              const currentLocal = localStorage.getItem(EVENT_KEY_STORAGE);
              // Save to localStorage
              localStorage.setItem(EVENT_KEY_STORAGE, cleanKey);
              // If changed, dispatch local window event
              if (currentLocal !== cleanKey) {
                window.dispatchEvent(
                  new CustomEvent('eventKeyChanged', {
                    detail: { eventKey: cleanKey, eventName: data.eventName }
                  })
                );
              }
              callback(cleanKey, data.eventName);
            }
          }
        }
      },
      (err) => {
        console.warn('Notice listening to global active event from Firestore:', err);
      }
    );
  } catch (e) {
    console.warn('Failed to attach global active event listener:', e);
  }

  return () => {
    if (unsubFirestore) {
      unsubFirestore();
    }
  };
}
