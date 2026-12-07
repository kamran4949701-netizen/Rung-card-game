import { randomInt } from 'node:crypto';
import type {
  Card,
  ClientTableState,
  CompletedTrickSummary,
  GameMode,
  LobbyTableSummary,
  Rank,
  SeatInfo,
  Suit,
  TableChatMessage,
  TablePhase,
  TrickCard,
} from '../src/types/game.ts';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VALUE: Record<Rank, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

const BOT_NAMES = ['Ustad Tariq', 'Begum Noor', 'Raja Bilal', 'Zoya Khan'];

export interface TableRoom {
  id: string;
  name: string;
  mode: GameMode;
  stake: number;
  region: string;
  isPrivate: boolean;
  roomCode: string;
  hostUid: string;
  hostName: string;
  isSeeded: boolean;
  phase: TablePhase;
  matchId: string;
  seats: SeatInfo[];
  dealerSeat: number;
  trumpCallerSeat: number;
  trumpSuit: Suit | null;
  hands: Card[][];
  remainingDeck: Card[];
  currentTurnSeat: number;
  currentTrick: TrickCard[];
  leadSuit: Suit | null;
  trickNumber: number;
  teamATricks: number;
  teamBTricks: number;
  pileCount: number;
  lastTrickWinnerTeam: 'A' | 'B' | null;
  lastCompletedTrick: CompletedTrickSummary | null;
  winnerTeam: 'A' | 'B' | null;
  winReason: string | null;
  chatMessages: TableChatMessage[];
  trickHistoryWinners: ('A' | 'B')[];
  botTimer: ReturnType<typeof setTimeout> | null;
  trickPauseTimer: ReturnType<typeof setTimeout> | null;
  createdAt: number;
}

function createEmptySeats(): SeatInfo[] {
  return [0, 1, 2, 3].map((seatIndex) => ({
    seatIndex,
    team: seatIndex % 2 === 0 ? 'A' : 'B',
    uid: null,
    displayName: null,
    country: null,
    isBot: false,
    connected: false,
    stakeCommitted: false,
  }));
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[randomInt(0, chars.length)];
  }
  return code;
}

export function createTableRoom(params: {
  id: string;
  name: string;
  mode: GameMode;
  stake: number;
  region: string;
  isPrivate: boolean;
  hostUid: string;
  hostName: string;
  isSeeded?: boolean;
}): TableRoom {
  return {
    id: params.id,
    name: params.name,
    mode: params.mode,
    stake: params.stake,
    region: params.region,
    isPrivate: params.isPrivate,
    roomCode: generateRoomCode(),
    hostUid: params.hostUid,
    hostName: params.hostName,
    isSeeded: Boolean(params.isSeeded),
    phase: 'waiting',
    matchId: `m_${Date.now()}_${randomInt(1000, 9999)}`,
    seats: createEmptySeats(),
    dealerSeat: 0,
    trumpCallerSeat: 1,
    trumpSuit: null,
    hands: [[], [], [], []],
    remainingDeck: [],
    currentTurnSeat: 1,
    currentTrick: [],
    leadSuit: null,
    trickNumber: 1,
    teamATricks: 0,
    teamBTricks: 0,
    pileCount: 0,
    lastTrickWinnerTeam: null,
    lastCompletedTrick: null,
    winnerTeam: null,
    winReason: null,
    chatMessages: [],
    trickHistoryWinners: [],
    botTimer: null,
    trickPauseTimer: null,
    createdAt: Date.now(),
  };
}

function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}_${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function sortHand(hand: Card[]): Card[] {
  const suitOrder: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };
  return [...hand].sort((a, b) => {
    if (suitOrder[a.suit] !== suitOrder[b.suit]) {
      return suitOrder[a.suit] - suitOrder[b.suit];
    }
    return RANK_VALUE[b.rank] - RANK_VALUE[a.rank];
  });
}

export function clearRoomTimers(room: TableRoom): void {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.trickPauseTimer) {
    clearTimeout(room.trickPauseTimer);
    room.trickPauseTimer = null;
  }
}

