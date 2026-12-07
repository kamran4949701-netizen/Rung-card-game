import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  increment,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { BANK_ACCOUNT_NUMBER, type CoinPackage, type GameMode } from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const ADMIN_EMAIL = 'kamran4949701@gmail.com';

export interface UserWalletDoc {
  uid: string;
  displayName: string;
  country: string;
  coins: number;
  wins: number;
  gamesPlayed: number;
  role: 'player';
}

export interface PublicPlayerDoc {
  uid: string;
  displayName: string;
  country: string;
  wins: number;
  gamesPlayed: number;
  isPublic: boolean;
}

export interface CoinRequestDoc {
  requestId: string;
  userId: string;
  playerName: string;
  packageName: string;
  coinsAmount: number;
  pricePkr: number;
  accountNumber: string;
  transactionRef: string;
  senderNote: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: string;
  createdAt?: { seconds: number; nanoseconds: number };
  updatedAt?: { seconds: number; nanoseconds: number };
}

export interface MatchLedgerDoc {
  ledgerId: string;
  userId: string;
  tableId: string;
  tableName: string;
  type: 'bet_entry' | 'match_win';
  coinsDelta: number;
  mode: GameMode;
  createdAt?: { seconds: number; nanoseconds: number };
}

function sanitizeDisplayName(raw: string | null | undefined, fallbackEmail?: string | null): string {
  const cleaned = (raw || '').trim();
  if (cleaned.length >= 2) return cleaned.slice(0, 40);
  const emailPrefix = (fallbackEmail || '').split('@')[0]?.trim() || 'Player';
  const base = emailPrefix.length >= 2 ? emailPrefix : 'Player';
  return base.slice(0, 40);
}

function sanitizeCountry(raw: string | null | undefined): string {
  const cleaned = (raw || '').trim();
  if (cleaned.length >= 2) return cleaned.slice(0, 48);
  return 'Worldwide';
}

export async function ensureUserWallet(
  user: User,
  preferredName?: string,
  preferredCountry?: string
): Promise<UserWalletDoc> {
  const userRef = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  if (snap.exists()) {
    return snap.data() as UserWalletDoc;
  }

  const displayName = sanitizeDisplayName(preferredName || user.displayName, user.email);
  const country = sanitizeCountry(preferredCountry);
  const email = (user.email || `${user.uid}@player.local`).slice(0, 160);

  const batch = writeBatch(db);
  batch.set(userRef, {
    uid: user.uid,
    displayName,
    country,
    coins: 250,
    wins: 0,
    gamesPlayed: 0,
    role: 'player',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', user.uid, 'private', 'account'), {
    uid: user.uid,
    email,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'players', user.uid), {
    uid: user.uid,
    displayName,
    country,
    wins: 0,
    gamesPlayed: 0,
    isPublic: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }

  return {
    uid: user.uid,
    displayName,
    country,
    coins: 250,
    wins: 0,
    gamesPlayed: 0,
    role: 'player',
  };
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  displayName: string;
  country: string;
}) {
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
  const cleanName = sanitizeDisplayName(params.displayName, params.email);
  await updateProfile(cred.user, { displayName: cleanName });
  await ensureUserWallet(cred.user, cleanName, params.country);
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Verification email send is best-effort; user can resend from banner
  }
  return cred.user;
}

export async function signInWithEmail(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await ensureUserWallet(cred.user);
  return cred.user;
}

export async function signOutAccount() {
  return signOut(auth);
}

export async function updatePlayerProfile(uid: string, displayName: string, country: string) {
  const cleanName = sanitizeDisplayName(displayName);
  const cleanCountry = sanitizeCountry(country);
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    displayName: cleanName,
    country: cleanCountry,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'players', uid), {
    displayName: cleanName,
    country: cleanCountry,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function commitMatchStake(params: {
  uid: string;
  tableId: string;
  tableName: string;
  mode: GameMode;
  stake: number;
  matchId: string;
}) {
  if (params.stake <= 0) return;
  const ledgerId = `stake_${params.matchId}_${params.uid}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', params.uid), {
    coins: increment(-params.stake),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'matchLedger', ledgerId), {
    ledgerId,
    userId: params.uid,
    tableId: params.tableId.slice(0, 64),
    tableName: params.tableName.slice(0, 60),
    type: 'bet_entry',
    coinsDelta: -params.stake,
    mode: params.mode,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function settleMatchOutcome(params: {
  uid: string;
  tableId: string;
  tableName: string;
  mode: GameMode;
  matchId: string;
  won: boolean;
  payout: number;
}) {
  const batch = writeBatch(db);
  const userUpdate: Record<string, unknown> = {
    gamesPlayed: increment(1),
    updatedAt: serverTimestamp(),
  };
  const playerUpdate: Record<string, unknown> = {
    gamesPlayed: increment(1),
    updatedAt: serverTimestamp(),
  };

  if (params.won) {
    userUpdate.wins = increment(1);
    playerUpdate.wins = increment(1);
  }
  if (params.payout > 0) {
    userUpdate.coins = increment(params.payout);
    const ledgerId = `win_${params.matchId}_${params.uid}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
    batch.set(doc(db, 'matchLedger', ledgerId), {
      ledgerId,
      userId: params.uid,
      tableId: params.tableId.slice(0, 64),
      tableName: params.tableName.slice(0, 60),
      type: 'match_win',
      coinsDelta: params.payout,
      mode: params.mode,
      createdAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', params.uid), userUpdate);
  batch.update(doc(db, 'players', params.uid), playerUpdate);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function submitCoinRequest(params: {
  uid: string;
  playerName: string;
  pkg: CoinPackage;
  transactionRef: string;
  senderNote: string;
}) {
  const requestId = `cr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'coinRequests', requestId), {
    requestId,
    userId: params.uid,
    playerName: sanitizeDisplayName(params.playerName),
    packageName: params.pkg.name.slice(0, 40),
    coinsAmount: params.pkg.coins,
    pricePkr: params.pkg.pricePkr,
    accountNumber: BANK_ACCOUNT_NUMBER,
    transactionRef: params.transactionRef.trim().slice(0, 64),
    senderNote: params.senderNote.trim().slice(0, 120),
    status: 'pending',
    reviewedBy: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `coinRequests/${requestId}`);
  }
  return requestId;
}

export async function reviewCoinRequest(params: {
  request: CoinRequestDoc;
  decision: 'approved' | 'rejected';
  adminUid: string;
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'coinRequests', params.request.requestId), {
    status: params.decision,
    reviewedBy: params.adminUid,
    updatedAt: serverTimestamp(),
  });
  if (params.decision === 'approved') {
    batch.update(doc(db, 'users', params.request.userId), {
      coins: increment(params.request.coinsAmount),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `coinRequests/${params.request.requestId}`);
  }
}
