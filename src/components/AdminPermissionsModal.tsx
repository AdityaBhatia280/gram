import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldCheck, 
  X, 
  Users, 
  UserX, 
  Trash2, 
  Search, 
  CheckCircle2, 
  Trophy,
  Key,
  AlertTriangle,
  FlaskConical,
  ClipboardList,
  Plus,
  ShieldAlert,
  Check,
  RefreshCw,
  Eye,
  EyeOff,
  UserCheck,
  LayoutGrid,
  Pin,
  PinOff,
  RotateCw,
  Activity,
  Power
} from 'lucide-react';
import { 
  AppUser, 
  SUPER_ADMIN_EMAIL, 
  UserRole, 
  ROLE_PERMISSIONS, 
  ScoutAssignment, 
  TBATeam, 
  TBAMatch,
  PitDisplayConfig,
  PitWidgetType
} from '../types';
import { 
  subscribeToAllTeamUsers, 
  approveUserRole, 
  updateUserRole, 
  rejectUser, 
  removeUserRecord,
  toggleUserPickListAccess
} from '../lib/authService';
import { 
  subscribeToAssignments, 
  resetEventScoutingData, 
  getImpersonatedTeam, 
  setImpersonatedTeam,
  getPitDisplayConfig,
  savePitDisplayConfig,
  DEFAULT_PIT_DISPLAY_CONFIG
} from '../lib/scoutingStore';
import { 
  getClientTBAKey, 
  setClientTBAKey, 
  getActiveEventKey,
  getEventMatches,
  activateTeamTestingMode
} from '../lib/tbaApi';
import {
  isMatch13Disabled,
  setMatch13Disabled,
  getClientMatch13Key,
  setClientMatch13Key,
  testMatch13Ping,
  safeStringifyMessage
} from '../lib/match13Api';
import { ScoutingAssignmentManager } from './ScoutingAssignmentManager';

interface AdminPermissionsModalProps {
  currentUser: AppUser;
  onClose: () => void;
  activeEventKey?: string;
  teams?: TBATeam[];
  matches?: TBAMatch[];
  onDataReset?: () => void;
  match13Disabled?: boolean;
  onToggleMatch13Disabled?: (disabled: boolean) => void;
  statboticsDisabled?: boolean;
  onToggleStatboticsDisabled?: (disabled: boolean) => void;
}