export function dealFirstFiveCards(room: TableRoom): void {
  clearRoomTimers(room);
  const deck = createShuffledDeck();
  room.matchId = `m_${Date.now()}_${randomInt(1000, 9999)}`;
  room.hands = [
    sortHand(deck.slice(0, 5)),
    sortHand(deck.slice(5, 10)),
    sortHand(deck.slice(10, 15)),
    sortHand(deck.slice(15, 20)),
  ];
  room.remainingDeck = deck.slice(20);
  room.trumpCallerSeat = (room.dealerSeat + 1) % 4;
  room.trumpSuit = null;
  room.currentTurnSeat = room.trumpCallerSeat;
  room.currentTrick = [];
  room.leadSuit = null;
  room.trickNumber = 1;
  room.teamATricks = 0;
  room.teamBTricks = 0;
  room.pileCount = 0;
  room.lastTrickWinnerTeam = null;
  room.lastCompletedTrick = null;
  room.winnerTeam = null;
  room.winReason = null;
  room.trickHistoryWinners = [];
  room.phase = 'trump_selection';
}

export function applyTrumpSelection(room: TableRoom, seatIndex: number, suit: Suit): { ok: boolean; error?: string } {
  if (room.phase !== 'trump_selection') {
    return { ok: false, error: 'Table is not in trump selection phase.' };
  }
  if (seatIndex !== room.trumpCallerSeat) {
    return { ok: false, error: 'Only the Trump Caller can select Rung.' };
  }
  room.trumpSuit = suit;
  // Deal remaining 8 cards (4 + 4) to each seat
  let offset = 0;
  for (let i = 0; i < 4; i++) {
    const extra = room.remainingDeck.slice(offset, offset + 8);
    room.hands[i] = sortHand([...room.hands[i], ...extra]);
    offset += 8;
  }
  room.remainingDeck = [];
  room.phase = 'playing';
  room.currentTurnSeat = room.trumpCallerSeat;
  return { ok: true };
}

export function getLegalCards(hand: Card[], leadSuit: Suit | null): Card[] {
  if (!leadSuit) return hand;
  const matching = hand.filter((c) => c.suit === leadSuit);
  return matching.length > 0 ? matching : hand;
}

export function determineTrickWinner(trick: TrickCard[], leadSuit: Suit, trumpSuit: Suit | null): TrickCard {
  let winning = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const candidate = trick[i];
    const winIsTrump = trumpSuit !== null && winning.card.suit === trumpSuit;
    const candIsTrump = trumpSuit !== null && candidate.card.suit === trumpSuit;

    if (candIsTrump && !winIsTrump) {
      winning = candidate;
    } else if (candIsTrump && winIsTrump) {
      if (RANK_VALUE[candidate.card.rank] > RANK_VALUE[winning.card.rank]) {
        winning = candidate;
      }
    } else if (!winIsTrump && candidate.card.suit === leadSuit && winning.card.suit === leadSuit) {
      if (RANK_VALUE[candidate.card.rank] > RANK_VALUE[winning.card.rank]) {
        winning = candidate;
      }
    }
  }
  return winning;
}

export function playCardMove(
  room: TableRoom,
  seatIndex: number,
  cardId: string
): { ok: boolean; error?: string; trickCompleted?: boolean } {
  if (room.phase !== 'playing') {
    return { ok: false, error: 'Match is not currently accepting card plays.' };
  }
  if (room.currentTurnSeat !== seatIndex) {
    return { ok: false, error: 'It is not your turn.' };
  }

  const hand = room.hands[seatIndex];
  const cardIndex = hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return { ok: false, error: 'Card not found in your hand.' };
  }

  const chosenCard = hand[cardIndex];
  const legal = getLegalCards(hand, room.leadSuit);
  if (!legal.some((c) => c.id === chosenCard.id)) {
    return { ok: false, error: `You must follow the led suit (${room.leadSuit}).` };
  }

  hand.splice(cardIndex, 1);
  if (room.currentTrick.length === 0) {
    room.leadSuit = chosenCard.suit;
  }
  room.currentTrick.push({ seatIndex, card: chosenCard });

  if (room.currentTrick.length < 4) {
    room.currentTurnSeat = (seatIndex + 1) % 4;
    return { ok: true, trickCompleted: false };
  }

  room.phase = 'trick_pause';
  return { ok: true, trickCompleted: true };
}

