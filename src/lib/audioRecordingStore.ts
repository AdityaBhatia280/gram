import { StrategyAudioRecording, StrategyAudioSummary } from '../types';

const DB_NAME = 'radicubs_strategy_audio_db_v1';
const BLOB_STORE = 'audio_blobs';
const METADATA_LOCAL_KEY_PREFIX = 'radicubs_audio_records_';

// Cache for ObjectURLs to prevent memory leaks and redundant allocations
const blobUrlCache = new Map<string, string>();

/**
 * Initialize IndexedDB for resilient local audio storage
 */
function openAudioDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB is not supported in this browser'));
    }

    const request = window.indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

/**
 * Save an audio blob into IndexedDB
 */
export async function saveAudioBlobToIndexedDB(id: string, blob: Blob, mimeType: string): Promise<void> {
  try {
    const db = await openAudioDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      const store = tx.objectStore(BLOB_STORE);
      const record = { id, blob, mimeType, createdAt: Date.now() };
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to persist audio blob in IndexedDB:', err);
  }
}

/**
 * Retrieve an audio blob from IndexedDB
 */
export async function getAudioBlobFromIndexedDB(id: string): Promise<Blob | null> {
  try {
    const db = await openAudioDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readonly');
      const store = tx.objectStore(BLOB_STORE);
      const req = store.get(id);
      req.onsuccess = () => {
        if (req.result && req.result.blob) {
          resolve(req.result.blob);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to retrieve audio blob from IndexedDB:', err);
    return null;
  }
}

/**
 * Delete an audio blob from IndexedDB
 */
export async function deleteAudioBlobFromIndexedDB(id: string): Promise<void> {
  try {
    const db = await openAudioDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      const store = tx.objectStore(BLOB_STORE);
      const req = store.delete(id);
      req.onsuccess = () => {
        if (blobUrlCache.has(id)) {
          URL.revokeObjectURL(blobUrlCache.get(id)!);
          blobUrlCache.delete(id);
        }
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to delete audio blob from IndexedDB:', err);
  }
}

/**
 * Helper to convert Blob to Base64 string
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      if (!result) {
        return resolve('');
      }
      // Strip off data:*/*;base64, prefix if present
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Get an active playable ObjectURL for an audio recording
 */
export async function getPlayableAudioUrl(recording: StrategyAudioRecording): Promise<string | null> {
  if (recording.audioBlobUrl && !recording.audioBlobUrl.startsWith('blob:null')) {
    return recording.audioBlobUrl;
  }

  if (blobUrlCache.has(recording.id)) {
    return blobUrlCache.get(recording.id)!;
  }

  // Look up from IndexedDB
  const blob = await getAudioBlobFromIndexedDB(recording.id);
  if (blob) {
    const url = URL.createObjectURL(blob);
    blobUrlCache.set(recording.id, url);
    return url;
  }

  // If base64 exists in metadata
  if (recording.audioBase64) {
    try {
      const byteChars = atob(recording.audioBase64);
      const byteNums = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNums[i] = byteChars.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNums);
      const restoredBlob = new Blob([byteArray], { type: recording.mimeType || 'audio/webm' });
      const url = URL.createObjectURL(restoredBlob);
      blobUrlCache.set(recording.id, url);
      // Cache back to IndexedDB
      saveAudioBlobToIndexedDB(recording.id, restoredBlob, recording.mimeType);
      return url;
    } catch (e) {
      console.warn('Could not reconstruct blob from base64:', e);
    }
  }

  return null;
}

/**
 * Save audio recording metadata into local storage
 */
export function saveLocalRecordingMetadata(recording: StrategyAudioRecording): void {
  try {
    const key = `${METADATA_LOCAL_KEY_PREFIX}${recording.eventKey || 'all'}`;
    const raw = localStorage.getItem(key);
    const list: StrategyAudioRecording[] = raw ? JSON.parse(raw) : [];
    
    // Save metadata without huge base64 to avoid localStorage overflow
    const metadataToStore: StrategyAudioRecording = {
      ...recording,
      audioBase64: undefined // Blobs are kept safe in IndexedDB
    };

    const idx = list.findIndex(r => r.id === recording.id);
    if (idx >= 0) {
      list[idx] = metadataToStore;
    } else {
      list.unshift(metadataToStore);
    }

    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    console.warn('Local storage audio metadata save warning:', e);
  }
}

/**
 * Get all stored recording metadata for an event
 */
export function getLocalRecordingsForEvent(eventKey: string): StrategyAudioRecording[] {
  try {
    const key = `${METADATA_LOCAL_KEY_PREFIX}${eventKey || 'all'}`;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Get stored recording metadata for a specific match
 */
export function getLocalRecordingsForMatch(eventKey: string, matchNumber: string): StrategyAudioRecording[] {
  const all = getLocalRecordingsForEvent(eventKey);
  const cleanMatch = matchNumber.toLowerCase().replace(/\s+/g, '');
  return all.filter(r => (r.matchNumber || '').toLowerCase().replace(/\s+/g, '') === cleanMatch);
}

/**
 * Delete recording metadata and its blob
 */
export async function deleteAudioRecording(recordingId: string, eventKey: string): Promise<void> {
  await deleteAudioBlobFromIndexedDB(recordingId);
  try {
    const key = `${METADATA_LOCAL_KEY_PREFIX}${eventKey || 'all'}`;
    const raw = localStorage.getItem(key);
    if (raw) {
      const list: StrategyAudioRecording[] = JSON.parse(raw);
      const filtered = list.filter(r => r.id !== recordingId);
      localStorage.setItem(key, JSON.stringify(filtered));
    }
  } catch (e) {
    console.warn('Local storage audio metadata delete warning:', e);
  }
}

/**
 * Trigger browser file download of the recorded audio
 */
export async function downloadRecordingAudioFile(recording: StrategyAudioRecording): Promise<void> {
  let blob = await getAudioBlobFromIndexedDB(recording.id);
  if (!blob && recording.audioBase64) {
    try {
      const byteChars = atob(recording.audioBase64);
      const byteNums = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNums[i] = byteChars.charCodeAt(i);
      }
      blob = new Blob([new Uint8Array(byteNums)], { type: recording.mimeType || 'audio/webm' });
    } catch (e) {
      console.error('Download blob conversion failed:', e);
    }
  }

  if (!blob) {
    alert('Audio file data is not available for download.');
    return;
  }

  const extension = recording.mimeType?.includes('mp4') ? 'mp4' : recording.mimeType?.includes('wav') ? 'wav' : 'webm';
  const fileName = `${recording.title.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}_${recording.matchNumber.toLowerCase().replace(/\s+/g, '_')}.${extension}`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Request Gemini AI to transcribe and analyze a strategy audio recording
 */
export async function requestGeminiAudioAnalysis(
  recording: StrategyAudioRecording,
  context: {
    matchNumber: string;
    eventKey: string;
    allianceColor?: string;
    teamsInvolved?: string[];
    currentNotes?: string;
  }
): Promise<{
  success: boolean;
  transcript?: string;
  aiSummary?: StrategyAudioSummary;
  error?: string;
}> {
  try {
    // 1. Obtain audio base64
    let base64 = recording.audioBase64;
    if (!base64) {
      const blob = await getAudioBlobFromIndexedDB(recording.id);
      if (blob) {
        base64 = await blobToBase64(blob);
      }
    }

    if (!base64 && !recording.transcript) {
      return {
        success: false,
        error: 'No audio data or transcript available to analyze.'
      };
    }

    const payload = {
      audioBase64: base64,
      mimeType: recording.mimeType || 'audio/webm',
      transcriptText: recording.transcript,
      durationSeconds: recording.durationSeconds,
      matchNumber: context.matchNumber,
      eventKey: context.eventKey,
      allianceColor: context.allianceColor || 'red',
      teamsInvolved: context.teamsInvolved || [],
      whiteboardNotes: context.currentNotes || ''
    };

    const res = await fetch('/api/gemini/analyze-audio', {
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
        error: errJson.error || `Audio analysis returned HTTP ${res.status}`
      };
    }

    const data = await res.json();
    return {
      success: true,
      transcript: data.transcript,
      aiSummary: data.aiSummary
    };
  } catch (err: any) {
    console.error('Failed to analyze audio with Gemini:', err);
    return {
      success: false,
      error: `Network error connecting to Gemini audio engine: ${err?.message || err}`
    };
  }
}
