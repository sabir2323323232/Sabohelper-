import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCommunityComment } from './moderation';
import { calculateSpendingSummary, parseQuickExpenseInput } from './finance';

test('validateCommunityComment blocks links, handles, phone numbers, and earning spam', () => {
  assert.equal(validateCommunityComment('Visit https://spam.com for money').allowed, false);
  assert.equal(validateCommunityComment('Check www.example.pk').allowed, false);
  assert.equal(validateCommunityComment('Join my channel t.me/bonus').allowed, false);
  assert.equal(validateCommunityComment('go to mysite dot com now').allowed, false);
  assert.equal(validateCommunityComment('Follow @myhandle for tricks').allowed, false);
  assert.equal(validateCommunityComment('Ghar bethe paisa kamao online!').allowed, false);
  assert.equal(validateCommunityComment('Easy daily income with zero investment').allowed, false);
  assert.equal(validateCommunityComment('Use my referral code for free bonus').allowed, false);
  assert.equal(validateCommunityComment('WhatsApp me for details').allowed, false);
  assert.equal(validateCommunityComment('Call 0300-1234567 for job').allowed, false);
});

test('validateCommunityComment allows honest everyday comments and dish reviews', () => {
  assert.equal(validateCommunityComment('Aaj daal anday banaya tha, bohot mazay ka bana!').allowed, true);
  assert.equal(validateCommunityComment('Is tarah Rs. 500 bache mere is hafte.').allowed, true);
  assert.equal(validateCommunityComment('Report samajhne mein bohat madad mili, shukriya.').allowed, true);
  assert.equal(validateCommunityComment('ok').allowed, false); // too short
});

test('parseQuickExpenseInput parses natural Urdu/English text and bank SMS formats', () => {
  const simple = parseQuickExpenseInput('chai samosa 180');
  assert.ok(simple);
  assert.equal(simple.amount, 180);
  assert.equal(simple.category, 'Khana & Grocery');

  const sms = parseQuickExpenseInput('Alert: PKR 2,450 debited for petrol pump');
  assert.ok(sms);
  assert.equal(sms.amount, 2450);
  assert.equal(sms.category, 'Safar & Petrol');

  assert.equal(parseQuickExpenseInput('hello world without price'), null);
  assert.equal(parseQuickExpenseInput('0'), null);
});

test('calculateSpendingSummary computes real daily average, projection, and top category', () => {
  const now = new Date('2026-12-10T12:00:00Z').getTime(); // day 10 of 31
  const summary = calculateSpendingSummary(
    [
      { id: '1', title: 'Groceries', amount: 3000, category: 'Khana & Grocery', source: 'manual', dayKey: '2026-12-10', createdAt: now },
      { id: '2', title: 'Petrol', amount: 2000, category: 'Safar & Petrol', source: 'sms', dayKey: '2026-12-05', createdAt: now },
      { id: '3', title: 'Old month', amount: 9000, category: 'Bills & Ghar', source: 'manual', dayKey: '2026-11-25', createdAt: now },
    ],
    12000,
    now
  );

  assert.equal(summary.todayTotal, 3000);
  assert.equal(summary.monthTotal, 5000);
  assert.equal(summary.avgPerDay, 500);
  assert.equal(summary.projectedMonthTotal, 15500); // 500 * 31
  assert.equal(summary.remainingBudget, 7000);
  assert.equal(summary.willExceedBy, 3500);
  assert.deepEqual(summary.topCategory, { name: 'Khana & Grocery', total: 3000 });
});
