import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import type { CashflowRecord, CurrencyCode, LoanRecord, RepaymentPrediction } from '../types';
import { calculateRepaymentPrediction, formatCurrency } from '../utils/finance';

interface PredictorViewProps {
  loans: LoanRecord[];
  cashflow: CashflowRecord | null;
  currency: CurrencyCode;
  saving: boolean;
  onSavePrediction: (prediction: RepaymentPrediction) => Promise<void>;
}

export function PredictorView({
  loans,
  cashflow,
  currency,
  saving,
  onSavePrediction,
}: PredictorViewProps) {
  const activeMonthlyEmi = useMemo(
    () =>
      loans
        .filter((l) => l.status === 'Active')
        .reduce((sum, l) => sum + l.emiAmount, 0),
    [loans]
  );

  const [incomeInput, setIncomeInput] = useState<string>('100000');
  const [expensesInput, setExpensesInput] = useState<string>('35000');
  const [emiInput, setEmiInput] = useState<string>('0');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (cashflow) {
      setIncomeInput(String(cashflow.monthlyIncome));
      setExpensesInput(String(cashflow.monthlyExpenses));
      setEmiInput(String(cashflow.monthlyEmiCommitments));
    } else if (activeMonthlyEmi > 0) {
      setEmiInput(String(activeMonthlyEmi));
    }
  }, [cashflow, activeMonthlyEmi]);

  const parsedIncome = Math.max(0, Number(incomeInput) || 0);
  const parsedExpenses = Math.max(0, Number(expensesInput) || 0);
  const parsedEmi = Math.max(0, Number(emiInput) || 0);

  const prediction = useMemo(
    () => calculateRepaymentPrediction(parsedIncome, parsedExpenses, parsedEmi),
    [parsedIncome, parsedExpenses, parsedEmi]
  );

  const expensesPct =
    parsedIncome > 0 ? Math.min(100, Math.round((parsedExpenses / parsedIncome) * 100)) : 0;
  const emiPct =
    parsedIncome > 0 ? Math.min(100, Math.round((parsedEmi / parsedIncome) * 100)) : 0;
  const surplusPct = Math.max(0, 100 - expensesPct - emiPct);

  const handleSyncLoans = () => {
    setEmiInput(String(activeMonthlyEmi));
    setSavedNotice(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    await onSavePrediction(prediction);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3500);
  };

  const riskStyles = {
    'LOW RISK': {
      box: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-800',
      badge: 'bg-emerald-600 text-white',
      bar: 'bg-emerald-500',
      icon: CheckCircle2,
    },
    'MEDIUM RISK': {
      box: 'bg-amber-50 border-amber-200',
      text: 'text-amber-900',
      badge: 'bg-amber-500 text-white',
      bar: 'bg-amber-500',
      icon: AlertTriangle,
    },
    'HIGH RISK': {
      box: 'bg-red-50 border-red-200',
      text: 'text-red-900',
      badge: 'bg-red-600 text-white',
      bar: 'bg-red-600',
      icon: ShieldAlert,
    },
  }[prediction.riskLevel];

  const RiskIcon = riskStyles.icon;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Cash-Flow Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 h-fit"
      >
        <div>
          <h3 className="text-base font-bold text-[#0F213E]">
            Monthly Cash-Flow Inputs
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Enter your monthly take-home income, living expenses, and EMI obligations to calculate repayment difficulty risk.
          </p>
        </div>

        <div>
          <label htmlFor="cf-income" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Monthly Income ({currency})
          </label>
          <input
            id="cf-income"
            type="number"
            min={0}
            max={1000000000}
            step="any"
            required
            value={incomeInput}
            onChange={(e) => {
              setIncomeInput(e.target.value);
              setSavedNotice(false);
            }}
            className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
          />
        </div>

        <div>
          <label htmlFor="cf-expenses" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Monthly Living Expenses ({currency})
          </label>
          <input
            id="cf-expenses"
            type="number"
            min={0}
            max={1000000000}
            step="any"
            required
            value={expensesInput}
            onChange={(e) => {
              setExpensesInput(e.target.value);
              setSavedNotice(false);
            }}
            className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Include rent, groceries, utilities, insurance, and recurring household costs.
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="cf-emi" className="text-xs font-semibold text-slate-700">
              Total Monthly EMI Commitments ({currency})
            </label>
            <button
              type="button"
              onClick={handleSyncLoans}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Sync Active Loans ({formatCurrency(activeMonthlyEmi, currency)})
            </button>
          </div>
          <input
            id="cf-emi"
            type="number"
            min={0}
            max={1000000000}
            step="any"
            required
            value={emiInput}
            onChange={(e) => {
              setEmiInput(e.target.value);
              setSavedNotice(false);
            }}
            className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-[#0F213E]"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving to Firestore...' : 'Save Cash-Flow Assessment'}
          </button>

          {savedNotice && (
            <p className="mt-2.5 text-xs font-semibold text-emerald-700 text-center">
              Cash-flow prediction saved to your profile.
            </p>
          )}
        </div>
      </form>

      {/* Right Prediction Output & Risk Indicator */}
      <div className="lg:col-span-7 space-y-6">
        <div className={`border rounded-xl p-6 ${riskStyles.box}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-white/80 border border-black/5 flex items-center justify-center shrink-0">
                <RiskIcon className={`w-6 h-6 ${riskStyles.text}`} />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${riskStyles.badge}`}>
                    {prediction.riskLevel}
                  </span>
                  <span className={`text-sm font-bold ${riskStyles.text}`}>
                    {prediction.headline}
                  </span>
                </div>
                <p className={`text-sm mt-2 leading-relaxed ${riskStyles.text}`}>
                  {prediction.suggestion}
                </p>
              </div>
            </div>
          </div>

          {/* Remaining Income Progress Bar */}
          <div className="mt-6 bg-white/80 border border-black/5 rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-slate-700">
                Available Balance After Expenses &amp; EMIs
              </span>
              <span
                className={`text-lg font-bold font-mono-num ${
                  prediction.availableBalance < 0 ? 'text-red-700' : 'text-[#0F213E]'
                }`}
              >
                {formatCurrency(prediction.availableBalance, currency)}{' '}
                <span className="text-xs font-medium text-slate-500">
                  ({prediction.remainingPercent}% of income)
                </span>
              </span>
            </div>

            <div className="h-3.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${riskStyles.bar}`}
                style={{
                  width: `${
                    prediction.availableBalance <= 0
                      ? 6
                      : Math.min(100, Math.max(8, prediction.remainingPercent))
                  }%`,
                }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>High Risk (&lt;10% or negative)</span>
              <span>Medium Risk (10%–30%)</span>
              <span>Low Risk (&gt;30%)</span>
            </div>
          </div>
        </div>

        {/* Income Allocation Breakdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0F213E]" />
            <h3 className="text-base font-bold text-[#0F213E]">
              Monthly Income Allocation
            </h3>
          </div>

          <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden flex">
            {expensesPct > 0 && (
              <div
                style={{ width: `${expensesPct}%` }}
                className="bg-slate-600 h-full"
                title={`Expenses: ${expensesPct}%`}
              />
            )}
            {emiPct > 0 && (
              <div
                style={{ width: `${emiPct}%` }}
                className="bg-[#0F213E] h-full"
                title={`EMIs: ${emiPct}%`}
              />
            )}
            {surplusPct > 0 && (
              <div
                style={{ width: `${surplusPct}%` }}
                className="bg-emerald-500 h-full"
                title={`Available Surplus: ${surplusPct}%`}
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" />
                Living Expenses
              </div>
              <div className="text-base font-bold font-mono-num text-[#0F213E] mt-1">
                {formatCurrency(parsedExpenses, currency)}
              </div>
              <div className="text-xs font-mono-num text-slate-500">{expensesPct}% of income</div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F213E] inline-block" />
                Monthly EMIs
              </div>
              <div className="text-base font-bold font-mono-num text-[#0F213E] mt-1">
                {formatCurrency(parsedEmi, currency)}
              </div>
              <div className="text-xs font-mono-num text-slate-500">{emiPct}% of income</div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                Available Balance
              </div>
              <div
                className={`text-base font-bold font-mono-num mt-1 ${
                  prediction.availableBalance < 0 ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(prediction.availableBalance, currency)}
              </div>
              <div className="text-xs font-mono-num text-slate-500">
                {prediction.remainingPercent}% remaining
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-bold text-[#0F213E] uppercase tracking-wider mb-2.5">
              Recommended Actions
            </h4>
            <ul className="space-y-2 text-sm text-slate-600">
              {prediction.actionSteps.map((step) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 shrink-0" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
