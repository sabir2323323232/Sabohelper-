import { useState, useMemo } from 'react';
import { Plus, Trash2, Search, Sparkles, Loader2, Lock } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { LockerItem } from '../../types';
import { CommunityComments } from '../CommunityComments';

interface LifeLockerToolProps {
  items: LockerItem[];
  onAddItem: (item: LockerItem) => void;
  onDeleteItem: (id: string) => void;
  user: User | null;
  onRequireLogin: () => void;
}

export function LifeLockerTool({
  items,
  onAddItem,
  onDeleteItem,
  user,
  onRequireLogin,
}: LifeLockerToolProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState('Personal');
  const [search, setSearch] = useState('');
  const [formError, setFormError] = useState('');

  const [question, setQuestion] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askResult, setAskResult] = useState('');
  const [askError, setAskError] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setFormError('Title aur maloomat dono likhna zaroori hai.');
      return;
    }
    setFormError('');
    onAddItem({
      id: `lock-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      content: content.trim(),
      tag,
      createdAt: Date.now(),
    });
    setTitle('');
    setContent('');
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAskLoading(true);
    setAskError('');
    setAskResult('');
    try {
      const res = await fetch('/api/ai/locker-ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), items }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Sawal ka jawab nahi mil saka.');
      setAskResult(data.text || '');
    } catch (err: unknown) {
      setAskError(err instanceof Error ? err.message : 'Error');
    } finally {
      setAskLoading(false);
    }
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.content.toLowerCase().includes(q) ||
        i.tag.toLowerCase().includes(q)
    );
  }, [items, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#0D6B58] dark:text-[#5FD6B3]">
            03 · Universal Life Locker
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#11221E] dark:text-[#E6EFEA] mt-0.5">
            Kuch Bhi Safe Rakhein, 1 Second Mein Dhoondein
          </h1>
          <p className="text-sm text-[#11221E]/70 dark:text-[#E6EFEA]/70 mt-1">
            Bill consumer numbers, dawai ke naam, warranties, notes — AI sirf aap ki saved cheezon se sach bolega.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60 shrink-0">
          <Lock className="w-3.5 h-3.5" />
          {user ? 'Private Firebase Sync' : 'Local Private (Login se sync hoga)'}
        </span>
      </div>

      {/* Ask Your Locker */}
      <form
        onSubmit={handleAsk}
        className="rounded-2xl bg-[#0D6B58]/8 dark:bg-[#5FD6B3]/10 border border-[#0D6B58]/20 dark:border-[#5FD6B3]/20 p-5 space-y-3"
      >
        <h2 className="text-sm font-bold text-[#0D6B58] dark:text-[#5FD6B3]">
          Apne Locker Se Sawal Poochein
        </h2>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder='e.g. "mera bijli consumer number kya hai?" ya "abbu ki dawai?"'
            className="flex-1 rounded-xl border border-[#0D6B58]/20 dark:border-[#5FD6B3]/25 bg-white dark:bg-[#0C1311] px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={askLoading || items.length === 0}
            className="px-5 py-2.5 rounded-xl bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
          >
            {askLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Poochein
          </button>
        </div>
        {askError && <p className="text-xs text-[#B9382C]">{askError}</p>}
        {askResult && (
          <div className="rounded-xl bg-white dark:bg-[#141E1B] p-4 text-sm whitespace-pre-wrap leading-relaxed">
            {askResult}
          </div>
        )}
      </form>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Drop Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-5 space-y-3.5"
        >
          <h2 className="text-base font-bold">Nayi Cheez Save Karein</h2>
          <div>
            <label htmlFor="lk-title" className="block text-xs font-medium mb-1">
              Title / Yaad rakhne wala naam *
            </label>
            <input
              id="lk-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. K-Electric Consumer #"
              className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="lk-tag" className="block text-xs font-medium mb-1">
              Tag
            </label>
            <select
              id="lk-tag"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2 text-sm"
            >
              <option value="Personal">Personal</option>
              <option value="Bills & IDs">Bills &amp; IDs</option>
              <option value="Medicine & Health">Medicine &amp; Health</option>
              <option value="Warranties">Warranties</option>
              <option value="Important Notes">Important Notes</option>
            </select>
          </div>
          <div>
            <label htmlFor="lk-content" className="block text-xs font-medium mb-1">
              Asli Maloomat / Number / Detail *
            </label>
            <textarea
              id="lk-content"
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Consumer number, dawai timing, receipt details, ya kuch bhi..."
              className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2 text-sm"
            />
          </div>
          {formError && <p className="text-xs text-[#B9382C]">{formError}</p>}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] text-sm font-semibold hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            Locker Mein Save Karein
          </button>
        </form>

        {/* Saved List */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#11221E]/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Apni saved cheezein search karein..."
              aria-label="Search locker"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-white dark:bg-[#141E1B] text-sm"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-8 text-center text-sm text-[#11221E]/60 dark:text-[#E6EFEA]/60">
              Abhi kuch save nahi hai. Koi bhi zaroori number, bill ya dawai detail add karein.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#C26512] dark:text-[#FFB866]">
                      {item.tag}
                    </p>
                    <h3 className="text-sm font-bold mt-0.5">{item.title}</h3>
                    <p className="text-sm text-[#11221E]/80 dark:text-[#E6EFEA]/80 mt-1 whitespace-pre-wrap break-words">
                      {item.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="p-1.5 rounded-lg text-[#B9382C]/80 hover:bg-[#B9382C]/10 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <CommunityComments
        toolId="locker"
        heading="Logon ke Organization Tips"
        placeholder="Aap konsi cheezein Life Locker mein save rakhte hain jo kaam aayi?"
        user={user}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
}
