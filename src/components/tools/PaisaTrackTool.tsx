import { useState, useMemo } from 'react';
import { Mic, MicOff, Plus, Trash2, Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ExpenseEntry, FinancePrefs } from '../../types';
import {
  calculateSpendingSummary,
  formatCurrency,
  getDayKey,
  parseQuickExpenseInput,
} from '../../utils/finance';
import { CommunityComments } from '../CommunityComments';

interface PaisaTrackToolProps {
  entries: ExpenseEntry[];
  prefs: FinancePrefs;
  onSavePrefs: (next: FinancePrefs) => void;
  onAddEntry: (entry: ExpenseEntry) => void;
  onDeleteEntry: (id: string) => void;
  user: User | null;
  onRequireLogin: () => void;
}

export function PaisaTrackTool({
  entries,
  prefs,
  onSavePrefs,
  onAddEntry,
  onDeleteEntry,
  user,
  onRequireLogin,
}: PaisaTrackToolProps) {
  const [quickInput, setQuickInput] = useState('');
  const [parseError, setParseError] = useState('');
  const [listening, setListening] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(prefs.monthlyBudget));
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachText, setCoachText] = useState('');
  const [coachError, setCoachError] = useState('');

  const summary = useMemo(
    () => calculateSpendingSummary(entries, prefs.monthlyBudget),
    [entries, prefs.monthlyBudget]
  );

  const handleQuickAdd = (e: React.FormEvent, source: 'manual' | 'sms' | 'voice' = 'manual') => {
    e.preventDefault();
    const parsed = parseQuickExpenseInput(quickInput);
    if (!parsed) {
      setParseError('Clear amount likhein (maslan: "chai 150" ya bank SMS paste karein).');
      return;
    }
    setParseError('');
    const detectedSource: ExpenseEntry['source'] =
      quickInput.toLowerCase().includes('debited') || quickInput.toLowerCase().includes('pkr')
        ? 'sms'
        : source;

    onAddEntry({
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: parsed.title,
      amount: parsed.amount,
      category: parsed.category,
      source: detectedSource,
      dayKey: getDayKey(),
      createdAt: Date.now(),
    });
    setQuickInput('');
  };

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setParseError('Is browser mein voice input supported nahi hai. Neeche type ya SMS paste karein.');
      return;
    }
    const recognition = new SR();
    recognition.lang = 'en-PK';
    recognition.interimResults = false;
    setListening(true);
    setParseError('');
    recognition.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      if (spoken) setQuickInput(spoken);
    };
    recognition.onerror = () => {
      setListening(false);
      setParseError('Awaz saaf nahi sunai di. Dobara koshish karein.');
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleUpdateBudget = () => {
    const val = Math.max(0, Number(budgetDraft) || 0);
    onSavePrefs({ ...prefs, monthlyBudget: val });
  };

  const handleAskCoach = async () => {
    if (entries.length === 0) {
      setCoachError('Pehle apna asli kharcha add karein taake sahi mashwara mil sake.');
      return;
    }
    setCoachLoading(true);
    setCoachError('');
    try {
      const res = await fetch('/api/ai/paisa-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary,
          entries: entries.slice(0, 30),
          currency: prefs.currency,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'AI mashwara hasil nahi ho saka.');
      setCoachText(data.text || '');
    } catch (err: unknown) {
      setCoachError(err instanceof Error ? err.message : 'Error');
    } finally {
      setCoachLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#0D6B58] dark:text-[#5FD6B3]">
            01 · Zero-Effort Hisaab
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#11221E] dark:text-[#E6EFEA] mt-0.5">
            Mera Paisa Kahan Gaya?
          </h1>
          <p className="text-sm text-[#11221E]/70 dark:text-[#E6EFEA]/70 mt-1">
            Sirf &ldquo;chai 150&rdquo; likhein, bol dein, ya bank/EasyPaisa SMS paste karein — koi boring form nahi.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="monthly-budget" className="text-xs font-medium whitespace-nowrap">
            Monthly Budget:
          </label>
          <input
            id="monthly-budget"
            type="number"
            min="0"
            value={budgetDraft}
            onChange={(e) => setBudgetDraft(e.target.value)}
            onBlur={handleUpdateBudget}
            className="w-28 rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-white dark:bg-[#141E1B] px-2.5 py-1.5 text-xs font-numeric"
          />
        </div>
      </div>

      {/* Quick Entry */}
      <form
        onSubmit={(e) => handleQuickAdd(e)}
        className="rounded-2xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={quickInput}
            onChange={(e) => {
              setQuickInput(e.target.value);
              if (parseError) setParseError('');
            }}
            placeholder='Maslan: "chai paratha 220" ya "Alert: PKR 1,500 debited for Petrol"'
            aria-label="Quick expense or SMS input"
            className="flex-1 rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-4 py-3 text-sm"
          />
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={handleVoiceInput}
              aria-label="Speak expense"
              className={`px-3.5 py-3 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 ${
                listening
                  ? 'border-[#B9382C] bg-[#B9382C]/10 text-[#B9382C]'
                  : 'border-[#11221E]/15 dark:border-[#E6EFEA]/20 hover:bg-[#F0EFE9] dark:hover:bg-white/10'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="sm:hidden">Bolain</span>
            </button>
            <button
              type="submit"
              className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>
        {parseError && <p className="text-xs text-[#B9382C] dark:text-red-400">{parseError}</p>}
      </form>

      {/* Honest Numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-4">
          <p className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">Aaj ka Kharcha</p>
          <p className="text-xl sm:text-2xl font-bold font-numeric mt-1">
            {formatCurrency(summary.todayTotal, prefs.currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-4">
          <p className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">Is Mahine Total</p>
          <p className="text-xl sm:text-2xl font-bold font-numeric mt-1">
            {formatCurrency(summary.monthTotal, prefs.currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-4">
          <p className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">Mahine ka Andaza</p>
          <p
            className={`text-xl sm:text-2xl font-bold font-numeric mt-1 ${
              summary.willExceedBy > 0
                ? 'text-[#B9382C] dark:text-red-400'
                : 'text-[#0D6B58] dark:text-[#5FD6B3]'
            }`}
          >
            {formatCurrency(summary.projectedMonthTotal, prefs.currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-4">
          <p className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">Budget Bacha</p>
          <p
            className={`text-xl sm:text-2xl font-bold font-numeric mt-1 ${
              summary.remainingBudget < 0
                ? 'text-[#B9382C] dark:text-red-400'
                : 'text-[#0D6B58] dark:text-[#5FD6B3]'
            }`}
          >
            {formatCurrency(summary.remainingBudget, prefs.currency)}
          </p>
        </div>
      </div>

      {/* Honest Warning Line */}
      {summary.willExceedBy > 0 && entries.length > 0 && (
        <div className="rounded-xl bg-[#B9382C]/10 border border-[#B9382C]/25 p-4 text-sm text-[#B9382C] dark:text-red-300 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Seedhi baat: isi speed se mahine ke end mein aap apna budget{' '}
            <strong className="font-numeric">{formatCurrency(summary.willExceedBy, prefs.currency)}</strong>{' '}
            se cross kar jayenge.
          </p>
        </div>
      )}

      {/* AI Reality Check */}
      <div className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold">Seedhi Baat Reality Check</h2>
            <p className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">
              Sirf aap ke asli numbers dekh kar 3 honest mashware (koi fake data nahi).
            </p>
          </div>
          <button
            type="button"
            onClick={handleAskCoach}
            disabled={coachLoading || entries.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C26512] text-white dark:bg-[#FFB866] dark:text-[#0C1311] text-xs font-semibold hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            {coachLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Mera Hisaab Check Karein
          </button>
        </div>
        {coachError && <p className="text-xs text-[#B9382C]">{coachError}</p>}
        {coachText && (
          <div className="rounded-lg bg-[#F7F6F2] dark:bg-[#0C1311] p-4 text-sm whitespace-pre-wrap leading-relaxed">
            {coachText}
          </div>
        )}
      </div>

      {/* Expense List */}
      <div className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#11221E]/10 dark:border-[#E6EFEA]/10 flex justify-between items-center">
          <h2 className="text-sm font-bold">Aap ke Kharche ({entries.length})</h2>
          {summary.topCategory && (
            <span className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">
              Top: {summary.topCategory.name}
            </span>
          )}
        </div>
        {entries.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#11221E]/60 dark:text-[#E6EFEA]/60">
            Abhi koi fake entry nahi rakhi gayi. Upar apna pehla asli kharcha likhein.
          </p>
        ) : (
          <ul className="divide-y divide-[#11221E]/8 dark:divide-[#E6EFEA]/8">
            {entries.map((entry) => (
              <li key={entry.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{entry.title}</p>
                  <p className="text-xs text-[#11221E]/55 dark:text-[#E6EFEA]/55">
                    {entry.category} · {entry.dayKey} · {entry.source}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold font-numeric">
                    {formatCurrency(entry.amount, prefs.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Delete ${entry.title}`}
                    className="p-1.5 rounded-lg text-[#B9382C]/80 hover:bg-[#B9382C]/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CommunityComments
        toolId="paisa"
        heading="Logon ke Bachat Tajurbay"
        placeholder="Apna paisa bachane ka sacha tareeqa share karein..."
        user={user}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
}