export const AdminPermissionsModal: React.FC<AdminPermissionsModalProps> = ({
  currentUser,
  onClose,
  activeEventKey: propEventKey,
  teams = [],
  matches = [],
  onDataReset,
  match13Disabled: propMatch13Disabled,
  onToggleMatch13Disabled,
  statboticsDisabled: propStatboticsDisabled,
  onToggleStatboticsDisabled
}) => {
  const currentEventKey = propEventKey || getActiveEventKey();
  const effectiveDisabledProp = propMatch13Disabled !== undefined ? propMatch13Disabled : propStatboticsDisabled;

  // Navigation tabs
  type AdminTab = 'users' | 'assignments' | 'settings' | 'pit' | 'testing' | 'reset';
  const [activeTab, setActiveTab] = useState<AdminTab>('users');

  // 1. Users state
  const [users, setUsers] = useState<AppUser[]>([]);
  const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'active' | 'declined'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [processingUid, setProcessingUid] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // 2. Assignments state
  const [assignments, setAssignments] = useState<ScoutAssignment[]>([]);

  // 3. Settings state
  const [customKeyInput, setCustomKeyInput] = useState(() => getClientTBAKey() || '');
  const [showKey, setShowKey] = useState(false);
  const [pingStatus, setPingStatus] = useState<{ status: 'idle' | 'testing' | 'success' | 'failed'; message: string }>({
    status: 'idle',
    message: ''
  });

  // Match 13 Client Key State
  const [match13KeyInput, setMatch13KeyInput] = useState(() => getClientMatch13Key() || '');
  const [showMatch13Key, setShowMatch13Key] = useState(false);
  const [match13PingStatus, setMatch13PingStatus] = useState<{ status: 'idle' | 'testing' | 'success' | 'failed'; message: string }>({
    status: 'idle',
    message: ''
  });
  const [match13Off, setMatch13Off] = useState<boolean>(() => 
    effectiveDisabledProp !== undefined ? effectiveDisabledProp : isMatch13Disabled()
  );
  const [isUpdatingMatch13, setIsUpdatingMatch13] = useState<boolean>(false);

  useEffect(() => {
    if (effectiveDisabledProp !== undefined) {
      setMatch13Off(effectiveDisabledProp);
    }
  }, [effectiveDisabledProp]);

  const handleToggleMatch13 = async (newDisabled: boolean) => {
    setIsUpdatingMatch13(true);
    setMatch13Off(newDisabled);
    try {
      await setMatch13Disabled(newDisabled);
      onToggleMatch13Disabled?.(newDisabled);
      onToggleStatboticsDisabled?.(newDisabled);
    } catch (e) {
      console.error('Failed to toggle Match 13 disabled state:', e);
    } finally {
      setIsUpdatingMatch13(false);
    }
  };

  // 3b. Pit Display 3-Squares State
  const [pitConfig, setPitConfig] = useState<PitDisplayConfig>(() => getPitDisplayConfig());
  const [hasSavedPitConfig, setHasSavedPitConfig] = useState(false);

  // 4. Testing Mode (Team Impersonation)
  const [currentImpersonated, setCurrentImpersonated] = useState<string | null>(getImpersonatedTeam());
  const [impersonateInput, setImpersonateInput] = useState(getImpersonatedTeam() || '');
  const [isActivatingTestMode, setIsActivatingTestMode] = useState(false);

  // 5. Reset Event Data (High Friction)
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  // Subscribe to Users
  useEffect(() => {
    const unsub = subscribeToAllTeamUsers((updatedUsers) => {
      setUsers(updatedUsers);
    });
    return () => unsub();
  }, []);

  // Subscribe to Assignments
  useEffect(() => {
    const unsub = subscribeToAssignments(currentEventKey, (list) => {
      setAssignments(list);
    });
    return () => unsub();
  }, [currentEventKey]);

  // Authority checks
  const pendingCount = users.filter(u => u.status === 'pending').length;
  const declinedCount = users.filter(u => u.status === 'rejected').length;
  const isSuperAdmin = currentUser.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
  const isCaptain = currentUser.role === 'captain';
  const isAdmin = currentUser.role === 'admin';
  const canManage = isSuperAdmin || isCaptain || isAdmin;

  // Available roles for assignment based on current user authority
  const getAssignableRoles = (): UserRole[] => {
    if (isSuperAdmin) {
      return ['captain', 'admin', 'strategist', 'viewer', 'pit', 'scouter'];
    }
    if (isCaptain) {
      return ['admin', 'strategist', 'viewer', 'pit', 'scouter'];
    }
    if (isAdmin) {
      return ['strategist', 'viewer', 'pit', 'scouter'];
    }
    return [];
  };

  // Determine if current user can edit a specific target user
  const canEditTargetUser = (targetUser: AppUser): boolean => {
    if (!canManage) return false;
    const targetIsSuperAdmin = targetUser.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
    if (targetIsSuperAdmin) return false; // Nobody can modify Primary Admin
    if (isSuperAdmin) return true; // Primary Admin can modify anyone else
    if (isCaptain) {
      // Captain cannot modify other Captains or Primary Admin
      return targetUser.role !== 'captain';
    }
    if (isAdmin) {
      // Admin cannot modify Captains, other Admins, or Primary Admin
      return targetUser.role !== 'captain' && targetUser.role !== 'admin';
    }
    return false;
  };

  const assignableRoles = getAssignableRoles();

  const showNotification = (msg: any) => {
    const text = typeof msg === 'string' ? msg : safeStringifyMessage(msg);
    setStatusMsg(text);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  // User Actions
  const handleApprove = async (targetUser: AppUser, role: UserRole) => {
    setProcessingUid(targetUser.uid);
    try {
      await approveUserRole(targetUser.uid, role, currentUser.email);
      showNotification(`Approved ${targetUser.displayName} as ${ROLE_PERMISSIONS[role].badgeLabel}`);
    } catch (err: any) {
      console.error('Error approving user:', err);
      showNotification(`Failed to approve: ${err?.message || 'Unknown error'}`);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleDecline = async (targetUser: AppUser) => {
    if (targetUser.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
      alert('Cannot decline the primary administrator account.');
      return;
    }
    if (!confirm(`Are you sure you want to decline the access request for ${targetUser.displayName}?`)) return;
    setProcessingUid(targetUser.uid);
    try {
      await rejectUser(targetUser.uid, currentUser.email);
      showNotification(`Declined access request for ${targetUser.displayName}`);
    } catch (err: any) {
      console.error('Error declining user:', err);
      showNotification(`Failed to decline request: ${err?.message || 'Unknown error'}`);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleRoleChange = async (targetUser: AppUser, newRole: UserRole) => {
    setProcessingUid(targetUser.uid);
    try {
      await updateUserRole(targetUser.uid, newRole, currentUser.email);
      showNotification(`Updated ${targetUser.displayName}'s role to ${ROLE_PERMISSIONS[newRole].badgeLabel}`);
    } catch (err: any) {
      console.error('Error updating role:', err);
      showNotification(`Failed to update role: ${err?.message || 'Unknown error'}`);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleReject = async (targetUser: AppUser) => {
    if (!confirm(`Are you sure you want to suspend access for ${targetUser.displayName}?`)) return;
    setProcessingUid(targetUser.uid);
    try {
      await rejectUser(targetUser.uid, currentUser.email);
      showNotification(`Access suspended for ${targetUser.displayName}`);
    } catch (err: any) {
      console.error('Error rejecting user:', err);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleDelete = async (targetUser: AppUser) => {
    if (targetUser.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
      alert('Cannot delete the primary administrator account.');
      return;
    }
    if (!confirm(`Delete user record for ${targetUser.displayName}? They will need to sign in again.`)) return;
    setProcessingUid(targetUser.uid);
    try {
      await removeUserRecord(targetUser.uid);
      showNotification(`User record removed`);
    } catch (err: any) {
      console.error('Error removing user:', err);
    } finally {
      setProcessingUid(null);
    }
  };

  const handleTogglePickList = async (targetUser: AppUser) => {
    const nextState = !targetUser.canViewPickList;
    setProcessingUid(targetUser.uid);
    try {
      await toggleUserPickListAccess(targetUser.uid, nextState);
      showNotification(`${targetUser.displayName} pick list access: ${nextState ? 'GRANTED' : 'REVOKED'}`);
    } catch (err: any) {
      console.error('Error toggling pick list access:', err);
      showNotification(`Failed to update pick list access`);
    } finally {
      setProcessingUid(null);
    }
  };

  // Settings Actions
  const handleSaveTBAKey = () => {
    setClientTBAKey(customKeyInput.trim());
    showNotification('TBA API key configuration updated');
  };

  const handleTestTBAPing = async () => {
    setPingStatus({ status: 'testing', message: 'Testing TBA connection...' });
    try {
      const result = await getEventMatches(currentEventKey);
      setPingStatus({
        status: 'success',
        message: `Connected successfully! Retrieved ${result.length} matches for ${currentEventKey}`
      });
    } catch (err: any) {
      const errStr = safeStringifyMessage(err?.message) || safeStringifyMessage(err) || 'Connection failed';
      setPingStatus({
        status: 'failed',
        message: `TBA Error: ${errStr}`
      });
    }
  };

  // Match 13 Key Actions
  const handleSaveMatch13Key = () => {
    setClientMatch13Key(match13KeyInput.trim());
    showNotification('Match 13 Authorization key configuration updated');
  };

  const handleTestMatch13Ping = async () => {
    setMatch13PingStatus({ status: 'testing', message: 'Testing Match 13 API connection...' });
    try {
      const result = await testMatch13Ping(currentEventKey, match13KeyInput.trim());
      const msgStr = typeof result?.message === 'string' ? result.message : safeStringifyMessage(result?.message);
      if (result?.success) {
        setMatch13PingStatus({
          status: 'success',
          message: msgStr || 'Connected successfully!'
        });
      } else {
        setMatch13PingStatus({
          status: 'failed',
          message: msgStr || 'Match 13 connection failed'
        });
      }
    } catch (err: any) {
      const errStr = typeof err?.message === 'string' ? err.message : (safeStringifyMessage(err?.message) || safeStringifyMessage(err) || 'Connection failed');
      setMatch13PingStatus({
        status: 'failed',
        message: `Match 13 Error: ${errStr}`
      });
    }
  };

  // Pit Display Actions
  const handleSavePitConfig = (updated: PitDisplayConfig) => {
    setPitConfig(updated);
    savePitDisplayConfig(updated);
    setHasSavedPitConfig(true);
    showNotification('Pit Display (3 Squares) configuration saved and synced');
    setTimeout(() => setHasSavedPitConfig(false), 2500);
  };

  const handleResetPitConfig = () => {
    setPitConfig(DEFAULT_PIT_DISPLAY_CONFIG);
    savePitDisplayConfig(DEFAULT_PIT_DISPLAY_CONFIG);
    showNotification('Pit Display reset to default widgets');
  };

  // Impersonation Actions
  const handleToggleImpersonation = async (overrideTeam?: string) => {
    setIsActivatingTestMode(true);
    try {
      if (currentImpersonated && !overrideTeam) {
        const res = await activateTeamTestingMode(null);
        setCurrentImpersonated(null);
        setImpersonateInput('');
        showNotification(`Testing Mode deactivated. Reverted to Radicubs #7503 at ${res.eventKey.toUpperCase()}`);
      } else {
        const cleanTeam = (overrideTeam || impersonateInput).trim().replace(/\D/g, '');
        if (!cleanTeam) {
          alert('Please enter a team number to test as (e.g. 254, 118, 148)');
          return;
        }
        const res = await activateTeamTestingMode(cleanTeam);
        setCurrentImpersonated(cleanTeam);
        setImpersonateInput(cleanTeam);
        showNotification(`Testing Mode Active: ${res.nickname} #${cleanTeam} — Active Event set to ${res.eventName} (${res.eventKey.toUpperCase()})`);
      }
    } catch (err: any) {
      console.error('Error updating testing mode:', err);
      showNotification('Failed to update testing mode');
    } finally {
      setIsActivatingTestMode(false);
    }
  };

  // Reset Actions
  const handleResetEventData = async () => {
    if (resetConfirmInput.trim().toLowerCase() !== 'reset please') {
      alert('You must type "reset please" exactly to confirm.');
      return;
    }

    setIsResetting(true);
    try {
      const count = await resetEventScoutingData(currentEventKey);
      setResetSuccess(true);
      showNotification(`Purged all data (${count} records) for ${currentEventKey}`);
      if (onDataReset) {
        onDataReset();
      }
    } catch (err: any) {
      console.error('Reset error:', err);
      alert(`Reset failed: ${err?.message || 'Permission denied'}`);
    } finally {
      setIsResetting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (userFilter === 'pending') {
      if (u.status !== 'pending') return false;
    } else if (userFilter === 'active') {
      if (u.status !== 'approved') return false;
    } else if (userFilter === 'declined') {
      if (u.status !== 'rejected') return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const renderRoleBadge = (u: AppUser, isTargetSuperAdmin: boolean) => {
    if (isTargetSuperAdmin) {
      return (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30">
          Primary Admin
        </span>
      );
    }
    if (u.status === 'rejected') {
      return (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
          Declined
        </span>
      );
    }
    if (u.status === 'pending') {
      return (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
          Pending Approval
        </span>
      );
    }
    switch (u.role) {
      case 'captain':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
            Team Captain
          </span>
        );
      case 'admin':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-teal-500/20 text-teal-800 dark:text-teal-300 border border-teal-500/30">
            Admin
          </span>
        );
      case 'strategist':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30">
            Strategist
          </span>
        );
      case 'viewer':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border border-indigo-500/30">
            Strategy & Picklist Viewer
          </span>
        );
      case 'pit':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-orange-500/15 text-orange-800 dark:text-orange-300 border border-orange-500/30">
            Pit Monitor
          </span>
        );
      case 'scouter':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] border border-[#174A3A]/20">
            Scouter
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            Pending
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 rounded-[28px] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#d6d6d6]/40 dark:border-white/10 flex items-center justify-between bg-white dark:bg-[#1d1d1f]">
          <div className="flex items-center gap-3.5">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white ${
              canManage ? 'bg-[#0071e3]' : 'bg-[#1d1d1f] dark:bg-[#2c2c2e]'
            }`}>
              {canManage ? <ShieldCheck className="w-5 h-5" /> : <Users className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                {canManage 
                  ? (isSuperAdmin ? 'Primary Admin & Team Roster' : isCaptain ? 'Captain Control & Team Roster' : 'Admin Control & Team Roster')
                  : 'Team 7503 Roster Directory'}
              </h2>
              <p className="text-xs text-[#86868b]">
                Team 7503 Radicubs • Event: <span className="font-mono font-bold text-[#0071e3] dark:text-[#3898ec]">{currentEventKey}</span>
              </p>
            </div>
          </div>

          <button
            id="admin-modal-close-btn"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation (Visible for Leadership) */}
        {canManage && (
          <div className="px-6 py-3 border-b border-[#d6d6d6]/40 dark:border-white/10 bg-[#f5f5f7]/60 dark:bg-[#2c2c2e]/60 flex flex-wrap items-center gap-2 text-xs font-medium">
            <button
              onClick={() => setActiveTab('users')}
              className={`px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-[#0071e3] text-white shadow-xs'
                  : 'text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-white dark:hover:bg-[#1d1d1f]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Team Roster & Roles</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-mono text-[10px] font-bold">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('assignments')}
              className={`px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'assignments'
                  ? 'bg-[#0071e3] text-white shadow-xs'
                  : 'text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-white dark:hover:bg-[#1d1d1f]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Scout Assignments</span>
              {assignments.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono text-[10px]">
                  {assignments.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#0071e3] text-white shadow-xs'
                  : 'text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-white dark:hover:bg-[#1d1d1f]'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span>System & TBA Key</span>
            </button>

            <button
              onClick={() => setActiveTab('pit')}
              className={`px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'pit'
                  ? 'bg-[#0071e3] text-white shadow-xs'
                  : 'text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-white dark:hover:bg-[#1d1d1f]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Pit Display</span>
            </button>

            <button
              onClick={() => setActiveTab('testing')}
              className={`px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'testing'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-white dark:hover:bg-[#1d1d1f]'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Testing Mode</span>
              {currentImpersonated && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-mono text-[10px] font-bold">
                  #{currentImpersonated}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('reset')}
              className={`px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ml-auto ${
                activeTab === 'reset'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Reset Data</span>
            </button>
          </div>
        )}

        {/* Status Toast */}
        {statusMsg && (
          <div className="px-5 py-2 bg-[#E7F0EA] dark:bg-[#1A2E26] border-b border-[#A8C7B8]/30 flex items-center gap-2 text-xs text-[#174A3A] dark:text-[#A8C7B8]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{typeof statusMsg === 'string' ? statusMsg : safeStringifyMessage(statusMsg)}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          
          {/* TAB 1: USERS & ROSTER DIRECTORY */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {canManage ? (
                  <div className="flex items-center gap-1 p-1 bg-[#F7F6F2] dark:bg-[#1E2422] rounded-lg border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                    <button
                      onClick={() => setUserFilter('pending')}
                      className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                        userFilter === 'pending'
                          ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] font-semibold shadow-xs'
                          : 'text-[#68736D] hover:text-[#1F2522]'
                      }`}
                    >
                      Pending ({pendingCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('active')}
                      className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                        userFilter === 'active'
                          ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] font-semibold shadow-xs'
                          : 'text-[#68736D] hover:text-[#1F2522]'
                      }`}
                    >
                      Active Approved ({users.filter(u => u.status === 'approved').length})
                    </button>
                    <button
                      onClick={() => setUserFilter('declined')}
                      className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                        userFilter === 'declined'
                          ? 'bg-white dark:bg-[#181D1B] text-rose-600 dark:text-rose-400 font-semibold shadow-xs'
                          : 'text-[#68736D] hover:text-[#1F2522]'
                      }`}
                    >
                      Declined ({declinedCount})
                    </button>
                    <button
                      onClick={() => setUserFilter('all')}
                      className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                        userFilter === 'all'
                          ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] font-semibold shadow-xs'
                          : 'text-[#68736D] hover:text-[#1F2522]'
                      }`}
                    >
                      All ({users.length})
                    </button>
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                    Active Team Members ({users.filter(u => u.status === 'approved').length})
                  </div>
                )}

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#68736D]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, email, or role..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A]"
                  />
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#68736D] dark:text-[#8B9892]">
                  No team members found matching current filter.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredUsers.map((u) => {
                    const isTargetSuperAdmin = u.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
                    const isSelf = u.uid === currentUser.uid;
                    const isProcessing = processingUid === u.uid;
                    const isEditable = canEditTargetUser(u);

                    return (
                      <div
                        key={u.uid}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex flex-wrap items-center justify-between gap-3 shadow-xs"
                      >
                        <div className="flex items-center gap-3">
                          {u.photoURL ? (
                            <img 
                              src={u.photoURL} 
                              alt={u.displayName}
                              className="w-9 h-9 rounded-lg object-cover border border-[#E3E4DF] dark:border-[#29312E] shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-bold text-xs flex items-center justify-center shrink-0">
                              {u.displayName.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9]">
                                {u.displayName}
                              </span>
                              {renderRoleBadge(u, isTargetSuperAdmin)}
                              {isSelf && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8]">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#68736D] dark:text-[#8B9892] font-mono">
                              {u.email}
                            </div>
                          </div>
                        </div>

                        {/* Controls / Display */}
                        <div className="flex flex-wrap items-center gap-2">
                          {canManage && u.status === 'pending' ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {assignableRoles.map((r) => (
                                <button
                                  key={r}
                                  disabled={isProcessing}
                                  onClick={() => handleApprove(u, r)}
                                  className="px-2.5 py-1 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] text-xs font-medium hover:bg-[#174A3A] hover:text-white transition-colors cursor-pointer shadow-xs"
                                >
                                  Approve as {ROLE_PERMISSIONS[r].badgeLabel}
                                </button>
                              ))}
                              <button
                                disabled={isProcessing}
                                onClick={() => handleDecline(u)}
                                className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-600 hover:text-white transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
                                title="Decline this registration request"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                <span>Decline</span>
                              </button>
                              <button
                                disabled={isProcessing}
                                onClick={() => handleDelete(u)}
                                className="p-1.5 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] text-[#68736D] hover:text-rose-600 hover:border-rose-300 transition-colors cursor-pointer shadow-xs"
                                title="Delete user record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : canManage && u.status === 'rejected' ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {assignableRoles.map((r) => (
                                <button
                                  key={r}
                                  disabled={isProcessing}
                                  onClick={() => handleApprove(u, r)}
                                  className="px-2.5 py-1 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] text-xs font-medium hover:bg-[#174A3A] hover:text-white transition-colors cursor-pointer shadow-xs"
                                >
                                  Re-Approve as {ROLE_PERMISSIONS[r].badgeLabel}
                                </button>
                              ))}
                              <button
                                disabled={isProcessing}
                                onClick={() => handleDelete(u)}
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer shadow-xs"
                                title="Delete user record permanently"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : canManage && isEditable ? (
                            <div className="flex items-center gap-2 flex-wrap">
                              {/* Role Select */}
                              <select
                                value={u.role}
                                disabled={isProcessing}
                                onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                                className="py-1 px-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none cursor-pointer"
                              >
                                {assignableRoles.map((r) => (
                                  <option key={r} value={r}>
                                    {ROLE_PERMISSIONS[r].badgeLabel}
                                  </option>
                                ))}
                              </select>

                              {/* Picklist Access Toggle */}
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => handleTogglePickList(u)}
                                className={`px-2 py-1 rounded-lg text-xs border font-medium transition-colors cursor-pointer ${
                                  u.canViewPickList || u.role === 'admin' || u.role === 'captain' || u.role === 'strategist' || u.role === 'viewer'
                                    ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                                    : 'bg-[#F7F6F2] dark:bg-[#1E2422] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
                                }`}
                                title="Toggle picklist visibility for this user"
                              >
                                {u.canViewPickList || u.role === 'admin' || u.role === 'captain' || u.role === 'strategist' || u.role === 'viewer' ? 'Picklist: ON' : 'Picklist: OFF'}
                              </button>

                              {!isTargetSuperAdmin && !isSelf && (
                                <>
                                  <button
                                    onClick={() => handleReject(u)}
                                    title="Decline / Suspend User Access"
                                    className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                  >
                                    <UserX className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(u)}
                                    title="Delete User Record"
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] font-mono text-[#68736D] dark:text-[#8B9892]">
                              {ROLE_PERMISSIONS[u.role]?.missionDescription || 'Team Member'}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SCOUT ASSIGNMENTS */}
          {activeTab === 'assignments' && (
            <ScoutingAssignmentManager
              currentUser={currentUser}
              activeEventKey={currentEventKey}
              users={users}
              teams={teams}
              matches={matches}
              assignments={assignments}
              onNotification={showNotification}
            />
          )}

          {/* TAB 3: SYSTEM & TBA SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-4">
              {/* TBA Key Information */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                    <h3 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
                      The Blue Alliance (TBA) API Key
                    </h3>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-mono font-medium">
                    Live TBA v3
                  </span>
                </div>

                <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                  The app automatically reads official match schedules, alliances, rankings, and OPRs from The Blue Alliance API.
                </p>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9]">
                    Active TBA Authorization Key:
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        id="tba-custom-key-input"
                        type={showKey ? 'text' : 'password'}
                        value={customKeyInput}
                        onChange={(e) => setCustomKeyInput(e.target.value)}
                        placeholder="Defaulting to server-configured key..."
                        className="w-full py-2 pl-3 pr-10 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#68736D] hover:text-[#1F2522] cursor-pointer"
                      >
                        {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <button
                      type="button"
                      id="save-tba-key-btn"
                      onClick={handleSaveTBAKey}
                      className="py-2 px-3 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-medium transition-colors cursor-pointer"
                    >
                      Save Key
                    </button>
                  </div>
                </div>

                {/* Connection Ping Test */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E4DF] dark:border-[#29312E]">
                  <div className="text-xs">
                    {pingStatus.status === 'idle' && (
                      <span className="text-[#68736D]">Click test to verify TBA API key & event status</span>
                    )}
                    {pingStatus.status === 'testing' && (
                      <span className="text-amber-600 font-medium">Contacting The Blue Alliance API...</span>
                    )}
                    {pingStatus.status === 'success' && (
                      <span className="text-[#2F6B55] dark:text-[#A8C7B8] font-medium flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        {typeof pingStatus.message === 'string' ? pingStatus.message : safeStringifyMessage(pingStatus.message)}
                      </span>
                    )}
                    {pingStatus.status === 'failed' && (
                      <span className="text-rose-600 font-medium flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {typeof pingStatus.message === 'string' ? pingStatus.message : safeStringifyMessage(pingStatus.message)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    id="test-tba-ping-btn"
                    disabled={pingStatus.status === 'testing'}
                    onClick={handleTestTBAPing}
                    className="py-1.5 px-3 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] text-xs font-medium hover:bg-[#EBEAE5] transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${pingStatus.status === 'testing' ? 'animate-spin' : ''}`} />
                    <span>Test TBA Connection</span>
                  </button>
                </div>
              </div>

              {/* Match 13 API Key Information */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                    <h3 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
                      Match 13 Authorization Key
                    </h3>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-mono font-medium">
                    Live Match 13 API
                  </span>
                </div>

                <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                  Match 13 provides team Expected Points (xP) ratings, auto/teleop breakdowns, and simulated match win probabilities. Input your custom Bearer token or authorization key below to configure or override access.
                </p>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9]">
                    Active Match 13 Authorization Key:
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        id="match13-custom-key-input"
                        type={showMatch13Key ? 'text' : 'password'}
                        value={match13KeyInput}
                        onChange={(e) => setMatch13KeyInput(e.target.value)}
                        placeholder="Defaulting to server-configured key..."
                        className="w-full py-2 pl-3 pr-10 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMatch13Key(!showMatch13Key)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#68736D] hover:text-[#1F2522] cursor-pointer"
                      >
                        {showMatch13Key ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <button
                      type="button"
                      id="save-match13-key-btn"
                      onClick={handleSaveMatch13Key}
                      className="py-2 px-3 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-medium transition-colors cursor-pointer"
                    >
                      Save Key
                    </button>
                  </div>
                </div>

                {/* Connection Ping Test */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E4DF] dark:border-[#29312E]">
                  <div className="text-xs">
                    {match13PingStatus.status === 'idle' && (
                      <span className="text-[#68736D]">Click test to verify Match 13 API key & event status</span>
                    )}
                    {match13PingStatus.status === 'testing' && (
                      <span className="text-amber-600 font-medium">Contacting Match 13 API...</span>
                    )}
                    {match13PingStatus.status === 'success' && (
                      <span className="text-[#2F6B55] dark:text-[#A8C7B8] font-medium flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        {typeof match13PingStatus.message === 'string' ? match13PingStatus.message : safeStringifyMessage(match13PingStatus.message)}
                      </span>
                    )}
                    {match13PingStatus.status === 'failed' && (
                      <span className="text-rose-600 font-medium flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {typeof match13PingStatus.message === 'string' ? match13PingStatus.message : safeStringifyMessage(match13PingStatus.message)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    id="test-match13-ping-btn"
                    disabled={match13PingStatus.status === 'testing'}
                    onClick={handleTestMatch13Ping}
                    className="py-1.5 px-3 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] text-xs font-medium hover:bg-[#EBEAE5] transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${match13PingStatus.status === 'testing' ? 'animate-spin' : ''}`} />
                    <span>Test Match 13 Connection</span>
                  </button>
                </div>
              </div>

              {/* Match 13 Features Master Killswitch Card */}
              <div 
                id="match13-killswitch-card"
                className={`p-4 rounded-xl border space-y-3 transition-colors ${
                  match13Off 
                    ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50' 
                    : 'bg-white dark:bg-[#181D1B] border-[#E3E4DF] dark:border-[#29312E]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className={`w-4 h-4 ${match13Off ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                    <h3 className="text-xs font-bold uppercase font-mono text-[#1F2522] dark:text-[#E7ECE9]">
                      Match 13 Analytics & xP Predictions Master Killswitch
                    </h3>
                  </div>

                  <span className={`text-[10px] uppercase px-2 py-0.5 rounded font-mono font-bold border ${
                    match13Off
                      ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                      : 'bg-emerald-100 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  }`}>
                    {match13Off ? 'Completely Disabled' : 'Online & Active'}
                  </span>
                </div>

                <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                  Disable all Match 13 metrics, Expected Points (xP) ratings, match win probability forecasts, qualification simulations, and xP telemetry cards across the entire application. When disabled, the scouting dashboard and whiteboard operate purely on The Blue Alliance metrics (OPR/DPR) and local scouting observations.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E3E4DF] dark:border-[#29312E]">
                  <div className="text-xs">
                    <span className="font-mono text-[11px] text-[#68736D] dark:text-[#8B9892]">
                      Current Status: <strong className={match13Off ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-400'}>
                        {match13Off ? 'Match 13 Excluded from UI' : 'Match 13 xP & Predictions Enabled'}
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    id="toggle-match13-killswitch-btn"
                    disabled={isUpdatingMatch13}
                    onClick={() => handleToggleMatch13(!match13Off)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold font-mono flex items-center gap-2 transition-all cursor-pointer ${
                      match13Off
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                        : 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {isUpdatingMatch13 
                        ? 'Updating...' 
                        : match13Off 
                        ? 'Re-enable Match 13 Features' 
                        : 'Disable Match 13 Features Entirely'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Event Environment Info */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2 text-xs">
                <span className="font-semibold text-[#1F2522] dark:text-[#E7ECE9] block uppercase font-mono">
                  Environment & Sync Details
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                  <div className="p-2 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                    <span className="text-[#68736D] block">Event Key</span>
                    <strong className="text-[#174A3A] dark:text-[#A8C7B8]">{currentEventKey}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                    <span className="text-[#68736D] block">Teams Loaded</span>
                    <strong>{teams.length}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                    <span className="text-[#68736D] block">Matches Loaded</span>
                    <strong>{matches.length}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422]">
                    <span className="text-[#68736D] block">Match 13 Status</span>
                    <strong className={match13Off ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                      {match13Off ? 'Disabled' : 'Active'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: PIT DISPLAY (3 SQUARES CONFIGURATION) */}
          {activeTab === 'pit' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-2 shadow-xs">
                <div className="flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                  <h3 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
                    Pit Monitor 3-Squares Setup & Pinning
                  </h3>
                </div>
                <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                  Configure the 3 equally shaped information squares located directly under the 16:9 webcast feed. Choose which widget each square displays, and toggle pinning to prevent a specific card from auto-cycling away.
                </p>
              </div>

              {/* 3 Squares Grid Config */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* SLOT 1 (LEFT SQUARE) */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex flex-col justify-between space-y-3 shadow-xs">
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b border-[#E3E4DF] dark:border-[#29312E]">
                      <span className="text-xs font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                        Square 1 (Left)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = {
                            ...pitConfig,
                            slot1: { ...pitConfig.slot1, isPinned: !pitConfig.slot1.isPinned }
                          };
                          handleSavePitConfig(updated);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          pitConfig.slot1.isPinned
                            ? 'bg-[#174A3A] text-white dark:bg-[#A8C7B8] dark:text-[#121715]'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                        }`}
                      >
                        {pitConfig.slot1.isPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                        <span>{pitConfig.slot1.isPinned ? 'Pinned' : 'Auto-Rotating'}</span>
                      </button>
                    </div>

                    <label className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] mt-2 block">
                      Active Widget:
                    </label>
                    <select
                      value={pitConfig.slot1.widget}
                      onChange={(e) => {
                        const updated = {
                          ...pitConfig,
                          slot1: { ...pitConfig.slot1, widget: e.target.value as PitWidgetType }
                        };
                        handleSavePitConfig(updated);
                      }}
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] font-medium focus:outline-none focus:border-[#174A3A]"
                    >
                      <option value="current_qual_match">Current Qual Match</option>
                      <option value="next_qual_match">Next Qual Match</option>
                      <option value="our_next_match">Our Next Match</option>
                      <option value="our_team_status">Team Standing & Record</option>
                      <option value="event_progress">Event Schedule Progress</option>
                      <option value="top_scorer_snapshot">Scoring Leader Snapshot</option>
                      <option value="playoff_alliance_alert">Playoff Alliance Outlook</option>
                    </select>
                  </div>
                  <div className="text-[10px] text-[#68736D] dark:text-[#8B9892] font-mono">
                    {pitConfig.slot1.isPinned ? 'Stays locked on this widget' : `Rotates every ${pitConfig.cycleIntervalSeconds}s`}
                  </div>
                </div>

                {/* SLOT 2 (CENTER SQUARE) */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex flex-col justify-between space-y-3 shadow-xs">
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b border-[#E3E4DF] dark:border-[#29312E]">
                      <span className="text-xs font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                        Square 2 (Center)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = {
                            ...pitConfig,
                            slot2: { ...pitConfig.slot2, isPinned: !pitConfig.slot2.isPinned }
                          };
                          handleSavePitConfig(updated);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          pitConfig.slot2.isPinned
                            ? 'bg-[#174A3A] text-white dark:bg-[#A8C7B8] dark:text-[#121715]'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                        }`}
                      >
                        {pitConfig.slot2.isPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                        <span>{pitConfig.slot2.isPinned ? 'Pinned' : 'Auto-Rotating'}</span>
                      </button>
                    </div>

                    <label className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] mt-2 block">
                      Active Widget:
                    </label>
                    <select
                      value={pitConfig.slot2.widget}
                      onChange={(e) => {
                        const updated = {
                          ...pitConfig,
                          slot2: { ...pitConfig.slot2, widget: e.target.value as PitWidgetType }
                        };
                        handleSavePitConfig(updated);
                      }}
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] font-medium focus:outline-none focus:border-[#174A3A]"
                    >
                      <option value="our_next_match">Our Next Match (Recommended)</option>
                      <option value="current_qual_match">Current Qual Match</option>
                      <option value="next_qual_match">Next Qual Match</option>
                      <option value="our_team_status">Team Standing & Record</option>
                      <option value="event_progress">Event Schedule Progress</option>
                      <option value="top_scorer_snapshot">Scoring Leader Snapshot</option>
                      <option value="playoff_alliance_alert">Playoff Alliance Outlook</option>
                    </select>
                  </div>
                  <div className="text-[10px] text-[#68736D] dark:text-[#8B9892] font-mono">
                    {pitConfig.slot2.isPinned ? 'Stays locked on this widget' : `Rotates every ${pitConfig.cycleIntervalSeconds}s`}
                  </div>
                </div>

                {/* SLOT 3 (RIGHT SQUARE) */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] flex flex-col justify-between space-y-3 shadow-xs">
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b border-[#E3E4DF] dark:border-[#29312E]">
                      <span className="text-xs font-mono font-bold text-[#174A3A] dark:text-[#A8C7B8]">
                        Square 3 (Right)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = {
                            ...pitConfig,
                            slot3: { ...pitConfig.slot3, isPinned: !pitConfig.slot3.isPinned }
                          };
                          handleSavePitConfig(updated);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          pitConfig.slot3.isPinned
                            ? 'bg-[#174A3A] text-white dark:bg-[#A8C7B8] dark:text-[#121715]'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                        }`}
                      >
                        {pitConfig.slot3.isPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                        <span>{pitConfig.slot3.isPinned ? 'Pinned' : 'Auto-Rotating'}</span>
                      </button>
                    </div>

                    <label className="text-[11px] font-medium text-[#68736D] dark:text-[#8B9892] mt-2 block">
                      Active Widget:
                    </label>
                    <select
                      value={pitConfig.slot3.widget}
                      onChange={(e) => {
                        const updated = {
                          ...pitConfig,
                          slot3: { ...pitConfig.slot3, widget: e.target.value as PitWidgetType }
                        };
                        handleSavePitConfig(updated);
                      }}
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] font-medium focus:outline-none focus:border-[#174A3A]"
                    >
                      <option value="next_qual_match">Next Qual Match</option>
                      <option value="current_qual_match">Current Qual Match</option>
                      <option value="our_next_match">Our Next Match</option>
                      <option value="our_team_status">Team Standing & Record</option>
                      <option value="event_progress">Event Schedule Progress</option>
                      <option value="top_scorer_snapshot">Scoring Leader Snapshot</option>
                      <option value="playoff_alliance_alert">Playoff Alliance Outlook</option>
                    </select>
                  </div>
                  <div className="text-[10px] text-[#68736D] dark:text-[#8B9892] font-mono">
                    {pitConfig.slot3.isPinned ? 'Stays locked on this widget' : `Rotates every ${pitConfig.cycleIntervalSeconds}s`}
                  </div>
                </div>

              </div>

              {/* Cycle Interval Controls & Reset */}
              <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <RotateCw className="w-4 h-4 text-[#174A3A] dark:text-[#A8C7B8]" />
                  <span className="text-xs font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                    Auto-Rotation Interval:
                  </span>
                  <div className="flex items-center gap-1">
                    {[5, 8, 12, 15, 20, 30].map(sec => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          const updated = { ...pitConfig, cycleIntervalSeconds: sec };
                          handleSavePitConfig(updated);
                        }}
                        className={`px-2 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                          pitConfig.cycleIntervalSeconds === sec
                            ? 'bg-[#174A3A] text-white dark:bg-[#A8C7B8] dark:text-[#121715] font-bold'
                            : 'bg-white dark:bg-[#181D1B] text-[#68736D] dark:text-[#8B9892] border border-[#E3E4DF] dark:border-[#29312E]'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetPitConfig}
                    className="px-3 py-1.5 rounded-lg border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] text-xs text-[#68736D] hover:text-[#1F2522] transition-colors cursor-pointer"
                  >
                    Reset Defaults
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSavePitConfig(pitConfig)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#174A3A] text-white hover:bg-[#133E31] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Save Configuration</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: TESTING MODE (IMPERSONATE ANOTHER TEAM) */}
          {activeTab === 'testing' && (
            <div className="p-5 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <div>
                  <h3 className="text-xs font-bold text-[#1F2522] dark:text-[#E7ECE9] uppercase font-mono">
                    App-Wide Testing Mode (Team Impersonation)
                  </h3>
                  <p className="text-[11px] text-[#68736D] dark:text-[#8B9892]">
                    Simulate how the Pit Monitor, rankings, and strategic matches appear from the perspective of another FRC team.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    Current Testing State:
                  </span>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-900 dark:text-amber-200">
                    {currentImpersonated ? `Active (Impersonating #${currentImpersonated})` : 'Normal Mode (Team 7503)'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="testing-team-input"
                    type="number"
                    value={impersonateInput}
                    onChange={(e) => setImpersonateInput(e.target.value)}
                    placeholder="Enter team # (e.g. 254, 148, 118, 3310)..."
                    className="flex-1 py-2 px-3 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono font-bold text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none"
                  />

                  <button
                    type="button"
                    id="toggle-testing-mode-btn"
                    disabled={isActivatingTestMode}
                    onClick={() => handleToggleImpersonation()}
                    className={`py-2 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                      currentImpersonated
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-amber-600 hover:bg-amber-700 text-white'
                    }`}
                  >
                    {isActivatingTestMode && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{currentImpersonated ? 'Deactivate Testing Mode' : 'Enable Testing Mode'}</span>
                  </button>
                </div>

                {/* Quick Shortcuts to test famous teams */}
                <div className="pt-2 border-t border-amber-500/20 flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="text-[11px] text-amber-800 dark:text-amber-300">Quick Test Teams:</span>
                  {['254', '118', '148', '3310', '1678', '6357'].map(num => (
                    <button
                      key={num}
                      type="button"
                      disabled={isActivatingTestMode}
                      onClick={() => handleToggleImpersonation(num)}
                      className="px-2 py-1 rounded bg-white dark:bg-[#181D1B] border border-amber-500/30 text-amber-900 dark:text-amber-200 font-mono text-[11px] font-semibold hover:bg-amber-500/20 transition-colors cursor-pointer"
                    >
                      #{num}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: RESET EVENT DATA (HIGH FRICTION) */}
          {activeTab === 'reset' && (
            <div className="p-5 rounded-xl bg-rose-50 dark:bg-rose-950/20 border-2 border-rose-500/50 space-y-4">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold uppercase font-mono">
                  Danger Zone: Reset Event Scouting Data
                </h3>
              </div>

              {/* Warning 1 */}
              <div className="p-3 rounded-lg bg-white dark:bg-[#181D1B] border border-rose-300 dark:border-rose-900/60 space-y-1 text-xs">
                <strong className="text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Warning 1: Complete Cloud & Local Wipe
                </strong>
                <p className="text-[#1F2522] dark:text-[#E7ECE9]">
                  This operation will permanently delete all match scouting submissions, scouter assignments, and custom alliance picklists for event <strong>{currentEventKey}</strong>.
                </p>
              </div>

              {/* Warning 2 */}
              <div className="p-3 rounded-lg bg-white dark:bg-[#181D1B] border border-rose-300 dark:border-rose-900/60 space-y-1 text-xs">
                <strong className="text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Warning 2: Irreversible Action
                </strong>
                <p className="text-[#1F2522] dark:text-[#E7ECE9]">
                  Once wiped, records cannot be restored. Every team member currently connected will see their dashboard metrics reset to un-scouted baselines immediately.
                </p>
              </div>

              {/* Warning 3 */}
              <div className="p-3 rounded-lg bg-white dark:bg-[#181D1B] border border-rose-300 dark:border-rose-900/60 space-y-1 text-xs">
                <strong className="text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Warning 3: Live Tournament Safeguard
                </strong>
                <p className="text-[#1F2522] dark:text-[#E7ECE9]">
                  Never perform a reset while matches are ongoing unless you are testing or explicitly starting an entirely clean event.
                </p>
              </div>

              {/* High Friction Confirmation Input */}
              <div className="pt-2 space-y-2">
                <label className="text-xs font-semibold text-rose-900 dark:text-rose-300 block">
                  To confirm, type <span className="font-mono px-1.5 py-0.5 rounded bg-rose-200 dark:bg-rose-900/80 font-bold">reset please</span> below:
                </label>
                <input
                  id="reset-confirm-text-input"
                  type="text"
                  value={resetConfirmInput}
                  onChange={(e) => setResetConfirmInput(e.target.value)}
                  placeholder="Type 'reset please' to unlock"
                  className="w-full py-2.5 px-3 rounded-lg bg-white dark:bg-[#181D1B] border-2 border-rose-400 dark:border-rose-800 text-xs font-mono font-bold text-rose-900 dark:text-rose-200 focus:outline-none"
                />

                <button
                  type="button"
                  id="execute-reset-event-data-btn"
                  disabled={resetConfirmInput.trim().toLowerCase() !== 'reset please' || isResetting}
                  onClick={handleResetEventData}
                  className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold uppercase font-mono tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>
                    {isResetting ? 'Purging All Event Data...' : 'Permanently Reset Event Data'}
                  </span>
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
