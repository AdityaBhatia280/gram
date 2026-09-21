import React, { useState } from 'react';
import { 
  AIStrategyAnalysis, 
  DriverStationInfo, 
  StrategyPhase, 
  WhiteboardStroke, 
  StrategyWaypoint, 
  PlacedRobotToken, 
  StrategyAnnotation 
} from '../../types';
import { 
  Sparkles, 
  AlertTriangle, 
  CheckCircle2, 
  TrendingUp, 
  Bot, 
  ShieldCheck, 
  MessageSquare, 
  Send, 
  RefreshCw, 
  Zap,
  Check,
  Mic,
  ListMusic
} from 'lucide-react';
import { analyzeStrategyWithAI, askStrategyAICoach } from '../../lib/strategyStore';
import { StrategyAudioRecording } from '../../types';

interface AIStrategyPanelProps {
  matchNumber: string;
  eventKey: string;
  allianceColor: 'red' | 'blue';
  phase: StrategyPhase;
  ourStations: DriverStationInfo[];
  opposingStations: DriverStationInfo[];
  strokes: WhiteboardStroke[];
  waypoints: StrategyWaypoint[];
  tokens: PlacedRobotToken[];
  annotations: StrategyAnnotation[];
  customNotes: string;
  savedAnalysis?: AIStrategyAnalysis;
  recordings?: StrategyAudioRecording[];
  onOpenRecordingsList?: () => void;
  onAnalysisGenerated: (analysis: AIStrategyAnalysis) => void;
}

