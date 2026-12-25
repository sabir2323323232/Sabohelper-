import { useState } from 'react';
import { X, Loader2, LogOut, ShieldCheck, UserCheck, Copy, Check } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, FIREBASE_DATABASE_ID } from '../firebase';

const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /comments/{commentId} {
      allow read: if true;
      allow create, update: if request.auth != null;
      allow delete: if request.auth != null && resource.data.authorUid == request.auth.uid;
    }
  }
}`;

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  cloudLocked?: boolean;
}

function humanizeAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/email-already-in-use')) {
    return 'Ye email pehle se registered hai. Login tab se sign in karein.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Email ya password galat hai. Dobara check karein.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'Is email par koi account nahi mila. Register tab se naya account banayein.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password kam az kam 6 huroof ka rakhein.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Firebase Console mein Email/Password login abhi off hai. Google Sign-In use karein ya Firebase Console > Authentication > Sign-in method mein Email/Password enable karein.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'Ye domain Firebase Console > Authentication > Authorized domains mein add nahi hai.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window band ho gayi thi. Dobara koshish karein.';
  }
  return raw;
}

export function AuthModal({ open, onClose, user, cloudLocked = false }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedRules, setCopiedRules] = useState(false);

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      setTimeout(() => setCopiedRules(false), 2000);
    } catch {
      setCopiedRules(false);
    }
  };

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Email aur password dono likhna zaroori hai.');
      return;
    }
    if (tab === 'register' && name.trim().length < 2) {
      setError('Apna asli ya display naam likhein (kam az kam 2 huroof).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (tab === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setName('');
      setEmail('');
      setPassword('');
      onClose();
    } catch (err) {
      setError(humanizeAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      setError(humanizeAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#11221E]/10 dark:border-[#E6EFEA]/10">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-[#11221E] dark:text-[#E6EFEA]">
              {user ? 'Aap ka Account' : 'Account — Login / Register'}
            </h2>
            <p className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">
              Real-time Firebase Cloud Sync (taskly-66613)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-2 rounded-lg hover:bg-[#F7F6F2] dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {user ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0D6B58]/8 dark:bg-[#5FD6B3]/10 p-4 flex items-center gap-3">
                <UserCheck className="w-8 h-8 text-[#0D6B58] dark:text-[#5FD6B3] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">
                    {user.displayName || 'Verified User'}
                  </p>
                  <p className="text-xs text-[#11221E]/70 dark:text-[#E6EFEA]/70 truncate">
                    {user.email}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#11221E]/65 dark:text-[#E6EFEA]/65 leading-relaxed">
                {cloudLocked
                  ? 'Aap login hain, lekin Firebase Firestore Rules abhi band hain — is liye data is device par save ho raha hai. Live Cloud Sync aur Comments chalane ke liye neeche di gayi rules Firebase Console > Firestore > Rules mein paste karke Publish karein:'
                  : 'Aap ka Paisa Track, Life Locker aur comments real-time Firebase database se connected hain.'}
              </p>
              <div className="rounded-xl border border-[#11221E]/12 dark:border-[#E6EFEA]/15 bg-[#F7F6F2] dark:bg-[#0C1311] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold">Firestore Rules (taskly-66613)</span>
                  <button
                    type="button"
                    onClick={handleCopyRules}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311]"
                  >
                    {copiedRules ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedRules ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="text-[10px] leading-snug overflow-x-auto font-numeric text-[#11221E]/80 dark:text-[#E6EFEA]/80">
                  {FIRESTORE_RULES_SNIPPET}
                </pre>
              </div>
              <p className="text-[11px] font-numeric text-[#11221E]/50 dark:text-[#E6EFEA]/50 break-all">
                DB: {FIREBASE_DATABASE_ID}
              </p>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#B9382C]/40 text-[#B9382C] dark:text-red-400 text-sm font-semibold hover:bg-[#B9382C]/5"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0EFE9] dark:bg-[#0C1311]">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError('');
                  }}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold ${
                    tab === 'login'
                      ? 'bg-white dark:bg-[#0D6B58] text-[#11221E] dark:text-white shadow-sm'
                      : 'text-[#11221E]/65 dark:text-[#E6EFEA]/65'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError('');
                  }}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold ${
                    tab === 'register'
                      ? 'bg-white dark:bg-[#0D6B58] text-[#11221E] dark:text-white shadow-sm'
                      : 'text-[#11221E]/65 dark:text-[#E6EFEA]/65'
                  }`}
                >
                  Register
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {tab === 'register' && (
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium mb-1">
                      Aap ka Naam
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Bilal Khan"
                      className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2.5 text-sm"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium mb-1">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-medium mb-1">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2.5 text-sm"
                  />
                </div>

                {error && (
                  <p className="text-xs text-[#B9382C] dark:text-red-300 bg-[#B9382C]/10 rounded-lg p-3 leading-relaxed">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] text-sm font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {tab === 'register' ? 'Account Banayein' : 'Login Karein'}
                </button>
              </form>

              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-[#11221E]/10 dark:border-[#E6EFEA]/10" />
                <span className="absolute bg-white dark:bg-[#141E1B] px-3 text-[11px] text-[#11221E]/50 dark:text-[#E6EFEA]/50">
                  ya phir
                </span>
              </div>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="w-full py-2.5 rounded-lg border border-[#11221E]/20 dark:border-[#E6EFEA]/20 text-sm font-semibold hover:bg-[#F7F6F2] dark:hover:bg-white/10"
              >
                Google se Continue Karein
              </button>

              <p className="text-[11px] text-[#11221E]/55 dark:text-[#E6EFEA]/55 flex items-center gap-1.5 justify-center">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D6B58] dark:text-[#5FD6B3]" />
                Comments aur Likes ke liye login zaroori hai (spam rokne ke liye)
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
