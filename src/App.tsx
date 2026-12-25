import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Wallet,
  SearchCheck,
  Lock,
  Utensils,
  FileText,
  Sun,
  Moon,
  User as UserIcon,
  Info,
  X,
  Cloud,
} from 'lucide-react';
import { auth } from './firebase';
import type { ExpenseEntry, FinancePrefs, LockerItem, ToolId, ToolMeta } from './types';
import {
  cloudDeleteExpense,
  cloudDeleteLockerItem,
  cloudSaveExpense,
  cloudSaveLockerItem,
  cloudSavePrefs,
  loadLocalExpenses,
  loadLocalLocker,
  loadLocalPrefs,
  loadThemePref,
  saveLocalExpenses,
  saveLocalLocker,
  saveLocalPrefs,
  saveThemePref,
  subscribeUserPrivateData,
} from './services/storage';
import { AuthModal } from './components/AuthModal';
import { PaisaTrackTool } from './components/tools/PaisaTrackTool';
import { RateCheckTool } from './components/tools/RateCheckTool';
import { LifeLockerTool } from './components/tools/LifeLockerTool';
import { AajKaKhanaTool } from './components/tools/AajKaKhanaTool';
import { SamjhaoTool } from './components/tools/SamjhaoTool';

const TOOLS: ToolMeta[] = [
  {
    id: 'paisa',
    label: 'Paisa Track',
    shortLabel: 'Paisa',
    tagline: 'Mera paisa kahan gaya?',
  },
  {
    id: 'check',
    label: 'Rate & Check',
    shortLabel: 'Check',
    tagline: 'Asli rate aur dhoka check',
  },
  {
    id: 'locker',
    label: 'Life Locker',
    shortLabel: 'Locker',
    tagline: 'Apni har zaroori baat save karein',
  },
  {
    id: 'khana',
    label: 'Aaj Ka Khana',
    shortLabel: 'Khana',
    tagline: 'Ghar ke samaan se khana',
  },
  {
    id: 'samjhao',
    label: 'Samjhao',
    shortLabel: 'Samjhao',
    tagline: 'Har mushkil kaghaz seedhi Urdu mein',
  },
];

const TOOL_ICONS: Record<ToolId, typeof Wallet> = {
  paisa: Wallet,
  check: SearchCheck,
  locker: Lock,
  khana: Utensils,
  samjhao: FileText,
};

