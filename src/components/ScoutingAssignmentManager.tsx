import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Shuffle, 
  CheckCircle2, 
  AlertTriangle, 
  Plus, 
  Trash2, 
  Lock, 
  UserCheck, 
  Sparkles, 
  Layers, 
  Search, 
  X,
  Dice5,
  Eye,
  Check,
  Send,
  HelpCircle,
  Clock
} from 'lucide-react';
import { 
  AppUser, 
  TBATeam, 
  TBAMatch, 
  ScoutAssignment, 
  ROLE_PERMISSIONS 
} from '../types';
import { 
  saveScoutAssignment, 
  saveScoutAssignmentsBatch, 
  deleteScoutAssignment, 
  clearAllEventAssignments 
} from '../lib/scoutingStore';

interface ScoutingAssignmentManagerProps {
  currentUser: AppUser;
  activeEventKey: string;
  users: AppUser[];
  teams: TBATeam[];
  matches: TBAMatch[];
  assignments: ScoutAssignment[];
  onNotification: (msg: string) => void;
}

interface SpecificTeamRequest {
  id: string;
  user_uid: string;
  user_name: string;
  team_number: string;
  match_number?: string;
  notes?: string;
}

interface StagedAssignment {
  user_uid: string;
  user_name: string;
  team_number: string;
  match_number: string;
  alliance_station?: string;
  alliance_color?: 'red' | 'blue';
  is_locked?: boolean;
}

