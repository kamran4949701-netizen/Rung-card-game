import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { Coins, LogOut, ShieldAlert, UserCircle2 } from 'lucide-react';
import { AdminDeskView } from './components/AdminDeskView';
import { AuthModal } from './components/AuthModal';
import { CoinShopView } from './components/CoinShopView';
import { GameTableView } from './components/GameTableView';
import { LobbyView } from './components/LobbyView';
import { RulesView } from './components/RulesView';
import {
  ADMIN_EMAIL,
  auth,
  commitMatchStake,
  db,
  ensureUserWallet,
  handleFirestoreError,
  OperationType,
  settleMatchOutcome,
  signOutAccount,
  updatePlayerProfile,
  type CoinRequestDoc,
  type MatchLedgerDoc,
  type PublicPlayerDoc,
  type UserWalletDoc,
} from './lib/firebase';
import {
  playCardFlick,
  playTrickWinChime,
  playVictoryFanfare,
  setSoundEnabled,
} from './lib/soundFx';
import {
  REGIONS,
  type ClientTableState,
  type GameMode,
  type LobbyTableSummary,
  type Suit,
} from './types/game';

type ActiveView = 'lobby' | 'table' | 'coins' | 'rules' | 'admin';

export default function App() {
  const [view, setView] = useState<ActiveView>('lobby');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [wallet, setWallet] = useState<UserWalletDoc | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCountry, setEditCountry] = useState('Pakistan');

  const [tables, setTables] = useState<LobbyTableSummary[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState(0);
  const [activeTable, setActiveTable] = useState<ClientTableState | null>(null);
  const [leaderboard, setLeaderboard] = useState<PublicPlayerDoc[]>([]);
  const [myRequests, setMyRequests] = useState<CoinRequestDoc[]>([]);
  const [adminRequests, setAdminRequests] = useState<CoinRequestDoc[]>([]);
  const [ledger, setLedger] = useState<MatchLedgerDoc[]>([]);

  const [soundOn, setSoundOn] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [verificationBusy, setVerificationBusy] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const userRef = useRef<User | null>(null);
  const walletRef = useRef<UserWalletDoc | null>(null);
  const prevTrickNumRef = useRef<number>(0);

  userRef.current = user;
  walletRef.current = wallet;

  const isAdmin = Boolean(
    user && user.email === ADMIN_EMAIL && user.emailVerified
  );

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        try {
          const w = await ensureUserWallet(fbUser);
          setWallet(w);
          setEditName(w.displayName);
          setEditCountry(w.country);
        } catch (err) {
          console.error('Wallet initialization error:', err);
        }
      } else {
        setWallet(null);
        setMyRequests([]);
        setAdminRequests([]);
        setLedger([]);
        setLeaderboard([]);
      }
    });
    return unsub;
  }, []);

  // Firestore wallet listener
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `users/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserWalletDoc;
          setWallet(data);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, path)
    );
    return unsub;
  }, [authReady, uid]);

  // Firestore leaderboard listener
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(
      collection(db, 'players'),
      where('isPublic', '==', true),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PublicPlayerDoc);
        list.sort((a, b) => b.wins - a.wins);
        setLeaderboard(list.slice(0, 12));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'players')
    );
    return unsub;
  }, [authReady, uid]);

  // Firestore user coin requests & ledger listeners
  useEffect(() => {
    if (!authReady || !uid) return;
    const reqQuery = query(
      collection(db, 'coinRequests'),
      where('userId', '==', uid),
      limit(20)
    );
    const unsubReq = onSnapshot(
      reqQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CoinRequestDoc);
        list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setMyRequests(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'coinRequests')
    );

    const ledgerQuery = query(
      collection(db, 'matchLedger'),
      where('userId', '==', uid),
      limit(20)
    );
    const unsubLedger = onSnapshot(
      ledgerQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MatchLedgerDoc);
        list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setLedger(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'matchLedger')
    );

    return () => {
      unsubReq();
      unsubLedger();
    };
  }, [authReady, uid]);

  // Firestore Admin coin requests listener
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) return;
    const q = query(collection(db, 'coinRequests'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CoinRequestDoc);
        list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setAdminRequests(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'coinRequests')
    );
    return unsub;
  }, [authReady, uid, isAdmin]);

  // WebSocket real-time connection
  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    async function sendAuthPacket(ws: WebSocket) {
      const curUser = userRef.current;
      if (!curUser) {
        ws.send(JSON.stringify({ type: 'auth', idToken: '' }));
        return;
      }
      try {
        const idToken = await curUser.getIdToken();
        ws.send(
          JSON.stringify({
            type: 'auth',
            idToken,
            displayName: walletRef.current?.displayName || curUser.displayName || 'Player',
            country: walletRef.current?.country || 'Worldwide',
          })
        );
      } catch {
        // Ignore token refresh errors while disconnected
      }
    }

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        void sendAuthPacket(ws);
      };

      ws.onmessage = async (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        if (data.type === 'lobby_state') {
          setTables((data.tables as LobbyTableSummary[]) || []);
          setOnlinePlayers(Number(data.onlinePlayers || 0));
          return;
        }

        if (data.type === 'table_state') {
          const tbl = data.table as ClientTableState;
          if (tbl.phase === 'playing' && tbl.currentTrick.length > 0) {
            playCardFlick();
          }
          if (tbl.trickNumber > prevTrickNumRef.current) {
            playTrickWinChime();
          }
          prevTrickNumRef.current = tbl.trickNumber;
          setActiveTable(tbl);
          setView('table');
          return;
        }

        if (data.type === 'stake_required') {
          const curUser = userRef.current;
          if (!curUser) return;
          try {
            await commitMatchStake({
              uid: curUser.uid,
              tableId: String(data.tableId),
              tableName: String(data.tableName),
              mode: (data.mode as GameMode) || 'single_sir',
              stake: Number(data.stake || 0),
              matchId: String(data.matchId),
            });
            ws.send(JSON.stringify({ type: 'stake_committed', tableId: data.tableId }));
          } catch (err) {
            ws.send(JSON.stringify({ type: 'stake_failed', tableId: data.tableId }));
            showToast(err instanceof Error ? err.message : 'Insufficient coins for table stake.');
          }
          return;
        }

        if (data.type === 'match_settlement') {
          const curUser = userRef.current;
          if (!curUser) return;
          const won = Boolean(data.won);
          if (won) playVictoryFanfare();
          try {
            await settleMatchOutcome({
              uid: curUser.uid,
              tableId: String(data.tableId),
              tableName: String(data.tableName),
              mode: (data.mode as GameMode) || 'single_sir',
              matchId: String(data.matchId),
              won,
              payout: Number(data.payout || 0),
            });
          } catch (err) {
            console.error('Match settlement error:', err);
          }
          return;
        }

        if (data.type === 'error' && typeof data.message === 'string') {
          showToast(data.message);
        }
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = setTimeout(connect, 1800);
        }
      };
    }

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Re-authenticate WebSocket whenever user or wallet displayName/country updates
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!user) {
      ws.send(JSON.stringify({ type: 'auth', idToken: '' }));
      return;
    }
    void user.getIdToken().then((idToken) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'auth',
            idToken,
            displayName: wallet?.displayName || user.displayName || 'Player',
            country: wallet?.country || 'Worldwide',
          })
        );
      }
    });
  }, [user, wallet?.displayName, wallet?.country, user?.emailVerified]);

  function sendWs(payload: unknown) {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      showToast('Reconnecting to live table server...');
      return;
    }
    ws.send(JSON.stringify(payload));
  }

  async function handleResendVerification() {
    if (!user) return;
    setVerificationBusy(true);
    try {
      await sendEmailVerification(user);
      showToast('Verification email sent. Check your inbox and click Refresh Status.');
    } catch {
      showToast('Please wait a moment before requesting another verification email.');
    } finally {
      setVerificationBusy(false);
    }
  }

  async function handleRefreshVerification() {
    if (!user) return;
    setVerificationBusy(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      setUser({ ...user } as User);
      if (auth.currentUser?.emailVerified) {
        showToast('Email verified. Coin bet tables and purchases are now unlocked.');
      } else {
        showToast('Email still pending verification.');
      }
    } finally {
      setVerificationBusy(false);
    }
  }

  async function handleSaveProfile() {
    if (!user) return;
    await updatePlayerProfile(user.uid, editName, editCountry);
    setEditingProfile(false);
    setAccountMenuOpen(false);
    showToast('Profile updated.');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0D1311] text-[#F4F1EA]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-[#22302A] bg-[#0D1311]/95 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('lobby')}
            className="text-xl font-display font-bold tracking-tight text-[#FAF8F2] whitespace-nowrap shrink-0 text-left"
          >
            Rung Royal
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A9B9B1]">
            <button
              type="button"
              onClick={() => setView('lobby')}
              className={`hover:text-[#FAF8F2] transition-colors whitespace-nowrap shrink-0 ${
                view === 'lobby' ? 'text-[#FAF8F2] underline underline-offset-8 decoration-[#D4A338]' : ''
              }`}
            >
              Lobby
            </button>
            {activeTable && (
              <button
                type="button"
                onClick={() => setView('table')}
                className={`hover:text-[#FAF8F2] transition-colors whitespace-nowrap shrink-0 ${
                  view === 'table' ? 'text-[#FAF8F2] underline underline-offset-8 decoration-[#D4A338]' : ''
                }`}
              >
                Active Table
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('coins')}
              className={`hover:text-[#FAF8F2] transition-colors whitespace-nowrap shrink-0 ${
                view === 'coins' ? 'text-[#FAF8F2] underline underline-offset-8 decoration-[#D4A338]' : ''
              }`}
            >
              Buy Coins
            </button>
            <button
              type="button"
              onClick={() => setView('rules')}
              className={`hover:text-[#FAF8F2] transition-colors whitespace-nowrap shrink-0 ${
                view === 'rules' ? 'text-[#FAF8F2] underline underline-offset-8 decoration-[#D4A338]' : ''
              }`}
            >
              Rules
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setView('admin')}
                className={`hover:text-[#FAF8F2] transition-colors whitespace-nowrap shrink-0 ${
                  view === 'admin' ? 'text-[#E5B756] underline underline-offset-8 decoration-[#D4A338]' : ''
                }`}
              >
                Admin Desk
              </button>
            )}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="relative shrink-0">
            {user && wallet ? (
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                className="px-4 py-2 rounded-lg bg-[#16231E] border border-[#2B3E36] hover:border-[#D4A338] text-xs font-semibold text-[#FAF8F2] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Coins className="w-3.5 h-3.5 text-[#D4A338]" />
                <span className="font-mono-num">{wallet.coins.toLocaleString()}</span>
                <span className="text-[#8FA098]" aria-hidden="true">
                  ·
                </span>
                <span className="max-w-[96px] truncate">{wallet.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-semibold hover:bg-[#E0B148] transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}

            {accountMenuOpen && user && wallet && (
              <div className="absolute right-0 mt-2 w-64 bg-[#141D1A] border border-[#2A3B34] rounded-xl p-4 shadow-2xl space-y-3 z-50">
                <div className="pb-2 border-b border-[#22302A]">
                  <div className="text-sm font-semibold text-[#FAF8F2] truncate">
                    {wallet.displayName}
                  </div>
                  <div className="text-xs text-[#8FA098]">
                    {wallet.country} · {wallet.wins} Wins / {wallet.gamesPlayed} Games
                  </div>
                </div>

                {editingProfile ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      maxLength={40}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0D1311] border border-[#283831] text-xs text-[#FAF8F2]"
                    />
                    <select
                      value={editCountry}
                      onChange={(e) => setEditCountry(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0D1311] border border-[#283831] text-xs text-[#FAF8F2]"
                    >
                      {REGIONS.map((reg) => (
                        <option key={reg} value={reg}>
                          {reg}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleSaveProfile}
                        className="flex-1 py-1.5 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-semibold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProfile(false)}
                        className="flex-1 py-1.5 rounded-lg bg-[#1D2A25] text-xs text-[#FAF8F2]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setView('coins');
                        setAccountMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-[#E7ECE9] hover:bg-[#1D2A25] flex items-center gap-2"
                    >
                      <Coins className="w-3.5 h-3.5 text-[#D4A338]" />
                      <span>Buy Coins</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProfile(true)}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-[#E7ECE9] hover:bg-[#1D2A25] flex items-center gap-2"
                    >
                      <UserCircle2 className="w-3.5 h-3.5 text-[#9FB0A8]" />
                      <span>Edit Name & Region</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void signOutAccount();
                        setAccountMenuOpen(false);
                        setActiveTable(null);
                        setView('lobby');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-[#F28B82] hover:bg-[#2A1919] flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip (visible < md) */}
      <div className="md:hidden border-b border-[#22302A] bg-[#101815] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-[#A9B9B1]">
        <button type="button" onClick={() => setView('lobby')} className="whitespace-nowrap">
          Lobby
        </button>
        {activeTable && (
          <button type="button" onClick={() => setView('table')} className="whitespace-nowrap">
            Active Table
          </button>
        )}
        <button type="button" onClick={() => setView('coins')} className="whitespace-nowrap">
          Buy Coins
        </button>
        <button type="button" onClick={() => setView('rules')} className="whitespace-nowrap">
          Rules
        </button>
        {isAdmin && (
          <button type="button" onClick={() => setView('admin')} className="whitespace-nowrap text-[#E5B756]">
            Admin Desk
          </button>
        )}
      </div>

      {/* Email Verification Guidance Banner for Email/Password signups */}
      {user && !user.emailVerified && (
        <div className="bg-[#231E12] border-b border-[#594823] px-4 sm:px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#F5DFA4]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Verify your email address to unlock Coin Bet Tables and Buy Coins. Free Practice Tables are ready right now.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={verificationBusy}
                onClick={handleResendVerification}
                className="px-3 py-1 rounded bg-[#3A301A] hover:bg-[#4B3E22] font-semibold whitespace-nowrap"
              >
                Resend Email
              </button>
              <button
                type="button"
                disabled={verificationBusy}
                onClick={handleRefreshVerification}
                className="px-3 py-1 rounded bg-[#D4A338] text-[#0D1311] font-semibold whitespace-nowrap"
              >
                Refresh Status
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#16241F] border border-[#D4A338] text-[#FAF8F2] px-4 py-3 rounded-xl shadow-2xl text-xs leading-relaxed">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {view === 'lobby' && (
          <LobbyView
            tables={tables}
            onlinePlayers={onlinePlayers}
            wallet={wallet}
            leaderboard={leaderboard}
            onJoinTable={(tableId) => sendWs({ type: 'join_table', tableId })}
            onJoinByCode={(roomCode) => sendWs({ type: 'join_by_code', roomCode })}
            onCreateTable={(params) => sendWs({ type: 'create_table', ...params })}
            onGoBuyCoins={() => setView('coins')}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {view === 'table' && activeTable && user && (
          <GameTableView
            table={activeTable}
            currentUid={user.uid}
            soundOn={soundOn}
            onToggleSound={() => {
              const next = !soundOn;
              setSoundOn(next);
              setSoundEnabled(next);
            }}
            onLeaveTable={() => {
              sendWs({ type: 'leave_table' });
              setActiveTable(null);
              setView('lobby');
            }}
            onStartWithBots={() => sendWs({ type: 'start_with_bots' })}
            onPlayAgain={() => sendWs({ type: 'play_again' })}
            onSelectTrump={(suit: Suit) => sendWs({ type: 'select_trump', suit })}
            onPlayCard={(cardId: string) => sendWs({ type: 'play_card', cardId })}
            onSendChat={(text: string) => sendWs({ type: 'table_chat', text })}
          />
        )}

        {view === 'coins' && (
          <CoinShopView
            wallet={wallet}
            emailVerified={Boolean(user?.emailVerified)}
            requests={myRequests}
            ledger={ledger}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {view === 'rules' && <RulesView />}

        {view === 'admin' && isAdmin && user && (
          <AdminDeskView adminUid={user.uid} requests={adminRequests} />
        )}
      </main>

      <footer className="border-t border-[#1D2823] py-6 px-4 sm:px-6 text-xs text-[#7E9087]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>Rung Royal — Online Court Piece Card Club</span>
          <span className="font-mono-num">Coin Deposit IBAN: PK12JCMA1708923014949701</span>
        </div>
      </footer>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
