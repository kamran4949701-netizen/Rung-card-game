export function RulesView() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-[#22302A] pb-6 space-y-2">
        <h1 className="text-3xl sm:text-4xl font-display font-semibold text-[#FAF8F2]">
          How to Play Rung (Court Piece)
        </h1>
        <p className="text-sm sm:text-base text-[#9FB0A8]">
          A classic four-player partnership trick-taking card game played across South Asia and worldwide.
        </p>
      </div>

      <div className="space-y-6 text-sm text-[#CBD6D0] leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-xl font-display font-semibold text-[#FAF8F2]">
            01. Partnerships & Card Ranking
          </h2>
          <p>
            Four players sit around the table in two fixed partnerships: Team A (North & South) versus Team B (East & West). A standard 52-card deck is used with Ace high down to 2 low.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-display font-semibold text-[#FAF8F2]">
            02. Calling Trump (Rung)
          </h2>
          <p>
            Each player is dealt an opening 5 cards. The Trump Caller inspects their five cards and declares the Trump suit (Rung). Once declared, the remaining 8 cards are dealt in two batches of four so everyone holds 13 cards.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-display font-semibold text-[#FAF8F2]">
            03. Trick Play & Following Suit
          </h2>
          <p>
            The Trump Caller leads the first trick. Every player must follow the led suit if holding a card of that suit. If void in the led suit, you may play any card—including a Trump card to cut the trick. The highest Trump played wins; otherwise the highest card of the led suit wins.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-display font-semibold text-[#FAF8F2]">
            04. Single Sir vs. Double Sir
          </h2>
          <p>
            In <strong>Single Sir</strong>, each trick won immediately scores 1 point for the winning partnership; the first team to reach 7 tricks wins the hand (sweeping the opening 7 tricks 7–0 scores a <strong>Court / Kot</strong>). In <strong>Double Sir</strong>, tricks accumulate in the center pile until a partnership wins two consecutive tricks in a row, claiming the entire pile.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-display font-semibold text-[#FAF8F2]">
            05. Coin Stake Tables
          </h2>
          <p>
            New accounts start with 250 starter coins. You can practice at 0-coin tables anytime or join coin stake tables from 100 to 2,500 coins. Winners split the table pot (2× stake credited per winning partner). Additional coins can be purchased via bank transfer to account <span className="font-mono-num text-[#FAF8F2]">PK12JCMA1708923014949701</span>.
          </p>
        </section>
      </div>
    </div>
  );
}
