import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Search,
} from 'lucide-react';
import type { CurrencyCode, PaymentRecord } from '../types';
import {
  formatCurrency,
  formatDisplayDate,
  getDaysDifference,
  getPaymentDisplayStatus,
  getTodayISO,
  isPaymentDueSoon,
} from '../utils/finance';

interface PaymentsViewProps {
  payments: PaymentRecord[];
  currency: CurrencyCode;
  busyPaymentId: string | null;
  onMarkPaid: (payment: PaymentRecord) => Promise<void>;
}

type PaymentFilter = 'all' | 'alerts' | 'pending' | 'paid';

export function PaymentsView({
  payments,
  currency,
  busyPaymentId,
  onMarkPaid,
}: PaymentsViewProps) {
  const [filter, setFilter] = useState<PaymentFilter>('all');
  const [search, setSearch] = useState('');
  const today = getTodayISO();

  const counts = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    let pending = 0;
    let paid = 0;

    payments.forEach((p) => {
      const status = getPaymentDisplayStatus(p, today);
      if (status === 'Paid') paid += 1;
      else if (status === 'Overdue') {
        overdue += 1;
        pending += 1;
      } else {
        pending += 1;
        if (isPaymentDueSoon(p, today)) dueSoon += 1;
      }
    });

    return { overdue, dueSoon, pending, paid, alerts: overdue + dueSoon };
  }, [payments, today]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...payments]
      .filter((p) => {
        const displayStatus = getPaymentDisplayStatus(p, today);
        const dueSoon = isPaymentDueSoon(p, today);

        if (filter === 'alerts' && !(displayStatus === 'Overdue' || dueSoon)) return false;
        if (filter === 'pending' && displayStatus === 'Paid') return false;
        if (filter === 'paid' && displayStatus !== 'Paid') return false;

        if (!q) return true;
        return (
          p.loanName.toLowerCase().includes(q) ||
          p.bankName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Put overdue & pending before paid, ordered chronologically
        const aPaid = a.status === 'Paid' ? 1 : 0;
        const bPaid = b.status === 'Paid' ? 1 : 0;
        if (aPaid !== bPaid) return aPaid - bPaid;
        return aPaid === 0
          ? a.dueDate.localeCompare(b.dueDate)
          : b.dueDate.localeCompare(a.dueDate);
      });
  }, [payments, filter, search, today]);

  return (
    <div className="space-y-6">
      {/* Late Payment Alert Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-red-800">Overdue EMIs</div>
            <div className="text-2xl font-bold text-red-900 font-mono-num mt-1">
              {counts.overdue}
            </div>
            <div className="text-xs text-red-700 mt-0.5">Immediate attention needed</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-red-100 text-red-700 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-amber-900">Due Within 3 Days</div>
            <div className="text-2xl font-bold text-amber-950 font-mono-num mt-1">
              {counts.dueSoon}
            </div>
            <div className="text-xs text-amber-800 mt-0.5">Upcoming reminder window</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-emerald-900">Completed Payments</div>
            <div className="text-2xl font-bold text-emerald-950 font-mono-num mt-1">
              {counts.paid}
            </div>
            <div className="text-xs text-emerald-800 mt-0.5">Recorded in payment history</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'all', label: `All (${payments.length})` },
            { id: 'alerts', label: `Alerts (${counts.alerts})` },
            { id: 'pending', label: `Pending (${counts.pending})` },
            { id: 'paid', label: `Paid History (${counts.paid})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as PaymentFilter)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-[#0F213E] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by loan or bank..."
            aria-label="Filter payments"
            className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
          />
        </div>
      </div>

      {/* Payments Table */}
      {filteredPayments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#0F213E] flex items-center justify-center mx-auto mb-3">
            <CalendarCheck2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#0F213E]">No matching payments</h3>
          <p className="text-sm text-slate-500 mt-1">
            {payments.length === 0
              ? 'Add an active loan to automatically generate upcoming EMI payment schedules.'
              : 'No EMI records match the selected filter.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-6">Loan &amp; Bank</th>
                  <th className="py-3.5 px-4">Due Date</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Paid Date</th>
                  <th className="py-3.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredPayments.map((payment) => {
                  const displayStatus = getPaymentDisplayStatus(payment, today);
                  const dueSoon = isPaymentDueSoon(payment, today);
                  const daysDiff = getDaysDifference(payment.dueDate, today);

                  const rowTint =
                    displayStatus === 'Overdue'
                      ? 'bg-red-50/40'
                      : dueSoon
                      ? 'bg-amber-50/40'
                      : '';

                  return (
                    <tr key={payment.id} className={`${rowTint} hover:bg-slate-50/80`}>
                      <td className="py-4 px-6">
                        <div className="font-semibold text-[#0F213E]">{payment.loanName}</div>
                        <div className="text-xs text-slate-500">{payment.bankName}</div>
                      </td>

                      <td className="py-4 px-4 font-mono-num text-xs text-slate-700">
                        {formatDisplayDate(payment.dueDate)}
                      </td>

                      <td className="py-4 px-4 text-right font-mono-num font-semibold text-[#0F213E]">
                        {formatCurrency(payment.amount, currency)}
                      </td>

                      <td className="py-4 px-4">
                        {displayStatus === 'Paid' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Paid
                          </span>
                        ) : displayStatus === 'Overdue' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            Overdue ({Math.abs(daysDiff)}d)
                          </span>
                        ) : dueSoon ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            {daysDiff === 0 ? 'Due Today' : `Due in ${daysDiff}d`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            Pending
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-4 font-mono-num text-xs text-slate-600">
                        {payment.paidDate ? formatDisplayDate(payment.paidDate) : '—'}
                      </td>

                      <td className="py-4 px-6 text-right">
                        {displayStatus === 'Paid' ? (
                          <span className="text-xs font-medium text-emerald-700">
                            Completed
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyPaymentId === payment.id}
                            onClick={() => onMarkPaid(payment)}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            {busyPaymentId === payment.id ? 'Saving...' : 'Mark as Paid'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
