import { useState, type FormEvent } from 'react';
import { Globe2, Lock, Plus, Trophy, Users, X } from 'lucide-react';
import type { PublicPlayerDoc, UserWalletDoc } from '../lib/firebase';
import {
  REGIONS,
  TABLE_STAKES,
  type GameMode,
  type LobbyTableSummary,
} from '../types/game';

interface LobbyViewProps {
  tables: LobbyTableSummary[];
  onlinePlayers: number;
  wallet: UserWalletDoc | null;
  leaderboard: PublicPlayerDoc[];
  onJoinTable: (tableId: string) => void;
  onJoinByCode: (roomCode: string) => void;
  onCreateTable: (params: {
    name: string;
    mode: GameMode;
    stake: number;
    region: string;
    isPrivate: boolean;
  }) => void;
  onGoBuyCoins: () => void;
  onRequireAuth: () => void;
}

export function LobbyView({
  tables,
  onlinePlayers,
  wallet,
  leaderboard,
  onJoinTable,
  onJoinByCode,
  onCreateTable,
  onGoBuyCoins,
  onRequireAuth,
}: LobbyViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'free' | 'single_sir' | 'double_sir'>('all');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newMode, setNewMode] = useState<GameMode>('single_sir');
  const [newStake, setNewStake] = useState<number>(100);
  const [newRegion, setNewRegion] = useState<string>(wallet?.country || 'Worldwide');
  const [newPrivate, setNewPrivate] = useState(false);

  const filteredTables = tables.filter((t) => {
    if (filterMode === 'free') return t.stake === 0;
    if (filterMode === 'single_sir') return t.mode === 'single_sir';
    if (filterMode === 'double_sir') return t.mode === 'double_sir';
    return true;
  });

  function handleJoinCodeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!wallet) {
      onRequireAuth();
      return;
    }
    const clean = roomCodeInput.trim().toUpperCase();
    if (clean.length < 4) return;
    onJoinByCode(clean);
    setRoomCodeInput('');
  }

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!wallet) {
      onRequireAuth();
      return;
    }
    if (newStake > wallet.coins) {
      onGoBuyCoins();
      setCreateOpen(false);
      return;
    }
    onCreateTable({
      name: newName.trim() || `${wallet.displayName}'s Table`,
      mode: newMode,
      stake: newStake,
      region: newRegion,
      isPrivate: newPrivate,
    });
    setCreateOpen(false);
    setNewName('');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-12">
      {/* Hero Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#121D19] border border-[#24352E] rounded-2xl p-6 sm:p-8">
        <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-[#A7B8B0]">
              <span>Worldwide Court Piece</span>
              <span aria-hidden="true">·</span>
              <span>Single Sir & Double Sir</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[#E5B756]">{onlinePlayers} Online</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-display font-semibold text-[#FAF8F2] leading-[1.12] text-balance max-w-2xl">
              Play Rung Online at Live Four-Player Tables
            </h1>
            <p className="text-sm sm:text-base text-[#A9B9B1] max-w-xl leading-relaxed">
              Partner up across continents, declare trump on the opening five cards, and compete at free practice tables or coin stake rooms.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => (wallet ? setCreateOpen(true) : onRequireAuth())}
              className="px-5 py-3 rounded-lg bg-[#D4A338] text-[#0D1311] text-sm font-semibold hover:bg-[#E0B148] transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Create Table</span>
            </button>

            <form onSubmit={handleJoinCodeSubmit} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={8}
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="Room code"
                className="w-32 sm:w-36 px-3.5 py-3 rounded-lg bg-[#0D1311] border border-[#2A3B34] text-sm font-mono-num text-[#FAF8F2] placeholder:text-[#5F7269] focus:outline-none focus:border-[#D4A338]"
              />
              <button
                type="submit"
                className="px-4 py-3 rounded-lg bg-[#1B2A24] border border-[#2E4239] text-sm font-medium text-[#FAF8F2] hover:border-[#D4A338] transition-colors whitespace-nowrap"
              >
                Join Code
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-4 flex items-center justify-center">
          <div className="w-full max-w-[260px] aspect-square rounded-2xl overflow-hidden border border-[#2C4137] bg-[#0B1410]">
            <img
              src="/src/assets/images/rung_club_emblem_1796665155231.jpg"
              alt="Rung Royal Card Club Emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Live Tables & Worldwide Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-2xl font-display font-semibold text-[#FAF8F2]">
              Live Tables Worldwide
            </h2>

            <div className="flex items-center gap-1 p-1 bg-[#121C18] border border-[#24332D] rounded-lg overflow-x-auto">
              {(
                [
                  ['all', 'All Tables'],
                  ['free', 'Free Practice'],
                  ['single_sir', 'Single Sir'],
                  ['double_sir', 'Double Sir'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterMode(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterMode === key
                      ? 'bg-[#21332B] text-[#FAF8F2]'
                      : 'text-[#8FA098] hover:text-[#FAF8F2]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredTables.length === 0 ? (
            <div className="bg-[#141D1A] border border-[#24332D] rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-[#9FB0A8]">No open tables match this filter right now.</p>
              <button
                type="button"
                onClick={() => (wallet ? setCreateOpen(true) : onRequireAuth())}
                className="px-4 py-2 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-semibold hover:bg-[#E0B148] transition-colors whitespace-nowrap"
              >
                Open New Table
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTables.map((tbl) => {
                const insufficientCoins = Boolean(wallet && tbl.stake > wallet.coins);
                const full = tbl.seatedCount >= 4 && tbl.phase !== 'waiting';
                return (
                  <div
                    key={tbl.id}
                    className="bg-[#141D1A] border border-[#26362F] rounded-xl p-5 flex flex-col justify-between gap-5 hover:border-[#3A5247] transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-display font-semibold text-[#FAF8F2] leading-snug">
                          {tbl.name}
                        </h3>
                        {tbl.isPrivate && <Lock className="w-4 h-4 text-[#9FB0A8] shrink-0 mt-1" />}
                      </div>

                      <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#9FB0A8]">
                        <span>{tbl.mode === 'double_sir' ? 'Double Sir' : 'Single Sir'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-[#E5B756] font-semibold">
                          {tbl.stake > 0 ? `${tbl.stake.toLocaleString()} Coins` : 'Free'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{tbl.region}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#212F29]">
                      <div className="flex items-center gap-3 text-xs text-[#B5C4BC]">
                        <span className="inline-flex items-center gap-1.5 font-mono-num">
                          <Users className="w-3.5 h-3.5 text-[#8FA098]" />
                          {tbl.seatedCount}/4
                        </span>
                        <span>{tbl.phase === 'waiting' ? 'Open' : 'In Progress'}</span>
                      </div>

                      {insufficientCoins ? (
                        <button
                          type="button"
                          onClick={onGoBuyCoins}
                          className="px-4 py-2 rounded-lg bg-[#2A2213] border border-[#705521] text-xs font-semibold text-[#F4D078] hover:bg-[#382D18] transition-colors whitespace-nowrap"
                        >
                          Buy Coins
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={full}
                          onClick={() => (wallet ? onJoinTable(tbl.id) : onRequireAuth())}
                          className="px-4 py-2 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-semibold hover:bg-[#E0B148] transition-colors disabled:opacity-45 whitespace-nowrap"
                        >
                          {full ? 'Table Full' : 'Take Seat'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Worldwide Standings */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-display font-semibold text-[#FAF8F2]">
              Global Leaderboard
            </h2>
            <Globe2 className="w-4 h-4 text-[#8FA098]" />
          </div>

          {!wallet ? (
            <div className="bg-[#141D1A] border border-[#24332D] rounded-xl p-6 space-y-3">
              <p className="text-sm text-[#9FB0A8]">
                Sign in or create an account to view worldwide player standings and save your match wins.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-4 py-2 rounded-lg bg-[#1F2F28] border border-[#344B41] text-xs font-semibold text-[#FAF8F2] hover:border-[#D4A338] transition-colors whitespace-nowrap"
              >
                Sign In / Sign Up
              </button>
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="bg-[#141D1A] border border-[#24332D] rounded-xl p-6 text-sm text-[#8FA098]">
              Complete a match to appear on the worldwide standings.
            </div>
          ) : (
            <div className="bg-[#141D1A] border border-[#24332D] rounded-xl divide-y divide-[#22302A]">
              {leaderboard.map((player, index) => (
                <div key={player.uid} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-xs font-mono-num text-[#8FA098] font-semibold">
                      {index + 1}.
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#FAF8F2] truncate">
                        {player.displayName}
                      </div>
                      <div className="text-xs text-[#8FA098] truncate">{player.country}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono-num text-[#E5B756] font-semibold shrink-0">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>{player.wins} W</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Create Table Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-table-title"
        >
          <div className="w-full max-w-md bg-[#141D1A] border border-[#2A3B34] rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="create-table-title" className="text-xl font-display font-semibold text-[#FAF8F2]">
                Create Rung Table
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-[#9FB0A8] hover:text-[#FAF8F2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5" htmlFor="tbl-name">
                  Table Name
                </label>
                <input
                  id="tbl-name"
                  type="text"
                  maxLength={50}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Islamabad Midnight Rung"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] placeholder:text-[#5C6E66] focus:outline-none focus:border-[#D4A338]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5">Game Mode</label>
                  <select
                    value={newMode}
                    onChange={(e) => setNewMode(e.target.value as GameMode)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] focus:outline-none focus:border-[#D4A338]"
                  >
                    <option value="single_sir">Single Sir (7 Tricks)</option>
                    <option value="double_sir">Double Sir (Consecutive)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5">Entry Stake</label>
                  <select
                    value={newStake}
                    onChange={(e) => setNewStake(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm font-mono-num text-[#FAF8F2] focus:outline-none focus:border-[#D4A338]"
                  >
                    {TABLE_STAKES.map((stake) => (
                      <option key={stake} value={stake}>
                        {stake === 0 ? 'Free (0 Coins)' : `${stake.toLocaleString()} Coins`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5">Region</label>
                <select
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] focus:outline-none focus:border-[#D4A338]"
                >
                  {REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#C8D4CE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPrivate}
                  onChange={(e) => setNewPrivate(e.target.checked)}
                  className="rounded border-[#344A40] bg-[#0D1311] text-[#D4A338]"
                />
                <span>Private room (join only via room code)</span>
              </label>

              {wallet && newStake > wallet.coins && (
                <div className="p-3 rounded-lg bg-[#2A2213] border border-[#705521] text-xs text-[#F4D078]">
                  Your balance ({wallet.coins.toLocaleString()} coins) is below this table stake. Submitting will open Buy Coins.
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-[#D4A338] text-[#0D1311] text-sm font-semibold hover:bg-[#E0B148] transition-colors whitespace-nowrap"
              >
                {wallet && newStake > wallet.coins ? 'Go to Buy Coins' : 'Open Table'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
