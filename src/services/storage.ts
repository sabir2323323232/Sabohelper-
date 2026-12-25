import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { CommunityComment, ExpenseEntry, FinancePrefs, LockerItem, ToolId } from '../types';

const EXPENSES_KEY = 'sacha_saathi_expenses_v1';
const LOCKER_KEY = 'sacha_saathi_locker_v1';
const PREFS_KEY = 'sacha_saathi_prefs_v1';
const THEME_KEY = 'sacha_saathi_theme_v1';

export const APP_IMAGES = {
  kitchenFresh: '/src/assets/images/sacha_kitchen_fresh_1798190859860.jpg',
  deskCalm: '/src/assets/images/sacha_desk_calm_1798190862013.jpg',
};

export function loadThemePref(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePref(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadLocalExpenses(): ExpenseEntry[] {
  try {
    const raw = localStorage.getItem(EXPENSES_KEY);
    return raw ? (JSON.parse(raw) as ExpenseEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalExpenses(items: ExpenseEntry[]): void {
  try {
    localStorage.setItem(EXPENSES_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadLocalLocker(): LockerItem[] {
  try {
    const raw = localStorage.getItem(LOCKER_KEY);
    return raw ? (JSON.parse(raw) as LockerItem[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalLocker(items: LockerItem[]): void {
  try {
    localStorage.setItem(LOCKER_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadLocalPrefs(): FinancePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { monthlyBudget: 35000, currency: 'Rs.' };
    const parsed = JSON.parse(raw) as Partial<FinancePrefs>;
    return {
      monthlyBudget: Math.max(0, Number(parsed.monthlyBudget) || 35000),
      currency: parsed.currency || 'Rs.',
    };
  } catch {
    return { monthlyBudget: 35000, currency: 'Rs.' };
  }
}

export function saveLocalPrefs(prefs: FinancePrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

// --- Real-Time Firebase Firestore Sync (User-private data) ---

export function subscribeUserPrivateData(
  userId: string,
  callbacks: {
    onExpenses: (items: ExpenseEntry[]) => void;
    onLocker: (items: LockerItem[]) => void;
    onPrefs: (prefs: FinancePrefs | null) => void;
    onError: (msg: string) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];
  const onErr = (err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Firebase sync error';
    callbacks.onError(msg);
  };

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', userId, 'expenses'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<ExpenseEntry, 'id'>), id: d.id }));
        callbacks.onExpenses(list);
      },
      onErr
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', userId, 'locker'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<LockerItem, 'id'>), id: d.id }));
        callbacks.onLocker(list);
      },
      onErr
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'users', userId, 'finance_prefs', 'main'),
      (snap) => {
        callbacks.onPrefs(snap.exists() ? (snap.data() as FinancePrefs) : null);
      },
      onErr
    )
  );

  return () => unsubs.forEach((fn) => fn());
}

export async function cloudSaveExpense(userId: string, entry: ExpenseEntry): Promise<void> {
  await setDoc(doc(db, 'users', userId, 'expenses', entry.id), entry);
}

export async function cloudDeleteExpense(userId: string, id: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'expenses', id));
}

export async function cloudSaveLockerItem(userId: string, item: LockerItem): Promise<void> {
  await setDoc(doc(db, 'users', userId, 'locker', item.id), item);
}

export async function cloudDeleteLockerItem(userId: string, id: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'locker', id));
}

export async function cloudSavePrefs(userId: string, prefs: FinancePrefs): Promise<void> {
  await setDoc(doc(db, 'users', userId, 'finance_prefs', 'main'), prefs, { merge: true });
}

// --- Real-Time Firebase Firestore Community Comments & Likes ---

export function subscribeToolComments(
  toolId: ToolId,
  onData: (comments: CommunityComment[]) => void,
  onError: (msg: string) => void
): () => void {
  const q = query(
    collection(db, 'comments'),
    where('toolId', '==', toolId),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Omit<CommunityComment, 'id'>;
          return {
            ...data,
            id: d.id,
            likedBy: Array.isArray(data.likedBy) ? data.likedBy : [],
          };
        })
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onData(list);
    },
    (err) => {
      onError(err instanceof Error ? err.message : 'Comments load nahi ho sake.');
    }
  );
}

export async function cloudPostComment(comment: CommunityComment): Promise<void> {
  await setDoc(doc(db, 'comments', comment.id), comment);
}

export async function cloudDeleteComment(id: string): Promise<void> {
  await deleteDoc(doc(db, 'comments', id));
}

export async function cloudToggleCommentLike(
  commentId: string,
  userId: string,
  alreadyLiked: boolean
): Promise<void> {
  await updateDoc(doc(db, 'comments', commentId), {
    likedBy: alreadyLiked ? arrayRemove(userId) : arrayUnion(userId),
  });
}
