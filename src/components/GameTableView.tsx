import { useState, type FormEvent } from 'react';
import { Bot, Check, Copy, LogOut, MessageSquare, Play, Send, Volume2, VolumeX } from 'lucide-react';
import { PlayingCard, SUIT_LABEL, SUIT_SYMBOL, isRedSuit } from './PlayingCard';
import type { Card, ClientTableState, SeatInfo, Suit } from '../types/game';

interface GameTableViewProps {
  table: ClientTableState;
  currentUid: string;
  soundOn: boolean;
  onToggleSound: () => void;
  onLeaveTable: () => void;
  onStartWithBots: () => void;
  onPlayAgain: () => void;
  onSelectTrump: (suit: Suit) => void;
  onPlayCard: (cardId: string) => void;
  onSendChat: (text: string) => void;
}

const ALL_SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];

function getLegalCardIds(hand: Card[], leadSuit: Suit | null): Set<string> {
  if (!leadSuit) return new Set(hand.map((c) => c.id));
  const matching = hand.filter((c) => c.suit === leadSuit);
  return new Set((matching.length > 0 ? matching : hand).map((c) => c.id));
}

function SeatBadge({
  seat,
  isTurn,
  isTrumpCaller,
  handCount,
  isSelf,
}: {
  seat: SeatInfo;
  isTurn: boolean;
  isTrumpCaller: boolean;
  handCount: number;
  isSelf?: boolean;
}) {
  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border transition-colors min-w-[150px] max-w-[210px] ${
        isTurn
          ? 'bg-[#1D3B2B] border-[#D4A338] shadow-[0_0_0_1px_rgba(212,163,56,0.35)]'
          : 'bg-[#101B17]/90 border-[#283B32]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#FAF8F2] truncate">
          {seat.displayName || 'Open Seat'}
          {isSelf ? ' (You)' : ''}
        </span>
        {seat.isBot && <Bot className="w-3.5 h-3.5 text-[#9FB0A8] shrink-0" />}
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-[#9FB0A8] mt-0.5 truncate">
        <span>Team {seat.team}</span>
        <span aria-hidden="true">·</span>
        <span className="truncate">{seat.country || 'Waiting'}</span>
      </div>
      <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px]">
        <span className="font-mono-num text-[#C5D1CB]">{handCount} cards</span>
        {isTurn && (
          <span className="text-[#E5B756] font-semibold">
            {isTrumpCaller ? 'Calling Rung' : 'Active Turn'}
          </span>
        )}
      </div>
    </div>
  );
}