export const AIStrategyPanel: React.FC<AIStrategyPanelProps> = ({
  matchNumber,
  eventKey,
  allianceColor,
  phase,
  ourStations,
  opposingStations,
  strokes,
  waypoints,
  tokens,
  annotations,
  customNotes,
  savedAnalysis,
  recordings = [],
  onOpenRecordingsList,
  onAnalysisGenerated
}) => {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AIStrategyAnalysis | undefined>(savedAnalysis);
  const [error, setError] = useState<string | null>(null);

  // Chat state
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string }>>([
    {
      sender: 'ai',
      text: 'Hello Drive Team! I am your AI Strategy Coach. Draw your autonomous paths or match routes on the whiteboard and click "Run AI Match Analysis", or ask me any tactical question!'
    }
  ]);

  // Sync savedAnalysis when props change
  React.useEffect(() => {
    if (savedAnalysis) {
      setAnalysis(savedAnalysis);
    }
  }, [savedAnalysis]);

  const handleRunAnalysis = async () => {
    setLoading(true);
    setError(null);

    const strokesSummary = strokes.map(s => ({
      robotStation: s.robotStation,
      color: s.color,
      tool: s.tool,
      phase: s.phase,
      pointsCount: s.points?.length || 0,
      startPoint: s.points?.[0] || { x: 0, y: 0 },
      endPoint: s.points?.[(s.points?.length || 1) - 1] || { x: 0, y: 0 }
    }));

    const audioRecordingsSummary = recordings.map(r => ({
      title: r.title,
      matchNumber: r.matchNumber,
      durationSeconds: r.durationSeconds,
      transcript: r.transcript,
      aiSummary: r.aiSummary
    }));

    const result = await analyzeStrategyWithAI({
      matchNumber,
      eventKey,
      allianceColor,
      driverStations: ourStations,
      opposingStations,
      phase,
      strokesSummary,
      waypoints,
      tokens,
      annotations,
      customNotes,
      audioRecordingsSummary
    });

    setLoading(false);

    if (result.success && result.analysis) {
      setAnalysis(result.analysis);
      onAnalysisGenerated(result.analysis);
    } else {
      setError(result.error || 'Failed to analyze strategy. Make sure GEMINI_API_KEY is configured in Settings.');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatQuestion.trim() || chatLoading) return;

    const userText = chatQuestion.trim();
    setChatQuestion('');
    setChatMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setChatLoading(true);

    const context = {
      matchNumber,
      allianceColor,
      ourStations,
      opposingStations,
      analysis,
      customNotes,
      waypointsCount: waypoints.length,
      strokesCount: strokes.length,
      recordings: recordings.map(r => ({
        title: r.title,
        matchNumber: r.matchNumber,
        durationSeconds: r.durationSeconds,
        transcript: r.transcript,
        shortSummary: r.aiSummary?.shortSummary,
        tacticalCommitments: r.aiSummary?.tacticalCommitments,
        keyDiscussionPoints: r.aiSummary?.keyDiscussionPoints
      }))
    };

    const res = await askStrategyAICoach(userText, context);
    setChatLoading(false);

    if (res.success && res.answer) {
      setChatMessages(prev => [...prev, { sender: 'ai', text: res.answer! }]);
    } else {
      setChatMessages(prev => [
        ...prev, 
        { sender: 'ai', text: res.error || 'Unable to connect to AI Coach. Please check your network or API key.' }
      ]);
    }
  };

  return (
    <div className="bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] rounded-xl p-4 shadow-xs flex flex-col gap-4 text-[#1F2522] dark:text-[#E7ECE9]">
      
      {/* Header with Run Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/20">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] uppercase tracking-wide flex items-center gap-2">
              Gemini AI Match Strategy Analyzer
            </h3>
            <p className="text-[11px] text-[#68736D] dark:text-[#8D9891]">
              Autonomous routine review, collision warnings, and match playbook generator
            </p>
          </div>
        </div>

        <button
          onClick={handleRunAnalysis}
          disabled={loading}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white font-bold text-xs shadow-xs transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
        >
          {loading ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Analyzing Match...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Run AI Match Analysis</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Analysis Results */}
      {analysis && (
        <div className="flex flex-col gap-3.5 animate-in fade-in duration-300">
          
          {/* 1. Executive Summary */}
          <div className="p-3 rounded-xl bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#174A3A] dark:text-[#A8C7B8] mb-1">
              <Zap className="w-3.5 h-3.5" />
              <span>GAME PLAN SUMMARY</span>
            </div>
            <p className="text-xs text-[#1F2522] dark:text-[#E7ECE9] leading-relaxed font-medium">
              {analysis.summary}
            </p>
          </div>

          {/* 2. Auto Routine Breakdown & Classification */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
                AUTONOMOUS ROUTINE CLASSIFICATION
              </span>
              <span className="text-[11px] text-[#68736D] dark:text-[#8D9891]">
                Projected Auto: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{analysis.scoringProjection.autoPoints} pts</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {analysis.autoClassification.map((auto, idx) => (
                <div 
                  key={idx}
                  className="rounded-xl p-2.5 bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div>
                      <span className="text-[10px] font-black uppercase text-[#174A3A] dark:text-[#A8C7B8]">
                        {auto.station}
                      </span>
                      <h4 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] leading-snug">
                        {auto.routineName}
                      </h4>
                    </div>

                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase border ${
                      auto.riskFactor === 'High' 
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200' 
                        : auto.riskFactor === 'Moderate'
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200'
                    }`}>
                      {auto.riskFactor} Risk
                    </span>
                  </div>

                  <p className="text-[11px] text-[#68736D] dark:text-[#8D9891] leading-normal">
                    {auto.description}
                  </p>

                  <div className="pt-1.5 border-t border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between text-[11px]">
                    <span className="text-[#68736D]">Expected:</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">+{auto.expectedPoints} pts</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Collision Warnings */}
          {analysis.collisionWarnings && analysis.collisionWarnings.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                PATH COLLISION & BOTTLENECK ALERTS
              </span>

              <div className="flex flex-col gap-1.5">
                {analysis.collisionWarnings.map((warn, idx) => (
                  <div 
                    key={idx}
                    className={`rounded-xl p-2.5 border flex flex-col gap-1 ${
                      warn.severity === 'high'
                        ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200'
                        : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-white/80 dark:bg-black/40 border border-black/10">
                          {warn.severity}
                        </span>
                        <strong className="font-bold">{warn.location}</strong>
                      </div>
                      <span className="text-[11px] opacity-80">{warn.teamsInvolved}</span>
                    </div>

                    <p className="text-xs">{warn.issue}</p>

                    <div className="mt-0.5 pt-1 border-t border-black/10 text-xs font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span><strong>Fix:</strong> {warn.recommendation}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Scoring Projections & Win Probability Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-center">
            <div className="p-1.5">
              <span className="text-[10px] uppercase font-bold text-[#68736D] block">Auto Pts</span>
              <strong className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {analysis.scoringProjection.autoPoints}
              </strong>
            </div>

            <div className="p-1.5">
              <span className="text-[10px] uppercase font-bold text-[#68736D] block">Teleop Coral</span>
              <strong className="text-sm font-bold text-sky-700 dark:text-sky-400">
                {analysis.scoringProjection.teleopCoralCycles}
              </strong>
            </div>

            <div className="p-1.5">
              <span className="text-[10px] uppercase font-bold text-[#68736D] block">Total Projected</span>
              <strong className="text-sm font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                {analysis.scoringProjection.totalProjected} pts
              </strong>
            </div>

            <div className="p-1.5">
              <span className="text-[10px] uppercase font-bold text-[#174A3A] dark:text-[#A8C7B8] block">Win Likelihood</span>
              <strong className="text-sm font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                {analysis.scoringProjection.winProbability}
              </strong>
            </div>
          </div>

          {/* 5. Teleop Roles & Counter Strategy Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Roles */}
            <div className="p-3 rounded-xl bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
                TELEOP ROLES & TRAFFIC
              </span>

              <div className="flex flex-col gap-1 text-xs">
                {analysis.teleopStrategy.roleAssignments?.map((role, idx) => (
                  <div key={idx}>
                    <span className="font-bold">{role.station}: </span>
                    <span className="text-[#174A3A] dark:text-[#A8C7B8] font-medium">{role.primaryRole}</span>
                    {role.lane && <span className="text-[#68736D]"> ({role.lane})</span>}
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-[#68736D] pt-1.5 border-t border-[#E3E4DF] dark:border-[#29312E]">
                <strong>Traffic:</strong> {analysis.teleopStrategy.trafficManagement}
              </p>
            </div>

            {/* Counter Tactics */}
            <div className="p-3 rounded-xl bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                COUNTER STRATEGY
              </span>

              <div className="text-xs">
                <strong className="text-rose-700 dark:text-rose-300">Opponent Threat: </strong>
                <span>{analysis.counterStrategy.primaryOpponentThreat}</span>
              </div>

              <div className="text-xs">
                <strong className="text-[#174A3A] dark:text-[#A8C7B8]">Tactical Counter: </strong>
                <span>{analysis.counterStrategy.tacticalCounter}</span>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* 6. Interactive Strategy Coach Q&A */}
      <div className="mt-1 pt-3 border-t border-[#E3E4DF] dark:border-[#29312E] flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9]">
          <MessageSquare className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
          <span>ASK STRATEGY COACH (AI Q&A)</span>
        </div>

        {/* Recorded Audio Discussions Awareness Badge */}
        {recordings && recordings.length > 0 && (
          <div className="flex items-center justify-between p-2 rounded-lg bg-[#E7F0EA] dark:bg-[#15231C] border border-[#174A3A]/30 text-xs">
            <div className="flex items-center gap-2">
              <Mic className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
              <span className="font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                {recordings.length} Strategy Discussion{recordings.length > 1 ? 's' : ''} Attached
              </span>
            </div>
            {onOpenRecordingsList && (
              <button
                type="button"
                onClick={onOpenRecordingsList}
                className="text-[11px] font-bold text-[#174A3A] dark:text-[#48C78E] hover:underline cursor-pointer flex items-center gap-1"
              >
                <ListMusic className="w-3 h-3" />
                <span>Listen & Review</span>
              </button>
            )}
          </div>
        )}

        {/* Quick query chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {recordings && recordings.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setChatQuestion("In this match, what did we talk about in our recorded strategy discussion?");
              }}
              className="px-2 py-1 rounded-md bg-[#F0F2EE] dark:bg-[#1E2522] hover:bg-[#E3E5DF] text-[11px] text-[#174A3A] dark:text-[#A8C7B8] font-medium border border-[#E3E4DF] dark:border-[#2B3530] transition cursor-pointer flex items-center gap-1"
            >
              <Mic className="w-3 h-3 text-rose-500" />
              <span>"What did we discuss in our recording?"</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setChatQuestion("What are each team's tactical commitments for auto and teleop?");
            }}
            className="px-2 py-1 rounded-md bg-[#F0F2EE] dark:bg-[#1E2522] hover:bg-[#E3E5DF] text-[11px] text-[#174A3A] dark:text-[#A8C7B8] font-medium border border-[#E3E4DF] dark:border-[#2B3530] transition cursor-pointer"
          >
            <span>"What are our tactical commitments?"</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setChatQuestion("Are there any robot collisions or bottlenecks in our auto plan?");
            }}
            className="px-2 py-1 rounded-md bg-[#F0F2EE] dark:bg-[#1E2522] hover:bg-[#E3E5DF] text-[11px] text-[#174A3A] dark:text-[#A8C7B8] font-medium border border-[#E3E4DF] dark:border-[#2B3530] transition cursor-pointer"
          >
            <span>"Check for collision bottlenecks"</span>
          </button>
        </div>

        {/* Chat History Box */}
        <div className="max-h-40 overflow-y-auto space-y-2 p-2.5 rounded-xl bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
          {chatMessages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-3 py-1.5 ${
                  msg.sender === 'user'
                    ? 'bg-[#174A3A] text-white font-medium'
                    : 'bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9]'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {chatLoading && (
            <div className="flex items-center gap-1.5 text-[#68736D] text-xs italic">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#174A3A]" />
              <span>AI Coach is strategizing...</span>
            </div>
          )}
        </div>

        {/* Question Input */}
        <form onSubmit={handleSendChat} className="flex items-center gap-2">
          <input
            type="text"
            value={chatQuestion}
            onChange={(e) => setChatQuestion(e.target.value)}
            placeholder="Ask AI Coach (e.g. 'What if DS2 auto fails?', 'How to counter opposing DS1?')"
            className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#F7F6F2] dark:bg-[#141816] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] placeholder-[#68736D] outline-none focus:border-[#174A3A]"
          />
          <button
            type="submit"
            disabled={!chatQuestion.trim() || chatLoading}
            className="px-3 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#133E31] disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>

    </div>
  );
};