export function resolveCompletedTrick(room: TableRoom): void {
  if (room.currentTrick.length !== 4 || !room.leadSuit) return;
  const winner = determineTrickWinner(room.currentTrick, room.leadSuit, room.trumpSuit);
  const winningTeam: 'A' | 'B' = winner.seatIndex % 2 === 0 ? 'A' : 'B';
  const winnerName = room.seats[winner.seatIndex].displayName || `Seat ${winner.seatIndex + 1}`;
  room.trickHistoryWinners.push(winningTeam);

  let claimedCount = 0;

  if (room.mode === 'single_sir') {
    if (winningTeam === 'A') room.teamATricks += 1;
    else room.teamBTricks += 1;
    claimedCount = 1;
  } else {
    // Double Sir: must win two consecutive tricks as a team to claim the center pile
    room.pileCount += 1;
    if (room.lastTrickWinnerTeam === winningTeam) {
      claimedCount = room.pileCount;
      if (winningTeam === 'A') room.teamATricks += claimedCount;
      else room.teamBTricks += claimedCount;
      room.pileCount = 0;
      room.lastTrickWinnerTeam = null;
    } else {
      room.lastTrickWinnerTeam = winningTeam;
    }
  }

  room.lastCompletedTrick = {
    trickNumber: room.trickNumber,
    winnerSeat: winner.seatIndex,
    winnerName,
    winnerTeam: winningTeam,
    cards: [...room.currentTrick],
    claimedCount,
    pileAfter: room.pileCount,
  };

  room.currentTrick = [];
  room.leadSuit = null;

  // Check end-of-hand conditions
  const totalHandsPlayed = room.trickNumber;
  if (room.mode === 'single_sir') {
    if (room.teamATricks >= 7 || room.teamBTricks >= 7 || totalHandsPlayed >= 13) {
      const winTeam: 'A' | 'B' = room.teamATricks >= room.teamBTricks ? 'A' : 'B';
      const isCourt =
        totalHandsPlayed === 7 &&
        ((winTeam === 'A' && room.teamBTricks === 0) || (winTeam === 'B' && room.teamATricks === 0));
      room.winnerTeam = winTeam;
      room.winReason = isCourt
        ? `Court (Kot)! Team ${winTeam} swept all 7 opening tricks.`
        : `Team ${winTeam} reached ${winTeam === 'A' ? room.teamATricks : room.teamBTricks} tricks.`;
      room.phase = 'hand_over';
      return;
    }
  } else {
    // Double Sir
    if (totalHandsPlayed >= 13) {
      if (room.pileCount > 0) {
        if (winningTeam === 'A') room.teamATricks += room.pileCount;
        else room.teamBTricks += room.pileCount;
        room.pileCount = 0;
      }
      const winTeam: 'A' | 'B' = room.teamATricks >= room.teamBTricks ? 'A' : 'B';
      room.winnerTeam = winTeam;
      room.winReason = `Double Sir complete — Team ${winTeam} claimed ${
        winTeam === 'A' ? room.teamATricks : room.teamBTricks
      } tricks.`;
      room.phase = 'hand_over';
      return;
    }
    if (room.teamATricks >= 7 || room.teamBTricks >= 7) {
      const winTeam: 'A' | 'B' = room.teamATricks >= 7 ? 'A' : 'B';
      room.winnerTeam = winTeam;
      room.winReason = `Double Sir victory — Team ${winTeam} secured ${
        winTeam === 'A' ? room.teamATricks : room.teamBTricks
      } tricks.`;
      room.phase = 'hand_over';
      return;
    }
  }

  room.trickNumber += 1;
  room.currentTurnSeat = winner.seatIndex;
  room.phase = 'playing';
}

export function chooseBotTrump(hand: Card[]): Suit {
  const scores: Record<Suit, number> = { spades: 0, hearts: 0, diamonds: 0, clubs: 0 };
  for (const card of hand) {
    scores[card.suit] += 10 + RANK_VALUE[card.rank];
  }
  let bestSuit: Suit = 'spades';
  let bestScore = -1;
  for (const suit of SUITS) {
    if (scores[suit] > bestScore) {
      bestScore = scores[suit];
      bestSuit = suit;
    }
  }
  return bestSuit;
}

