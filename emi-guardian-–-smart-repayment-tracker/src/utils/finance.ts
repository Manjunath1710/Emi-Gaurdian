import type {
  CurrencyCode,
  DisplayPaymentStatus,
  PaymentRecord,
  RepaymentPrediction,
  RiskLevel,
} from '../types';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + days);
  return formatISODate(d);
}

export function addMonthsISO(dateStr: string, months: number): string {
  const d = parseISODate(dateStr);
  const targetDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(targetDay, maxDay));
  return formatISODate(d);
}

export function getDaysDifference(targetDateStr: string, fromDateStr: string = getTodayISO()): number {
  const target = parseISODate(targetDateStr);
  const from = parseISODate(fromDateStr);
  const diffMs = target.getTime() - from.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const d = parseISODate(dateStr);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getPaymentDisplayStatus(
  payment: Pick<PaymentRecord, 'status' | 'dueDate'>,
  todayStr: string = getTodayISO()
): DisplayPaymentStatus {
  if (payment.status === 'Paid') return 'Paid';
  if (payment.dueDate < todayStr) return 'Overdue';
  return 'Pending';
}

export function isPaymentDueSoon(
  payment: Pick<PaymentRecord, 'status' | 'dueDate'>,
  todayStr: string = getTodayISO()
): boolean {
  if (payment.status === 'Paid') return false;
  const diff = getDaysDifference(payment.dueDate, todayStr);
  return diff >= 0 && diff <= 3;
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const localeMap: Record<CurrencyCode, string> = {
    INR: 'en-IN',
    USD: 'en-US',
    EUR: 'en-IE',
    GBP: 'en-GB',
  };
  return new Intl.NumberFormat(localeMap[currency] || 'en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function calculateRepaymentPrediction(
  monthlyIncome: number,
  monthlyExpenses: number,
  monthlyEmiCommitments: number
): RepaymentPrediction {
  const safeIncome = Math.max(0, Number.isFinite(monthlyIncome) ? monthlyIncome : 0);
  const safeExpenses = Math.max(0, Number.isFinite(monthlyExpenses) ? monthlyExpenses : 0);
  const safeEmi = Math.max(0, Number.isFinite(monthlyEmiCommitments) ? monthlyEmiCommitments : 0);

  const availableBalance = safeIncome - safeExpenses - safeEmi;
  const remainingPercent =
    safeIncome > 0
      ? Number(((availableBalance / safeIncome) * 100).toFixed(1))
      : availableBalance >= 0
      ? 0
      : -100;

  let riskLevel: RiskLevel;
  let headline: string;
  let suggestion: string;
  let actionSteps: string[];

  if (availableBalance < 0 || remainingPercent < 10) {
    riskLevel = 'HIGH RISK';
    headline =
      availableBalance < 0
        ? 'Monthly Deficit Detected'
        : 'Tight Cash Buffer (< 10% Remaining)';
    suggestion =
      'Your EMI commitments may be difficult to manage. Review your expenses and consider contacting your lender.';
    const targetSurplus = safeIncome * 0.15;
    const gap = Math.max(0, Math.round(targetSurplus - availableBalance));
    actionSteps = [
      gap > 0
        ? `Trim discretionary spending by about ${gap.toLocaleString()} per month to restore a 15% safety buffer.`
        : 'Prioritize essential living costs and pause non-essential subscriptions immediately.',
      'Contact your lender early to ask about tenure extension or EMI date alignment if needed.',
      'Pay high-interest loans first or explore debt consolidation to lower monthly EMI outflow.',
    ];
  } else if (remainingPercent <= 30) {
    riskLevel = 'MEDIUM RISK';
    headline = 'Moderate Cushion (10%–30% Remaining)';
    suggestion = 'Reduce unnecessary expenses and maintain an emergency fund.';
    const targetLowRisk = Math.max(0, Math.round(safeIncome * 0.31 - availableBalance));
    actionSteps = [
      targetLowRisk > 0
        ? `Increasing monthly surplus by ${targetLowRisk.toLocaleString()} will move you into the Low Risk zone (>30%).`
        : 'Keep non-EMI expenses steady to preserve your repayment cushion.',
      'Set aside at least 3 months of total EMI obligations in a liquid emergency savings account.',
      'Enable auto-debit reminders 3 days before each EMI due date to prevent late fees.',
    ];
  } else {
    riskLevel = 'LOW RISK';
    headline = 'Healthy Repayment Margin (> 30% Remaining)';
    suggestion = 'Your current repayment plan looks manageable.';
    actionSteps = [
      'Direct a portion of your surplus toward loan principal prepayment to reduce total interest.',
      'Maintain an emergency reserve covering 3–6 months of EMIs and living expenses.',
      'Keep tracking new credit commitments so your EMI-to-income ratio stays comfortable.',
    ];
  }

  return {
    monthlyIncome: safeIncome,
    monthlyExpenses: safeExpenses,
    monthlyEmiCommitments: safeEmi,
    availableBalance,
    remainingPercent,
    riskLevel,
    headline,
    suggestion,
    actionSteps,
  };
}
