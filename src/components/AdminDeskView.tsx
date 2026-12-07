import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { reviewCoinRequest, type CoinRequestDoc } from '../lib/firebase';

interface AdminDeskViewProps {
  adminUid: string;
  requests: CoinRequestDoc[];
}

export function AdminDeskView({ adminUid, requests }: AdminDeskViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pending = requests.filter((r) => r.status === 'pending');
  const reviewed = requests.filter((r) => r.status !== 'pending');

  async function handleReview(req: CoinRequestDoc, decision: 'approved' | 'rejected') {
    setBusyId(req.requestId);
    setError(null);
    try {
      await reviewCoinRequest({ request: req, decision, adminUid });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process request.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-[#22302A] pb-6">
        <h1 className="text-3xl font-display font-semibold text-[#FAF8F2]">
          Admin Coin Verification Desk
        </h1>
        <p className="text-sm text-[#9FB0A8] mt-1">
          Verify incoming transfers to account{' '}
          <span className="font-mono-num text-[#FAF8F2]">PK12JCMA1708923014949701</span> and credit player wallets.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-[#3A1919] border border-[#7F2929] text-xs text-[#FCD5D5]">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-lg font-display font-semibold text-[#FAF8F2]">
          Pending Transfers ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <div className="bg-[#141D1A] border border-[#24332D] rounded-xl p-6 text-sm text-[#8FA098]">
            All coin purchase requests have been reviewed.
          </div>
        ) : (
          <div className="bg-[#141D1A] border border-[#24332D] rounded-xl divide-y divide-[#22302A]">
            {pending.map((req) => (
              <div
                key={req.requestId}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-base font-semibold text-[#FAF8F2]">
                    {req.playerName} · {req.coinsAmount.toLocaleString()} Coins (PKR{' '}
                    {req.pricePkr.toLocaleString()})
                  </div>
                  <div className="text-xs text-[#9FB0A8] font-mono-num">
                    TID: {req.transactionRef} · Account: {req.accountNumber}
                  </div>
                  {req.senderNote && (
                    <div className="text-xs text-[#8FA098]">Note: {req.senderNote}</div>
                  )}
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === req.requestId}
                    onClick={() => handleReview(req, 'approved')}
                    className="px-4 py-2 rounded-lg bg-[#235F42] hover:bg-[#2B7551] text-[#FAF8F2] text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve & Credit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.requestId}
                    onClick={() => handleReview(req, 'rejected')}
                    className="px-4 py-2 rounded-lg bg-[#3A1E1E] hover:bg-[#4E2828] text-[#FCD5D5] text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {reviewed.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-display font-semibold text-[#FAF8F2]">Processed History</h2>
          <div className="bg-[#141D1A] border border-[#24332D] rounded-xl divide-y divide-[#22302A]">
            {reviewed.map((req) => (
              <div key={req.requestId} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#FAF8F2]">
                    {req.playerName} · {req.coinsAmount.toLocaleString()} Coins
                  </div>
                  <div className="text-xs text-[#8FA098] font-mono-num">TID: {req.transactionRef}</div>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    req.status === 'approved' ? 'text-[#5CE09B]' : 'text-[#F28B82]'
                  }`}
                >
                  {req.status === 'approved' ? 'Credited' : 'Rejected'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