// Utility: Fisher-Yates shuffle
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const ScoutingAssignmentManager: React.FC<ScoutingAssignmentManagerProps> = ({
  currentUser,
  activeEventKey,
  users,
  teams,
  matches,
  assignments,
  onNotification
}) => {
  // -------------------------------------------------------------
  // 1. ACTIVE SCOUTERS TODAY SELECTION
  // -------------------------------------------------------------
  const storageKeyActive = `radicubs_active_scouters_${activeEventKey}`;
  const storageKeyRequests = `radicubs_team_requests_${activeEventKey}`;

  const [selectedUserUids, setSelectedUserUids] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(storageKeyActive);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {}
      }
    }
    // Default to approved users who are scouters, strategists, or admins
    return users
      .filter(u => u.status === 'approved' && (u.role === 'scouter' || u.role === 'strategist' || u.role === 'admin'))
      .map(u => u.uid);
  });

  // Guest scouters (volunteers without google account)
  const [guestScouters, setGuestScouters] = useState<{ uid: string; displayName: string }[]>([]);
  const [newGuestName, setNewGuestName] = useState('');

  // Persist selected scouters
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKeyActive, JSON.stringify(selectedUserUids));
    }
  }, [selectedUserUids, storageKeyActive]);

  // Combined active scouter pool
  const allAvailableScouters = useMemo(() => {
    const approved = users.filter(u => u.status === 'approved');
    const guestItems = guestScouters.map(g => ({
      uid: g.uid,
      email: '',
      displayName: g.displayName,
      role: 'scouter' as const,
      status: 'approved' as const,
      createdAt: 0
    }));
    return [...approved, ...guestItems];
  }, [users, guestScouters]);

  const activeScouters = useMemo(() => {
    return allAvailableScouters.filter(u => selectedUserUids.includes(u.uid));
  }, [allAvailableScouters, selectedUserUids]);

  const toggleUserSelection = (uid: string) => {
    setSelectedUserUids(prev => 
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  const handleSelectAll = () => {
    setSelectedUserUids(allAvailableScouters.map(u => u.uid));
  };

  const handleSelectScoutersOnly = () => {
    setSelectedUserUids(
      allAvailableScouters.filter(u => u.role === 'scouter' || u.role === 'strategist').map(u => u.uid)
    );
  };

  const handleClearScouters = () => {
    setSelectedUserUids([]);
  };

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newGuestName.trim();
    if (!clean) return;
    const guestUid = `guest_${clean.toLowerCase().replace(/\s+/g, '_')}_${Date.now().toString().slice(-4)}`;
    setGuestScouters(prev => [...prev, { uid: guestUid, displayName: `${clean} (Guest)` }]);
    setSelectedUserUids(prev => [...prev, guestUid]);
    setNewGuestName('');
    onNotification(`Added guest scouter: ${clean}`);
  };

  // -------------------------------------------------------------
  // 2. SPECIFIC TEAM REQUESTS / PREFERENCES
  // -------------------------------------------------------------
  const [specificRequests, setSpecificRequests] = useState<SpecificTeamRequest[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(storageKeyRequests);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {}
      }
    }
    return [];
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKeyRequests, JSON.stringify(specificRequests));
    }
  }, [specificRequests, storageKeyRequests]);

  const [reqUserUid, setReqUserUid] = useState('');
  const [reqTeamNumber, setReqTeamNumber] = useState('');
  const [reqNotes, setReqNotes] = useState('');

  const handleAddSpecificRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqUserUid || !reqTeamNumber.trim()) {
      alert('Please choose a scouter and specify a team number.');
      return;
    }

    const cleanTeam = reqTeamNumber.trim().replace(/\D/g, '');
    if (!cleanTeam) {
      alert('Please enter a valid numeric team number.');
      return;
    }

    const targetUser = allAvailableScouters.find(u => u.uid === reqUserUid);
    const userName = targetUser ? (targetUser.displayName || targetUser.email) : 'Scouter';

    // Check if this scouter already has this team locked
    const existing = specificRequests.find(r => r.user_uid === reqUserUid && r.team_number === cleanTeam);
    if (existing) {
      alert(`${userName} is already set to scout Team #${cleanTeam}.`);
      return;
    }

    const newReq: SpecificTeamRequest = {
      id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      user_uid: reqUserUid,
      user_name: userName,
      team_number: cleanTeam,
      notes: reqNotes.trim() || undefined
    };

    setSpecificRequests(prev => [...prev, newReq]);
    // Ensure this scouter is activated in today's active pool
    if (!selectedUserUids.includes(reqUserUid)) {
      setSelectedUserUids(prev => [...prev, reqUserUid]);
    }
    setReqTeamNumber('');
    setReqNotes('');
    onNotification(`Locked Team #${cleanTeam} for ${userName}`);
  };

  const handleRemoveSpecificRequest = (id: string) => {
    setSpecificRequests(prev => prev.filter(r => r.id !== id));
    onNotification('Removed team preference lock');
  };

  // -------------------------------------------------------------
  // 3. RANDOMIZED AUTO-DISTRIBUTION ENGINE
  // -------------------------------------------------------------
  const [requiredScoutsPerTeam, setRequiredScoutsPerTeam] = useState<number>(3);
  const [stagedAssignments, setStagedAssignments] = useState<StagedAssignment[] | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<'byScouter' | 'byTeam'>('byScouter');
  const [isPublishing, setIsPublishing] = useState(false);

  // Teams list available at the event
  const eventTeamsList = useMemo<TBATeam[]>(() => {
    if (teams && teams.length > 0) {
      return [...teams].sort((a, b) => a.team_number - b.team_number);
    }
    // Fallback: extract unique teams from matches
    const teamSet = new Set<string>();
    matches.forEach(m => {
      [...(m.alliances.red.team_keys || []), ...(m.alliances.blue.team_keys || [])].forEach(k => {
        teamSet.add(k.replace(/^frc/, ''));
      });
    });
    return Array.from(teamSet).sort((a, b) => Number(a) - Number(b)).map(t => ({
      key: `frc${t}`,
      team_number: Number(t),
      nickname: `Team ${t}`,
      name: `Team ${t}`,
      city: '',
      state_prov: '',
      country: ''
    }));
  }, [teams, matches]);

  // Mapping of qual matches per team
  const teamQualMatchesMap = useMemo(() => {
    const map = new Map<string, { match: TBAMatch; color: 'red' | 'blue'; station: string }[]>();
    const qualMatches = matches
      .filter(m => m.comp_level === 'qm')
      .sort((a, b) => a.match_number - b.match_number);

    qualMatches.forEach(m => {
      const redKeys = (m.alliances.red.team_keys || []).map(k => k.replace(/^frc/, ''));
      const blueKeys = (m.alliances.blue.team_keys || []).map(k => k.replace(/^frc/, ''));

      redKeys.forEach((t, idx) => {
        if (!map.has(t)) map.set(t, []);
        map.get(t)!.push({ match: m, color: 'red', station: `R${idx + 1}` });
      });

      blueKeys.forEach((t, idx) => {
        if (!map.has(t)) map.set(t, []);
        map.get(t)!.push({ match: m, color: 'blue', station: `B${idx + 1}` });
      });
    });

    return map;
  }, [matches]);

  const runRandomizer = () => {
    if (activeScouters.length === 0) {
      alert('Please select at least one scouter who is scouting today.');
      return;
    }

    if (eventTeamsList.length === 0) {
      alert('No teams found for this event. Please select a valid event with teams loaded.');
      return;
    }

    if (activeScouters.length < requiredScoutsPerTeam) {
      const proceed = confirm(
        `You selected ${activeScouters.length} scouters, but requested ${requiredScoutsPerTeam} scouts per team. ` +
        `To ensure each team is scouted by ${requiredScoutsPerTeam} DIFFERENT people, select at least ${requiredScoutsPerTeam} scouters. ` +
        `Proceed anyway with maximum unique distribution?`
      );
      if (!proceed) return;
    }

    // Workload tracker: user_uid -> count of assignments
    const scouterWorkload = new Map<string, number>();
    activeScouters.forEach(s => scouterWorkload.set(s.uid, 0));

    // Scouter schedule tracker: user_uid -> Set of match numbers assigned (to avoid double-booking in same match)
    const scouterMatchSchedule = new Map<string, Set<string>>();
    activeScouters.forEach(s => scouterMatchSchedule.set(s.uid, new Set()));

    // Team assignments map: team_number -> array of { user_uid, user_name, is_locked, match_number }
    const teamAssignmentsMap = new Map<string, { user_uid: string; user_name: string; is_locked: boolean; match_number?: string }[]>();
    eventTeamsList.forEach(t => teamAssignmentsMap.set(String(t.team_number), []));

    // STEP A: Lock in specific team requests
    specificRequests.forEach(req => {
      const list = teamAssignmentsMap.get(req.team_number);
      // Only lock if scouter is active today
      const scouterObj = activeScouters.find(s => s.uid === req.user_uid);
      if (list && scouterObj) {
        if (!list.some(a => a.user_uid === req.user_uid)) {
          list.push({
            user_uid: req.user_uid,
            user_name: scouterObj.displayName || scouterObj.email,
            is_locked: true,
            match_number: req.match_number
          });
          scouterWorkload.set(req.user_uid, (scouterWorkload.get(req.user_uid) || 0) + 1);
        }
      }
    });

    // STEP B: Randomize assignments for each team to reach requiredScoutsPerTeam
    // Shuffle teams order to prevent order-bias
    const shuffledTeams = shuffleArray<TBATeam>(eventTeamsList);

    for (const team of shuffledTeams) {
      const teamNum = String(team.team_number);
      const currentList = teamAssignmentsMap.get(teamNum) || [];

      // Need to recruit up to requiredScoutsPerTeam DIFFERENT people
      while (currentList.length < requiredScoutsPerTeam) {
        // Candidate pool: active scouters who are NOT ALREADY assigned to this team
        let candidates = activeScouters.filter(s => !currentList.some(a => a.user_uid === s.uid));

        if (candidates.length === 0) {
          // If total active scouters < requiredScoutsPerTeam, cannot find more unique people
          break;
        }

        // Shuffle candidates then sort by workload ascending (fairness & random balance)
        candidates = shuffleArray(candidates);
        candidates.sort((a, b) => (scouterWorkload.get(a.uid) || 0) - (scouterWorkload.get(b.uid) || 0));

        const chosen = candidates[0];
        currentList.push({
          user_uid: chosen.uid,
          user_name: chosen.displayName || chosen.email,
          is_locked: false
        });

        scouterWorkload.set(chosen.uid, (scouterWorkload.get(chosen.uid) || 0) + 1);
      }

      teamAssignmentsMap.set(teamNum, currentList);
    }

    // STEP C: Assign real qualification matches & alliance stations where possible
    const finalStaged: StagedAssignment[] = [];

    teamAssignmentsMap.forEach((assignedScouters, teamNum) => {
      const availableQualMatches = teamQualMatchesMap.get(teamNum) || [];

      // If we have real qualification matches for this team
      if (availableQualMatches.length > 0) {
        // Shuffle available matches for variety
        const shuffledMatches = shuffleArray([...availableQualMatches]);
        
        assignedScouters.forEach((scout, idx) => {
          // Try to find a match where this scouter isn't already busy with another team
          let chosenMatchSlot = shuffledMatches.find(slot => {
            const scouterSet = scouterMatchSchedule.get(scout.user_uid);
            return scouterSet && !scouterSet.has(`Q${slot.match.match_number}`);
          });

          // If all matches overlap or only a few exist, pick by round-robin
          if (!chosenMatchSlot) {
            chosenMatchSlot = shuffledMatches[idx % shuffledMatches.length];
          }

          const matchStr = `Q${chosenMatchSlot.match.match_number}`;
          scouterMatchSchedule.get(scout.user_uid)?.add(matchStr);

          finalStaged.push({
            user_uid: scout.user_uid,
            user_name: scout.user_name,
            team_number: teamNum,
            match_number: matchStr,
            alliance_station: chosenMatchSlot.station,
            alliance_color: chosenMatchSlot.color,
            is_locked: scout.is_locked
          });
        });
      } else {
        // Fallback if match schedule is not published yet:
        assignedScouters.forEach((scout, idx) => {
          finalStaged.push({
            user_uid: scout.user_uid,
            user_name: scout.user_name,
            team_number: teamNum,
            match_number: `Session ${idx + 1}`,
            alliance_station: idx % 2 === 0 ? 'R1' : 'B1',
            alliance_color: idx % 2 === 0 ? 'red' : 'blue',
            is_locked: scout.is_locked
          });
        });
      }
    });

    // Sort final staged by match number then team number
    finalStaged.sort((a, b) => {
      const aNum = parseInt(a.match_number.replace(/\D/g, '') || '0', 10);
      const bNum = parseInt(b.match_number.replace(/\D/g, '') || '0', 10);
      if (aNum !== bNum) return aNum - bNum;
      return Number(a.team_number) - Number(b.team_number);
    });

    setStagedAssignments(finalStaged);
    setIsPreviewOpen(true);
  };

  // Publish staged assignments to Firestore & local cache
  const handleConfirmPublish = async () => {
    if (!stagedAssignments || stagedAssignments.length === 0) return;

    setIsPublishing(true);
    try {
      const assignmentsToSave = stagedAssignments.map(s => ({
        event_key: activeEventKey,
        user_uid: s.user_uid,
        user_name: s.user_name,
        match_number: s.match_number,
        team_number: s.team_number,
        alliance_station: s.alliance_station,
        alliance_color: s.alliance_color,
        assigned_by: currentUser.displayName || currentUser.email
      }));

      const count = await saveScoutAssignmentsBatch(assignmentsToSave);
      onNotification(`Published ${count} randomized assignments! Live synced to all scouter devices.`);
      setIsPreviewOpen(false);
      setStagedAssignments(null);
    } catch (err: any) {
      console.error('Error publishing assignments:', err);
      alert(`Publish error: ${err?.message || 'Could not write to cloud'}`);
    } finally {
      setIsPublishing(false);
    }
  };

  // -------------------------------------------------------------
  // 4. ACTIVE ASSIGNMENTS VIEW & SINGLE MANUAL ADD
  // -------------------------------------------------------------
  const [manualScouterUid, setManualScouterUid] = useState('');
  const [manualMatch, setManualMatch] = useState('');
  const [manualTeam, setManualTeam] = useState('');
  const [manualStation, setManualStation] = useState<'R1' | 'R2' | 'R3' | 'B1' | 'B2' | 'B3'>('R1');
  const [isAddingManual, setIsAddingManual] = useState(false);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [filterScouterUid, setFilterScouterUid] = useState<string>('all');

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualScouterUid || !manualMatch.trim() || !manualTeam.trim()) {
      alert('Please fill out scouter, match, and team number.');
      return;
    }

    const scouterObj = allAvailableScouters.find(u => u.uid === manualScouterUid);
    const scouterName = scouterObj ? (scouterObj.displayName || scouterObj.email) : 'Scouter';

    setIsAddingManual(true);
    try {
      await saveScoutAssignment({
        user_uid: manualScouterUid,
        user_name: scouterName,
        event_key: activeEventKey,
        match_number: manualMatch.trim().toUpperCase(),
        team_number: manualTeam.trim(),
        alliance_station: manualStation,
        alliance_color: manualStation.startsWith('R') ? 'red' : 'blue',
        assigned_by: currentUser.displayName || currentUser.email
      });
      onNotification(`Assigned Match ${manualMatch} Team #${manualTeam} to ${scouterName}`);
      setManualMatch('');
      setManualTeam('');
    } catch (err: any) {
      console.error('Manual assign error:', err);
      alert('Failed to save manual assignment');
    } finally {
      setIsAddingManual(false);
    }
  };

  const handleClearAllAssignments = async () => {
    if (!confirm(`Are you sure you want to CLEAR ALL ${assignments.length} assignments for event "${activeEventKey}"? This cannot be undone.`)) {
      return;
    }
    try {
      const count = await clearAllEventAssignments(activeEventKey);
      onNotification(`Cleared ${count} assignments for ${activeEventKey}`);
    } catch (err: any) {
      console.error('Clear assignments error:', err);
      alert('Failed to clear assignments');
    }
  };

  // Filtered published assignments
  const filteredAssignments = useMemo(() => {
    return assignments.filter(a => {
      if (filterScouterUid !== 'all' && a.user_uid !== filterScouterUid) return false;
      if (assignmentSearch.trim()) {
        const q = assignmentSearch.toLowerCase().trim();
        const matchName = a.user_name.toLowerCase().includes(q);
        const matchTeam = a.team_number.includes(q);
        const matchM = a.match_number.toLowerCase().includes(q);
        if (!matchName && !matchTeam && !matchM) return false;
      }
      return true;
    });
  }, [assignments, filterScouterUid, assignmentSearch]);

  // Team Coverage Analysis (How many unique scouts have scouted/are assigned each team)
  const teamCoverageStats = useMemo(() => {
    const map = new Map<string, Set<string>>();
    assignments.forEach(a => {
      if (!map.has(a.team_number)) map.set(a.team_number, new Set());
      map.get(a.team_number)!.add(a.user_uid);
    });

    const fullyCovered: string[] = [];
    const partiallyCovered: { team: string; count: number }[] = [];
    const unassigned: string[] = [];

    eventTeamsList.forEach(t => {
      const teamNum = String(t.team_number);
      const scoutersSet = map.get(teamNum);
      const count = scoutersSet ? scoutersSet.size : 0;
      if (count >= requiredScoutsPerTeam) {
        fullyCovered.push(teamNum);
      } else if (count > 0) {
        partiallyCovered.push({ team: teamNum, count });
      } else {
        unassigned.push(teamNum);
      }
    });

    return {
      map,
      fullyCoveredCount: fullyCovered.length,
      partiallyCoveredCount: partiallyCovered.length,
      unassignedCount: unassigned.length,
      totalTeams: eventTeamsList.length,
      coveragePercent: eventTeamsList.length > 0 ? Math.round((fullyCovered.length / eventTeamsList.length) * 100) : 0
    };
  }, [assignments, eventTeamsList, requiredScoutsPerTeam]);

  // Staged Preview Computations
  const stagedByScouter = useMemo(() => {
    if (!stagedAssignments) return [];
    const map = new Map<string, StagedAssignment[]>();
    stagedAssignments.forEach(s => {
      if (!map.has(s.user_name)) map.set(s.user_name, []);
      map.get(s.user_name)!.push(s);
    });
    return Array.from(map.entries()).map(([scouterName, items]) => ({
      scouterName,
      items
    }));
  }, [stagedAssignments]);

  const stagedByTeam = useMemo(() => {
    if (!stagedAssignments) return [];
    const map = new Map<string, StagedAssignment[]>();
    stagedAssignments.forEach(s => {
      if (!map.has(s.team_number)) map.set(s.team_number, []);
      map.get(s.team_number)!.push(s);
    });
    return Array.from(map.entries())
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([teamNumber, items]) => ({
        teamNumber,
        items
      }));
  }, [stagedAssignments]);

  return (
    <div className="space-y-6">

      {/* TOP BANNER / EXPLANATION */}
      <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950 dark:text-emerald-200">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div>
            <span className="font-bold font-mono uppercase block text-emerald-900 dark:text-emerald-200">
              Smart Scouting Assignment & Randomizer Engine
            </span>
            <span className="text-[11px] text-emerald-800 dark:text-emerald-300">
              Pick today&apos;s active scouters, lock in any specific team requests, and auto-randomize matches so each team is scouted at least {requiredScoutsPerTeam} times by different people!
            </span>
          </div>
        </div>

        {/* Live Coverage Badge */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/80 dark:bg-[#181D1B] border border-emerald-300 dark:border-emerald-800 font-mono text-xs">
          <span className="text-[#68736D] dark:text-[#8B9892]">Team Coverage:</span>
          <strong className="text-emerald-800 dark:text-emerald-300">
            {teamCoverageStats.coveragePercent}% ({teamCoverageStats.fullyCoveredCount}/{teamCoverageStats.totalTeams} teams $\ge$ {requiredScoutsPerTeam} scouts)
          </strong>
        </div>
      </div>

      {/* STEP 1: WHO IS SCOUTING TODAY? */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E4DF] dark:border-[#29312E] pb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[#174A3A] text-white text-[11px] font-bold flex items-center justify-center font-mono">
              1
            </span>
            <h3 className="text-xs font-bold uppercase font-mono text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
              <span>Who&apos;s Scouting Today? ({activeScouters.length} Selected)</span>
            </h3>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              id="select-all-scouters-btn"
              onClick={handleSelectAll}
              className="px-2.5 py-1 rounded bg-[#F7F6F2] dark:bg-[#1E2422] hover:bg-[#E3E4DF] text-[#1F2522] dark:text-[#E7ECE9] font-medium transition-colors cursor-pointer"
            >
              Select All ({allAvailableScouters.length})
            </button>
            <button
              type="button"
              onClick={handleSelectScoutersOnly}
              className="px-2.5 py-1 rounded bg-[#F7F6F2] dark:bg-[#1E2422] hover:bg-[#E3E4DF] text-[#1F2522] dark:text-[#E7ECE9] font-medium transition-colors cursor-pointer"
            >
              Scouters & Strategists
            </button>
            <button
              type="button"
              onClick={handleClearScouters}
              className="px-2.5 py-1 rounded text-[#68736D] hover:text-rose-600 transition-colors cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Scouter Chips Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
          {allAvailableScouters.map(u => {
            const isSelected = selectedUserUids.includes(u.uid);
            return (
              <label
                key={u.uid}
                className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs transition-all cursor-pointer select-none ${
                  isSelected
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 shadow-xs'
                    : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-transparent text-[#68736D] hover:border-[#E3E4DF]'
                }`}
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleUserSelection(u.uid)}
                    className="rounded text-[#174A3A] focus:ring-[#174A3A] cursor-pointer"
                  />
                  <div className="truncate">
                    <span className="font-semibold block truncate">
                      {u.displayName || u.email}
                    </span>
                    <span className="text-[10px] text-[#68736D] dark:text-[#8B9892] font-mono">
                      {ROLE_PERMISSIONS[u.role]?.badgeLabel || u.role}
                    </span>
                  </div>
                </div>

                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                )}
              </label>
            );
          })}
        </div>

        {/* Add Guest Scouter Form */}
        <form onSubmit={handleAddGuest} className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E3E4DF] dark:border-[#29312E] text-xs">
          <span className="text-[#68736D] text-[11px]">Volunteer/Guest not registered?</span>
          <input
            type="text"
            value={newGuestName}
            onChange={(e) => setNewGuestName(e.target.value)}
            placeholder="Guest Scouter Name..."
            className="py-1 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none"
          />
          <button
            type="submit"
            id="add-guest-scouter-btn"
            className="px-2.5 py-1 rounded bg-[#174A3A] hover:bg-[#133E31] text-white font-semibold transition-colors cursor-pointer flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            <span>Add Guest</span>
          </button>
        </form>
      </div>

      {/* STEP 2: SPECIFIC TEAM REQUESTS (SOME PEOPLE WANT A SPECIFIC TEAM) */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3.5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-[#E3E4DF] dark:border-[#29312E] pb-2.5">
          <span className="w-5 h-5 rounded-full bg-[#174A3A] text-white text-[11px] font-bold flex items-center justify-center font-mono">
            2
          </span>
          <div>
            <h3 className="text-xs font-bold uppercase font-mono text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Specific Team Requests & Manual Locks (Optional)</span>
            </h3>
            <span className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
              Have scouters who requested a specific team (e.g. favorite team or specific robot)? Lock them in here first. The randomizer will honor them and find the remaining different scouts needed!
            </span>
          </div>
        </div>

        {/* Add Request Form */}
        <form onSubmit={handleAddSpecificRequest} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <label className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] block mb-1">
              Select Scouter:
            </label>
            <select
              value={reqUserUid}
              onChange={(e) => setReqUserUid(e.target.value)}
              className="w-full py-1.5 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none"
            >
              <option value="">-- Choose Scouter --</option>
              {allAvailableScouters.map(u => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName || u.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] block mb-1">
              Specific Team Number:
            </label>
            <input
              type="text"
              value={reqTeamNumber}
              onChange={(e) => setReqTeamNumber(e.target.value)}
              placeholder="e.g. 254, 7503"
              className="w-full py-1.5 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8] focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] block mb-1">
              Notes (Optional):
            </label>
            <input
              type="text"
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              placeholder="e.g. Requested turret bot"
              className="w-full py-1.5 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              id="add-team-request-btn"
              className="w-full py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-xs"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock In Team Request</span>
            </button>
          </div>
        </form>

        {/* Existing Specific Requests List */}
        {specificRequests.length > 0 ? (
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-semibold text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono block">
              Active Locks ({specificRequests.length}):
            </span>
            <div className="flex flex-wrap gap-2">
              {specificRequests.map(r => (
                <div
                  key={r.id}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 flex items-center gap-2 text-xs"
                >
                  <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    <strong>{r.user_name}</strong> wants Team <strong className="font-mono">#{r.team_number}</strong>
                    {r.notes ? ` (${r.notes})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSpecificRequest(r.id)}
                    className="text-amber-700 dark:text-amber-400 hover:text-rose-600 transition-colors cursor-pointer ml-1"
                    title="Remove lock"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-[#68736D] italic">
            No specific team requests added yet. (All teams will be fully randomized across today&apos;s active scouters).
          </div>
        )}
      </div>

      {/* STEP 3: RANDOMIZE ENGINE */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E4DF] dark:border-[#29312E] pb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[#174A3A] text-white text-[11px] font-bold flex items-center justify-center font-mono">
              3
            </span>
            <div>
              <h3 className="text-xs font-bold uppercase font-mono text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-1.5">
                <Shuffle className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
                <span>Randomize Team Distribution</span>
              </h3>
              <span className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
                Guarantee each team is scouted at least {requiredScoutsPerTeam} times by completely different people with balanced workloads.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Stepper for required scouts per team */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#68736D] font-medium">Scouts per team:</span>
              <div className="flex items-center border border-[#E3E4DF] dark:border-[#29312E] rounded-lg overflow-hidden bg-[#F7F6F2] dark:bg-[#1E2422]">
                <button
                  type="button"
                  onClick={() => setRequiredScoutsPerTeam(prev => Math.max(1, prev - 1))}
                  className="px-2 py-1 hover:bg-[#E3E4DF] font-bold transition-colors cursor-pointer"
                >
                  -
                </button>
                <span className="px-3 py-1 font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                  {requiredScoutsPerTeam}
                </span>
                <button
                  type="button"
                  onClick={() => setRequiredScoutsPerTeam(prev => Math.min(6, prev + 1))}
                  className="px-2 py-1 hover:bg-[#E3E4DF] font-bold transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Randomize Button */}
            <button
              type="button"
              id="run-randomizer-btn"
              onClick={runRandomizer}
              className="px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-bold font-mono flex items-center gap-2 transition-all cursor-pointer shadow-xs"
            >
              <Dice5 className="w-4 h-4" />
              <span>Generate & Preview Schedule</span>
            </button>
          </div>
        </div>

        {/* Calculation summary info */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
          <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
            <span className="text-[10px] text-[#68736D] block uppercase">Event Teams</span>
            <strong className="text-base font-bold text-[#1F2522] dark:text-[#E7ECE9]">
              {eventTeamsList.length}
            </strong>
          </div>
          <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
            <span className="text-[10px] text-[#68736D] block uppercase">Active Scouters</span>
            <strong className="text-base font-bold text-emerald-700 dark:text-emerald-400">
              {activeScouters.length}
            </strong>
          </div>
          <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
            <span className="text-[10px] text-[#68736D] block uppercase">Scouts Per Team</span>
            <strong className="text-base font-bold text-[#174A3A] dark:text-[#A8C7B8]">
              {requiredScoutsPerTeam} (Unique)
            </strong>
          </div>
          <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
            <span className="text-[10px] text-[#68736D] block uppercase">Avg Workload</span>
            <strong className="text-base font-bold text-[#1F2522] dark:text-[#E7ECE9]">
              {activeScouters.length > 0 
                ? ( (eventTeamsList.length * requiredScoutsPerTeam) / activeScouters.length ).toFixed(1)
                : '0'} matches/person
            </strong>
          </div>
        </div>
      </div>

      {/* STAGED PREVIEW MODAL / ACCORDION */}
      {isPreviewOpen && stagedAssignments && (
        <div 
          id="staged-assignments-preview"
          className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border-2 border-emerald-400 dark:border-emerald-700 space-y-4 shadow-lg animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 dark:border-emerald-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="text-sm font-bold font-mono text-emerald-950 dark:text-emerald-100 uppercase">
                  Preview Generated Schedule ({stagedAssignments.length} Assignments)
                </h3>
                <span className="text-xs text-emerald-800 dark:text-emerald-300">
                  Every team is covered by at least {requiredScoutsPerTeam} unique scouters. Review below and publish to live cloud sync!
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                id="reroll-randomizer-btn"
                onClick={runRandomizer}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#181D1B] border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle Again</span>
              </button>

              <button
                type="button"
                id="publish-assignments-btn"
                disabled={isPublishing}
                onClick={handleConfirmPublish}
                className="px-4 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-bold font-mono flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isPublishing ? 'Publishing...' : 'Publish to All Scouters'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                className="p-1.5 text-emerald-800 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* View Mode Switcher */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-emerald-900 dark:text-emerald-200 font-medium">Group by:</span>
            <div className="flex items-center p-0.5 rounded-lg bg-white dark:bg-[#181D1B] border border-emerald-200 dark:border-emerald-800">
              <button
                type="button"
                onClick={() => setPreviewTab('byScouter')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  previewTab === 'byScouter'
                    ? 'bg-emerald-700 text-white font-semibold'
                    : 'text-[#68736D]'
                }`}
              >
                By Scouter ({stagedByScouter.length})
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('byTeam')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  previewTab === 'byTeam'
                    ? 'bg-emerald-700 text-white font-semibold'
                    : 'text-[#68736D]'
                }`}
              >
                By Team ({stagedByTeam.length})
              </button>
            </div>
          </div>

          {/* Grouped Contents */}
          <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
            {previewTab === 'byScouter' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {stagedByScouter.map(group => (
                  <div 
                    key={group.scouterName}
                    className="p-3 rounded-xl bg-white dark:bg-[#181D1B] border border-emerald-200 dark:border-emerald-800/60 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-1.5">
                      <span className="font-bold text-xs text-[#1F2522] dark:text-[#E7ECE9]">
                        {group.scouterName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[10px] font-bold">
                        {group.items.length} matches
                      </span>
                    </div>

                    <div className="space-y-1 text-xs">
                      {group.items.map((item, idx) => (
                        <div 
                          key={idx}
                          className="flex items-center justify-between p-1 rounded bg-[#F7F6F2] dark:bg-[#1E2422] text-[11px] font-mono"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                              {item.match_number}
                            </span>
                            <span>• Team #{item.team_number}</span>
                            {item.is_locked && (
                              <span title="Locked preference">
                                <Lock className="w-2.5 h-2.5 text-amber-500" />
                              </span>
                            )}
                          </div>
                          {item.alliance_station && (
                            <span className={`text-[9px] px-1 rounded font-bold ${
                              item.alliance_station.startsWith('R') 
                                ? 'bg-rose-100 text-rose-800' 
                                : 'bg-sky-100 text-sky-800'
                            }`}>
                              {item.alliance_station}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {previewTab === 'byTeam' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {stagedByTeam.map(group => (
                  <div 
                    key={group.teamNumber}
                    className="p-3 rounded-xl bg-white dark:bg-[#181D1B] border border-emerald-200 dark:border-emerald-800/60 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-[#E3E4DF] dark:border-[#29312E] pb-1.5">
                      <span className="font-bold text-xs font-mono text-[#174A3A] dark:text-[#A8C7B8]">
                        Team #{group.teamNumber}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[10px] font-bold">
                        {group.items.length}/{requiredScoutsPerTeam} scouts
                      </span>
                    </div>

                    <div className="space-y-1 text-xs">
                      {group.items.map((item, idx) => (
                        <div 
                          key={idx}
                          className="flex items-center justify-between p-1 rounded bg-[#F7F6F2] dark:bg-[#1E2422] text-[11px]"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-semibold truncate">{item.user_name}</span>
                            {item.is_locked && (
                              <span title="Locked preference">
                                <Lock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-[#68736D] shrink-0">
                            {item.match_number} ({item.alliance_station || '—'})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 4: ACTIVE EVENT ASSIGNMENTS & LIVE COVERAGE MATRIX */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E4DF] dark:border-[#29312E] pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase font-mono text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Active Published Assignments ({assignments.length})</span>
            </h3>
            <span className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
              Synced across all team tablets and mobile devices in real time via cloud Firestore.
            </span>
          </div>

          <div className="flex items-center gap-2">
            {assignments.length > 0 && (
              <button
                type="button"
                id="clear-all-assignments-btn"
                onClick={handleClearAllAssignments}
                className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All Assignments</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Manual Add Form Accordion */}
        <details className="group rounded-xl border border-[#E3E4DF] dark:border-[#29312E] p-3 text-xs bg-[#F7F6F2] dark:bg-[#1E2422]">
          <summary className="font-semibold text-[#1F2522] dark:text-[#E7ECE9] cursor-pointer flex items-center justify-between list-none">
            <span className="flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
              <span>Need to manually add a single match assignment? (Click to expand)</span>
            </span>
            <span className="text-[10px] text-[#68736D] group-open:rotate-180 transition-transform">▼</span>
          </summary>

          <form onSubmit={handleAddManual} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-3">
            <div>
              <label className="text-[10px] text-[#68736D] block mb-1">Scouter:</label>
              <select
                value={manualScouterUid}
                onChange={(e) => setManualScouterUid(e.target.value)}
                className="w-full py-1.5 px-2 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9]"
              >
                <option value="">-- Choose Scouter --</option>
                {allAvailableScouters.map(u => (
                  <option key={u.uid} value={u.uid}>{u.displayName || u.email}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-[#68736D] block mb-1">Match #:</label>
              <input
                type="text"
                value={manualMatch}
                onChange={(e) => setManualMatch(e.target.value)}
                placeholder="e.g. Q12"
                className="w-full py-1.5 px-2 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] text-[#68736D] block mb-1">Team #:</label>
              <input
                type="number"
                value={manualTeam}
                onChange={(e) => setManualTeam(e.target.value)}
                placeholder="e.g. 7503"
                className="w-full py-1.5 px-2 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono font-bold text-[#174A3A]"
              />
            </div>

            <div>
              <label className="text-[10px] text-[#68736D] block mb-1">Alliance Station:</label>
              <select
                value={manualStation}
                onChange={(e) => setManualStation(e.target.value as any)}
                className="w-full py-1.5 px-2 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono"
              >
                <option value="R1">Red 1</option>
                <option value="R2">Red 2</option>
                <option value="R3">Red 3</option>
                <option value="B1">Blue 1</option>
                <option value="B2">Blue 2</option>
                <option value="B3">Blue 3</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={isAddingManual}
                className="w-full py-1.5 px-3 rounded bg-[#174A3A] hover:bg-[#133E31] text-white font-semibold transition-colors cursor-pointer"
              >
                Assign
              </button>
            </div>
          </form>
        </details>

        {/* Filters & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 text-xs">
          <div className="flex items-center gap-2">
            <select
              value={filterScouterUid}
              onChange={(e) => setFilterScouterUid(e.target.value)}
              className="py-1 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9]"
            >
              <option value="all">All Scouters ({assignments.length})</option>
              {allAvailableScouters.map(u => {
                const count = assignments.filter(a => a.user_uid === u.uid).length;
                if (count === 0) return null;
                return (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName || u.email} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#68736D]" />
            <input
              type="text"
              value={assignmentSearch}
              onChange={(e) => setAssignmentSearch(e.target.value)}
              placeholder="Search scouter, match, team..."
              className="w-full pl-8 pr-3 py-1 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none"
            />
          </div>
        </div>

        {/* Assignments Table */}
        {filteredAssignments.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#68736D] dark:text-[#8B9892] border border-dashed border-[#E3E4DF] dark:border-[#29312E] rounded-xl">
            {assignments.length === 0 
              ? 'No active assignments for this event yet. Use the Smart Randomizer above to generate them instantly!' 
              : 'No assignments match the current filter.'}
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
            {filteredAssignments.map((a) => (
              <div
                key={a.id}
                className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <span className="font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8] px-2 py-0.5 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E]">
                    {a.match_number}
                  </span>

                  <span className="font-mono font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                    Team #{a.team_number}
                  </span>

                  {a.alliance_station && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
                      a.alliance_station.startsWith('R')
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                    }`}>
                      {a.alliance_station}
                    </span>
                  )}

                  <span className="text-[#68736D] truncate">
                    assigned to <strong className="text-[#1F2522] dark:text-[#E7ECE9]">{a.user_name}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {a.completed && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono font-semibold">
                      Completed
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteScoutAssignment(a.id)}
                    className="p-1 rounded text-[#68736D] hover:text-rose-600 transition-colors cursor-pointer"
                    title="Delete assignment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
