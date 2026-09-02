import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  X, 
  Users, 
  Tv, 
  BarChart3, 
  UserCheck, 
  UserX, 
  Trash2, 
  AlertCircle,
  Search,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { AppUser, SUPER_ADMIN_EMAIL, UserRole, UserStatus, ROLE_PERMISSIONS } from '../types';
import { 
  subscribeToAllTeamUsers, 
  approveUserRole, 
  updateUserRole, 
  rejectUser, 
  removeUserRecord 
} from '../lib/authService';

interface AdminPermissionsModalProps {
  currentUser: AppUser;
  onClose: () => void;
}

export const AdminPermissionsModal: React.FC<AdminPermissionsModalProps> = ({
  currentUser,
  onClose
}) => {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'active'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [processingUid, setProcessingUid] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToAllTeamUsers((updatedUsers) => {
      setUsers(updatedUsers);
    });
    return () => unsub();
  }, []);

  const pendingCount = users.filter(u => u.status === 'pending').length;

  const showNotification = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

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

  const filteredUsers = users.filter((u) => {
    if (filter === 'pending') {
      if (u.status !== 'pending') return false;
    } else if (filter === 'active') {
      if (u.status !== 'approved') return false;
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        id="admin-permissions-modal"
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Team Access & Permissions
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-mono text-[11px] font-bold border border-purple-200 dark:border-purple-800">
                  Leadership Mode
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Assign team missions: Scouter (Scout Form), Pit Crew (Pit Monitor), or Strategist (All)
              </p>
            </div>
          </div>

          <button
            id="close-admin-modal-btn"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status notification toast */}
        {statusMsg && (
          <div className="px-5 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-medium animate-fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Filter Bar & Search */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Filter */}
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs">
            <button
              onClick={() => setFilter('pending')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                filter === 'pending'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Pending Requests</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-black">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setFilter('active')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                filter === 'active'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Active Roster ({users.filter(u => u.status === 'approved').length})
            </button>

            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                filter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Users ({users.length})
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search member or email..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Member List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 divide-y divide-slate-100 dark:divide-slate-800/60">
          {filteredUsers.length === 0 ? (
            <div className="p-12 text-center text-slate-400 dark:text-slate-500 text-xs">
              {filter === 'pending'
                ? 'No pending approval requests. All team members have been authorized!'
                : 'No team members match the search query.'}
            </div>
          ) : (
            filteredUsers.map((user) => {
              const isSuperAdmin = user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
              const isPending = user.status === 'pending';
              const isRejected = user.status === 'rejected';
              const isProcessing = processingUid === user.uid;

              return (
                <div 
                  key={user.uid}
                  className="pt-3 first:pt-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  {/* Member Profile */}
                  <div className="flex items-center gap-3">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shadow-xs shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
                        {user.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {user.displayName}
                        </span>
                        {/* Current Status Pill */}
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          user.role === 'admin'
                            ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                            : user.role === 'strategist'
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : user.role === 'pit'
                                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                : user.role === 'scouter'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        }`}>
                          {ROLE_PERMISSIONS[user.role]?.badgeLabel || user.role}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                        <span>{user.email}</span>
                        {user.requestedRole && isPending && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              Requested: <strong>{ROLE_PERMISSIONS[user.requestedRole]?.badgeLabel}</strong>
                            </span>
                          </>
                        )}
                        {user.approvedBy && !isPending && (
                          <>
                            <span>•</span>
                            <span className="text-slate-400 text-[10px]">
                              Approved
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    {isPending ? (
                      /* Quick Approve Options for Pending Members */
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => handleApprove(user, 'scouter')}
                          disabled={isProcessing}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                          title="Grant Scouter access (Scout Form only)"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Scouter</span>
                        </button>

                        <button
                          onClick={() => handleApprove(user, 'pit')}
                          disabled={isProcessing}
                          className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                          title="Grant Pit access (Pit Monitor & Webcast only)"
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>Pit Crew</span>
                        </button>

                        <button
                          onClick={() => handleApprove(user, 'strategist')}
                          disabled={isProcessing}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                          title="Grant Strategist access (All views & analytics)"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>Strategist</span>
                        </button>

                        <button
                          onClick={() => handleReject(user)}
                          disabled={isProcessing}
                          className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 transition-colors"
                          title="Decline access"
                        >
                          <UserX className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      /* Active Member Role Switcher */
                      <div className="flex items-center gap-2">
                        {!isSuperAdmin ? (
                          <>
                            <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                              <button
                                onClick={() => handleRoleChange(user, 'scouter')}
                                disabled={isProcessing || user.role === 'scouter'}
                                className={`px-2 py-1 rounded-lg font-medium text-[11px] transition-colors ${
                                  user.role === 'scouter'
                                    ? 'bg-emerald-600 text-white font-bold shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                }`}
                              >
                                Scouter
                              </button>
                              <button
                                onClick={() => handleRoleChange(user, 'pit')}
                                disabled={isProcessing || user.role === 'pit'}
                                className={`px-2 py-1 rounded-lg font-medium text-[11px] transition-colors ${
                                  user.role === 'pit'
                                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                }`}
                              >
                                Pit
                              </button>
                              <button
                                onClick={() => handleRoleChange(user, 'strategist')}
                                disabled={isProcessing || user.role === 'strategist'}
                                className={`px-2 py-1 rounded-lg font-medium text-[11px] transition-colors ${
                                  user.role === 'strategist'
                                    ? 'bg-emerald-600 text-white font-bold shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                }`}
                              >
                                Strategist
                              </button>
                              <button
                                onClick={() => handleRoleChange(user, 'admin')}
                                disabled={isProcessing || user.role === 'admin'}
                                className={`px-2 py-1 rounded-lg font-medium text-[11px] transition-colors ${
                                  user.role === 'admin'
                                    ? 'bg-purple-600 text-white font-bold shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                }`}
                              >
                                Admin
                              </button>
                            </div>

                            <button
                              onClick={() => handleDelete(user)}
                              disabled={isProcessing}
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 transition-colors"
                              title="Delete user record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] font-mono text-purple-600 dark:text-purple-400 font-semibold px-2 py-1 bg-purple-50 dark:bg-purple-950/40 rounded-lg border border-purple-200 dark:border-purple-800/50">
                            Admin
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info strip */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <span>Changes sync instantly to member devices in real time via Firestore</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
