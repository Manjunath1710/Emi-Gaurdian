import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { CurrencyCode, LoanRecord, LoanStatus } from '../types';
import type { LoanInput } from '../services/firestoreService';
import { addMonthsISO, getTodayISO } from '../utils/finance';

interface LoanModalProps {
  open: boolean;
  editingLoan: LoanRecord | null;
  currency: CurrencyCode;
  busy: boolean;
  onClose: () => void;
  onSave: (input: LoanInput) => Promise<void>;
}

export function LoanModal({
  open,
  editingLoan,
  currency,
  busy,
  onClose,
  onSave,
}: LoanModalProps) {
  const today = getTodayISO();
  const [loanName, setLoanName] = useState('');
  const [bankName, setBankName] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [emiAmount, setEmiAmount] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [dueDate, setDueDate] = useState(addMonthsISO(today, 1));
  const [tenureMonths, setTenureMonths] = useState('24');
  const [status, setStatus] = useState<LoanStatus>('Active');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (editingLoan) {
      setLoanName(editingLoan.loanName);
      setBankName(editingLoan.bankName);
      setLoanAmount(String(editingLoan.loanAmount));
      setEmiAmount(String(editingLoan.emiAmount));
      setInterestRate(String(editingLoan.interestRate));
      setStartDate(editingLoan.startDate);
      setDueDate(editingLoan.dueDate);
      setTenureMonths(String(editingLoan.tenureMonths));
      setStatus(editingLoan.status);
    } else {
      setLoanName('');
      setBankName('');
      setLoanAmount('');
      setEmiAmount('');
      setInterestRate('8.5');
      setStartDate(today);
      setDueDate(addMonthsISO(today, 1));
      setTenureMonths('24');
      setStatus('Active');
    }
  }, [open, editingLoan, today]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = loanName.trim();
    const trimmedBank = bankName.trim();
    const parsedLoanAmount = Number(loanAmount);
    const parsedEmiAmount = Number(emiAmount);
    const parsedRate = Number(interestRate);
    const parsedTenure = Math.round(Number(tenureMonths));

    if (!trimmedName || trimmedName.length > 100) {
      setErrorMsg('Loan name must be between 1 and 100 characters.');
      return;
    }
    if (!trimmedBank || trimmedBank.length > 100) {
      setErrorMsg('Bank name must be between 1 and 100 characters.');
      return;
    }
    if (!Number.isFinite(parsedLoanAmount) || parsedLoanAmount <= 0 || parsedLoanAmount > 1000000000) {
      setErrorMsg('Enter a valid loan amount greater than 0.');
      return;
    }
    if (!Number.isFinite(parsedEmiAmount) || parsedEmiAmount <= 0 || parsedEmiAmount > 100000000) {
      setErrorMsg('Enter a valid monthly EMI amount greater than 0.');
      return;
    }
    if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      setErrorMsg('Interest rate must be between 0% and 100%.');
      return;
    }
    if (!Number.isFinite(parsedTenure) || parsedTenure < 1 || parsedTenure > 600) {
      setErrorMsg('Tenure must be between 1 and 600 months.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setErrorMsg('Please select valid start and due dates.');
      return;
    }

    await onSave({
      loanName: trimmedName,
      bankName: trimmedBank,
      loanAmount: parsedLoanAmount,
      emiAmount: parsedEmiAmount,
      interestRate: parsedRate,
      startDate,
      dueDate,
      tenureMonths: parsedTenure,
      status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="loan-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#0F213E] text-white">
          <h2 id="loan-modal-title" className="text-base font-semibold">
            {editingLoan ? 'Edit Loan Details' : 'Add New Loan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="loan-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Loan Name
              </label>
              <input
                id="loan-name"
                type="text"
                required
                maxLength={100}
                value={loanName}
                onChange={(e) => setLoanName(e.target.value)}
                placeholder="e.g., Home Loan"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>

            <div>
              <label htmlFor="bank-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bank / Lender Name
              </label>
              <input
                id="bank-name"
                type="text"
                required
                maxLength={100}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g., HDFC Bank"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="loan-amount" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Loan Amount ({currency})
              </label>
              <input
                id="loan-amount"
                type="number"
                required
                min={1}
                step="any"
                value={loanAmount}
                onChange={(e) => setLoanAmount(e.target.value)}
                placeholder="500000"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>

            <div>
              <label htmlFor="emi-amount" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Monthly EMI ({currency})
              </label>
              <input
                id="emi-amount"
                type="number"
                required
                min={1}
                step="any"
                value={emiAmount}
                onChange={(e) => setEmiAmount(e.target.value)}
                placeholder="15000"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>

            <div>
              <label htmlFor="interest-rate" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Interest Rate (% p.a.)
              </label>
              <input
                id="interest-rate"
                type="number"
                required
                min={0}
                max={100}
                step="0.01"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                placeholder="8.5"
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="start-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Start Date
              </label>
              <input
                id="start-date"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>

            <div>
              <label htmlFor="due-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Next EMI Due Date
              </label>
              <input
                id="due-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tenure-months" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tenure (Months)
              </label>
              <input
                id="tenure-months"
                type="number"
                required
                min={1}
                max={600}
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              />
            </div>

            <div>
              <label htmlFor="loan-status" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Loan Status
              </label>
              <select
                id="loan-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as LoanStatus)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
              >
                <option value="Active">Active</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Saving...' : editingLoan ? 'Save Changes' : 'Add Loan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
