/**
 * User Settings & Audio Configuration Store for Radicubs FRC 7503
 * Manages audio input/output devices, sound synthesizers, and general app preferences.
 */

export interface UserSettings {
  // Audio Input & Output
  audioInputDeviceId: string; // 'default' or specific deviceId
  audioOutputDeviceId: string; // 'default' or specific deviceId
  soundEffectsEnabled: boolean;
  soundVolume: number; // 0 to 100
  matchAlertSound: boolean;
  submissionSound: boolean;
  buttonFeedbackSound: boolean;
  micNoiseSuppression: boolean;
  micEchoCancellation: boolean;

  // Appearance & Display
  themeMode: 'light' | 'dark' | 'system';
  highContrast: boolean;
  compactTables: boolean;
  defaultView: 'scout' | 'dashboard' | 'strategy-board' | 'pit' | 'picklists';

  // Scouting Workflow
  defaultScouterName: string;
  autoAdvanceMatch: boolean;
  confirmBeforeSubmit: boolean;
  hapticFeedback: boolean;
  preferredAlliance: 'red' | 'blue' | 'auto';

  // Data & Network
  refreshIntervalSeconds: number; // 15, 30, 60, 300
  statboticsOverlayEnabled: boolean;
  offlineCacheEnabled: boolean;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  audioInputDeviceId: 'default',
  audioOutputDeviceId: 'default',
  soundEffectsEnabled: true,
  soundVolume: 80,
  matchAlertSound: true,
  submissionSound: true,
  buttonFeedbackSound: false,
  micNoiseSuppression: true,
  micEchoCancellation: true,

  themeMode: 'light',
  highContrast: false,
  compactTables: false,
  defaultView: 'dashboard',

  defaultScouterName: '',
  autoAdvanceMatch: true,
  confirmBeforeSubmit: false,
  hapticFeedback: true,
  preferredAlliance: 'auto',

  refreshIntervalSeconds: 60,
  statboticsOverlayEnabled: true,
  offlineCacheEnabled: true,
};

const STORAGE_KEY = 'radicubs_user_settings_v2';

/**
 * Loads user settings from localStorage with defaults fallback.
 */
export function getUserSettings(): UserSettings {
  if (typeof window === 'undefined') return DEFAULT_USER_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_USER_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_USER_SETTINGS, ...parsed };
  } catch (err) {
    console.warn('Failed to parse user settings from localStorage:', err);
    return DEFAULT_USER_SETTINGS;
  }
}

/**
 * Saves updated user settings to localStorage and dispatches an event.
 */
export function saveUserSettings(partial: Partial<UserSettings>): UserSettings {
  const current = getUserSettings();
  const updated: UserSettings = { ...current, ...partial };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.warn('Failed to save user settings to localStorage:', err);
    }
    window.dispatchEvent(new CustomEvent('userSettingsChanged', { detail: updated }));
  }
  return updated;
}

/**
 * Subscribes to user settings updates across components.
 */
export function subscribeToUserSettings(callback: (settings: UserSettings) => void): () => void {
  callback(getUserSettings());
  if (typeof window === 'undefined') return () => {};

  const handler = (e: Event) => {
    const custom = e as CustomEvent<UserSettings>;
    if (custom.detail) {
      callback(custom.detail);
    } else {
      callback(getUserSettings());
    }
  };

  window.addEventListener('userSettingsChanged', handler);
  return () => window.removeEventListener('userSettingsChanged', handler);
}

// -------------------------------------------------------------
// Audio Devices & Hardware Enumeration
// -------------------------------------------------------------

export interface AudioDeviceOption {
  deviceId: string;
  label: string;
  groupId?: string;
}

/**
 * Queries available audio input (microphone) devices.
 */
export async function getAudioInputDevices(): Promise<AudioDeviceOption[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [{ deviceId: 'default', label: 'Default Microphone' }];
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const inputs = devices.filter((d) => d.kind === 'audioinput');

    if (inputs.length === 0) {
      return [{ deviceId: 'default', label: 'Default Microphone' }];
    }

    return inputs.map((d, idx) => ({
      deviceId: d.deviceId || (idx === 0 ? 'default' : `device-${idx}`),
      label: d.label || (idx === 0 ? 'Default Microphone' : `Microphone ${idx + 1}`),
      groupId: d.groupId,
    }));
  } catch (err) {
    console.warn('Failed to enumerate audio input devices:', err);
    return [{ deviceId: 'default', label: 'Default Microphone' }];
  }
}

