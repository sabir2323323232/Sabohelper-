import type { ExpenseEntry } from '../types';

export function getDayKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatCurrency(amount: number, currency: string = 'Rs.'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${Math.round(safe).toLocaleString('en-US')}`;
}

export function inferCategory(text: string): string {
  const t = text.toLowerCase();
  if (/(chai|tea|coffee|roti|naan|biryani|food|khana|sabzi|milk|doodh|dahi|burger|pizza|lunch|dinner|breakfast|nashta|hotel|fruit|atta|cheeni|rice|chawal|oil|ghee)/.test(t)) {
    return 'Khana & Grocery';
  }
  if (/(petrol|diesel|fuel|rickshaw|riksha|careem|indrive|uber|bus|bike|car|fare|kiraya|travel|uber)/.test(t)) {
    return 'Safar & Petrol';
  }
  if (/(bill|bijli|electricity|gas|water|pani|internet|wifi|package|load|balance|mobile|recharge|rent|kiraya makan)/.test(t)) {
    return 'Bills & Ghar';
  }
  if (/(dawai|medicine|doctor|hospital|clinic|pharmacy|test|lab|tabiyat)/.test(t)) {
    return 'Sehat & Dawai';
  }
  if (/(shirt|kapr|joot|shoes|clothes|shopping|darzi)/.test(t)) {
    return 'Kapre & Shopping';
  }
  return 'Rozmarra';
}

export interface ParsedExpenseDraft {
  title: string;
  amount: number;
  category: string;
}

/**
 * Parses quick natural text (e.g. "chai 150", "Rs. 1,250 petrol", "debited PKR 3400 at Daraz")
 * without inventing data. Returns null if no clear positive amount exists.
 */
export function parseQuickExpenseInput(raw: string): ParsedExpenseDraft | null {
  const input = String(raw || '').trim();
  if (!input) return null;

  // Match PKR / Rs. prefixed amount first (common in Pakistani bank/wallet SMS)
  const currencyMatch = input.match(/(?:pkr|rs\.?|inr|₹|\$)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  let amount = 0;
  let cleaned = input;

  if (currencyMatch) {
    amount = Number(currencyMatch[1].replace(/,/g, ''));
    cleaned = input.replace(currencyMatch[0], ' ').trim();
  } else {
    // Fallback to standalone positive number
    const numMatch = input.match(/\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b/);
    if (!numMatch) return null;
    amount = Number(numMatch[1].replace(/,/g, ''));
    cleaned = input.replace(numMatch[0], ' ').trim();
  }

  if (!Number.isFinite(amount) || amount <= 0) return null;

  cleaned = cleaned
    .replace(/^[-:–,\s]+|[-:–,\s]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 80);

  const title = cleaned || 'Quick Kharcha';
  return {
    title,
    amount: Math.round(amount),
    category: inferCategory(input),
  };
}

export interface SpendingSummary {
  todayTotal: number;
  monthTotal: number;
  dayOfMonth: number;
  daysInMonth: number;
  avgPerDay: number;
  projectedMonthTotal: number;
  remainingBudget: number;
  willExceedBy: number;
  topCategory: { name: string; total: number } | null;
}

export function calculateSpendingSummary(
  entries: ExpenseEntry[],
  monthlyBudget: number,
  nowMs: number = Date.now()
): SpendingSummary {
  const now = new Date(nowMs);
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const todayKey = getDayKey(nowMs);
  const dayOfMonth = Math.max(1, now.getDate());
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let todayTotal = 0;
  let monthTotal = 0;
  const catMap = new Map<string, number>();

  for (const e of entries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    if (e.dayKey === todayKey) todayTotal += amt;
    if (e.dayKey.startsWith(monthPrefix)) {
      monthTotal += amt;
      catMap.set(e.category, (catMap.get(e.category) || 0) + amt);
    }
  }

  const avgPerDay = monthTotal / dayOfMonth;
  const projectedMonthTotal = Math.round(avgPerDay * daysInMonth);
  const safeBudget = Math.max(0, Number(monthlyBudget) || 0);
  const remainingBudget = safeBudget - monthTotal;
  const willExceedBy = Math.max(0, projectedMonthTotal - safeBudget);

  let topCategory: { name: string; total: number } | null = null;
  for (const [name, total] of catMap.entries()) {
    if (!topCategory || total > topCategory.total) {
      topCategory = { name, total };
    }
  }

  return {
    todayTotal: Math.round(todayTotal),
    monthTotal: Math.round(monthTotal),
    dayOfMonth,
    daysInMonth,
    avgPerDay: Math.round(avgPerDay),
    projectedMonthTotal,
    remainingBudget: Math.round(remainingBudget),
    willExceedBy: Math.round(willExceedBy),
    topCategory,
  };
}
