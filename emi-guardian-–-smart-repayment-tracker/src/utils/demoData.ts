import { collection, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CurrencyCode, LoanRecord, PaymentRecord } from '../types';
import {
  addDaysISO,
  addMonthsISO,
  calculateRepaymentPrediction,
  getTodayISO,
} from './finance';

export async function loadDemoDataForUser(
  uid: string,
  currency: CurrencyCode,
  existingLoans: LoanRecord[],
  existingPayments: PaymentRecord[]
): Promise<void> {
  const today = getTodayISO();
  const isUsdFamily = currency !== 'INR';
  const scale = isUsdFamily ? 0.015 : 1;

  const roundAmount = (val: number) =>
    isUsdFamily ? Math.round((val * scale) / 10) * 10 : val;

  const demoLoans = [
    {
      loanName: 'Home Mortgage Loan',
      bankName: isUsdFamily ? 'Chase Bank' : 'HDFC Bank',
      loanAmount: roundAmount(3200000),
      emiAmount: roundAmount(24500),
      interestRate: 8.45,
      startDate: addMonthsISO(today, -14),
      dueDate: addDaysISO(today, 2), // Due within 3 days (Yellow Alert)
      tenureMonths: 180,
      status: 'Active' as const,
    },
    {
      loanName: 'Auto Financing Loan',
      bankName: isUsdFamily ? 'Wells Fargo' : 'ICICI Bank',
      loanAmount: roundAmount(750000),
      emiAmount: roundAmount(14800),
      interestRate: 9.15,
      startDate: addMonthsISO(today, -9),
      dueDate: addDaysISO(today, -3), // Overdue by 3 days (Red Alert)
      tenureMonths: 60,
      status: 'Active' as const,
    },
    {
      loanName: 'Education Loan',
      bankName: isUsdFamily ? 'Citibank' : 'State Bank of India',
      loanAmount: roundAmount(480000),
      emiAmount: roundAmount(9200),
      interestRate: 7.75,
      startDate: addMonthsISO(today, -6),
      dueDate: addDaysISO(today, 12), // Upcoming Pending
      tenureMonths: 60,
      status: 'Active' as const,
    },
    {
      loanName: 'Personal Equipment Loan',
      bankName: isUsdFamily ? 'Capital One' : 'Axis Bank',
      loanAmount: roundAmount(150000),
      emiAmount: roundAmount(5500),
      interestRate: 11.4,
      startDate: addMonthsISO(today, -4),
      dueDate: addDaysISO(today, 21), // Upcoming Pending
      tenureMonths: 36,
      status: 'Active' as const,
    },
  ];

  try {
    const batch = writeBatch(db);

    // Replace existing user loans & payments so demo loading is clean and idempotent
    existingPayments.forEach((p) => {
      batch.delete(doc(db, 'payments', p.id));
    });
    existingLoans.forEach((l) => {
      batch.delete(doc(db, 'loans', l.id));
    });

    let totalMonthlyEmi = 0;

    demoLoans.forEach((loan) => {
      totalMonthlyEmi += loan.emiAmount;
      const loanRef = doc(collection(db, 'loans'));

      batch.set(loanRef, {
        userId: uid,
        loanName: loan.loanName,
        bankName: loan.bankName,
        loanAmount: loan.loanAmount,
        emiAmount: loan.emiAmount,
        interestRate: loan.interestRate,
        startDate: loan.startDate,
        dueDate: loan.dueDate,
        tenureMonths: loan.tenureMonths,
        status: loan.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Current pending/overdue installment
      const currentPaymentRef = doc(collection(db, 'payments'));
      batch.set(currentPaymentRef, {
        userId: uid,
        loanId: loanRef.id,
        loanName: loan.loanName,
        bankName: loan.bankName,
        amount: loan.emiAmount,
        dueDate: loan.dueDate,
        paidDate: '',
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Past 2 months paid history for chart & payment history table
      [-1, -2].forEach((monthOffset) => {
        const pastDue = addMonthsISO(loan.dueDate, monthOffset);
        const pastPaid = addDaysISO(pastDue, -1);
        const histRef = doc(collection(db, 'payments'));
        batch.set(histRef, {
          userId: uid,
          loanId: loanRef.id,
          loanName: loan.loanName,
          bankName: loan.bankName,
          amount: loan.emiAmount,
          dueDate: pastDue,
          paidDate: pastPaid,
          status: 'Paid',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    });

    // Save sample cashflow profile (Medium Risk: ~19% remaining)
    const monthlyIncome = roundAmount(110000);
    const monthlyExpenses = roundAmount(35000);
    const prediction = calculateRepaymentPrediction(
      monthlyIncome,
      monthlyExpenses,
      totalMonthlyEmi
    );

    const cashflowRef = doc(db, 'cashflow', uid);
    const cashflowSnap = await getDoc(cashflowRef);
    const cashflowPayload = {
      userId: uid,
      monthlyIncome: prediction.monthlyIncome,
      monthlyExpenses: prediction.monthlyExpenses,
      monthlyEmiCommitments: prediction.monthlyEmiCommitments,
      availableBalance: prediction.availableBalance,
      remainingPercent: prediction.remainingPercent,
      riskLevel: prediction.riskLevel,
      updatedAt: serverTimestamp(),
    };

    if (cashflowSnap.exists()) {
      batch.update(cashflowRef, cashflowPayload);
    } else {
      batch.set(cashflowRef, cashflowPayload);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'loans/payments/cashflow');
  }
}