function isPermissionError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return lower.includes('permission') || lower.includes('insufficient');
}

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>('paisa');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePref());
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const [expenses, setExpenses] = useState<ExpenseEntry[]>(() => loadLocalExpenses());
  const [lockerItems, setLockerItems] = useState<LockerItem[]>(() => loadLocalLocker());
  const [prefs, setPrefs] = useState<FinancePrefs>(() => loadLocalPrefs());
  const [syncNotice, setSyncNotice] = useState('');
  const [cloudLocked, setCloudLocked] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [noticeDismissed, setNoticeDismissed] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePref(theme);
  }, [theme]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setSyncNotice('');
      setCloudLocked(false);
      setCloudConnected(false);
      setNoticeDismissed(false);
      if (!nextUser) {
        setExpenses(loadLocalExpenses());
        setLockerItems(loadLocalLocker());
        setPrefs(loadLocalPrefs());
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to real-time Firestore user-private collections when logged in
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeUserPrivateData(user.uid, {
      onExpenses: (list) => {
        setCloudConnected(true);
        setCloudLocked(false);
        setExpenses((prev) => {
          // Keep local entries visible if cloud is still empty on first connect
          if (list.length === 0 && prev.length > 0) return prev;
          saveLocalExpenses(list);
          return list;
        });
      },
      onLocker: (list) => {
        setCloudConnected(true);
        setCloudLocked(false);
        setLockerItems((prev) => {
          if (list.length === 0 && prev.length > 0) return prev;
          saveLocalLocker(list);
          return list;
        });
      },
      onPrefs: (cloudPrefs) => {
        setCloudConnected(true);
        setCloudLocked(false);
        if (cloudPrefs) {
          const next = {
            monthlyBudget: Math.max(0, Number(cloudPrefs.monthlyBudget) || 35000),
            currency: cloudPrefs.currency || 'Rs.',
          };
          saveLocalPrefs(next);
          setPrefs(next);
        }
      },
      onError: (msg) => {
        if (isPermissionError(msg)) {
          setCloudLocked(true);
          setCloudConnected(false);
          setSyncNotice(
            'Cloud sync ke liye Firebase Firestore Rules abhi band hain. Aap ka data is device par bilkul sahi save ho raha hai.'
          );
        } else {
          setSyncNotice(`Cloud sync notice: ${msg.replace(/\.+$/, '')}.`);
        }
      },
    });
    return () => unsub();
  }, [user]);

  const handleCloudError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Cloud sync error';
    if (isPermissionError(msg)) {
      setCloudLocked(true);
      setCloudConnected(false);
      setSyncNotice(
        'Cloud sync ke liye Firebase Firestore Rules abhi band hain. Aap ka data is device par bilkul sahi save ho raha hai.'
      );
    } else {
      setSyncNotice(`Cloud sync notice: ${msg.replace(/\.+$/, '')}.`);
    }
  }, []);

  // Local-first handlers so Paisa Track and Life Locker ALWAYS work immediately,
  // and sync seamlessly to Firebase Firestore whenever rules allow it.
  const handleSavePrefs = useCallback(
    (next: FinancePrefs) => {
      setPrefs(next);
      saveLocalPrefs(next);
      if (user && !cloudLocked) {
        cloudSavePrefs(user.uid, next).catch(handleCloudError);
      }
    },
    [user, cloudLocked, handleCloudError]
  );

  const handleAddExpense = useCallback(
    (entry: ExpenseEntry) => {
      setExpenses((prev) => {
        const next = [entry, ...prev];
        saveLocalExpenses(next);
        return next;
      });
      if (user && !cloudLocked) {
        cloudSaveExpense(user.uid, entry).catch(handleCloudError);
      }
    },
    [user, cloudLocked, handleCloudError]
  );

  const handleDeleteExpense = useCallback(
    (id: string) => {
      setExpenses((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveLocalExpenses(next);
        return next;
      });
      if (user && !cloudLocked) {
        cloudDeleteExpense(user.uid, id).catch(handleCloudError);
      }
    },
    [user, cloudLocked, handleCloudError]
  );

  const handleAddLockerItem = useCallback(
    (item: LockerItem) => {
      setLockerItems((prev) => {
        const next = [item, ...prev];
        saveLocalLocker(next);
        return next;
      });
      if (user && !cloudLocked) {
        cloudSaveLockerItem(user.uid, item).catch(handleCloudError);
      }
    },
    [user, cloudLocked, handleCloudError]
  );

  const handleDeleteLockerItem = useCallback(
    (id: string) => {
      setLockerItems((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveLocalLocker(next);
        return next;
      });
      if (user && !cloudLocked) {
        cloudDeleteLockerItem(user.uid, id).catch(handleCloudError);
      }
    },
    [user, cloudLocked, handleCloudError]
  );

  const handleSelectTool = (toolId: ToolId) => {
    setActiveTool(toolId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const displayName = user?.displayName
    ? user.displayName.split(' ')[0]
    : user?.email
      ? user.email.split('@')[0]
      : '';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#11221E] dark:bg-[#0C1311] dark:text-[#E6EFEA]">
      {/* Sticky Compact Top Header */}
      <header className="sticky top-0 z-30 bg-[#F7F6F2]/92 dark:bg-[#0C1311]/92 backdrop-blur-md border-b border-[#11221E]/10 dark:border-[#E6EFEA]/10">
        <div className="max-w-[960px] mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0D6B58] dark:bg-[#5FD6B3] text-white dark:text-[#0C1311] font-bold text-lg flex items-center justify-center shrink-0">
              S
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold leading-tight truncate tracking-tight">
                  Sacha Saathi
                </h1>
              </div>
              <p className="hidden sm:block text-[11px] text-[#11221E]/55 dark:text-[#E6EFEA]/55 leading-none mt-0.5">
                Bilkul real &amp; seedhi madad — zero ads, zero jhoot
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {user && cloudConnected && !cloudLocked && (
              <span
                className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#0D6B58] dark:text-[#5FD6B3]"
                title="Real-time Firebase Cloud Sync active"
              >
                <Cloud className="w-3.5 h-3.5" />
                Live Sync
              </span>
            )}

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="p-2 rounded-lg border border-[#11221E]/12 dark:border-[#E6EFEA]/15 bg-white dark:bg-[#141E1B] hover:bg-[#F0EFE9] dark:hover:bg-white/10 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              data-testid="auth-button"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] hover:opacity-90 transition-opacity"
            >
              <UserIcon className="w-4 h-4 shrink-0" />
              <span className="max-w-[90px] truncate">{user ? displayName || 'Account' : 'Login'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Calm, helpful Cloud Rules Notice (never blocks local tools) */}
      {syncNotice && !noticeDismissed && (
        <div className="max-w-[960px] w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#C26512]/30 bg-[#C26512]/8 px-3.5 py-2.5 text-xs text-[#11221E] dark:text-[#E6EFEA]">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#C26512] dark:text-[#FFB866]" />
            <div className="flex-1 leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{syncNotice}</span>
              {cloudLocked && (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="font-semibold underline text-[#0D6B58] dark:text-[#5FD6B3] whitespace-nowrap"
                >
                  Firestore Rules Copy Karein
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setNoticeDismissed(true)}
              aria-label="Dismiss notice"
              className="p-0.5 rounded hover:bg-[#C26512]/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Active Tool Workspace */}
      <main className="flex-1 w-full max-w-[960px] mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-28">
        {activeTool === 'paisa' && (
          <PaisaTrackTool
            entries={expenses}
            prefs={prefs}
            onSavePrefs={handleSavePrefs}
            onAddEntry={handleAddExpense}
            onDeleteEntry={handleDeleteExpense}
            user={user}
            onRequireLogin={() => setAuthOpen(true)}
          />
        )}

        {activeTool === 'check' && (
          <RateCheckTool
            currency={prefs.currency}
            user={user}
            onRequireLogin={() => setAuthOpen(true)}
          />
        )}

        {activeTool === 'locker' && (
          <LifeLockerTool
            items={lockerItems}
            onAddItem={handleAddLockerItem}
            onDeleteItem={handleDeleteLockerItem}
            user={user}
            onRequireLogin={() => setAuthOpen(true)}
          />
        )}

        {activeTool === 'khana' && (
          <AajKaKhanaTool user={user} onRequireLogin={() => setAuthOpen(true)} />
        )}

        {activeTool === 'samjhao' && (
          <SamjhaoTool user={user} onRequireLogin={() => setAuthOpen(true)} />
        )}
      </main>

      {/* Fixed 5-Button Bottom Navigation Bar (Visible on Mobile & Desktop) */}
      <nav
        aria-label="Main tools navigation"
        className="fixed bottom-0 inset-x-0 z-30 bg-white/96 dark:bg-[#141E1B]/96 backdrop-blur-md border-t border-[#11221E]/10 dark:border-[#E6EFEA]/10 shadow-[0_-4px_20px_rgba(17,34,30,0.06)]"
      >
        <div className="max-w-[960px] mx-auto grid grid-cols-5">
          {TOOLS.map((tool) => {
            const Icon = TOOL_ICONS[tool.id];
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                data-testid={`nav-${tool.id}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelectTool(tool.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 transition-colors ${
                  isActive
                    ? 'text-[#0D6B58] dark:text-[#5FD6B3] bg-[#0D6B58]/[0.05] dark:bg-[#5FD6B3]/[0.07]'
                    : 'text-[#11221E]/60 dark:text-[#E6EFEA]/60 hover:text-[#11221E] dark:hover:text-[#E6EFEA]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[3px] rounded-b-full bg-[#0D6B58] dark:bg-[#5FD6B3]"
                  />
                )}
                <Icon className="w-5 h-5 shrink-0" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className="text-[11px] sm:text-xs font-semibold leading-tight text-center truncate w-full sm:hidden">
                  {tool.shortLabel}
                </span>
                <span className="hidden sm:block text-xs font-semibold leading-tight text-center truncate w-full">
                  {tool.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Firebase Auth Modal (Register / Login / Google / Firestore Rules helper) */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={user}
        cloudLocked={cloudLocked}
      />
    </div>
  );
}
