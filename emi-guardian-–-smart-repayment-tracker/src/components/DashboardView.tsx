import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Landmark,
  Wallet,
} from 'lucide-react';
import type {
  CashflowRecord,
  CurrencyCode,
  LoanRecord,
  NavSection,
  PaymentRecord,
} from '../types';
import {
  calculateRepaymentPrediction,
  formatCurrency,
  formatDisplayDate,
  getDaysDifference,
  getPaymentDisplayStatus,
  getTodayISO,
  isPaymentDueSoon,
} from '../utils/finance';
import { MonthlyEmiChart } from './MonthlyEmiChart';

interface DashboardViewProps {
  loans: LoanRecord[];
  payments: PaymentRecord[];
  cashflow: CashflowRecord | null;
  currency: CurrencyCode;
  busyPaymentId: string | null;
  onMarkPaid: (payment: PaymentRecord) => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onAddLoan: () => void;
  onLoadDemo: () => void;
}

export function DashboardView({
  loans,
  payments,
  cashflow,
  currency,
  busyPaymentId,
  onMarkPaid,
  onNavigate,
  onAddLoan,
  onLoadDemo,
}: DashboardViewProps) {
  const today = getTodayISO();

  const activeLoans = loans.filter((l) => l.status === 'Active');
  const totalMonthlyEmi = activeLoans.reduce((sum, l) => sum + l.emiAmount, 0);

  const paidPayments = payments.filter((p) => p.status === 'Paid');
  const totalAmountPaid = paidPayments.reduce((sum, p) => sum + p.amount, 0);

  const unpaidPayments = payments
    .filter((p) => p.status === 'Pending')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const overduePayments = unpaidPayments.filter((p) => p.dueDate < today);
  const dueSoonPayments = unpaidPayments.filter((p) => isPaymentDueSoon(p, today));
  const pendingTotalAmount = unpaidPayments.reduce((sum, p) => sum + p.amount, 0);

  const prediction = cashflow
    ? calculateRepaymentPrediction(
        cashflow.monthlyIncome,
        cashflow.monthlyExpenses,
        cashflow.monthlyEmiCommitments
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Late Payment & Due-Soon Alerts Section */}
      {(overduePayments.length > 0 || dueSoonPayments.length > 0) && (
        <section aria-label="Late Payment Alerts" className="space-y-3">
          {overduePayments.map((payment) => {
            const overdueDays = Math.abs(getDaysDifference(payment.dueDate, today));
            return (
              <div
                key={payment.id}
                className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-red-900">
                        Overdue EMI Alert: {payment.loanName}
                      </span>
                      <span className="text-xs font-semibold text-red-700">
                        · {overdueDays} {overdueDays === 1 ? 'day' : 'days'} overdue
                      </span>
                    </div>
                    <p className="text-xs text-red-800 mt-0.5">
                      {payment.bankName} · Due {formatDisplayDate(payment.dueDate)} ·{' '}
                      <span className="font-mono-num font-semibold">
                        {formatCurrency(payment.amount, currency)}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyPaymentId === payment.id}
                  onClick={() => onMarkPaid(payment)}
                  className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {busyPaymentId === payment.id ? 'Updating...' : 'Mark as Paid'}
                </button>
              </div>
            );
          })}

          {dueSoonPayments.map((payment) => {
            const daysLeft = getDaysDifference(payment.dueDate, today);
            const dueText =
              daysLeft === 0
                ? 'Due today'
                : `Due in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
            return (
              <div
                key={payment.id}
                className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-amber-950">
                        Upcoming EMI Reminder: {payment.loanName}
                      </span>
                      <span className="text-xs font-semibold text-amber-800">
                        · {dueText}
                      </span>
                    </div>
                    <p className="text-xs text-amber-900 mt-0.5">
                      {payment.bankName} · Due {formatDisplayDate(payment.dueDate)} ·{' '}
                      <span className="font-mono-num font-semibold">
                        {formatCurrency(payment.amount, currency)}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyPaymentId === payment.id}
                  onClick={() => onMarkPaid(payment)}
                  className="px-4 py-2 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {busyPaymentId === payment.id ? 'Updating...' : 'Mark as Paid'}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Empty State Onboarding Banner if User Has No Loans Yet */}
      {loans.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="text-lg font-bold text-[#0F213E]">
              Welcome to EMI Guardian
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-xl">
              Your loan portfolio is currently empty. Add your first loan manually or load our sample dataset to explore late-payment alerts, charts, and cash-flow risk prediction immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onLoadDemo}
              className="px-4 py-2.5 rounded-lg border border-emerald-600 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Load Sample Demo Data
            </button>
            <button
              type="button"
              onClick={onAddLoan}
              className="px-4 py-2.5 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Add First Loan
            </button>
          </div>
        </div>
      )}

      {/* 5 Key Metric Cards */}
      <section
        aria-label="Key Loan Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Loans</span>
            <Landmark className="w-4 h-4 text-[#0F213E]" />
          </div>
          <div className="mt-3 text-2xl font-bold text-[#0F213E] font-mono-num">
            {activeLoans.length}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {loans.length} total recorded
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Monthly EMI</span>
            <Wallet className="w-4 h-4 text-[#0F213E]" />
          </div>
          <div className="mt-3 text-2xl font-bold text-[#0F213E] font-mono-num">
            {formatCurrency(totalMonthlyEmi, currency)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Monthly commitment
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Upcoming EMIs</span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-3 text-2xl font-bold text-[#0F213E] font-mono-num">
            {unpaidPayments.length}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {dueSoonPayments.length > 0
              ? `${dueSoonPayments.length} due within 3 days`
              : 'Scheduled installments'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Amount Paid</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-700 font-mono-num">
            {formatCurrency(totalAmountPaid, currency)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {paidPayments.length} completed payments
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Payments</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                overduePayments.length > 0 ? 'text-red-600' : 'text-slate-400'
              }`}
            />
          </div>
          <div className="mt-3 text-2xl font-bold text-[#0F213E] font-mono-num">
            {formatCurrency(pendingTotalAmount, currency)}
          </div>
          <p
            className={`text-xs mt-1 ${
              overduePayments.length > 0 ? 'text-red-600 font-semibold' : 'text-slate-500'
            }`}
          >
            {overduePayments.length > 0
              ? `${overduePayments.length} overdue right now`
              : 'All pending on schedule'}
          </p>
        </div>
      </section>

      {/* Main Content Split: Chart + Repayment Difficulty Risk Card */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <MonthlyEmiChart loans={loans} payments={payments} currency={currency} />
        </div>

        {/* Smart Repayment Difficulty Prediction Snapshot */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0F213E]">
                Repayment Risk Status
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('predictor')}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                Open Predictor
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {prediction ? (
              <div className="mt-5 space-y-4">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-medium">
                    Available Monthly Balance
                  </div>
                  <div
                    className={`text-2xl font-bold font-mono-num mt-1 ${
                      prediction.availableBalance < 0
                        ? 'text-red-600'
                        : 'text-[#0F213E]'
                    }`}
                  >
                    {formatCurrency(prediction.availableBalance, currency)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono-num">
                    {prediction.remainingPercent}% of monthly income remaining
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-slate-600">Risk Classification</span>
                    <span
                      className={
                        prediction.riskLevel === 'LOW RISK'
                          ? 'text-emerald-700'
                          : prediction.riskLevel === 'MEDIUM RISK'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }
                    >
                      {prediction.riskLevel}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        prediction.riskLevel === 'LOW RISK'
                          ? 'bg-emerald-500'
                          : prediction.riskLevel === 'MEDIUM RISK'
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(12, Math.abs(prediction.remainingPercent))
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {prediction.suggestion}
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Enter your monthly income and expenses in the Smart Repayment Predictor to evaluate whether your current EMIs sit in a Low, Medium, or High risk zone.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('predictor')}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Run Cash-Flow Prediction
                </button>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Active Monthly EMI</span>
            <span className="font-mono-num font-semibold text-[#0F213E]">
              {formatCurrency(totalMonthlyEmi, currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Upcoming EMI Schedule Snapshot Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#0F213E]">
              Upcoming &amp; Recent EMI Payments
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick overview of your next due installments
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('payments')}
            className="text-xs font-semibold text-[#0F213E] hover:text-emerald-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            View All Payments
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No EMI payment records yet. Add an active loan to automatically schedule your first EMI.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-6">Loan &amp; Lender</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4 text-right">EMI Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {[...unpaidPayments, ...paidPayments]
                  .slice(0, 6)
                  .map((payment) => {
                    const displayStatus = getPaymentDisplayStatus(payment, today);
                    const dueSoon = isPaymentDueSoon(payment, today);

                    return (
                      <tr key={payment.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-6">
                          <div className="font-semibold text-[#0F213E]">{payment.loanName}</div>
                          <div className="text-xs text-slate-500">{payment.bankName}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-slate-700">
                          {formatDisplayDate(payment.dueDate)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#0F213E]">
                          {formatCurrency(payment.amount, currency)}
                        </td>
                        <td className="py-3.5 px-4">
                          {displayStatus === 'Paid' ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              Paid
                            </span>
                          ) : displayStatus === 'Overdue' ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              Overdue
                            </span>
                          ) : dueSoon ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                              <Clock className="w-4 h-4 shrink-0" />
                              Due Soon
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                              <Clock className="w-4 h-4 shrink-0" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {displayStatus === 'Paid' ? (
                            <span className="text-xs text-slate-400 font-mono-num">
                              Paid {formatDisplayDate(payment.paidDate)}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyPaymentId === payment.id}
                              onClick={() => onMarkPaid(payment)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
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
        )}
      </section>
    </div>
  );
}