export function GameTableView({
  table,
  currentUid,
  soundOn,
  onToggleSound,
  onLeaveTable,
  onStartWithBots,
  onPlayAgain,
  onSelectTrump,
  onPlayCard,
  onSendChat,
}: GameTableViewProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const mySeat = table.mySeatIndex ?? 0;
  const southIdx = mySeat;
  const westIdx = (mySeat + 1) % 4;
  const northIdx = (mySeat + 2) % 4;
  const eastIdx = (mySeat + 3) % 4;

  const isMyTurn = table.phase === 'playing' && table.currentTurnSeat === mySeat;
  const isMyTrumpPick = table.phase === 'trump_selection' && table.trumpCallerSeat === mySeat;
  const legalCardIds = isMyTurn ? getLegalCardIds(table.myHand, table.leadSuit) : new Set<string>();
  const isHost = table.hostUid === currentUid || table.seats[0].uid === currentUid;

  const trickCardBySeat = new Map<number, Card>();
  for (const tc of table.currentTrick) {
    trickCardBySeat.set(tc.seatIndex, tc.card);
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(table.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  }

  function handleChatSubmit(e: FormEvent) {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText.trim());
    setChatText('');
  }

  const myTeam = table.seats[mySeat]?.team ?? 'A';
  const partnerTeam = myTeam;
  const oppTeam = myTeam === 'A' ? 'B' : 'A';
  const myTricks = partnerTeam === 'A' ? table.teamATricks : table.teamBTricks;
  const oppTricks = oppTeam === 'A' ? table.teamATricks : table.teamBTricks;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-4">
      {/* Compact Table HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121C18] border border-[#26362F] rounded-xl px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-xl font-display font-semibold text-[#FAF8F2] truncate">
              {table.name}
            </h1>
            <span className="text-xs text-[#9FB0A8]">
              {table.mode === 'double_sir' ? 'Double Sir' : 'Single Sir'}
            </span>
            <span className="text-xs text-[#9FB0A8]" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-mono-num text-[#E5B756] font-semibold">
              {table.stake > 0 ? `${table.stake.toLocaleString()} Coin Stake` : 'Free Practice'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#9FB0A8] mt-0.5">
            <span>
              Your Team ({partnerTeam}):{' '}
              <strong className="font-mono-num text-[#FAF8F2]">{myTricks}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Opponents ({oppTeam}):{' '}
              <strong className="font-mono-num text-[#FAF8F2]">{oppTricks}</strong>
            </span>
            {table.mode === 'double_sir' && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Center Pile:{' '}
                  <strong className="font-mono-num text-[#E5B756]">{table.pileCount}</strong>
                </span>
              </>
            )}
            {table.trumpSuit && (
              <>
                <span aria-hidden="true">·</span>
                <span className="flex items-center gap-1">
                  <span>Rung:</span>
                  <strong
                    className={`font-semibold ${
                      isRedSuit(table.trumpSuit) ? 'text-[#F87171]' : 'text-[#FAF8F2]'
                    }`}
                  >
                    {SUIT_SYMBOL[table.trumpSuit]} {SUIT_LABEL[table.trumpSuit]}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyCode}
            className="px-3 py-1.5 rounded-lg bg-[#1A2722] border border-[#2C3F36] text-xs font-mono-num text-[#FAF8F2] hover:border-[#D4A338] transition-colors flex items-center gap-1.5 whitespace-nowrap"
            title="Copy Room Code"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-[#5CE09B]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>Code: {table.roomCode}</span>
          </button>

          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-[#1A2722] border border-[#2C3F36] text-xs font-medium text-[#FAF8F2] hover:border-[#D4A338] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat ({table.chatMessages.length})</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute table sounds' : 'Unmute table sounds'}
            className="p-2 rounded-lg bg-[#1A2722] border border-[#2C3F36] text-[#FAF8F2] hover:border-[#D4A338] transition-colors"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onLeaveTable}
            className="px-3 py-1.5 rounded-lg bg-[#2B1B1B] border border-[#5B2E2E] text-xs font-semibold text-[#FCD5D5] hover:bg-[#3A2222] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </div>

      {/* Main Baize Table Surface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          className={`${
            chatOpen ? 'lg:col-span-9' : 'lg:col-span-12'
          } relative rounded-2xl border-4 border-[#3D2618] bg-[#0B3B24] overflow-hidden shadow-2xl min-h-[540px] flex flex-col justify-between p-4 sm:p-6`}
          style={{
            backgroundImage:
              'radial-gradient(circle at center, rgba(16, 86, 53, 0.72) 0%, rgba(9, 44, 27, 0.94) 100%), url(/src/assets/images/rung_table_felt_1796665155486.jpg)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* Top Seat: Partner (North) */}
          <div className="flex flex-col items-center gap-2 z-10">
            <SeatBadge
              seat={table.seats[northIdx]}
              isTurn={
                (table.phase === 'playing' && table.currentTurnSeat === northIdx) ||
                (table.phase === 'trump_selection' && table.trumpCallerSeat === northIdx)
              }
              isTrumpCaller={table.phase === 'trump_selection' && table.trumpCallerSeat === northIdx}
              handCount={table.handCounts[northIdx] ?? 0}
            />
            {table.handCounts[northIdx] > 0 && (
              <div className="flex items-center -space-x-6">
                {Array.from({ length: Math.min(table.handCounts[northIdx], 7) }).map((_, idx) => (
                  <PlayingCard key={idx} faceDown size="sm" />
                ))}
              </div>
            )}
          </div>

          {/* Middle Row: West Seat + Center Battle Felt + East Seat */}
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-4 my-4 z-10">
            <div className="md:col-span-3 flex justify-center md:justify-start">
              <SeatBadge
                seat={table.seats[westIdx]}
                isTurn={
                  (table.phase === 'playing' && table.currentTurnSeat === westIdx) ||
                  (table.phase === 'trump_selection' && table.trumpCallerSeat === westIdx)
                }
                isTrumpCaller={table.phase === 'trump_selection' && table.trumpCallerSeat === westIdx}
                handCount={table.handCounts[westIdx] ?? 0}
              />
            </div>

            {/* Center Trick & Status Arena */}
            <div className="md:col-span-6 flex flex-col items-center justify-center min-h-[210px]">
              {table.phase === 'waiting' && (
                <div className="bg-[#0E1A15]/92 border border-[#2C4639] rounded-2xl p-6 text-center max-w-md space-y-4">
                  <div className="text-lg font-display font-semibold text-[#FAF8F2]">
                    Waiting for Players ({table.seats.filter((s) => s.uid).length}/4 Seated)
                  </div>
                  <p className="text-xs text-[#B5C6BD] leading-relaxed">
                    Share room code <strong className="font-mono-num text-[#E5B756]">{table.roomCode}</strong> with friends worldwide, or fill remaining seats with table bots to begin right away.
                  </p>
                  {isHost && (
                    <button
                      type="button"
                      onClick={onStartWithBots}
                      className="px-5 py-2.5 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-semibold hover:bg-[#E0B148] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Play className="w-4 h-4" />
                      <span>Fill Empty Seats with Bots & Start</span>
                    </button>
                  )}
                </div>
              )}

              {table.phase === 'collecting_stakes' && (
                <div className="bg-[#0E1A15]/92 border border-[#D4A338]/60 rounded-2xl p-6 text-center max-w-sm space-y-2">
                  <div className="text-base font-display font-semibold text-[#FAF8F2]">
                    Committing Table Stakes...
                  </div>
                  <p className="text-xs text-[#B5C6BD]">
                    Securing {table.stake.toLocaleString()} coins per seat before dealing the first 5 cards.
                  </p>
                </div>
              )}

              {table.phase === 'trump_selection' && (
                <div className="bg-[#0E1A15]/95 border border-[#D4A338] rounded-2xl p-5 text-center max-w-md space-y-4 shadow-xl">
                  {isMyTrumpPick ? (
                    <>
                      <div>
                        <div className="text-lg font-display font-semibold text-[#FAF8F2]">
                          Select Trump Suit (Rung)
                        </div>
                        <p className="text-xs text-[#B5C6BD] mt-1">
                          Inspect your opening 5 cards below and declare the Rung suit for this hand.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {ALL_SUITS.map((suit) => (
                          <button
                            key={suit}
                            type="button"
                            onClick={() => onSelectTrump(suit)}
                            className="py-3 px-3 rounded-xl bg-[#FAF8F2] hover:bg-[#EDE7D8] text-[#111815] font-semibold text-sm transition-transform hover:-translate-y-0.5 flex flex-col items-center gap-1"
                          >
                            <span
                              className={`text-2xl leading-none ${
                                isRedSuit(suit) ? 'text-[#C81E1E]' : 'text-[#18181B]'
                              }`}
                            >
                              {SUIT_SYMBOL[suit]}
                            </span>
                            <span className="text-xs">{SUIT_LABEL[suit]}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="space-y-1">
                      <div className="text-base font-display font-semibold text-[#FAF8F2]">
                        {table.seats[table.trumpCallerSeat]?.displayName} is calling Rung
                      </div>
                      <p className="text-xs text-[#B5C6BD]">
                        Remaining 8 cards will be dealt as soon as Trump is declared.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {(table.phase === 'playing' || table.phase === 'trick_pause') && (
                <div className="flex flex-col items-center gap-3 w-full">
                  <div className="grid grid-cols-3 grid-rows-3 gap-2 items-center justify-items-center w-64 h-52">
                    <div className="col-start-2 row-start-1">
                      {trickCardBySeat.has(northIdx) ? (
                        <PlayingCard
                          card={trickCardBySeat.get(northIdx)}
                          size="md"
                          isTrump={trickCardBySeat.get(northIdx)?.suit === table.trumpSuit}
                        />
                      ) : (
                        <div className="w-16 h-24 rounded-lg border border-dashed border-[#FAF8F2]/20" />
                      )}
                    </div>
                    <div className="col-start-1 row-start-2">
                      {trickCardBySeat.has(westIdx) ? (
                        <PlayingCard
                          card={trickCardBySeat.get(westIdx)}
                          size="md"
                          isTrump={trickCardBySeat.get(westIdx)?.suit === table.trumpSuit}
                        />
                      ) : (
                        <div className="w-16 h-24 rounded-lg border border-dashed border-[#FAF8F2]/20" />
                      )}
                    </div>
                    <div className="col-start-2 row-start-2 text-center">
                      <div className="text-[11px] font-mono-num text-[#E5B756] font-semibold">
                        Trick {table.trickNumber}/13
                      </div>
                      {table.leadSuit && (
                        <div className="text-[11px] text-[#DCE5E0]">
                          Lead {SUIT_SYMBOL[table.leadSuit]}
                        </div>
                      )}
                    </div>
                    <div className="col-start-3 row-start-2">
                      {trickCardBySeat.has(eastIdx) ? (
                        <PlayingCard
                          card={trickCardBySeat.get(eastIdx)}
                          size="md"
                          isTrump={trickCardBySeat.get(eastIdx)?.suit === table.trumpSuit}
                        />
                      ) : (
                        <div className="w-16 h-24 rounded-lg border border-dashed border-[#FAF8F2]/20" />
                      )}
                    </div>
                    <div className="col-start-2 row-start-3">
                      {trickCardBySeat.has(southIdx) ? (
                        <PlayingCard
                          card={trickCardBySeat.get(southIdx)}
                          size="md"
                          isTrump={trickCardBySeat.get(southIdx)?.suit === table.trumpSuit}
                        />
                      ) : (
                        <div className="w-16 h-24 rounded-lg border border-dashed border-[#FAF8F2]/20" />
                      )}
                    </div>
                  </div>

                  {table.lastCompletedTrick && (
                    <div className="text-xs text-[#D2E2D9] bg-[#0B1712]/75 px-3 py-1.5 rounded-lg">
                      Trick {table.lastCompletedTrick.trickNumber} won by{' '}
                      <strong className="text-[#FAF8F2]">{table.lastCompletedTrick.winnerName}</strong>{' '}
                      (Team {table.lastCompletedTrick.winnerTeam})
                      {table.mode === 'double_sir' &&
                        (table.lastCompletedTrick.claimedCount > 0
                          ? ` — claimed ${table.lastCompletedTrick.claimedCount} tricks`
                          : ` — ${table.lastCompletedTrick.pileAfter} in center pile`)}
                    </div>
                  )}
                </div>
              )}

              {table.phase === 'hand_over' && (
                <div className="bg-[#0E1A15]/96 border border-[#D4A338] rounded-2xl p-6 text-center max-w-md space-y-4 shadow-2xl">
                  <div className="text-2xl font-display font-semibold text-[#FAF8F2]">
                    {table.winnerTeam === myTeam ? 'Victory — Your Team Won' : `Team ${table.winnerTeam} Won`}
                  </div>
                  <p className="text-sm text-[#C8D6CE]">{table.winReason}</p>
                  <div className="flex items-center justify-center gap-6 text-sm font-mono-num py-1">
                    <span>Team A: {table.teamATricks}</span>
                    <span>Team B: {table.teamBTricks}</span>
                  </div>
                  {table.stake > 0 && (
                    <div className="text-xs font-mono-num text-[#E5B756] font-semibold">
                      {table.winnerTeam === myTeam
                        ? `+${(table.stake * 2).toLocaleString()} Coins credited to your wallet`
                        : `${table.stake.toLocaleString()} Coin stake settled`}
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onPlayAgain}
                      className="px-5 py-2.5 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-semibold hover:bg-[#E0B148] transition-colors whitespace-nowrap"
                    >
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={onLeaveTable}
                      className="px-4 py-2.5 rounded-lg bg-[#1A2722] border border-[#2C3F36] text-xs font-semibold text-[#FAF8F2] hover:border-[#D4A338] transition-colors whitespace-nowrap"
                    >
                      Return to Lobby
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="md:col-span-3 flex justify-center md:justify-end">
              <SeatBadge
                seat={table.seats[eastIdx]}
                isTurn={
                  (table.phase === 'playing' && table.currentTurnSeat === eastIdx) ||
                  (table.phase === 'trump_selection' && table.trumpCallerSeat === eastIdx)
                }
                isTrumpCaller={table.phase === 'trump_selection' && table.trumpCallerSeat === eastIdx}
                handCount={table.handCounts[eastIdx] ?? 0}
              />
            </div>
          </div>

          {/* Bottom Seat: You (South) + Interactive Hand */}
          <div className="flex flex-col items-center gap-3 z-10 pt-2">
            <div className="flex items-center gap-3">
              <SeatBadge
                seat={table.seats[southIdx]}
                isTurn={isMyTurn || isMyTrumpPick}
                isTrumpCaller={isMyTrumpPick}
                handCount={table.myHand.length}
                isSelf
              />
              {isMyTurn && (
                <div className="px-3.5 py-2 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-bold whitespace-nowrap">
                  Your Turn — Play a Card
                </div>
              )}
            </div>

            {table.myHand.length > 0 && (
              <div className="flex items-center justify-center flex-wrap gap-1.5 sm:gap-2 max-w-4xl">
                {table.myHand.map((card) => {
                  const canPlay = isMyTurn && legalCardIds.has(card.id);
                  const dimmed = isMyTurn && !legalCardIds.has(card.id);
                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      playable={canPlay}
                      dimmed={dimmed}
                      isTrump={table.trumpSuit === card.suit}
                      onClick={canPlay ? () => onPlayCard(card.id) : undefined}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Side Table Chat */}
        {chatOpen && (
          <aside className="lg:col-span-3 bg-[#141D1A] border border-[#26362F] rounded-2xl p-4 flex flex-col h-[540px]">
            <div className="text-sm font-display font-semibold text-[#FAF8F2] pb-3 border-b border-[#22302A]">
              Table Chat
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
              {table.chatMessages.length === 0 ? (
                <p className="text-xs text-[#7B8E85]">Say salam or hello to your table.</p>
              ) : (
                table.chatMessages.map((msg) => (
                  <div key={msg.id} className="text-xs space-y-0.5">
                    <div className="text-[#E5B756] font-semibold">
                      {msg.senderName}{' '}
                      <span className="text-[#7B8E85] font-normal">· {msg.country}</span>
                    </div>
                    <div className="text-[#E7ECE9] break-words">{msg.text}</div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleChatSubmit} className="pt-3 border-t border-[#22302A] flex gap-2">
              <input
                type="text"
                maxLength={140}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Message table..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0D1311] border border-[#283831] text-xs text-[#FAF8F2] placeholder:text-[#5C6E66] focus:outline-none focus:border-[#D4A338]"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="p-2 rounded-lg bg-[#D4A338] text-[#0D1311] hover:bg-[#E0B148] transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
