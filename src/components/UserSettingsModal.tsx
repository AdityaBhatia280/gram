import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Volume2, 
  VolumeX, 
  Mic, 
  MicOff, 
  Headphones, 
  Sliders, 
  Sun, 
  Moon, 
  Palette, 
  ClipboardCheck, 
  Key, 
  User, 
  Check, 
  Play, 
  RefreshCw, 
  Trash2, 
  Sparkles, 
  ShieldCheck, 
  AlertCircle,
  Vibrate,
  Eye,
  LayoutGrid,
  Radio,
  ExternalLink
} from 'lucide-react';
import { AppUser } from '../types';
import { 
  UserSettings, 
  getUserSettings, 
  saveUserSettings, 
  getAudioInputDevices, 
  getAudioOutputDevices, 
  requestMicrophonePermission, 
  playSoundEffect, 
  triggerHapticFeedback, 
  AudioDeviceOption 
} from '../lib/userSettingsStore';
import { getClientMatch13Key, setClientMatch13Key, testMatch13Ping } from '../lib/match13Api';
import { clearTbaCache, getActiveEventKey } from '../lib/tbaApi';

interface UserSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onOpenAdminModal?: () => void;
}

type SettingsTab = 'audio' | 'appearance' | 'scouting' | 'connections' | 'account';

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  isDark,
  onToggleTheme,
  onSignOut,
  onOpenAdminModal
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('audio');
  const [settings, setSettings] = useState<UserSettings>(getUserSettings());

  // Audio devices
  const [inputDevices, setInputDevices] = useState<AudioDeviceOption[]>([]);
  const [outputDevices, setOutputDevices] = useState<AudioDeviceOption[]>([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState<boolean>(false);
  const [micPermissionGranted, setMicPermissionGranted] = useState<boolean>(false);

  // Live Mic Meter State
  const [isTestingMic, setIsTestingMic] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAudioContextRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micAnimFrameRef = useRef<number | null>(null);

  // Match 13 Key State
  const [match13KeyInput, setMatch13KeyInput] = useState<string>(getClientMatch13Key());
  const [isTestingMatch13, setIsTestingMatch13] = useState<boolean>(false);
  const [match13TestStatus, setMatch13TestStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [match13Saved, setMatch13Saved] = useState<boolean>(false);

  // Cache clear feedback
  const [cacheCleared, setCacheCleared] = useState<boolean>(false);

  // Load devices on mount or when opening modal
  useEffect(() => {
    if (!isOpen) {
      stopMicMeter();
      return;
    }

    setSettings(getUserSettings());
    setMatch13KeyInput(getClientMatch13Key());
    refreshDeviceLists();
  }, [isOpen]);

  const refreshDeviceLists = async () => {
    setIsLoadingDevices(true);
    try {
      const [inputs, outputs] = await Promise.all([
        getAudioInputDevices(),
        getAudioOutputDevices()
      ]);
      setInputDevices(inputs);
      setOutputDevices(outputs);
    } finally {
      setIsLoadingDevices(false);
    }
  };

  const handleGrantMicPermission = async () => {
    const granted = await requestMicrophonePermission();
    if (granted) {
      setMicPermissionGranted(true);
      await refreshDeviceLists();
    }
  };

  const handleUpdate = (partial: Partial<UserSettings>) => {
    const updated = saveUserSettings(partial);
    setSettings(updated);
  };

  // Start / Stop Live Microphone VU Meter
  const startMicMeter = async () => {
    stopMicMeter();
    try {
      const constraints: MediaStreamConstraints = {
        audio: settings.audioInputDeviceId && settings.audioInputDeviceId !== 'default'
          ? { deviceId: { exact: settings.audioInputDeviceId } }
          : true
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      micAudioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      micAnalyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const checkLevel = () => {
        if (!micAnalyserRef.current) return;
        micAnalyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
        micAnimFrameRef.current = requestAnimationFrame(checkLevel);
      };

      setIsTestingMic(true);
      checkLevel();
    } catch (err) {
      console.warn('Microphone meter test error:', err);
      setIsTestingMic(false);
    }
  };

  const stopMicMeter = () => {
    if (micAnimFrameRef.current) cancelAnimationFrame(micAnimFrameRef.current);
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    if (micAudioContextRef.current && micAudioContextRef.current.state !== 'closed') {
      micAudioContextRef.current.close().catch(() => {});
      micAudioContextRef.current = null;
    }
    micAnalyserRef.current = null;
    setIsTestingMic(false);
    setMicLevel(0);
  };

  // Test sound output
  const handleTestSound = (type: 'chime' | 'alert' | 'success' = 'chime') => {
    playSoundEffect(type, settings.soundVolume);
    triggerHapticFeedback(20);
  };

  // Save Match 13 key
  const handleSaveMatch13Key = () => {
    const cleaned = match13KeyInput.trim();
    setClientMatch13Key(cleaned);
    setMatch13Saved(true);
    setMatch13TestStatus(null);
    setTimeout(() => setMatch13Saved(false), 2500);
  };

  // Test Match 13 key connection
  const handleTestMatch13 = async () => {
    setIsTestingMatch13(true);
    setMatch13TestStatus(null);
    try {
      const activeEvent = getActiveEventKey() || '2026txirv';
      const result = await testMatch13Ping(activeEvent, match13KeyInput.trim());
      setMatch13TestStatus(result);
      if (result.success) {
        setClientMatch13Key(match13KeyInput.trim());
      }
    } catch (err: any) {
      setMatch13TestStatus({
        success: false,
        message: err?.message || 'Connection test encountered an error.'
      });
    } finally {
      setIsTestingMatch13(false);
    }
  };

  // Clear local caches
  const handleClearCaches = () => {
    clearTbaCache();
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem('m13_cache_v1');
        localStorage.removeItem('radicubs_tba_teams_v1');
      } catch {}
    }
    setCacheCleared(true);
    setTimeout(() => setCacheCleared(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="w-full max-w-2xl bg-white dark:bg-[#1d1d1f] rounded-[28px] border border-[#d6d6d6]/60 dark:border-white/10 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-[#d6d6d6]/50 dark:border-white/10 flex items-center justify-between bg-white/80 dark:bg-[#1d1d1f]/80 backdrop-blur-xl shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#f5f5f7] dark:bg-white/10 flex items-center justify-center text-[#1d1d1f] dark:text-white">
              <Sliders className="w-4 h-4 text-[#0071e3]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-white tracking-tight">
                Settings & Preferences
              </h2>
              <p className="text-xs text-[#707070] dark:text-[#a1a1a6]">
                Configure audio input/output devices, appearance, and scouting parameters
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              stopMicMeter();
              onClose();
            }}
            className="w-8 h-8 rounded-full border border-[#d6d6d6]/60 dark:border-white/10 bg-white dark:bg-[#2c2c2e] text-[#707070] hover:text-[#1d1d1f] dark:text-[#a1a1a6] dark:hover:text-white hover:bg-[#f5f5f7] dark:hover:bg-white/10 transition-colors flex items-center justify-center cursor-pointer"
            title="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector Bar */}
        <div className="px-6 py-2 border-b border-[#d6d6d6]/40 dark:border-white/5 bg-[#f5f5f7]/60 dark:bg-white/[0.02] flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('audio')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'audio'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#0071e3] font-semibold border border-[#d6d6d6]/70 dark:border-white/10 shadow-xs'
                : 'text-[#707070] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-white'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>Audio & Sounds</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('appearance')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'appearance'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#0071e3] font-semibold border border-[#d6d6d6]/70 dark:border-white/10 shadow-xs'
                : 'text-[#707070] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Appearance</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('scouting')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'scouting'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#0071e3] font-semibold border border-[#d6d6d6]/70 dark:border-white/10 shadow-xs'
                : 'text-[#707070] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-white'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Scouting</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('connections')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'connections'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#0071e3] font-semibold border border-[#d6d6d6]/70 dark:border-white/10 shadow-xs'
                : 'text-[#707070] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-white'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Match 13 & Data</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'account'
                ? 'bg-white dark:bg-[#2c2c2e] text-[#0071e3] font-semibold border border-[#d6d6d6]/70 dark:border-white/10 shadow-xs'
                : 'text-[#707070] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Account</span>
          </button>
        </div>

        {/* Modal Body Content */}
        <div className="px-6 py-5 overflow-y-auto space-y-6 text-[#1d1d1f] dark:text-white">
          
          {/* TAB 1: AUDIO & SOUNDS */}
          {activeTab === 'audio' && (
            <div className="space-y-6">
              
              {/* Audio Input Device (Microphone) */}
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4 text-[#0071e3]" />
                    <label className="text-sm font-semibold tracking-tight">Audio Input (Microphone)</label>
                  </div>
                  <button
                    type="button"
                    onClick={refreshDeviceLists}
                    className="p-1.5 rounded-full hover:bg-white dark:hover:bg-white/10 text-[#707070] dark:text-[#a1a1a6] transition-colors cursor-pointer"
                    title="Refresh available devices"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDevices ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <p className="text-xs text-[#707070] dark:text-[#a1a1a6]">
                  Select the microphone used for recording alliance strategy discussions and voice notes.
                </p>

                <div className="space-y-2">
                  <select
                    value={settings.audioInputDeviceId}
                    onChange={(e) => {
                      handleUpdate({ audioInputDeviceId: e.target.value });
                      if (isTestingMic) {
                        setTimeout(() => startMicMeter(), 100);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-full bg-white dark:bg-[#2c2c2e] border border-[#d6d6d6]/70 dark:border-white/15 text-xs text-[#1d1d1f] dark:text-white outline-none focus:border-[#0071e3] transition-colors cursor-pointer"
                  >
                    {inputDevices.map((dev) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={handleGrantMicPermission}
                      className="text-xs text-[#0071e3] hover:underline cursor-pointer"
                    >
                      {micPermissionGranted ? 'Microphone permissions active' : 'Grant permissions for full device names'}
                    </button>

                    <button
                      type="button"
                      onClick={isTestingMic ? stopMicMeter : startMicMeter}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                        isTestingMic 
                          ? 'bg-[#ff3b30] text-white' 
                          : 'bg-white dark:bg-white/10 text-[#1d1d1f] dark:text-white border border-[#d6d6d6]/70 dark:border-white/10'
                      }`}
                    >
                      {isTestingMic ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                      <span>{isTestingMic ? 'Stop Test' : 'Test Mic Level'}</span>
                    </button>
                  </div>

                  {/* Reactive Live Microphone Meter */}
                  {isTestingMic && (
                    <div className="pt-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#707070] dark:text-[#a1a1a6]">
                        <span>Microphone Input Level</span>
                        <span className="font-mono font-bold text-[#0071e3]">{micLevel}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white dark:bg-black/30 overflow-hidden border border-[#d6d6d6]/40 dark:border-white/5">
                        <div 
                          className="h-full bg-gradient-to-r from-[#34c759] via-[#0071e3] to-[#ff9500] transition-all duration-75"
                          style={{ width: `${micLevel}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Audio Output Device (Speakers / Headphones) */}
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Headphones className="w-4 h-4 text-[#0071e3]" />
                    <label className="text-sm font-semibold tracking-tight">Audio Output (Speakers / Headphones)</label>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTestSound('chime')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0071e3] text-white hover:bg-[#0077ed] transition-colors cursor-pointer shadow-xs"
                  >
                    <Play className="w-3 h-3 fill-white" />
                    <span>Play Test Chime</span>
                  </button>
                </div>

                <p className="text-xs text-[#707070] dark:text-[#a1a1a6]">
                  Choose which speaker or headset will play match countdown alerts, pit notifications, and playback.
                </p>

                <div className="space-y-3">
                  <select
                    value={settings.audioOutputDeviceId}
                    onChange={(e) => handleUpdate({ audioOutputDeviceId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-full bg-white dark:bg-[#2c2c2e] border border-[#d6d6d6]/70 dark:border-white/15 text-xs text-[#1d1d1f] dark:text-white outline-none focus:border-[#0071e3] transition-colors cursor-pointer"
                  >
                    {outputDevices.map((dev) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label}
                      </option>
                    ))}
                  </select>

                  {/* Volume Slider */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#707070] dark:text-[#a1a1a6] flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Sound Volume</span>
                      </span>
                      <span className="font-mono font-semibold text-[#1d1d1f] dark:text-white">{settings.soundVolume}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={settings.soundVolume}
                      onChange={(e) => handleUpdate({ soundVolume: parseInt(e.target.value, 10) })}
                      className="w-full accent-[#0071e3] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Sound Effects Controls */}
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold tracking-tight">Sound Effects & Alerts</h3>
                    <p className="text-xs text-[#707070] dark:text-[#a1a1a6]">Configure notification cues and audio feedback</p>
                  </div>
                  
                  {/* Master Switch */}
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.soundEffectsEnabled}
                      onChange={(e) => handleUpdate({ soundEffectsEnabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-[#d6d6d6] dark:bg-white/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#34c759]"></div>
                  </label>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#d6d6d6]/40 dark:border-white/5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs">Match Alerts & Pit Countdown Chimes</span>
                    <input
                      type="checkbox"
                      checked={settings.matchAlertSound}
                      onChange={(e) => handleUpdate({ matchAlertSound: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs">Scouting Form Submission Sound</span>
                    <input
                      type="checkbox"
                      checked={settings.submissionSound}
                      onChange={(e) => handleUpdate({ submissionSound: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs">Microphone Noise Suppression</span>
                    <input
                      type="checkbox"
                      checked={settings.micNoiseSuppression}
                      onChange={(e) => handleUpdate({ micNoiseSuppression: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: APPEARANCE */}
          {activeTab === 'appearance' && (
            <div className="space-y-5">
              
              {/* Theme Mode Selection */}
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3">
                <h3 className="text-sm font-semibold tracking-tight">Display Theme</h3>
                <p className="text-xs text-[#707070] dark:text-[#a1a1a6]">
                  Choose between Light, Dark, or System mode to optimize contrast for arena daylight or pits.
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (isDark) onToggleTheme();
                    }}
                    className={`p-3 rounded-[16px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      !isDark
                        ? 'border-[#0071e3] bg-white shadow-xs font-semibold'
                        : 'border-[#d6d6d6]/60 dark:border-white/10 hover:bg-white/5'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                      <Sun className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">Light Canvas</div>
                      <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">Apple style neutral white</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isDark) onToggleTheme();
                    }}
                    className={`p-3 rounded-[16px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      isDark
                        ? 'border-[#0071e3] bg-[#2c2c2e] shadow-xs font-semibold'
                        : 'border-[#d6d6d6]/60 dark:border-white/10 hover:bg-white/5'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                      <Moon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">Dark Canvas</div>
                      <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">High contrast pit view</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Table & Density Options */}
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3">
                <h3 className="text-sm font-semibold tracking-tight">Layout & View Options</h3>

                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-medium">Compact Table Rows</div>
                      <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">Display more match rows and robot telemetry per screen</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.compactTables}
                      onChange={(e) => handleUpdate({ compactTables: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#d6d6d6]/40 dark:border-white/5">
                    <div>
                      <div className="text-xs font-medium">High Contrast Arena Mode</div>
                      <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">Enforce sharper borders for outdoor/bright sunlight viewing</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.highContrast}
                      onChange={(e) => handleUpdate({ highContrast: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: SCOUTING WORKFLOW */}
          {activeTab === 'scouting' && (
            <div className="space-y-5">
              
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3.5">
                <h3 className="text-sm font-semibold tracking-tight">Scout Defaults</h3>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#707070] dark:text-[#a1a1a6]">Default Scouter Name / Initials</label>
                  <input
                    type="text"
                    value={settings.defaultScouterName}
                    onChange={(e) => handleUpdate({ defaultScouterName: e.target.value })}
                    placeholder={user.displayName || 'e.g. Julian'}
                    className="w-full px-3.5 py-2.5 rounded-full bg-white dark:bg-[#2c2c2e] border border-[#d6d6d6]/70 dark:border-white/15 text-xs text-[#1d1d1f] dark:text-white outline-none focus:border-[#0071e3]"
                  />
                  <p className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">
                    Automatically pre-populates the Scout Name field whenever you open a new match scouting sheet.
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#d6d6d6]/40 dark:border-white/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-medium">Auto-Advance Match Number</div>
                      <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">Increment match number (e.g. Q12 → Q13) after submitting</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.autoAdvanceMatch}
                      onChange={(e) => handleUpdate({ autoAdvanceMatch: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#d6d6d6]/40 dark:border-white/5">
                    <div>
                      <div className="text-xs font-medium">Confirm Before Submission</div>
                      <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">Show a prompt to review auto & teleop values before saving</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.confirmBeforeSubmit}
                      onChange={(e) => handleUpdate({ confirmBeforeSubmit: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#d6d6d6]/40 dark:border-white/5">
                    <div>
                      <div className="text-xs font-medium">Haptic Feedback on Button Taps</div>
                      <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">Vibrate phone or tablet when incrementing coral/algae counters</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.hapticFeedback}
                      onChange={(e) => handleUpdate({ hapticFeedback: e.target.checked })}
                      className="rounded accent-[#0071e3] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: CONNECTIONS & DATA */}
          {activeTab === 'connections' && (
            <div className="space-y-5">
              
              {/* Match 13 Key Configuration */}
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#0071e3]" />
                    <h3 className="text-sm font-semibold tracking-tight">Match 13 Authorization Key</h3>
                  </div>
                  <a
                    href="https://match13.com/docs/api"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#0071e3] hover:underline"
                  >
                    <span>API Docs</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <p className="text-xs text-[#707070] dark:text-[#a1a1a6]">
                  Enter your Match 13 key to fetch live team ratings, event match simulations, and win probabilities.
                </p>

                <div className="space-y-2">
                  <input
                    type="password"
                    value={match13KeyInput}
                    onChange={(e) => setMatch13KeyInput(e.target.value)}
                    placeholder="m13_live_... or key"
                    className="w-full px-3.5 py-2.5 rounded-full bg-white dark:bg-[#2c2c2e] border border-[#d6d6d6]/70 dark:border-white/15 text-xs font-mono text-[#1d1d1f] dark:text-white outline-none focus:border-[#0071e3]"
                  />

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSaveMatch13Key}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#0071e3] text-white hover:bg-[#0077ed] transition-colors cursor-pointer"
                    >
                      {match13Saved ? 'Key Saved!' : 'Save Key'}
                    </button>

                    <button
                      type="button"
                      onClick={handleTestMatch13}
                      disabled={isTestingMatch13}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-white/10 border border-[#d6d6d6]/70 dark:border-white/10 text-[#1d1d1f] dark:text-white hover:bg-[#f5f5f7] dark:hover:bg-white/20 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      {isTestingMatch13 ? <RefreshCw className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3 text-[#34c759]" />}
                      <span>{isTestingMatch13 ? 'Testing...' : 'Check Connection'}</span>
                    </button>
                  </div>

                  {/* Match 13 Connection Test Result */}
                  {match13TestStatus && (
                    <div className={`p-3 rounded-[16px] text-xs flex items-start gap-2 border mt-2 ${
                      match13TestStatus.success 
                        ? 'bg-[#34c759]/10 text-emerald-900 dark:text-emerald-200 border-[#34c759]/30'
                        : 'bg-[#ff3b30]/10 text-rose-900 dark:text-rose-200 border-[#ff3b30]/30'
                    }`}>
                      {match13TestStatus.success ? (
                        <Check className="w-4 h-4 text-[#34c759] shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-[#ff3b30] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold">
                          {match13TestStatus.success ? 'Match 13 Connection Active' : 'Connection Check Failed'}
                        </div>
                        <div className="mt-0.5">{match13TestStatus.message}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Cache Management */}
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold tracking-tight">Offline Cache Storage</h3>
                    <p className="text-xs text-[#707070] dark:text-[#a1a1a6]">Local storage caches for TBA rosters, Match 13 data, and avatar icons.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearCaches}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-white/10 border border-[#d6d6d6]/70 dark:border-white/10 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{cacheCleared ? 'Cache Cleared!' : 'Clear Cache'}</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* TAB 5: ACCOUNT */}
          {activeTab === 'account' && (
            <div className="space-y-5">
              
              <div className="bg-[#f5f5f7] dark:bg-white/[0.03] p-4.5 rounded-[20px] border border-[#d6d6d6]/50 dark:border-white/10 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      className="w-12 h-12 rounded-full object-cover border border-[#d6d6d6]/70 dark:border-white/10 shadow-xs"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#0071e3] text-white text-base font-bold flex items-center justify-center shadow-xs">
                      {user.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div>
                    <h3 className="text-sm font-bold tracking-tight">{user.displayName}</h3>
                    <div className="text-xs text-[#707070] dark:text-[#a1a1a6]">{user.email}</div>
                    <div className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#0071e3]/10 text-[#0071e3]">
                      Role: {user.role.toUpperCase()}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#ff3b30]/10 text-[#ff3b30] hover:bg-[#ff3b30]/20 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </div>

              {/* Admin Permissions Shortcut */}
              {(user.role === 'admin' || user.role === 'captain') && onOpenAdminModal && (
                <div className="bg-[#0071e3]/5 p-4 rounded-[20px] border border-[#0071e3]/20 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#0071e3]">Team Admin Console</div>
                    <div className="text-[11px] text-[#707070] dark:text-[#a1a1a6]">Manage scouter approvals, roles, and master team data</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminModal();
                    }}
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#0071e3] text-white hover:bg-[#0077ed] transition-colors cursor-pointer"
                  >
                    Open Console
                  </button>
                </div>
              )}

              <div className="text-center pt-2 text-[11px] text-[#707070] dark:text-[#a1a1a6]">
                Radicubs Scouting & Strategy System • Team 7503 • 2026 REBUILT Edition
              </div>

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#d6d6d6]/50 dark:border-white/10 bg-[#f5f5f7]/60 dark:bg-white/[0.02] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              stopMicMeter();
              onClose();
            }}
            className="px-5 py-1.5 rounded-full text-xs font-semibold bg-[#1d1d1f] dark:bg-white text-white dark:text-[#1d1d1f] hover:bg-black dark:hover:bg-gray-100 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
