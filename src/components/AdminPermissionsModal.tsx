import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  X, 
  Users, 
  Tv, 
  BarChart3, 
  UserX, 
  Trash2, 
  Search, 
  CheckCircle2, 
  Trophy
} from 'lucide-react';
import { AppUser, SUPER_ADMIN_EMAIL, UserRole, ROLE_PERMISSIONS } from '../types';
import { 
  subscribeToAllTeamUsers, 
  approveUserRole, 
  updateUserRole, 
  rejectUser, 
  removeUserRecord,
  toggleUserPickListAccess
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div 
        id="admin-permissions-modal"
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shadow-xl overflow-hidden"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#E3E4DF] dark:border-[#29312E] flex items-center justify-between bg-[#F7F6F2] dark:bg-[#1E2422]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                  Team Roster & Access
                </h2>
                <span className="px-2 py-0.5 rounded bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D] font-mono text-[10px] font-medium">
                  ADMIN
                </span>
              </div>
              <p className="text-xs text-[#68736D] dark:text-[#8B9892]">
                Assign team roles: Scouter (Scout Form), Pit Crew (Pit Monitor), or Strategist (All access)
              </p>
            </div>
          </div>

          <button
            id="close-admin-modal-btn"
            onClick={onClose}
            className="p-1 rounded-md text-[#68736D] hover:text-[#1F2522] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status toast */}
        {statusMsg && (
          <div className="px-5 py-2 bg-[#E7F0EA] dark:bg-[#1A2E26] border-b border-[#E3E4DF] dark:border-[#29312E] text-[#174A3A] dark:text-[#A8C7B8] text-xs flex items-center gap-2 font-mono">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Filter Bar & Search */}
        <div className="p-3.5 border-b border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Filter */}
          <div className="flex items-center p-1 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
            <button
              onClick={() => setFilter('pending')}
              className={`px-3 py-1 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
                filter === 'pending'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522]'
              }`}
            >
              <span>Pending</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-amber-600 text-white text-[10px] font-mono">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setFilter('active')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                filter === 'active'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522]'
              }`}
            >
              Active ({users.filter(u => u.status === 'approved').length})
            </button>

            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                  : 'text-[#68736D] hover:text-[#1F2522]'
              }`}
            >
              All ({users.length})
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#68736D]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search member or email..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs text-[#1F2522] dark:text-[#E7ECE9] focus:outline-none focus:border-[#174A3A]"
            />
          </div>
        </div>

        {/* Member List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 divide-y divide-[#E3E4DF] dark:divide-[#29312E]">
          {filteredUsers.length === 0 ? (
            <div className="p-8 text-center text-[#68736D] text-xs font-mono">
              {filter === 'pending'
                ? 'No pending approval requests.'
                : 'No team members match the search query.'}
            </div>
          ) : (
            filteredUsers.map((user) => {
              const isSuperAdmin = user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
              const isPending = user.status === 'pending';
              const isProcessing = processingUid === user.uid;

              return (
                <div 
                  key={user.uid}
                  className="pt-2.5 first:pt-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  {/* Member Profile */}
                  <div className="flex items-center gap-3">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName}
                        className="w-9 h-9 rounded-lg object-cover border border-[#E3E4DF] dark:border-[#29312E] shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] font-semibold text-xs flex items-center justify-center shrink-0 border border-[#E3E4DF] dark:border-[#29312E]">
                        {user.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-semibold text-xs text-[#1F2522] dark:text-[#E7ECE9]">
                          {user.displayName}
                        </span>
                        <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]">
                          {user.role === 'admin' ? 'Strategist' : (ROLE_PERMISSIONS[user.role]?.badgeLabel || user.role)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-[#68736D] mt-0.5 flex-wrap font-mono">
                        <span>{user.email}</span>
                        {user.requestedRole && isPending && (
                          <>
                            <span>•</span>
                            <span className="text-[#174A3A] dark:text-[#A8C7B8]">
                              Requested: {ROLE_PERMISSIONS[user.requestedRole]?.badgeLabel}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    {isPending ? (
                      /* Quick Approve Options */
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => handleApprove(user, 'scouter')}
                          disabled={isProcessing}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] hover:border-[#174A3A] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
                          <span>Scouter</span>
                        </button>

                        <button
                          onClick={() => handleApprove(user, 'pit')}
                          disabled={isProcessing}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] hover:border-[#174A3A] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Tv className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" />
                          <span>Pit Crew</span>
                        </button>

                        <button
                          onClick={() => handleApprove(user, 'strategist')}
                          disabled={isProcessing}
                          className="px-2.5 py-1.5 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>Strategist</span>
                        </button>

                        <button
                          onClick={() => handleReject(user)}
                          disabled={isProcessing}
                          className="p-1.5 rounded-lg text-[#68736D] hover:text-rose-600 transition-colors"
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
                            <div className="flex items-center p-0.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs">
                              <button
                                onClick={() => handleRoleChange(user, 'scouter')}
                                disabled={isProcessing || user.role === 'scouter'}
                                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                                  user.role === 'scouter'
                                    ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                                    : 'text-[#68736D] hover:text-[#1F2522]'
                                }`}
                              >
                                Scouter
                              </button>
                              <button
                                onClick={() => handleRoleChange(user, 'pit')}
                                disabled={isProcessing || user.role === 'pit'}
                                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                                  user.role === 'pit'
                                    ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                                    : 'text-[#68736D] hover:text-[#1F2522]'
                                }`}
                              >
                                Pit
                              </button>
                              <button
                                onClick={() => handleRoleChange(user, 'strategist')}
                                disabled={isProcessing || user.role === 'strategist'}
                                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                                  user.role === 'strategist'
                                    ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                                    : 'text-[#68736D] hover:text-[#1F2522]'
                                }`}
                              >
                                Strategist
                              </button>
                              <button
                                onClick={() => handleRoleChange(user, 'admin')}
                                disabled={isProcessing || user.role === 'admin'}
                                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                                  user.role === 'admin'
                                    ? 'bg-white dark:bg-[#181D1B] text-[#174A3A] dark:text-[#A8C7B8] shadow-xs'
                                    : 'text-[#68736D] hover:text-[#1F2522]'
                                }`}
                              >
                                Admin
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleTogglePickList(user)}
                              disabled={isProcessing}
                              className={`px-2 py-1 rounded-lg text-[10px] font-mono flex items-center gap-1 border transition-colors ${
                                user.canViewPickList || user.role === 'admin'
                                  ? 'bg-[#E7F0EA] dark:bg-[#1A2E26] border-[#174A3A] text-[#174A3A] dark:text-[#A8C7B8]'
                                  : 'bg-white dark:bg-[#181D1B] border-[#E3E4DF] dark:border-[#29312E] text-[#68736D]'
                              }`}
                              title={user.canViewPickList || user.role === 'admin' ? "Picklist: Granted" : "Picklist: Blocked"}
                            >
                              <Trophy className="w-3 h-3" />
                              <span>{user.canViewPickList || user.role === 'admin' ? 'Picklist: Allowed' : 'Picklist: Blocked'}</span>
                            </button>

                            <button
                              onClick={() => handleDelete(user)}
                              disabled={isProcessing}
                              className="p-1.5 rounded-lg text-[#68736D] hover:text-rose-600 transition-colors"
                              title="Delete user record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] font-mono text-[#174A3A] dark:text-[#A8C7B8] font-medium px-2 py-0.5 bg-[#E7F0EA] dark:bg-[#1A2E26] rounded">
                            Super Admin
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

        {/* Footer */}
        <div className="p-3.5 border-t border-[#E3E4DF] dark:border-[#29312E] bg-[#F7F6F2] dark:bg-[#1E2422] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-[11px] text-[#68736D] font-mono">
            Permissions sync in real time across team devices
          </div>

          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[#174A3A] text-white font-medium text-xs hover:bg-[#133E31] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
