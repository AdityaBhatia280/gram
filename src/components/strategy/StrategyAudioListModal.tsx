import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Play, 
  Pause, 
  Sparkles, 
  Trash2, 
  Download, 
  Copy, 
  Check, 
  FileText, 
  Clock, 
  Users, 
  Volume2, 
  ChevronDown, 
  ChevronUp, 
  Mic,
  Calendar,
  AlertTriangle,
  RefreshCw,
  PlusCircle,
  Share2
} from 'lucide-react';
import { 
  StrategyAudioRecording, 
  StrategyAudioSummary 
} from '../../types';
import { 
  getPlayableAudioUrl, 
  deleteAudioRecording, 
  downloadRecordingAudioFile, 
  requestGeminiAudioAnalysis,
  saveLocalRecordingMetadata 
} from '../../lib/audioRecordingStore';
import { getUserSettings } from '../../lib/userSettingsStore';

interface StrategyAudioListModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordings: StrategyAudioRecording[];
  onRecordingsChange: (recordings: StrategyAudioRecording[]) => void;
  currentMatchNumber: string;
  eventKey: string;
  allianceColor: 'red' | 'blue';
  teamsInvolved: string[];
  currentWhiteboardNotes: string;
  onAppendNotesToWhiteboard: (notes: string) => void;
}

