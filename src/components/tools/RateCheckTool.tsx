import { useState, useRef } from 'react';
import { Camera, SearchCheck, Loader2, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { CommunityComments } from '../CommunityComments';

interface RateCheckToolProps {
  currency: string;
  user: User | null;
  onRequireLogin: () => void;
}

export function RateCheckTool({ currency, user, onRequireLogin }: RateCheckToolProps) {
  const [productName, setProductName] = useState('');
  const [askedPrice, setAskedPrice] = useState('');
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

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim() && !image) {
      setError('Product ka naam likhein ya us ki photo upload karein.');
      return;
    }
    setLoading(true);
    setError('');
    setResult('');
    try {
      const res = await fetch('/api/ai/rate-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: productName.trim(),
          askedPrice: askedPrice.trim(),
          currency,
          imageBase64: image?.base64,
          mimeType: image?.mimeType,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Check fail ho gaya.');
      setResult(data.text || '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Request fail ho gaya.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#0D6B58] dark:text-[#5FD6B3]">
          02 · Asli Rate &amp; Dhoka Check
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#11221E] dark:text-[#E6EFEA] mt-0.5">
          Cheez Lene Se Pehle Sach Check Karein
        </h1>
        <p className="text-sm text-[#11221E]/70 dark:text-[#E6EFEA]/70 mt-1">
          Photo kheench kar ya naam + puchi hui keemat likh kar dhoka, hidden sugar/chemicals aur andazatan rate check karein.
        </p>
      </div>

      <form
        onSubmit={handleCheck}
        className="rounded-2xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-5 space-y-4"
      >
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="rc-name" className="block text-xs font-medium mb-1">
              Product / Cheez ka Naam
            </label>
            <input
              id="rc-name"
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Packaged juice, headphones, cooking oil, phone..."
              className="w-full rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="rc-price" className="block text-xs font-medium mb-1">
              Dukandar ka Rate ({currency})
            </label>
            <input
              id="rc-price"
              type="number"
              min="0"
              value={askedPrice}
              onChange={(e) => setAskedPrice(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3.5 py-2.5 text-sm font-numeric"
            />
          </div>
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 text-xs font-semibold hover:bg-[#F0EFE9] dark:hover:bg-white/10"
          >
            <Camera className="w-4 h-4" />
            {image ? 'Photo Badlein' : 'Product / Label Photo Upload'}
          </button>
          {image && (
            <span className="text-xs text-[#0D6B58] dark:text-[#5FD6B3] truncate max-w-[220px]">
              {image.name}
            </span>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto sm:ml-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] text-sm font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <SearchCheck className="w-4 h-4" />}
            Sach Check Karein
          </button>
        </div>

        <p className="text-[11px] text-[#11221E]/55 dark:text-[#E6EFEA]/55 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0D6B58] dark:text-[#5FD6B3] shrink-0" />
          Imandari note: ye real-time dukan ka live rate nahi balki honest estimate + label review hoga.
        </p>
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
        toolId="check"
        heading="Real Market Rates & Dhoka Alerts"
        placeholder="Apne shehar ka asli rate ya kisi product ka sacha review likhein..."
        itemLabelPlaceholder="Product ka naam (optional, e.g. Cooking Oil 1L)"
        user={user}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
}
