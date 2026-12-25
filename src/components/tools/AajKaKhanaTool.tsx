import { useState, useRef } from 'react';
import { Camera, Utensils, Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { APP_IMAGES } from '../../services/storage';
import { CommunityComments } from '../CommunityComments';

interface AajKaKhanaToolProps {
  user: User | null;
  onRequireLogin: () => void;
}

export function AajKaKhanaTool({ user, onRequireLogin }: AajKaKhanaToolProps) {
  const [ingredients, setIngredients] = useState('');
  const [timeLimit, setTimeLimit] = useState('15-20 min');
  const [image, setImage] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage({ base64: reader.result, mimeType: file.type || 'image/jpeg', name: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSuggest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingredients.trim() && !image) {
      setError('Ghar mein mojood sabzi/samaan likhein ya fridge ki photo upload karein.');
      return;
    }
    setLoading(true);
    setError('');
    setResult('');
    try {
      const res = await fetch('/api/ai/khana-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredients: ingredients.trim(),
          timeLimit,
          imageBase64: image?.base64,
          mimeType: image?.mimeType,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Recipe suggestion fail ho gayi.');
      setResult(data.text || '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative rounded-2xl overflow-hidden border border-[#11221E]/10 dark:border-[#E6EFEA]/10 min-h-[168px] flex items-end">
        <img
          src={APP_IMAGES.kitchenFresh}
          alt="Fresh everyday kitchen ingredients"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0C1311]/92 via-[#0C1311]/72 to-[#0C1311]/35"
          aria-hidden="true"
        />
        <div className="relative z-10 p-6 max-w-xl">
          <p className="text-xs font-semibold text-[#FFCA85]">04 · Roz Ka Khana</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Ghar Ke Samaan Se Aaj Kya Banega?
          </h1>
          <p className="text-sm text-white/90 mt-1">
            Jo cheezein kitchen/fridge mein pari hain unhi se 3 asaan aur sasti dishes banayein.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSuggest}
        className="rounded-2xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-5 space-y-4"
      >
        <div>
          <label htmlFor="kh-ing" className="block text-xs font-medium mb-1">
            Ghar mein kya kya mojood hai?
          </label>
          <textarea
            id="kh-ing"
            rows={3}
            value={ingredients}
            onChange={(e) => setIngredients(e.target.value)}
            placeholder="e.g. aloo, pyaaz, 3 anday, tamatar, daal masoor, dahi..."
            className="w-full rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 text-xs font-semibold hover:bg-[#F0EFE9] dark:hover:bg-white/10"
          >
            <Camera className="w-4 h-4" />
            {image ? 'Photo Badlein' : 'Fridge / Sabzi Photo Upload'}
          </button>
          {image && (
            <span className="text-xs text-[#0D6B58] dark:text-[#5FD6B3] truncate max-w-[180px]">
              {image.name}
            </span>
          )}

          <select
            aria-label="Cooking time"
            value={timeLimit}
            onChange={(e) => setTimeLimit(e.target.value)}
            className="rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2.5 text-xs font-medium"
          >
            <option value="10-15 min">10–15 min (Jaldi)</option>
            <option value="15-20 min">15–20 min</option>
            <option value="30-45 min">30–45 min (Full meal)</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto sm:ml-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#C26512] text-white dark:bg-[#FFB866] dark:text-[#0C1311] text-sm font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Utensils className="w-4 h-4" />}
            3 Dishes Batayein
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl bg-[#B9382C]/10 border border-[#B9382C]/25 p-4 text-sm text-[#B9382C] dark:text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-2xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-6 text-sm whitespace-pre-wrap leading-relaxed">
          {result}
        </div>
      )}

      <CommunityComments
        toolId="khana"
        heading="Pasandida Khanay & Logon ke Comments"
        placeholder="Jo khana aap ko pasand aya ya ghar mein try kiya us ke bare mein likhein..."
        itemLabelPlaceholder="Khane / Dish ka naam (e.g. Aloo Anda Bhujia)"
        user={user}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
}
