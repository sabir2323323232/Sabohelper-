import { useState, useRef } from 'react';
import { Camera, FileText, Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { APP_IMAGES } from '../../services/storage';
import { CommunityComments } from '../CommunityComments';

interface SamjhaoToolProps {
  user: User | null;
  onRequireLogin: () => void;
}

export function SamjhaoTool({ user, onRequireLogin }: SamjhaoToolProps) {
  const [text, setText] = useState('');
  const [docType, setDocType] = useState('Auto-detect');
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

  const handleExplain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !image) {
      setError('Kaghaz/message ka text paste karein ya saaf photo upload karein.');
      return;
    }
    setLoading(true);
    setError('');
    setResult('');
    try {
      const res = await fetch('/api/ai/samjhao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          docType,
          imageBase64: image?.base64,
          mimeType: image?.mimeType,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Document samjha nahi ja saka.');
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
          src={APP_IMAGES.deskCalm}
          alt="Organized desk with document and reading glasses"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0C1311]/92 via-[#0C1311]/72 to-[#0C1311]/35"
          aria-hidden="true"
        />
        <div className="relative z-10 p-6 max-w-xl">
          <p className="text-xs font-semibold text-[#7DE8C8]">05 · Samjhao Mujhe</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Har Mushkil Kaghaz Ko Seedhi Urdu Mein Samjhein
          </h1>
          <p className="text-sm text-white/90 mt-1">
            Doctor report, bank SMS, rent contract ya bijli bill — asal matlab, chupa risk aur agla step.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleExplain}
        className="rounded-2xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-5 space-y-4"
      >
        <div>
          <label htmlFor="smj-text" className="block text-xs font-medium mb-1">
            Kaghaz / Message / Report ka Text Paste Karein
          </label>
          <textarea
            id="smj-text"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Koi bhi mushkil English message, bank notice, report value ya agreement paragraph paste karein..."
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
            {image ? 'Photo Badlein' : 'Report / Kaghaz Photo Upload'}
          </button>
          {image && (
            <span className="text-xs text-[#0D6B58] dark:text-[#5FD6B3] truncate max-w-[180px]">
              {image.name}
            </span>
          )}

          <select
            aria-label="Document type"
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="rounded-xl border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2.5 text-xs font-medium"
          >
            <option value="Auto-detect">Auto-detect</option>
            <option value="Medical Report / Parchi">Medical Report / Parchi</option>
            <option value="Bank SMS / Notice">Bank SMS / Notice</option>
            <option value="Rent / Job Contract">Rent / Job Contract</option>
            <option value="Utility Bill">Bijli / Gas Bill</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto sm:ml-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] text-sm font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            Seedhi Urdu Mein Samjhao
          </button>
        </div>

        <p className="text-[11px] text-[#11221E]/55 dark:text-[#E6EFEA]/55">
          Honest rule: Agar koi number ya lafz photo se wazeh nahi hoga to AI seedha bata dega — andaza nahi lagayega. Medical ya kanooni faisle se pehle doctor/wakeel se confirm zaroor karein.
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
        toolId="samjhao"
        heading="Logon ke Sawal & Tajurbay"
        placeholder="Is tool se koi kaghaz ya report samajhne mein kaise madad mili?"
        user={user}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
}
