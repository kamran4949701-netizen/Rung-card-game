import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/firebase';
import { REGIONS } from '../types/game';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'signup';
  onClose: () => void;
}

export function AuthModal({ open, initialMode = 'login', onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [country, setCountry] = useState<string>('Pakistan');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleGoogle() {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signup') {
        if (displayName.trim().length < 2) {
          setError('Please enter a player name (at least 2 characters).');
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await signUpWithEmail({ email, password, displayName, country });
      } else {
        await signInWithEmail(email, password);
      }
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Authentication failed.';
      if (raw.includes('auth/operation-not-allowed')) {
        setError(
          'Email/Password login is not enabled yet in your Firebase Console (Authentication -> Sign-in method). You can enable it there or use Google Sign-In below right away.'
        );
      } else if (raw.includes('auth/email-already-in-use')) {
        setError('An account with this email already exists. Switch to Log In.');
      } else if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
        setError('Incorrect email or password.');
      } else {
        setError(raw.replace('Firebase: ', ''));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-[#141D1A] border border-[#2A3B34] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="text-2xl font-display font-semibold text-[#FAF8F2]">
              {mode === 'signup' ? 'Create Player Account' : 'Sign In to Rung Royal'}
            </h2>
            <p className="text-sm text-[#9FB0A8] mt-1">
              Join live tables worldwide and receive 250 starter coins.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 rounded-lg text-[#9FB0A8] hover:text-[#FAF8F2] hover:bg-[#1E2B26] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0D1311] rounded-lg border border-[#22302A]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-[#1D2B25] text-[#FAF8F2]'
                : 'text-[#8FA098] hover:text-[#FAF8F2]'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'signup'
                ? 'bg-[#1D2B25] text-[#FAF8F2]'
                : 'text-[#8FA098] hover:text-[#FAF8F2]'
            }`}
          >
            Sign Up
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="w-full py-2.5 px-4 rounded-lg bg-[#FAF8F2] text-[#111815] text-sm font-semibold hover:bg-[#EDE8DA] transition-colors disabled:opacity-60 flex items-center justify-center gap-2.5 whitespace-nowrap"
        >
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-[#70827A]">
          <div className="h-px flex-1 bg-[#24332D]" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-[#24332D]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5" htmlFor="auth-name">
                  Player Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Kamran"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] placeholder:text-[#5C6E66] focus:outline-none focus:border-[#D4A338]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5" htmlFor="auth-country">
                  Region
                </label>
                <select
                  id="auth-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] focus:outline-none focus:border-[#D4A338]"
                >
                  {REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5" htmlFor="auth-email">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] placeholder:text-[#5C6E66] focus:outline-none focus:border-[#D4A338]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B8C2BD] mb-1.5" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1311] border border-[#283831] text-sm text-[#FAF8F2] placeholder:text-[#5C6E66] focus:outline-none focus:border-[#D4A338]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#3A1919] border border-[#7F2929] text-xs text-[#FCD5D5] leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-lg bg-[#D4A338] text-[#0D1311] text-sm font-semibold hover:bg-[#E0B148] transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {busy ? 'Please wait...' : mode === 'signup' ? 'Create Account' : 'Log In'}
          </button>
        </form>
      </div>
    </div>
  );
}
