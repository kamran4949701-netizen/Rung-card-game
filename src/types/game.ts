export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';
export type GameMode = 'single_sir' | 'double_sir';
export type TablePhase =
  | 'waiting'
  | 'collecting_stakes'
  | 'trump_selection'
  | 'playing'
  | 'trick_pause'
  | 'hand_over';

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export interface SeatInfo {
  seatIndex: number;
  team: 'A' | 'B';
  uid: string | null;
  displayName: string | null;
  country: string | null;
  isBot: boolean;
  connected: boolean;
  stakeCommitted: boolean;
}

export interface TrickCard {
  seatIndex: number;
  card: Card;
}

export interface CompletedTrickSummary {
  trickNumber: number;
  winnerSeat: number;
  winnerName: string;
  winnerTeam: 'A' | 'B';
  cards: TrickCard[];
  claimedCount: number;
  pileAfter: number;
}

export interface TableChatMessage {
  id: string;
  senderName: string;
  country: string;
  text: string;
  createdAt: number;
}

export interface LobbyTableSummary {
  id: string;
  name: string;
  mode: GameMode;
  stake: number;
  region: string;
  isPrivate: boolean;
  roomCode: string;
  phase: TablePhase;
  seatedCount: number;
  humanCount: number;
  hostName: string;
  seats: SeatInfo[];
}

export interface ClientTableState {
  id: string;
  name: string;
  mode: GameMode;
  stake: number;
  region: string;
  isPrivate: boolean;
  roomCode: string;
  hostUid: string;
  phase: TablePhase;
  matchId: string;
  seats: SeatInfo[];
  dealerSeat: number;
  trumpCallerSeat: number;
  trumpSuit: Suit | null;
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
  mySeatIndex: number | null;
  myHand: Card[];
  handCounts: number[];
  chatMessages: TableChatMessage[];
}

export interface CoinPackage {
  id: string;
  name: string;
  coins: 500 | 1500 | 5000 | 15000;
  pricePkr: number;
  bonusLabel: string;
}

export const BANK_ACCOUNT_NUMBER = 'PK12JCMA1708923014949701';

export const COIN_PACKAGES: CoinPackage[] = [
  { id: 'starter', name: 'Starter Pouch', coins: 500, pricePkr: 500, bonusLabel: '500 Coins' },
  { id: 'club', name: 'Club Stack', coins: 1500, pricePkr: 1400, bonusLabel: '1,500 Coins' },
  { id: 'royal', name: 'Royal Chest', coins: 5000, pricePkr: 4500, bonusLabel: '5,000 Coins' },
  { id: 'diwan', name: 'Grand Diwan', coins: 15000, pricePkr: 12500, bonusLabel: '15,000 Coins' },
];

export const TABLE_STAKES = [0, 100, 250, 500, 1000, 2500] as const;

export const REGIONS = [
  'Worldwide',
  'Pakistan',
  'United Kingdom',
  'UAE & Gulf',
  'North America',
  'Europe',
  'India',
  'Australia',
] as const;
