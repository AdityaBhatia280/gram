import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  Square, 
  Play, 
  Pause, 
  Check, 
  Sparkles, 
  Trash2, 
  ListMusic, 
  Volume2, 
  AlertCircle,
  Clock,
  Radio,
  Download,
  FileText
} from 'lucide-react';
import { 
  StrategyAudioRecording, 
  StrategyAudioSummary 
} from '../../types';
import { 
  saveAudioBlobToIndexedDB, 
  saveLocalRecordingMetadata, 
  blobToBase64,
  getPlayableAudioUrl,
  requestGeminiAudioAnalysis 
} from '../../lib/audioRecordingStore';
import { getUserSettings } from '../../lib/userSettingsStore';

interface StrategyAudioRecorderProps {
  matchNumber: string;
  eventKey: string;
  allianceColor: 'red' | 'blue';
  teamsInvolved: string[];
  currentNotes?: string;
  isFullscreen?: boolean;
  recordings: StrategyAudioRecording[];
  onRecordingsChange: (recordings: StrategyAudioRecording[]) => void;
  onOpenRecordingsList: () => void;
  onAppendNotesToWhiteboard?: (notes: string) => void;
}

export const StrategyAudioRecorder: React.FC<StrategyAudioRecorderProps> = ({
  matchNumber,
  eventKey,
  allianceColor,
  teamsInvolved,
  currentNotes = '',
  isFullscreen = false,
  recordings,
  onRecordingsChange,
  onOpenRecordingsList,
  onAppendNotesToWhiteboard
}) => {
  // Recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Completed recording review preview
  const [lastFinishedRecording, setLastFinishedRecording] = useState<StrategyAudioRecording | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState<boolean>(false);
  const [customTitle, setCustomTitle] = useState<string>('');

  // Audio refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Formatted duration string: 01:23
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = Math.floor(secs % 60);
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Update preview audio url when last recording changes
  useEffect(() => {
    let active = true;
    if (lastFinishedRecording) {
      getPlayableAudioUrl(lastFinishedRecording).then(url => {
        if (active) setPreviewAudioUrl(url);
      });
    } else {
      setPreviewAudioUrl(null);
    }
    return () => {
      active = false;
    };
  }, [lastFinishedRecording]);

  // Audio level analyzer loop
  const startAudioMeter = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const checkLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animationFrameRef.current = requestAnimationFrame(checkLevel);
      };
      checkLevel();
    } catch (e) {
      console.warn('Audio meter initialization warning:', e);
    }
  };

  const stopAudioMeter = () => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }
    audioContextRef.current = null;
    analyserRef.current = null;
    setAudioLevel(0);
  };

  // Start recording
  const handleStartRecording = async () => {
    setErrorMsg(null);
    setLastFinishedRecording(null);
    setDurationSeconds(0);
    audioChunksRef.current = [];

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Microphone access is not supported by your browser or environment.');
      return;
    }

    try {
      const userSettings = getUserSettings();
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: userSettings.micEchoCancellation,
        noiseSuppression: userSettings.micNoiseSuppression,
        autoGainControl: true
      };

      if (userSettings.audioInputDeviceId && userSettings.audioInputDeviceId !== 'default') {
        audioConstraints.deviceId = { exact: userSettings.audioInputDeviceId };
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: audioConstraints 
      });

      // Find best supported mimeType
      let mimeType = 'audio/webm';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
          mimeType = 'audio/ogg';
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopAudioMeter();
        stream.getTracks().forEach(track => track.stop());

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const recId = `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const defaultTitle = `${matchNumber} Strategy (${teamsInvolved.join(', ') || 'Alliance'})`;

        const newRec: StrategyAudioRecording = {
          id: recId,
          createdAt: Date.now(),
          durationSeconds: durationSeconds,
          matchNumber: matchNumber || 'General',
          eventKey: eventKey,
          title: defaultTitle,
          mimeType: mimeType,
          fileSizeBytes: audioBlob.size
        };

        // Persist blob into IndexedDB
        await saveAudioBlobToIndexedDB(recId, audioBlob, mimeType);

        // Convert short blob to base64 for metadata
        try {
          const base64 = await blobToBase64(audioBlob);
          newRec.audioBase64 = base64;
        } catch (e) {
          console.warn('Base64 conversion note:', e);
        }

        saveLocalRecordingMetadata(newRec);

        // Update list
        const updatedList = [newRec, ...recordings];
        onRecordingsChange(updatedList);
        setLastFinishedRecording(newRec);
        setCustomTitle(defaultTitle);
      };

      recorder.start(1000); // chunk every 1s
      setIsRecording(true);
      setIsPaused(false);
      startAudioMeter(stream);

      // Start elapsed timer
      timerIntervalRef.current = setInterval(() => {
        setDurationSeconds(prev => prev + 1);
      }, 1000);

    } catch (err: any) {
      console.error('Microphone recording error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErrorMsg('Microphone access was denied. Please allow microphone permissions.');
      } else {
        setErrorMsg(`Microphone error: ${err?.message || err}`);
      }
    }
  };

  // Pause / Resume recording
  const handleTogglePause = () => {
    if (!mediaRecorderRef.current) return;
    if (isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      timerIntervalRef.current = setInterval(() => {
        setDurationSeconds(prev => prev + 1);
      }, 1000);
    } else {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
  };

  // Stop recording
  const handleStopRecording = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setIsPaused(false);
  };

  // Cancel recording without saving
  const handleCancelRecording = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    stopAudioMeter();
    audioChunksRef.current = [];
    setIsRecording(false);
    setIsPaused(false);
    setDurationSeconds(0);
  };

  // Toggle playback of preview audio
  const handleTogglePlayPreview = () => {
    if (!previewAudioRef.current) return;
    if (isPlayingPreview) {
      previewAudioRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      const settings = getUserSettings();
      if (typeof (previewAudioRef.current as any).setSinkId === 'function' && settings.audioOutputDeviceId && settings.audioOutputDeviceId !== 'default') {
        (previewAudioRef.current as any).setSinkId(settings.audioOutputDeviceId).catch(() => {});
      }
      previewAudioRef.current.volume = Math.min(1, Math.max(0, settings.soundVolume / 100));

      previewAudioRef.current.play().then(() => {
        setIsPlayingPreview(true);
      }).catch(err => {
        console.warn('Playback error:', err);
        setIsPlayingPreview(false);
      });
    }
  };

  // Trigger AI analysis on the finished recording
  const handleAnalyzeWithAI = async () => {
    if (!lastFinishedRecording || isAnalyzingAi) return;
    setIsAnalyzingAi(true);
    setErrorMsg(null);

    const result = await requestGeminiAudioAnalysis(lastFinishedRecording, {
      matchNumber,
      eventKey,
      allianceColor,
      teamsInvolved,
      currentNotes
    });

    setIsAnalyzingAi(false);

    if (result.success && (result.transcript || result.aiSummary)) {
      const updatedRec: StrategyAudioRecording = {
        ...lastFinishedRecording,
        title: customTitle.trim() || lastFinishedRecording.title,
        transcript: result.transcript,
        aiSummary: result.aiSummary,
        analyzedAt: Date.now()
      };

      saveLocalRecordingMetadata(updatedRec);
      setLastFinishedRecording(updatedRec);

      const updatedList = recordings.map(r => r.id === updatedRec.id ? updatedRec : r);
      onRecordingsChange(updatedList);

      // Auto-append summary to notes if user desires
      if (onAppendNotesToWhiteboard && result.aiSummary?.shortSummary) {
        const appended = `[AI Strategy Audio Summary - ${updatedRec.title}]:\n${result.aiSummary.shortSummary}\n• Key points: ${result.aiSummary.keyDiscussionPoints?.join('; ')}`;
        onAppendNotesToWhiteboard(appended);
      }
    } else {
      setErrorMsg(result.error || 'Failed to analyze recording with Gemini AI.');
    }
  };

  return (
    <div className={`transition-all duration-200 pointer-events-auto ${
      isFullscreen 
        ? 'fixed bottom-4 left-4 z-50' 
        : 'fixed bottom-4 left-4 z-40'
    }`}>
      
      {/* Hidden Audio element for preview playback */}
      {previewAudioUrl && (
        <audio 
          ref={previewAudioRef} 
          src={previewAudioUrl} 
          onEnded={() => setIsPlayingPreview(false)}
          className="hidden"
        />
      )}

      {/* Main Recording Bar / Floating Widget */}
      <div className="bg-[#111614]/95 backdrop-blur-md border border-[#29312E] text-[#E7ECE9] rounded-2xl p-2 sm:p-2.5 shadow-2xl flex flex-col gap-2 max-w-xs sm:max-w-md">
        
        {/* Error notification if any */}
        {errorMsg && (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-rose-950/70 border border-rose-800/60 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span className="flex-1">{errorMsg}</span>
            <button 
              onClick={() => setErrorMsg(null)}
              className="text-rose-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* ACTIVE RECORDING STATE */}
        {isRecording ? (
          <div className="flex items-center justify-between gap-3 animate-in fade-in duration-150">
            {/* Pulsing indicator & timer */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex items-center justify-center">
                <span className="w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping absolute" />
                <span className="w-3.5 h-3.5 rounded-full bg-rose-600 relative flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                </span>
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-rose-400 uppercase tracking-wide">
                    {isPaused ? 'Paused' : 'Recording Strategy'}
                  </span>
                  <span className="font-mono text-sm font-bold text-white">
                    {formatTime(durationSeconds)}
                  </span>
                </div>
                {/* Live audio level bar */}
                <div className="w-28 h-1.5 bg-[#1F2623] rounded-full overflow-hidden mt-0.5">
                  <div 
                    className="h-full bg-linear-to-r from-emerald-500 via-amber-400 to-rose-500 transition-all duration-75"
                    style={{ width: `${isPaused ? 0 : audioLevel}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Action buttons while recording */}
            <div className="flex items-center gap-1.5">
              {/* Pause / Resume */}
              <button
                onClick={handleTogglePause}
                className="p-2 rounded-lg bg-[#1D2421] hover:bg-[#28322E] text-[#8D9891] hover:text-white border border-[#29312E] transition cursor-pointer"
                title={isPaused ? 'Resume Recording' : 'Pause Recording'}
              >
                {isPaused ? <Play className="w-4 h-4 text-emerald-400 fill-emerald-400" /> : <Pause className="w-4 h-4" />}
              </button>

              {/* Stop & Save */}
              <button
                onClick={handleStopRecording}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
                title="Stop and save recording to playbook"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>Save</span>
              </button>

              {/* Discard */}
              <button
                onClick={handleCancelRecording}
                className="p-2 rounded-lg hover:bg-rose-950/60 text-[#8D9891] hover:text-rose-400 transition cursor-pointer"
                title="Discard recording"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : lastFinishedRecording ? (
          /* POST-RECORDING REVIEW & AI ANALYZE BANNER */
          <div className="flex flex-col gap-2 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-[#29312E] pb-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-xs font-bold text-[#E7ECE9]">
                  Audio Saved ({formatTime(lastFinishedRecording.durationSeconds)})
                </span>
              </div>
              <button
                onClick={() => setLastFinishedRecording(null)}
                className="text-xs text-[#8D9891] hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>

            {/* Audio player preview & title input */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleTogglePlayPreview}
                className="p-2 rounded-lg bg-[#174A3A] hover:bg-[#1E5C49] text-white transition cursor-pointer shadow-xs"
                title={isPlayingPreview ? 'Pause' : 'Play recorded audio'}
              >
                {isPlayingPreview ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
              </button>

              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Recording Title..."
                className="flex-1 bg-[#181E1B] border border-[#29312E] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-[#55605B] focus:outline-hidden focus:border-[#48C78E]"
              />
            </div>

            {/* AI Summary / Action Trigger */}
            {lastFinishedRecording.aiSummary ? (
              <div className="bg-[#141A17] border border-[#174A3A]/40 rounded-xl p-2.5 flex flex-col gap-1 text-xs">
                <div className="flex items-center gap-1.5 text-[#48C78E] font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Strategy Summary Ready</span>
                </div>
                <p className="text-[#C4CFC8] line-clamp-2 leading-relaxed">
                  {lastFinishedRecording.aiSummary.shortSummary}
                </p>
                <div className="flex items-center justify-between mt-1 pt-1 border-t border-[#29312E]">
                  <button
                    onClick={onOpenRecordingsList}
                    className="text-[11px] text-[#48C78E] hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <FileText className="w-3 h-3" />
                    <span>View Full Breakdown</span>
                  </button>
                  {lastFinishedRecording.transcript && (
                    <span className="text-[10px] text-[#8D9891]">
                      {lastFinishedRecording.transcript.length} chars transcribed
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleAnalyzeWithAI}
                  disabled={isAnalyzingAi}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-linear-to-r from-[#174A3A] to-[#1F6650] hover:from-[#1E5C49] hover:to-[#277D62] text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className={`w-3.5 h-3.5 text-amber-300 ${isAnalyzingAi ? 'animate-spin' : ''}`} />
                  <span>{isAnalyzingAi ? 'Analyzing Discussion...' : 'Analyze with AI'}</span>
                </button>

                <button
                  onClick={onOpenRecordingsList}
                  className="p-1.5 rounded-lg bg-[#181E1B] hover:bg-[#202723] border border-[#29312E] text-[#8D9891] hover:text-white transition cursor-pointer"
                  title="Open Strategy Recordings Library"
                >
                  <ListMusic className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          /* IDLE TRIGGER BUTTON */
          <div className="flex items-center justify-between gap-2.5">
            <button
              onClick={handleStartRecording}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg transition cursor-pointer active:scale-95 group"
              title="Record alliance strategy discussion (microphone)"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-white group-hover:scale-125 transition-transform" />
              <Mic className="w-4 h-4" />
              <span>Record Strategy Discussion</span>
            </button>

            {/* View saved recordings count button */}
            <button
              onClick={onOpenRecordingsList}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#181E1B] hover:bg-[#202824] border border-[#29312E] hover:border-[#174A3A] text-xs font-bold text-[#E7ECE9] transition cursor-pointer"
              title="View all strategy recordings for this match & playbook"
            >
              <ListMusic className="w-4 h-4 text-[#48C78E]" />
              <span className="hidden sm:inline">Recordings</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#111614] text-[10px] text-[#8D9891] border border-[#29312E]">
                {recordings.length}
              </span>
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
