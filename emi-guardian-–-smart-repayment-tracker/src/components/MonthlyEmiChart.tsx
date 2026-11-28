import { useMemo, useState } from 'react';
import type { CurrencyCode, LoanRecord, PaymentRecord } from '../types';
import { addMonthsISO, formatCurrency, getTodayISO } from '../utils/finance';

interface MonthlyEmiChartProps {
  loans: LoanRecord[];
  payments: PaymentRecord[];
  currency: CurrencyCode;
}

interface MonthBucket {
  key: string;
  label: string;
  paid: number;
  upcoming: number;
  overdue: number;
  total: number;
}

export function MonthlyEmiChart({ loans, payments, currency }: MonthlyEmiChartProps) {
  const [chartMode, setChartMode] = useState<'monthly' | 'byLoan'>('monthly');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const today = getTodayISO();

  const monthlyBuckets = useMemo<MonthBucket[]>(() => {
    const activeLoansMonthly = loans
      .filter((l) => l.status === 'Active')
      .reduce((sum, l) => sum + l.emiAmount, 0);

    const offsets = [-2, -1, 0, 1, 2, 3];
    return offsets.map((offset) => {
      const refDate = addMonthsISO(today, offset);
      const monthKey = refDate.slice(0, 7); // YYYY-MM
      const [y, m] = monthKey.split('-').map(Number);
      const label = new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      });

      const matchingPayments = payments.filter((p) => p.dueDate.startsWith(monthKey));

      let paid = 0;
      let overdue = 0;
      let upcoming = 0;

      matchingPayments.forEach((p) => {
        if (p.status === 'Paid') {
          paid += p.amount;
        } else if (p.dueDate < today) {
          overdue += p.amount;
        } else {
          upcoming += p.amount;
        }
      });

      // For future projection months without explicit payment docs yet, project active EMIs
      if (offset > 0 && matchingPayments.length === 0 && activeLoansMonthly > 0) {
        upcoming = activeLoansMonthly;
      }

      return {
        key: monthKey,
        label,
        paid,
        upcoming,
        overdue,
        total: paid + upcoming + overdue,
      };
    });
  }, [loans, payments, today]);

  const maxMonthlyTotal = useMemo(() => {
    const peak = Math.max(...monthlyBuckets.map((b) => b.total), 0);
    return peak > 0 ? peak * 1.15 : 1000;
  }, [monthlyBuckets]);

  const activeLoansSorted = useMemo(() => {
    return [...loans]
      .filter((l) => l.status === 'Active')
      .sort((a, b) => b.emiAmount - a.emiAmount);
  }, [loans]);

  const totalActiveEmi = useMemo(
    () => activeLoansSorted.reduce((sum, l) => sum + l.emiAmount, 0),
    [activeLoansSorted]
  );

  const activeBucket =
    monthlyBuckets.find((b) => b.key === hoveredMonth) ||
    monthlyBuckets.find((b) => b.key === today.slice(0, 7)) ||
    monthlyBuckets[2];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-base font-bold text-[#0F213E]">
            Monthly EMI Expenses
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {chartMode === 'monthly'
              ? '6-month repayment timeline combining paid, pending, and projected EMIs'
              : 'Share of your monthly EMI commitment across active loans'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setChartMode('monthly')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              chartMode === 'monthly'
                ? 'bg-white text-[#0F213E] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            6-Month Trend
          </button>
          <button
            type="button"
            onClick={() => setChartMode('byLoan')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              chartMode === 'byLoan'
                ? 'bg-white text-[#0F213E] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            By Loan
          </button>
        </div>
      </div>

      {loans.length === 0 && payments.length === 0 ? (
        <div className="h-56 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
          Add a loan or load demo data to view your monthly EMI expense chart.
        </div>
      ) : chartMode === 'monthly' ? (
        <div>
          {/* Summary readout strip for hovered/current month */}
          {activeBucket && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <div className="font-semibold text-[#0F213E]">
                {activeBucket.label} Total:{' '}
                <span className="font-mono-num">
                  {formatCurrency(activeBucket.total, currency)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-slate-600 font-mono-num">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                  Paid: {formatCurrency(activeBucket.paid, currency)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#1E3A6D] inline-block" />
                  Scheduled: {formatCurrency(activeBucket.upcoming, currency)}
                </span>
                {activeBucket.overdue > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                    Overdue: {formatCurrency(activeBucket.overdue, currency)}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Responsive Bar Chart */}
          <div className="h-52 flex items-end gap-3 sm:gap-5 pt-4 pb-2 border-b border-slate-200">
            {monthlyBuckets.map((bucket) => {
              const paidPct = (bucket.paid / maxMonthlyTotal) * 100;
              const upcomingPct = (bucket.upcoming / maxMonthlyTotal) * 100;
              const overduePct = (bucket.overdue / maxMonthlyTotal) * 100;
              const isCurrent = bucket.key === today.slice(0, 7);

              return (
                <div
                  key={bucket.key}
                  onMouseEnter={() => setHoveredMonth(bucket.key)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="flex-1 h-full flex flex-col items-center justify-end group cursor-pointer"
                >
                  <span className="text-[11px] font-mono-num text-slate-500 mb-1.5 truncate max-w-full">
                    {bucket.total > 0 ? formatCurrency(bucket.total, currency) : '—'}
                  </span>
                  <div className="w-full max-w-[52px] h-full flex flex-col justify-end rounded-t-md overflow-hidden bg-slate-100/80 transition-transform group-hover:-translate-y-0.5">
                    {overduePct > 0 && (
                      <div
                        style={{ height: `${Math.max(overduePct, 4)}%` }}
                        className="w-full bg-red-600 transition-all"
                        title={`Overdue: ${formatCurrency(bucket.overdue, currency)}`}
                      />
                    )}
                    {upcomingPct > 0 && (
                      <div
                        style={{ height: `${Math.max(upcomingPct, 4)}%` }}
                        className="w-full bg-[#1E3A6D] transition-all"
                        title={`Scheduled: ${formatCurrency(bucket.upcoming, currency)}`}
                      />
                    )}
                    {paidPct > 0 && (
                      <div
                        style={{ height: `${Math.max(paidPct, 4)}%` }}
                        className="w-full bg-emerald-500 transition-all"
                        title={`Paid: ${formatCurrency(bucket.paid, currency)}`}
                      />
                    )}
                  </div>
                  <span
                    className={`mt-2 text-xs font-medium whitespace-nowrap ${
                      isCurrent ? 'text-[#0F213E] font-bold' : 'text-slate-500'
                    }`}
                  >
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4 py-1">
          {activeLoansSorted.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-sm text-slate-500">
              No active loans to break down.
            </div>
          ) : (
            activeLoansSorted.map((loan, index) => {
              const share =
                totalActiveEmi > 0 ? Math.round((loan.emiAmount / totalActiveEmi) * 100) : 0;
              const barColors = [
                'bg-[#0F213E]',
                'bg-emerald-500',
                'bg-[#2B528C]',
                'bg-emerald-400',
              ];
              const barColor = barColors[index % barColors.length];

              return (
                <div key={loan.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="font-semibold text-[#0F213E] truncate pr-3">
                      {loan.loanName}{' '}
                      <span className="font-normal text-slate-500">· {loan.bankName}</span>
                    </div>
                    <div className="font-mono-num text-slate-700 shrink-0">
                      <span className="font-semibold">{formatCurrency(loan.emiAmount, currency)}</span>{' '}
                      <span className="text-slate-400">({share}%)</span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.max(share, 3)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