export function chooseBotCard(room: TableRoom, seatIndex: number): Card {
  const hand = room.hands[seatIndex];
  const legal = getLegalCards(hand, room.leadSuit);
  if (legal.length === 1) return legal[0];

  const myTeam: 'A' | 'B' = seatIndex % 2 === 0 ? 'A' : 'B';

  // Leading a trick: lead highest non-trump Ace/King or strongest suit
  if (room.currentTrick.length === 0 || !room.leadSuit) {
    const nonTrump = legal.filter((c) => c.suit !== room.trumpSuit);
    const pool = nonTrump.length > 0 ? nonTrump : legal;
    return [...pool].sort((a, b) => RANK_VALUE[b.rank] - RANK_VALUE[a.rank])[0];
  }

  const currentWinner = determineTrickWinner(room.currentTrick, room.leadSuit, room.trumpSuit);
  const partnerWinning = (currentWinner.seatIndex % 2 === 0 ? 'A' : 'B') === myTeam;

  // If partner is already winning, dump lowest legal card
  if (partnerWinning) {
    return [...legal].sort((a, b) => RANK_VALUE[a.rank] - RANK_VALUE[b.rank])[0];
  }

  // Otherwise try to win with the cheapest winning card
  const winningCandidates = legal.filter((card) => {
    const simulated = determineTrickWinner(
      [...room.currentTrick, { seatIndex, card }],
      room.leadSuit!,
      room.trumpSuit
    );
    return simulated.seatIndex === seatIndex;
  });

  if (winningCandidates.length > 0) {
    return [...winningCandidates].sort((a, b) => RANK_VALUE[a.rank] - RANK_VALUE[b.rank])[0];
  }

  // Cannot win: throw lowest card (prefer non-trump)
  const nonTrump = legal.filter((c) => c.suit !== room.trumpSuit);
  const dumpPool = nonTrump.length > 0 ? nonTrump : legal;
  return [...dumpPool].sort((a, b) => RANK_VALUE[a.rank] - RANK_VALUE[b.rank])[0];
}

export function fillEmptySeatsWithBots(room: TableRoom): void {
  let botIdx = 0;
  for (let i = 0; i < 4; i++) {
    if (!room.seats[i].uid) {
      room.seats[i] = {
        seatIndex: i,
        team: i % 2 === 0 ? 'A' : 'B',
        uid: `bot_${room.id}_${i}`,
        displayName: BOT_NAMES[botIdx % BOT_NAMES.length],
        country: 'Table Bot',
        isBot: true,
        connected: true,
        stakeCommitted: true,
      };
      botIdx++;
    }
  }
}

export function toLobbySummary(room: TableRoom): LobbyTableSummary {
  const seatedCount = room.seats.filter((s) => s.uid !== null).length;
  const humanCount = room.seats.filter((s) => s.uid !== null && !s.isBot).length;
  return {
    id: room.id,
    name: room.name,
    mode: room.mode,
    stake: room.stake,
    region: room.region,
    isPrivate: room.isPrivate,
    roomCode: room.isPrivate ? '' : room.roomCode,
    phase: room.phase,
    seatedCount,
    humanCount,
    hostName: room.hostName,
    seats: room.seats.map((s) => ({ ...s })),
  };
}

export function toClientTableState(room: TableRoom, viewerUid: string | null): ClientTableState {
  const mySeat = viewerUid ? room.seats.find((s) => s.uid === viewerUid) : undefined;
  const mySeatIndex = mySeat ? mySeat.seatIndex : null;

  return {
    id: room.id,
    name: room.name,
    mode: room.mode,
    stake: room.stake,
    region: room.region,
    isPrivate: room.isPrivate,
    roomCode: room.roomCode,
    hostUid: room.hostUid,
    phase: room.phase,
    matchId: room.matchId,
    seats: room.seats.map((s) => ({ ...s })),
    dealerSeat: room.dealerSeat,
    trumpCallerSeat: room.trumpCallerSeat,
    trumpSuit: room.trumpSuit,
    currentTurnSeat: room.currentTurnSeat,
    currentTrick: room.currentTrick.map((t) => ({ ...t })),
    leadSuit: room.leadSuit,
    trickNumber: room.trickNumber,
    teamATricks: room.teamATricks,
    teamBTricks: room.teamBTricks,
    pileCount: room.pileCount,
    lastTrickWinnerTeam: room.lastTrickWinnerTeam,
    lastCompletedTrick: room.lastCompletedTrick,
    winnerTeam: room.winnerTeam,
    winReason: room.winReason,
    mySeatIndex,
    myHand: mySeatIndex !== null ? [...room.hands[mySeatIndex]] : [],
    handCounts: room.hands.map((h) => h.length),
    chatMessages: [...room.chatMessages],
  };
}
