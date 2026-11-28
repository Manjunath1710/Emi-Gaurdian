import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Landmark } from 'lucide-react';
import type { CurrencyCode, LoanRecord } from '../types';
import { formatCurrency, formatDisplayDate } from '../utils/finance';

interface LoansViewProps {
  loans: LoanRecord[];
  currency: CurrencyCode;
  onAddLoan: () => void;
  onEditLoan: (loan: LoanRecord) => void;
  onDeleteLoan: (loan: LoanRecord) => void;
}

export function LoansView({
  loans,
  currency,
  onAddLoan,
  onEditLoan,
  onDeleteLoan,
}: LoansViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Closed'>('All');

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans.filter((loan) => {
      if (statusFilter !== 'All' && loan.status !== statusFilter) return false;
      if (!q) return true;
      return (
        loan.loanName.toLowerCase().includes(q) ||
        loan.bankName.toLowerCase().includes(q)
      );
    });
  }, [loans, search, statusFilter]);

  const totalPrincipal = useMemo(
    () => filteredLoans.reduce((sum, l) => sum + l.loanAmount, 0),
    [filteredLoans]
  );

  const totalMonthlyEmi = useMemo(
    () =>
      filteredLoans
        .filter((l) => l.status === 'Active')
        .reduce((sum, l) => sum + l.emiAmount, 0),
    [filteredLoans]
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search loan or bank name..."
              aria-label="Search loans"
              className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Active', 'Closed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab
                    ? 'bg-white text-[#0F213E] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onAddLoan}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add New Loan
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Loans Shown</div>
          <div className="text-xl font-bold text-[#0F213E] font-mono-num mt-1">
            {filteredLoans.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Combined Loan Principal</div>
          <div className="text-xl font-bold text-[#0F213E] font-mono-num mt-1">
            {formatCurrency(totalPrincipal, currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Active Monthly EMI</div>
          <div className="text-xl font-bold text-emerald-700 font-mono-num mt-1">
            {formatCurrency(totalMonthlyEmi, currency)}
          </div>
        </div>
      </div>

      {/* Loans Table / Empty State */}
      {filteredLoans.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#0F213E] flex items-center justify-center mx-auto mb-3">
            <Landmark className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#0F213E]">
            {loans.length === 0 ? 'No loans added yet' : 'No matching loans found'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {loans.length === 0
              ? 'Add your home, car, education, or personal loans to start tracking monthly EMIs and due dates.'
              : 'Try adjusting your search query or status filter.'}
          </p>
          {loans.length === 0 && (
            <button
              type="button"
              onClick={onAddLoan}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add First Loan
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-6">Loan &amp; Bank</th>
                  <th className="py-3.5 px-4 text-right">Loan Amount</th>
                  <th className="py-3.5 px-4 text-right">Monthly EMI</th>
                  <th className="py-3.5 px-4 text-right">Interest</th>
                  <th className="py-3.5 px-4">Start Date</th>
                  <th className="py-3.5 px-4">Next Due Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLoans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50/70">
                    <td className="py-4 px-6">
                      <div className="font-semibold text-[#0F213E]">{loan.loanName}</div>
                      <div className="text-xs text-slate-500">
                        {loan.bankName} · {loan.tenureMonths} mo
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right font-mono-num text-slate-700">
                      {formatCurrency(loan.loanAmount, currency)}
                    </td>
                    <td className="py-4 px-4 text-right font-mono-num font-semibold text-[#0F213E]">
                      {formatCurrency(loan.emiAmount, currency)}
                    </td>
                    <td className="py-4 px-4 text-right font-mono-num text-slate-700">
                      {loan.interestRate.toFixed(2)}%
                    </td>
                    <td className="py-4 px-4 font-mono-num text-xs text-slate-600">
                      {formatDisplayDate(loan.startDate)}
                    </td>
                    <td className="py-4 px-4 font-mono-num text-xs text-slate-700 font-medium">
                      {formatDisplayDate(loan.dueDate)}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          loan.status === 'Active' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {loan.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onEditLoan(loan)}
                          aria-label={`Edit ${loan.loanName}`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F213E] hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLoan(loan)}
                          aria-label={`Delete ${loan.loanName}`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
