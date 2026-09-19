import { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  collection, 
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import { auth, googleProvider, db } from './firebase';
import { AppUser, SUPER_ADMIN_EMAIL, UserRole, UserStatus } from '../types';

const USERS_COLLECTION = 'users_permissions_2026';

/**
 * Sign in with Google Popup
 */
export async function signInWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

/**
 * Sign out of current account
 */
export async function logOut(): Promise<void> {
  await signOut(auth);
}

/**
 * Utility to strip undefined properties before sending payloads to Firestore
 */
function cleanFirestoreData<T extends Record<string, any>>(obj: T): Partial<T> {
  const clean: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Ensures the authenticated user has a record in Firestore users_permissions_2026.
 * Guarantees that adityabhatia280@gmail.com is automatically granted the 'admin' role.
 */
export async function syncUserProfile(firebaseUser: FirebaseUser): Promise<AppUser> {
  const email = (firebaseUser.email || '').toLowerCase().trim();
  const isSuperAdmin = email === SUPER_ADMIN_EMAIL.toLowerCase().trim();
  const userRef = doc(db, USERS_COLLECTION, firebaseUser.uid);
  const now = Date.now();

  try {
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      const newUser: AppUser = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || (email ? email.split('@')[0] : 'FRC Team Member'),
        photoURL: firebaseUser.photoURL || '',
        role: isSuperAdmin ? 'admin' : 'pending',
        status: isSuperAdmin ? 'approved' : 'pending',
        requestedRole: 'scouter',
        canViewPickList: isSuperAdmin ? true : false,
        createdAt: now,
        lastLoginAt: now,
        ...(isSuperAdmin
          ? {
              approvedAt: now,
              approvedBy: 'Leadership'
            }
          : {})
      };

      await setDoc(userRef, cleanFirestoreData(newUser));
      return newUser;
    } else {
      const data = snap.data() as AppUser;
      const updates: Partial<AppUser> = {
        lastLoginAt: now
      };

      if (firebaseUser.displayName && firebaseUser.displayName !== data.displayName) {
        updates.displayName = firebaseUser.displayName;
      }
      if (firebaseUser.photoURL && firebaseUser.photoURL !== data.photoURL) {
        updates.photoURL = firebaseUser.photoURL;
      }

      // If super admin, enforce role: 'admin' and status: 'approved'
      if (isSuperAdmin && (data.role !== 'admin' || data.status !== 'approved')) {
        updates.role = 'admin';
        updates.status = 'approved';
        updates.approvedAt = now;
        updates.approvedBy = 'Leadership';
        updates.canViewPickList = true;
      }

      const sanitizedUpdates = cleanFirestoreData(updates);
      if (Object.keys(sanitizedUpdates).length > 0) {
        await updateDoc(userRef, sanitizedUpdates);
      }
      return { ...data, ...updates };
    }
  } catch (err) {
    console.warn('Notice in Firestore syncUserProfile:', err);
    // Return fallback profile so client is not blocked
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email || '',
      displayName: firebaseUser.displayName || (email ? email.split('@')[0] : 'FRC Team Member'),
      photoURL: firebaseUser.photoURL || '',
      role: isSuperAdmin ? 'admin' : 'pending',
      status: isSuperAdmin ? 'approved' : 'pending',
      requestedRole: 'scouter',
      canViewPickList: isSuperAdmin ? true : false,
      createdAt: now,
      lastLoginAt: now,
      ...(isSuperAdmin
        ? {
            approvedAt: now,
            approvedBy: 'Leadership'
          }
        : {})
    };
  }
}

/**
 * Listens to a single user's permission doc in real-time
 */
export function subscribeToUserProfile(
  uid: string,
  onUpdate: (user: AppUser | null) => void,
  onError?: (err: Error) => void
): () => void {
  const userRef = doc(db, USERS_COLLECTION, uid);
  return onSnapshot(
    userRef,
    (docSnap) => {
      if (docSnap.exists()) {
        onUpdate(docSnap.data() as AppUser);
      } else {
        onUpdate(null);
      }
    },
    (err) => {
      console.warn('Notice listening to user profile:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Listens to all team users (for Admin Dashboard)
 */
export function subscribeToAllTeamUsers(
  onUpdate: (users: AppUser[]) => void,
  onError?: (err: Error) => void
): () => void {
  const usersRef = collection(db, USERS_COLLECTION);
  return onSnapshot(
    usersRef,
    (snapshot) => {
      const users: AppUser[] = [];
      snapshot.forEach((doc) => {
        users.push(doc.data() as AppUser);
      });
      // Sort: Pending users first, then Primary Admin, Captain, Admin, Strategist, Viewer, Pit, Scouter
      const roleRank: Record<UserRole, number> = {
        captain: 1,
        admin: 2,
        strategist: 3,
        viewer: 4,
        pit: 5,
        scouter: 6,
        pending: 7
      };

      users.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        if (a.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) return -1;
        if (b.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) return 1;
        const rankDiff = (roleRank[a.role] || 99) - (roleRank[b.role] || 99);
        if (rankDiff !== 0) return rankDiff;
        return (b.lastLoginAt || 0) - (a.lastLoginAt || 0);
      });
      onUpdate(users);
    },
    (err) => {
      console.warn('Notice fetching team users:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Admin Action: Approve a user and set their station mission/role
 */
export async function approveUserRole(
  uid: string,
  role: UserRole,
  _approverEmail?: string
): Promise<void> {
  const userRef = doc(db, USERS_COLLECTION, uid);
  await updateDoc(userRef, {
    role,
    status: 'approved',
    approvedAt: Date.now(),
    approvedBy: 'Leadership'
  });
}

/**
 * Admin Action: Update user role (e.g. promote scouter to strategist)
 */
export async function updateUserRole(
  uid: string,
  role: UserRole,
  _approverEmail?: string
): Promise<void> {
  const userRef = doc(db, USERS_COLLECTION, uid);
  await updateDoc(userRef, {
    role,
    approvedBy: 'Leadership'
  });
}

/**
 * Admin Action: Reject/Suspend user access
 */
export async function rejectUser(
  uid: string,
  _approverEmail?: string
): Promise<void> {
  const userRef = doc(db, USERS_COLLECTION, uid);
  await updateDoc(userRef, {
    status: 'rejected',
    role: 'pending',
    approvedBy: 'Leadership'
  });
}

/**
 * Admin Action: Delete user record
 */
export async function removeUserRecord(uid: string): Promise<void> {
  const userRef = doc(db, USERS_COLLECTION, uid);
  await deleteDoc(userRef);
}

/**
 * User Action: Request a specific role while pending or active
 */
export async function requestRoleUpdate(
  uid: string,
  requestedRole: UserRole
): Promise<void> {
  const userRef = doc(db, USERS_COLLECTION, uid);
  await updateDoc(userRef, {
    requestedRole
  });
}

/**
 * Admin Action: Grant or revoke Alliance Pick List viewing privileges
 */
export async function toggleUserPickListAccess(
  uid: string,
  canViewPickList: boolean
): Promise<void> {
  const userRef = doc(db, USERS_COLLECTION, uid);
  await updateDoc(userRef, {
    canViewPickList
  });
}