/**
 * Queries available audio output (speaker/headphone) devices.
 */
export async function getAudioOutputDevices(): Promise<AudioDeviceOption[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [{ deviceId: 'default', label: 'Default Speakers / Headphones' }];
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const outputs = devices.filter((d) => d.kind === 'audiooutput');

    if (outputs.length === 0) {
      return [{ deviceId: 'default', label: 'Default Speakers / Headphones' }];
    }

    return outputs.map((d, idx) => ({
      deviceId: d.deviceId || (idx === 0 ? 'default' : `device-${idx}`),
      label: d.label || (idx === 0 ? 'Default Audio Output' : `Speaker/Headphones ${idx + 1}`),
      groupId: d.groupId,
    }));
  } catch (err) {
    console.warn('Failed to enumerate audio output devices:', err);
    return [{ deviceId: 'default', label: 'Default Speakers / Headphones' }];
  }
}

/**
 * Requests microphone permission to reveal full device names/labels.
 */
export async function requestMicrophonePermission(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return false;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Stop tracks immediately after granting permission
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch (err) {
    console.warn('Microphone permission request denied or failed:', err);
    return false;
  }
}

// -------------------------------------------------------------
// Web Audio API Synthesizer (Works completely offline, zero audio files required)
// -------------------------------------------------------------

let sharedAudioCtx: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export type SoundEffectType = 'chime' | 'success' | 'alert' | 'beep' | 'countdown' | 'celebrate';

/**
 * Plays an Apple-inspired synthesized sound effect routed to user-configured volume and output device.
 */
export async function playSoundEffect(type: SoundEffectType = 'chime', customVolume?: number): Promise<void> {
  const settings = getUserSettings();
  if (!settings.soundEffectsEnabled && customVolume === undefined) return;

  const volumePct = customVolume !== undefined ? customVolume : settings.soundVolume;
  if (volumePct <= 0) return;

  const volumeFactor = Math.min(1, Math.max(0, volumePct / 100)) * 0.35; // gentle master ceiling

  const ctx = getSharedAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volumeFactor, now);
    masterGain.connect(ctx.destination);

    // Apply setSinkId on AudioContext if supported by browser
    if (
      settings.audioOutputDeviceId &&
      settings.audioOutputDeviceId !== 'default' &&
      typeof (ctx as any).setSinkId === 'function'
    ) {
      try {
        await (ctx as any).setSinkId(settings.audioOutputDeviceId);
      } catch (sinkErr) {
        console.warn('Could not set AudioContext sinkId:', sinkErr);
      }
    }

    if (type === 'chime' || type === 'success') {
      // Warm, elegant dual-tone chime: D5 (587Hz) then A5 (880Hz)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      const gain2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      gain1.gain.setValueAtTime(0.8, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880.0, now + 0.08); // A5
      gain2.gain.setValueAtTime(0.001, now);
      gain2.gain.setValueAtTime(0.7, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      osc1.connect(gain1);
      gain1.connect(masterGain);
      osc2.connect(gain2);
      gain2.connect(masterGain);

      osc1.start(now);
      osc1.stop(now + 0.35);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.55);
    } else if (type === 'alert') {
      // Clear attention ping: E6 (1318.5Hz) soft double pulse
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1318.5, now);
      gain.gain.setValueAtTime(0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.05, now + 0.12);
      gain.gain.setValueAtTime(0.5, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'beep') {
      // Subtle tactile tap / click: 440Hz short blip
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'countdown') {
      // Short 880Hz alert pip for pit / match countdown
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'celebrate') {
      // Ascending triad: C5 (523Hz) -> E5 (659Hz) -> G5 (784Hz) -> C6 (1046Hz)
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const noteStart = now + idx * 0.08;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, noteStart);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.setValueAtTime(0.6, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.001, noteStart + 0.35);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(noteStart);
        osc.stop(noteStart + 0.35);
      });
    }
  } catch (err) {
    console.warn('Audio synthesis warning:', err);
  }
}

/**
 * Triggers subtle haptic feedback vibration if supported on device.
 */
export function triggerHapticFeedback(pattern: number | number[] = 15): void {
  const settings = getUserSettings();
  if (!settings.hapticFeedback) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {}
  }
}
