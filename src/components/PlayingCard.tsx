import type { Card, Suit } from '../types/game';

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const SUIT_LABEL: Record<Suit, string> = {
  spades: 'Spades',
  hearts: 'Hearts',
  diamonds: 'Diamonds',
  clubs: 'Clubs',
};

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  highlighted?: boolean;
  isTrump?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

export function PlayingCard({
  card,
  faceDown = false,
  playable = false,
  dimmed = false,
  highlighted = false,
  isTrump = false,
  size = 'md',
  onClick,
}: PlayingCardProps) {
  const sizeClasses =
    size === 'sm'
      ? 'w-11 h-16 rounded-md'
      : size === 'lg'
        ? 'w-20 h-28 sm:w-24 sm:h-34 rounded-xl'
        : 'w-16 h-24 sm:w-[74px] sm:h-[106px] rounded-lg';

  if (faceDown || !card) {
    return (
      <div
        className={`${sizeClasses} relative overflow-hidden border border-[#C7A65C]/60 bg-[#0D3B26] shadow-md select-none shrink-0`}
        aria-hidden="true"
      >
        <img
          src="/src/assets/images/rung_card_back_1796665155323.jpg"
          alt="Card back"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-1 border border-[#D4A338]/40 rounded pointer-events-none" />
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const symbol = SUIT_SYMBOL[card.suit];

  return (
    <button
      type="button"
      disabled={!playable && !onClick}
      onClick={onClick}
      aria-label={`${card.rank} of ${SUIT_LABEL[card.suit]}${isTrump ? ' (Trump)' : ''}`}
      className={`${sizeClasses} relative flex flex-col justify-between p-1.5 sm:p-2 bg-[#FAF8F2] text-left select-none shrink-0 transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A338] ${
        highlighted
          ? 'ring-2 ring-[#D4A338] shadow-[0_8px_20px_rgba(212,163,56,0.35)] -translate-y-1'
          : 'border border-[#D9D2C0] shadow-[0_4px_12px_rgba(0,0,0,0.35)]'
      } ${
        playable
          ? 'cursor-pointer hover:-translate-y-2.5 active:translate-y-0 hover:ring-2 hover:ring-[#D4A338]'
          : 'cursor-default'
      } ${dimmed ? 'opacity-45 saturate-75' : 'opacity-100'}`}
    >
      <div
        className={`flex flex-col items-center leading-none w-fit ${
          red ? 'text-[#C81E1E]' : 'text-[#18181B]'
        }`}
      >
        <span className="font-mono-num font-bold text-sm sm:text-base tracking-tight">
          {card.rank}
        </span>
        <span className="text-xs sm:text-sm leading-none">{symbol}</span>
      </div>

      <div
        className={`self-center text-2xl sm:text-3xl leading-none ${
          red ? 'text-[#C81E1E]' : 'text-[#18181B]'
        }`}
      >
        {symbol}
      </div>

      <div
        className={`flex flex-col items-center leading-none w-fit self-end rotate-180 ${
          red ? 'text-[#C81E1E]' : 'text-[#18181B]'
        }`}
      >
        <span className="font-mono-num font-bold text-sm sm:text-base tracking-tight">
          {card.rank}
        </span>
        <span className="text-xs sm:text-sm leading-none">{symbol}</span>
      </div>

      {isTrump && (
        <span
          className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#D4A338]"
          title="Trump Suit (Rung)"
        />
      )}
    </button>
  );
}