export const StrategyAudioListModal: React.FC<StrategyAudioListModalProps> = ({
  isOpen,
  onClose,
  recordings,
  onRecordingsChange,
  currentMatchNumber,
  eventKey,
  allianceColor,
  teamsInvolved,
  currentWhiteboardNotes,
  onAppendNotesToWhiteboard
}) => {
  const [activeRecordingId, setActiveRecordingId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appendedId, setAppendedId] = useState<string | null>(null);
  const [matchFilter, setMatchFilter] = useState<'current' | 'all'>('current');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  // Filter recordings
  const filteredRecordings = recordings.filter(r => {
    if (matchFilter === 'current') {
      const cleanCurrent = currentMatchNumber.toLowerCase().replace(/\s+/g, '');
      const cleanRec = (r.matchNumber || '').toLowerCase().replace(/\s+/g, '');
      return cleanCurrent === cleanRec;
    }
    return true;
  });

  // Handle Play/Pause for specific recording
  const handleTogglePlay = async (rec: StrategyAudioRecording) => {
    if (activeRecordingId === rec.id) {
      if (audioRef.current) {
        if (isPlaying) {
          audioRef.current.pause();
          setIsPlaying(false);
        } else {
          audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      }
      return;
    }

    // Changing active recording
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const url = await getPlayableAudioUrl(rec);
    if (!url) {
      alert('Unable to load audio file for playback.');
      return;
    }

    activeUrlRef.current = url;
    setActiveRecordingId(rec.id);
    setIsPlaying(false);
    setCurrentTime(0);

    if (audioRef.current) {
      const settings = getUserSettings();
      if (typeof (audioRef.current as any).setSinkId === 'function' && settings.audioOutputDeviceId && settings.audioOutputDeviceId !== 'default') {
        (audioRef.current as any).setSinkId(settings.audioOutputDeviceId).catch(() => {});
      }
      audioRef.current.volume = Math.min(1, Math.max(0, settings.soundVolume / 100));

      audioRef.current.src = url;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.load();
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        console.warn('Audio play error:', err);
      });
    }
  };

  // Change playback speed
  const handleCycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2];
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    const nextSpeed = speeds[nextIdx];
    setPlaybackRate(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  // Seek
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  // Run AI analysis
  const handleAnalyzeRecording = async (rec: StrategyAudioRecording) => {
    if (analyzingId) return;
    setAnalyzingId(rec.id);

    const result = await requestGeminiAudioAnalysis(rec, {
      matchNumber: rec.matchNumber || currentMatchNumber,
      eventKey: rec.eventKey || eventKey,
      allianceColor,
      teamsInvolved,
      currentNotes: currentWhiteboardNotes
    });

    setAnalyzingId(null);

    if (result.success && (result.transcript || result.aiSummary)) {
      const updatedRec: StrategyAudioRecording = {
        ...rec,
        transcript: result.transcript,
        aiSummary: result.aiSummary,
        analyzedAt: Date.now()
      };

      saveLocalRecordingMetadata(updatedRec);
      const updatedList = recordings.map(r => r.id === rec.id ? updatedRec : r);
      onRecordingsChange(updatedList);
    } else {
      alert(result.error || 'Failed to analyze recording with Gemini AI.');
    }
  };

  // Delete recording
  const handleDelete = async (recId: string) => {
    if (!confirm('Are you sure you want to delete this audio recording?')) return;
    if (activeRecordingId === recId && audioRef.current) {
      audioRef.current.pause();
      setActiveRecordingId(null);
      setIsPlaying(false);
    }
    await deleteAudioRecording(recId, eventKey);
    const updated = recordings.filter(r => r.id !== recId);
    onRecordingsChange(updated);
  };

  // Copy transcript to clipboard
  const handleCopyTranscript = (text: string, recId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(recId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Append summary to whiteboard
  const handleAppendToWhiteboard = (rec: StrategyAudioRecording) => {
    if (!rec.aiSummary) return;
    const text = `[Strategy Discussion Summary - ${rec.title} (${rec.matchNumber})]:\n${rec.aiSummary.shortSummary}\n• Commitments:\n${rec.aiSummary.tacticalCommitments?.map(c => `  - ${c.stationOrTeam} (${c.phase}): ${c.commitment}`).join('\n') || ''}`;
    onAppendNotesToWhiteboard(text);
    setAppendedId(rec.id);
    setTimeout(() => setAppendedId(null), 2000);
  };

  // Format seconds to mm:ss
  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200 select-none">
      
      {/* Audio element */}
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) {
            setDuration(audioRef.current.duration);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        className="hidden"
      />

      <div className="bg-white dark:bg-[#151A18] border border-[#E3E4DF] dark:border-[#29312E] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-[#1F2522] dark:text-[#E7ECE9]">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#111614] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                Strategy Audio Discussions & Playbook Recordings
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#E7F0EA] dark:bg-[#1E2623] text-[#174A3A] dark:text-[#A8C7B8] font-bold border border-[#174A3A]/20">
                  {recordings.length} Recorded
                </span>
              </h2>
              <p className="text-xs text-[#68736D] dark:text-[#8D9891]">
                Live audio captured during alliance strategy meetings with AI-powered summaries and verbatim transcripts
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E3E4DF] dark:hover:bg-[#29312E] text-[#68736D] hover:text-[#1F2522] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="px-4 py-2.5 bg-[#FAFAF8] dark:bg-[#131816] border-b border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center rounded-lg bg-[#EAEBE6] dark:bg-[#1A211E] p-1">
            <button
              onClick={() => setMatchFilter('current')}
              className={`px-3 py-1 rounded-md font-bold transition cursor-pointer ${
                matchFilter === 'current'
                  ? 'bg-white dark:bg-[#111614] text-[#174A3A] dark:text-[#48C78E] shadow-xs'
                  : 'text-[#68736D] dark:text-[#8D9891] hover:text-[#1F2522]'
              }`}
            >
              Current Match ({currentMatchNumber})
            </button>
            <button
              onClick={() => setMatchFilter('all')}
              className={`px-3 py-1 rounded-md font-bold transition cursor-pointer ${
                matchFilter === 'all'
                  ? 'bg-white dark:bg-[#111614] text-[#174A3A] dark:text-[#48C78E] shadow-xs'
                  : 'text-[#68736D] dark:text-[#8D9891] hover:text-[#1F2522]'
              }`}
            >
              All Event Matches ({recordings.length})
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[#68736D] dark:text-[#8D9891]">
            <Clock className="w-3.5 h-3.5" />
            <span>Total Discussion Time: {formatTime(recordings.reduce((acc, r) => acc + (r.durationSeconds || 0), 0))}</span>
          </div>
        </div>

        {/* Recordings list */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
          {filteredRecordings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-[#68736D] dark:text-[#8D9891] gap-3">
              <div className="p-4 rounded-full bg-[#EAEBE6] dark:bg-[#1E2522]">
                <Mic className="w-8 h-8 text-[#8D9891]" />
              </div>
              <p className="font-bold text-sm text-[#1F2522] dark:text-[#E7ECE9]">
                No strategy discussions recorded yet for {matchFilter === 'current' ? currentMatchNumber : 'this event'}
              </p>
              <p className="text-xs max-w-sm">
                Click the red <strong>Record Strategy Discussion</strong> button on the bottom left of your whiteboard to capture audio while discussing routes with alliance partners!
              </p>
            </div>
          ) : (
            filteredRecordings.map((rec) => {
              const isActive = activeRecordingId === rec.id;
              const isAnalyzing = analyzingId === rec.id;
              const isExpanded = expandedTranscriptId === rec.id;

              return (
                <div 
                  key={rec.id}
                  className={`border rounded-xl p-4 transition-all duration-150 flex flex-col gap-3 ${
                    isActive 
                      ? 'border-[#174A3A] dark:border-[#48C78E] bg-[#F7FAF8] dark:bg-[#141C18] shadow-md' 
                      : 'border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#171D1B] hover:border-[#CCD1CD] dark:hover:border-[#38433F]'
                  }`}
                >
                  {/* Top Bar: Title, tags, timestamps */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-[#E7F0EA] dark:bg-[#1E2A24] text-[#174A3A] dark:text-[#48C78E] font-bold text-xs">
                          {rec.matchNumber}
                        </span>
                        <h3 className="font-bold text-sm text-[#1F2522] dark:text-[#E7ECE9]">
                          {rec.title}
                        </h3>
                        <span className="text-xs text-[#68736D] dark:text-[#8D9891] flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3" />
                          {formatTime(rec.durationSeconds)}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#68736D] dark:text-[#8D9891]">
                        Recorded on {new Date(rec.createdAt).toLocaleDateString()} at {new Date(rec.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {/* Quick controls: download & delete */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => downloadRecordingAudioFile(rec)}
                        className="p-1.5 rounded-lg hover:bg-[#EAEBE6] dark:hover:bg-[#232B28] text-[#68736D] hover:text-[#1F2522] dark:hover:text-white transition cursor-pointer"
                        title="Download audio recording file"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(rec.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-[#68736D] hover:text-rose-500 transition cursor-pointer"
                        title="Delete recording"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Audio Player Controls */}
                  <div className="bg-[#F0F2EE] dark:bg-[#111614] border border-[#E3E4DF] dark:border-[#242C28] rounded-xl p-2.5 flex items-center gap-3">
                    <button
                      onClick={() => handleTogglePlay(rec)}
                      className="w-9 h-9 rounded-full bg-[#174A3A] hover:bg-[#1F5F4B] text-white flex items-center justify-center shrink-0 shadow-sm transition cursor-pointer active:scale-95"
                      title={isActive && isPlaying ? 'Pause' : 'Play'}
                    >
                      {isActive && isPlaying ? (
                        <Pause className="w-4 h-4 fill-white" />
                      ) : (
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      )}
                    </button>

                    {/* Progress scrubber */}
                    <div className="flex-1 flex flex-col gap-1">
                      <input
                        type="range"
                        min={0}
                        max={isActive && duration ? duration : rec.durationSeconds}
                        step={0.1}
                        value={isActive ? currentTime : 0}
                        onChange={isActive ? handleSeek : undefined}
                        disabled={!isActive}
                        className="w-full h-1.5 bg-[#D5D8D3] dark:bg-[#2A3430] rounded-lg appearance-none cursor-pointer accent-[#174A3A] dark:accent-[#48C78E]"
                      />
                      <div className="flex justify-between text-[10px] font-mono text-[#68736D] dark:text-[#8D9891]">
                        <span>{isActive ? formatTime(currentTime) : '00:00'}</span>
                        <span>{formatTime(rec.durationSeconds)}</span>
                      </div>
                    </div>

                    {/* Playback speed toggle */}
                    {isActive && (
                      <button
                        onClick={handleCycleSpeed}
                        className="px-2 py-1 rounded-md bg-[#E3E5DF] dark:bg-[#1E2522] text-[11px] font-mono font-bold hover:bg-[#D5D8D3] transition cursor-pointer"
                        title="Toggle playback speed"
                      >
                        {playbackRate}x
                      </button>
                    )}
                  </div>

                  {/* AI Analysis Section */}
                  {rec.aiSummary ? (
                    <div className="bg-[#F8FAF9] dark:bg-[#131917] border border-[#174A3A]/20 dark:border-[#48C78E]/20 rounded-xl p-3 flex flex-col gap-2.5">
                      
                      {/* Short summary header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#174A3A] dark:text-[#48C78E]">
                          <Sparkles className="w-4 h-4 text-amber-500" />
                          <span>Gemini AI Strategy Summary</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {/* Append to notes button */}
                          <button
                            onClick={() => handleAppendToWhiteboard(rec)}
                            className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#E7F0EA] dark:bg-[#1A2E26] hover:bg-[#D5E6DC] text-[#174A3A] dark:text-[#A8C7B8] text-[11px] font-bold transition cursor-pointer"
                            title="Insert summary into whiteboard strategy notes"
                          >
                            {appendedId === rec.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" />
                                <span>Appended</span>
                              </>
                            ) : (
                              <>
                                <PlusCircle className="w-3 h-3" />
                                <span>Add to Whiteboard</span>
                              </>
                            )}
                          </button>

                          {/* Re-analyze */}
                          <button
                            onClick={() => handleAnalyzeRecording(rec)}
                            disabled={isAnalyzing}
                            className="p-1 rounded-md hover:bg-[#E3E4DF] dark:hover:bg-[#202824] text-[#68736D] transition cursor-pointer"
                            title="Re-run AI Analysis"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Executive summary paragraph */}
                      <p className="text-xs text-[#2A3430] dark:text-[#C8D1CB] leading-relaxed font-medium">
                        {rec.aiSummary.shortSummary}
                      </p>

                      {/* Tactical Commitments list */}
                      {rec.aiSummary.tacticalCommitments && rec.aiSummary.tacticalCommitments.length > 0 && (
                        <div className="flex flex-col gap-1.5 pt-1">
                          <span className="text-[11px] font-bold text-[#4B5650] dark:text-[#9DA9A2] uppercase tracking-wider">
                            Tactical Commitments by Team:
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {rec.aiSummary.tacticalCommitments.map((c, i) => (
                              <div 
                                key={i}
                                className="flex items-start gap-1.5 p-2 rounded-lg bg-white dark:bg-[#1A221F] border border-[#E3E4DF] dark:border-[#27322E] text-xs"
                              >
                                <span className="px-1.5 py-0.5 rounded-sm bg-[#174A3A] text-white text-[10px] font-bold shrink-0">
                                  {c.stationOrTeam}
                                </span>
                                <div className="flex flex-col">
                                  <span className="text-[10px] text-[#68736D] uppercase font-bold">{c.phase}</span>
                                  <span className="text-[#1F2522] dark:text-[#E7ECE9]">{c.commitment}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Key Points & Risks */}
                      {rec.aiSummary.keyDiscussionPoints && rec.aiSummary.keyDiscussionPoints.length > 0 && (
                        <div className="flex flex-col gap-1 text-xs">
                          <span className="text-[11px] font-bold text-[#4B5650] dark:text-[#9DA9A2]">
                            Discussion Highlights:
                          </span>
                          <ul className="list-disc list-inside space-y-0.5 text-[#3D4742] dark:text-[#B6C2BB]">
                            {rec.aiSummary.keyDiscussionPoints.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Expandable Transcript */}
                      {rec.transcript && (
                        <div className="border-t border-[#E3E4DF] dark:border-[#29312E] pt-2 mt-1">
                          <div className="flex items-center justify-between">
                            <button
                              onClick={() => setExpandedTranscriptId(isExpanded ? null : rec.id)}
                              className="text-[11px] font-bold text-[#174A3A] dark:text-[#48C78E] hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              <span>{isExpanded ? 'Hide Verbatim Transcript' : 'Show Verbatim Transcript'}</span>
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>

                            <button
                              onClick={() => handleCopyTranscript(rec.transcript!, rec.id)}
                              className="text-[10px] text-[#68736D] hover:text-[#1F2522] dark:hover:text-white flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === rec.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy Transcript</span>
                                </>
                              )}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="mt-2 p-2.5 rounded-lg bg-white dark:bg-[#111614] border border-[#E3E4DF] dark:border-[#242C28] text-xs text-[#2A3430] dark:text-[#A8C7B8] font-mono leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap">
                              {rec.transcript}
                            </div>
                          )}
                        </div>
                      )}

                    </div>
                  ) : (
                    /* Analyze with Gemini AI Button */
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-[#68736D] dark:text-[#8D9891]">
                        No AI analysis yet. Run Gemini to get an executive summary, team commitments, and transcript.
                      </span>

                      <button
                        onClick={() => handleAnalyzeRecording(rec)}
                        disabled={isAnalyzing}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-linear-to-r from-[#174A3A] to-[#1E5C49] hover:from-[#1E5C49] hover:to-[#277D62] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className={`w-3.5 h-3.5 text-amber-300 ${isAnalyzing ? 'animate-spin' : ''}`} />
                        <span>{isAnalyzing ? 'Analyzing Discussion...' : 'Analyze with AI'}</span>
                      </button>
                    </div>
                  )}

                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#111614] flex items-center justify-between text-xs text-[#68736D] dark:text-[#8D9891]">
          <span>Recordings are saved to your browser and automatically included in your match playbook.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#1E5C49] text-white font-bold transition cursor-pointer"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
