import { useEffect, useState } from 'react';
import {
  Heart,
  MessageSquare,
  Send,
  ShieldAlert,
  Trash2,
  LogIn,
  Loader2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CommunityComment, ToolId } from '../types';
import { validateCommunityComment } from '../utils/moderation';
import {
  cloudDeleteComment,
  cloudPostComment,
  cloudToggleCommentLike,
  subscribeToolComments,
} from '../services/storage';

interface CommunityCommentsProps {
  toolId: ToolId;
  heading: string;
  placeholder: string;
  itemLabelPlaceholder?: string;
  user: User | null;
  onRequireLogin: () => void;
}

function formatTimeAgo(ms: number): string {
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'abhi';
  if (diffMin < 60) return `${diffMin}m pehle`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h pehle`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d pehle`;
}

export function CommunityComments({
  toolId,
  heading,
  placeholder,
  itemLabelPlaceholder,
  user,
  onRequireLogin,
}: CommunityCommentsProps) {
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState('');

  const [text, setText] = useState('');
  const [itemLabel, setItemLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  useEffect(() => {
    setLoading(true);
    setSyncError('');
    const unsub = subscribeToolComments(
      toolId,
      (list) => {
        setComments(list);
        setLoading(false);
      },
      (msg) => {
        setSyncError(msg);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [toolId]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');
    setActionNotice('');

    // Always run anti-link & anti-earning moderation FIRST (even before login prompt so rules are unmistakable!)
    const localCheck = validateCommunityComment(text);
    if (!localCheck.allowed) {
      setValidationError(localCheck.reason);
      return;
    }

    if (!user) {
      onRequireLogin();
      return;
    }

    setSubmitting(true);
    try {
      // Double-check server-side moderation as well
      const valRes = await fetch('/api/comments/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim() }),
      });
      if (!valRes.ok) {
        const valData = (await valRes.json()) as { reason?: string };
        setValidationError(valData.reason || 'Ye comment policy ke khilaf hai.');
        return;
      }

      const comment: CommunityComment = {
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        toolId,
        authorUid: user.uid,
        authorName: user.displayName || user.email?.split('@')[0] || 'User',
        text: text.trim(),
        itemLabel: itemLabel.trim().slice(0, 60) || undefined,
        likedBy: [],
        createdAt: Date.now(),
      };
      await cloudPostComment(comment);
      setText('');
      setItemLabel('');
      setActionNotice('Aap ka comment live post ho gaya.');
      setTimeout(() => setActionNotice(''), 2500);
    } catch (err: unknown) {
      setValidationError(
        err instanceof Error
          ? `Firebase error: ${err.message}`
          : 'Comment save nahi ho saka.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (comment: CommunityComment) => {
    if (!user) {
      onRequireLogin();
      return;
    }
    const already = comment.likedBy.includes(user.uid);
    try {
      await cloudToggleCommentLike(comment.id, user.uid, already);
    } catch (err: unknown) {
      setValidationError(
        err instanceof Error ? err.message : 'Like update nahi ho saka.'
      );
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await cloudDeleteComment(commentId);
    } catch (err: unknown) {
      setValidationError(
        err instanceof Error ? err.message : 'Comment delete nahi ho saka.'
      );
    }
  };

  return (
    <section
      className="mt-10 pt-8 border-t border-[#11221E]/10 dark:border-[#E6EFEA]/10 space-y-5"
      aria-label="Community comments"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#11221E] dark:text-[#E6EFEA] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#0D6B58] dark:text-[#5FD6B3]" aria-hidden="true" />
            {heading}
          </h2>
          <p className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60 mt-0.5">
            Real logon ke tajurbay (Live Firebase). Links, promotions aur earning comments bilkul block hain.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={onRequireLogin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#0D6B58]/30 dark:border-[#5FD6B3]/30 text-[#0D6B58] dark:text-[#5FD6B3] hover:bg-[#0D6B58]/8 w-fit whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            Comment / Like ke liye Login
          </button>
        )}
      </div>

      {/* Post Form */}
      <form
        onSubmit={handlePost}
        className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-4 sm:p-5 space-y-3"
      >
        {itemLabelPlaceholder && (
          <input
            type="text"
            value={itemLabel}
            onChange={(e) => setItemLabel(e.target.value)}
            placeholder={itemLabelPlaceholder}
            aria-label="Cheez ya dish ka naam (optional)"
            className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2 text-xs text-[#11221E] dark:text-[#E6EFEA]"
          />
        )}
        <textarea
          rows={2}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (validationError) setValidationError('');
          }}
          placeholder={placeholder}
          aria-label="Write a comment"
          className="w-full rounded-lg border border-[#11221E]/15 dark:border-[#E6EFEA]/20 bg-[#F7F6F2] dark:bg-[#0C1311] px-3 py-2.5 text-sm text-[#11221E] dark:text-[#E6EFEA]"
        />

        {validationError && (
          <div
            className="rounded-lg bg-[#B9382C]/10 border border-[#B9382C]/25 px-3 py-2 text-xs text-[#B9382C] dark:text-red-300 flex items-start gap-2"
            role="alert"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {actionNotice && (
          <p className="text-xs font-medium text-[#0D6B58] dark:text-[#5FD6B3]">{actionNotice}</p>
        )}

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-[11px] text-[#11221E]/50 dark:text-[#E6EFEA]/50">
            Zero links · Zero earning spam · Sirf sachay reviews
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D6B58] text-white dark:bg-[#5FD6B3] dark:text-[#0C1311] text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Post Comment
          </button>
        </div>
      </form>

      {syncError && (
        <div className="rounded-xl border border-[#C26512]/30 bg-[#C26512]/8 p-3.5 text-xs text-[#11221E] dark:text-[#E6EFEA] leading-relaxed">
          {syncError.toLowerCase().includes('permission') ? (
            <>
              Live comments abhi Firebase Console permissions ke intezar mein hain. Upar{' '}
              <span className="font-semibold">Account / Login</span> khol kar{' '}
              <span className="font-semibold">Firestore Rules</span> copy karke Publish karein to sab ke comments aur likes real-time chal jayenge.
            </>
          ) : (
            <>
              Real-time Firebase notice:{' '}
              <span className="font-medium">{syncError.replace(/\.+$/, '')}</span>.
            </>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-20 rounded-xl bg-[#EFEEE8] dark:bg-[#141E1B] animate-pulse"
            />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#11221E]/15 dark:border-[#E6EFEA]/15 p-6 text-center text-sm text-[#11221E]/60 dark:text-[#E6EFEA]/60">
          Abhi is section mein koi comment nahi hai. Pehla sacha tajurba share karein!
        </div>
      ) : (
        <div className="space-y-3">
          {comments.map((c) => {
            const liked = Boolean(user && c.likedBy.includes(user.uid));
            const canDelete = Boolean(user && c.authorUid === user.uid);
            return (
              <article
                key={c.id}
                className="rounded-xl bg-white dark:bg-[#141E1B] border border-[#11221E]/10 dark:border-[#E6EFEA]/10 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs text-[#11221E]/60 dark:text-[#E6EFEA]/60">
                    <span className="font-semibold text-[#11221E] dark:text-[#E6EFEA]">
                      {c.authorName}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{formatTimeAgo(c.createdAt)}</span>
                    {c.itemLabel && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-medium text-[#C26512] dark:text-[#FFB866]">
                          {c.itemLabel}
                        </span>
                      </>
                    )}
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      aria-label={`Delete comment by ${c.authorName}`}
                      className="p-1 text-[#B9382C]/75 hover:bg-[#B9382C]/10 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-[#11221E] dark:text-[#E6EFEA] leading-relaxed whitespace-pre-wrap">
                  {c.text}
                </p>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleLike(c)}
                    aria-label={liked ? 'Unlike comment' : 'Like comment'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      liked
                        ? 'bg-[#B9382C]/12 text-[#B9382C] dark:text-red-400'
                        : 'text-[#11221E]/65 dark:text-[#E6EFEA]/65 hover:bg-[#F0EFE9] dark:hover:bg-white/10'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                    <span className="font-numeric">{c.likedBy.length}</span>
                    <span>{liked ? 'Liked' : 'Like'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
