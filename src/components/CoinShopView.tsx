import { useState, type FormEvent } from 'react';
import { Check, Copy, Coins } from 'lucide-react';
import {
  submitCoinRequest,
  type CoinRequestDoc,
  type MatchLedgerDoc,
  type UserWalletDoc,
} from '../lib/firebase';
import { BANK_ACCOUNT_NUMBER, COIN_PACKAGES, type CoinPackage } from '../types/game';

interface CoinShopViewProps {
  wallet: UserWalletDoc | null;
  emailVerified: boolean;
  requests: CoinRequestDoc[];
  ledger: MatchLedgerDoc[];
  onRequireAuth: () => void;
}

export function CoinShopView({
  wallet,
  emailVerified,
  requests,
  ledger,
  onRequireAuth,
}: CoinShopViewProps) {
  const [selectedPkg, setSelectedPkg] = useState<CoinPackage>(COIN_PACKAGES[1]);
  const [transactionRef, setTransactionRef] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function handleCopyAccount() {
    try {
      await navigator.clipboard.writeText(BANK_ACCOUNT_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!wallet) {
      onRequireAuth();
      return;
    }
    if (!emailVerified) {
      setFeedback({
        kind: 'err',
        text: 'Please verify your email address (or sign in with Google) before submitting a coin purchase.',
      });
      return;
    }
    if (transactionRef.trim().length < 4) {
      setFeedback({ kind: 'err', text: 'Enter the transfer TID / reference number (at least 4 characters).' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await submitCoinRequest({
        uid: wallet.uid,
        playerName: wallet.displayName,
        pkg: selectedPkg,
        transactionRef,
        senderNote,
      });
      setTransactionRef('');
      setSenderNote('');
      setFeedback({
        kind: 'ok',
        text: `Purchase request for ${selectedPkg.coins.toLocaleString()} coins submitted. Your wallet will be credited once the transfer is verified.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit request.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#22302A] pb-6">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-display font-semibold text-[#FAF8F2] text-balance">
            Buy Coins for Stake Tables
          </h1>
          <p className="text-sm sm:text-base text-[#9FB0A8] max-w-2xl">
            Transfer your chosen package amount to the official club account below, then submit your Transaction ID (TID) to credit your Rung Royal wallet.
          </p>
        </div>
        {wallet && (
          <div className="bg-[#141D1A] border border-[#2A3B34] rounded-xl px-5 py-3.5 flex items-center gap-3 shrink-0">
            <Coins className="w-5 h-5 text-[#D4A338]" />
            <div>
              <div className="text-xs text-[#8FA098]">Current Balance</div>
              <div className="text-xl font-mono-num font-bold text-[#FAF8F2]">
                {wallet.coins.toLocaleString()} Coins
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Official Deposit Account + Purchase Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#12261D] border border-[#2C4E3C] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <div className="text-xs font-medium text-[#A9C4B5]">Official Buy-Coin Account (IBAN)</div>
                <div className="text-xl sm:text-2xl font-mono-num font-bold text-[#FAF8F2] tracking-wide mt-1 select-all">
                  {BANK_ACCOUNT_NUMBER}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyAccount}
                className="px-4 py-2 rounded-lg bg-[#D4A338] text-[#0D1311] text-xs font-semibold hover:bg-[#E0B148] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy Account'}</span>
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#B8D0C3] leading-relaxed">
              Send via JazzCash, Raast, or any bank transfer to account number{' '}
              <span className="font-mono-num text-[#FAF8F2] font-semibold">{BANK_ACCOUNT_NUMBER}</span>, keep your Transaction Reference (TID), and log it on the right.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-display font-semibold text-[#FAF8F2]">Select Coin Package</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {COIN_PACKAGES.map((pkg) => {
                const active = selectedPkg.id === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPkg(pkg)}
                    className={`text-left p-5 rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#172821] border-[#D4A338]'
                        : 'bg-[#141D1A] border-[#24332D] hover:border-[#394F46]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#FAF8F2]">{pkg.name}</span>
                      <span className="text-xs font-mono-num text-[#D4A338] font-semibold">
                        PKR {pkg.pricePkr.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-2xl font-mono-num font-bold text-[#FAF8F2] mt-2">
                      {pkg.coins.toLocaleString()} <span className="text-sm font-normal text-[#9FB0A8]">Coins</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#141D1A] border border-[#26362F] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-xl font-display font-semibold text-[#FAF8F2]">Submit Transfer Proof</h2>
            <p className="text-xs text-[#9FB0A8] mt-1">
              Selected: {selectedPkg.name} · {selectedPkg.coins.toLocaleString()} Coins · PKR{' '}
              {selectedPkg.pricePkr.toLocaleString()}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5" htmlFor="tx-ref">
                Transaction ID / Reference Number (TID)
              </label>
              <input
                id="tx-ref"
                type="text"
                required
                minLength={4}
                maxLength={64}
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="e.g. JC-8492019482"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm font-mono-num text-[#FAF8F2] placeholder:text-[#5C6E66] focus:outline-none focus:border-[#D4A338]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5" htmlFor="sender-note">
                Sender Account Name or Mobile (optional)
              </label>
              <input
                id="sender-note"
                type="text"
                maxLength={120}
                value={senderNote}
                onChange={(e) => setSenderNote(e.target.value)}
                placeholder="e.g. Sent from Ali JazzCash"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] placeholder:text-[#5C6E66] focus:outline-none focus:border-[#D4A338]"
              />
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-lg border text-xs leading-relaxed ${
                  feedback.kind === 'ok'
                    ? 'bg-[#122B20] border-[#2D6A4E] text-[#C8F3DC]'
                    : 'bg-[#3A1919] border-[#7F2929] text-[#FCD5D5]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-[#D4A338] text-[#0D1311] text-sm font-semibold hover:bg-[#E0B148] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {wallet
                ? submitting
                  ? 'Submitting Request...'
                  : `Request ${selectedPkg.coins.toLocaleString()} Coins`
                : 'Sign In to Buy Coins'}
            </button>
          </form>
        </div>
      </div>

      {/* Purchase History & Match Ledger */}
      {wallet && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-2">
          <div className="space-y-3">
            <h3 className="text-lg font-display font-semibold text-[#FAF8F2]">Your Coin Requests</h3>
            {requests.length === 0 ? (
              <div className="bg-[#141D1A] border border-[#24332D] rounded-xl p-6 text-sm text-[#8FA098]">
                No coin purchase requests yet.
              </div>
            ) : (
              <div className="bg-[#141D1A] border border-[#24332D] rounded-xl divide-y divide-[#22302A]">
                {requests.map((req) => (
                  <div key={req.requestId} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#FAF8F2] truncate">
                        {req.coinsAmount.toLocaleString()} Coins · PKR {req.pricePkr.toLocaleString()}
                      </div>
                      <div className="text-xs text-[#8FA098] font-mono-num truncate mt-0.5">
                        TID: {req.transactionRef}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        req.status === 'approved'
                          ? 'text-[#5CE09B]'
                          : req.status === 'rejected'
                            ? 'text-[#F28B82]'
                            : 'text-[#E5B756]'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'Approved'
                        : req.status === 'rejected'
                          ? 'Rejected'
                          : 'Pending Review'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-lg font-display font-semibold text-[#FAF8F2]">Recent Table Ledger</h3>
            {ledger.length === 0 ? (
              <div className="bg-[#141D1A] border border-[#24332D] rounded-xl p-6 text-sm text-[#8FA098]">
                No stake table entries or payouts recorded yet.
              </div>
            ) : (
              <div className="bg-[#141D1A] border border-[#24332D] rounded-xl divide-y divide-[#22302A]">
                {ledger.map((item) => (
                  <div key={item.ledgerId} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#FAF8F2] truncate">{item.tableName}</div>
                      <div className="text-xs text-[#8FA098] mt-0.5">
                        {item.type === 'match_win' ? 'Match Winnings' : 'Table Entry Stake'} ·{' '}
                        {item.mode === 'double_sir' ? 'Double Sir' : 'Single Sir'}
                      </div>
                    </div>
                    <span
                      className={`text-sm font-mono-num font-bold whitespace-nowrap ${
                        item.coinsDelta >= 0 ? 'text-[#5CE09B]' : 'text-[#E5B756]'
                      }`}
                    >
                      {item.coinsDelta >= 0 ? `+${item.coinsDelta}` : item.coinsDelta} Coins
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
