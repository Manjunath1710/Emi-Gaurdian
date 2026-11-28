import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CurrencyCode,
  LoanRecord,
  LoanStatus,
  PaymentRecord,
  RepaymentPrediction,
  UserProfile,
} from '../types';
import { addMonthsISO, getTodayISO } from '../utils/finance';

export interface LoanInput {
  loanName: string;
  bankName: string;
  loanAmount: number;
  emiAmount: number;
  interestRate: number;
  startDate: string;
  dueDate: string;
  tenureMonths: number;
  status: LoanStatus;
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export async function ensureUserProfile(
  user: User,
  fullNameOverride?: string,
  currencyOverride?: CurrencyCode
): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const email = clampString(user.email || 'user@emiguardian.app', 160);
    const derivedName =
      fullNameOverride ||
      user.displayName ||
      email.split('@')[0] ||
      'EMI Guardian User';
    const fullName = clampString(derivedName, 100) || 'EMI Guardian User';
    const currency: CurrencyCode = currencyOverride || 'INR';

    await setDoc(userRef, {
      uid: user.uid,
      fullName,
      email,
      currency,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      fullName,
      email,
      currency,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  fullName: string,
  currency: CurrencyCode
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: clampString(fullName, 100) || 'EMI Guardian User',
      currency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addLoanWithInitialPayment(
  uid: string,
  input: LoanInput
): Promise<void> {
  const loanRef = doc(collection(db, 'loans'));
  const path = `loans/${loanRef.id}`;
  const cleanLoanName = clampString(input.loanName, 100);
  const cleanBankName = clampString(input.bankName, 100);
  const cleanTenure = Math.min(600, Math.max(1, Math.round(input.tenureMonths || 12)));

  try {
    const batch = writeBatch(db);
    batch.set(loanRef, {
      userId: uid,
      loanName: cleanLoanName,
      bankName: cleanBankName,
      loanAmount: Number(input.loanAmount),
      emiAmount: Number(input.emiAmount),
      interestRate: Number(input.interestRate),
      startDate: input.startDate,
      dueDate: input.dueDate,
      tenureMonths: cleanTenure,
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.status === 'Active') {
      const paymentRef = doc(collection(db, 'payments'));
      batch.set(paymentRef, {
        userId: uid,
        loanId: loanRef.id,
        loanName: cleanLoanName,
        bankName: cleanBankName,
        amount: Number(input.emiAmount),
        dueDate: input.dueDate,
        paidDate: '',
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLoanDetails(
  loanId: string,
  input: LoanInput,
  pendingPaymentsForLoan: PaymentRecord[]
): Promise<void> {
  const path = `loans/${loanId}`;
  const cleanLoanName = clampString(input.loanName, 100);
  const cleanBankName = clampString(input.bankName, 100);
  const cleanTenure = Math.min(600, Math.max(1, Math.round(input.tenureMonths || 12)));

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'loans', loanId), {
      loanName: cleanLoanName,
      bankName: cleanBankName,
      loanAmount: Number(input.loanAmount),
      emiAmount: Number(input.emiAmount),
      interestRate: Number(input.interestRate),
      startDate: input.startDate,
      dueDate: input.dueDate,
      tenureMonths: cleanTenure,
      status: input.status,
      updatedAt: serverTimestamp(),
    });

    // Keep the most immediate pending payment aligned with edited loan metadata
    const sortedPending = [...pendingPaymentsForLoan].sort((a, b) =>
      a.dueDate.localeCompare(b.dueDate)
    );
    sortedPending.forEach((payment, idx) => {
      batch.update(doc(db, 'payments', payment.id), {
        loanName: cleanLoanName,
        bankName: cleanBankName,
        amount: Number(input.emiAmount),
        dueDate: idx === 0 ? input.dueDate : payment.dueDate,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLoanAndPayments(
  loanId: string,
  relatedPayments: PaymentRecord[]
): Promise<void> {
  const path = `loans/${loanId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'loans', loanId));
    relatedPayments.forEach((payment) => {
      batch.delete(doc(db, 'payments', payment.id));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markPaymentAsPaid(
  uid: string,
  payment: PaymentRecord,
  parentLoan: LoanRecord | undefined,
  otherPendingForLoan: PaymentRecord[]
): Promise<void> {
  const path = `payments/${payment.id}`;
  const today = getTodayISO();

  try {
    const batch = writeBatch(db);

    batch.update(doc(db, 'payments', payment.id), {
      status: 'Paid',
      paidDate: today,
      updatedAt: serverTimestamp(),
    });

    if (parentLoan && parentLoan.status === 'Active') {
      const remainingPending = otherPendingForLoan
        .filter((p) => p.id !== payment.id && p.status === 'Pending')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

      if (remainingPending.length > 0) {
        batch.update(doc(db, 'loans', parentLoan.id), {
          dueDate: remainingPending[0].dueDate,
          updatedAt: serverTimestamp(),
        });
      } else {
        const nextDueDate = addMonthsISO(payment.dueDate, 1);
        batch.update(doc(db, 'loans', parentLoan.id), {
          dueDate: nextDueDate,
          updatedAt: serverTimestamp(),
        });
        const nextPaymentRef = doc(collection(db, 'payments'));
        batch.set(nextPaymentRef, {
          userId: uid,
          loanId: parentLoan.id,
          loanName: parentLoan.loanName,
          bankName: parentLoan.bankName,
          amount: parentLoan.emiAmount,
          dueDate: nextDueDate,
          paidDate: '',
          status: 'Pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCashflowPrediction(
  uid: string,
  prediction: RepaymentPrediction
): Promise<void> {
  const path = `cashflow/${uid}`;
  const ref = doc(db, 'cashflow', uid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        monthlyIncome: prediction.monthlyIncome,
        monthlyExpenses: prediction.monthlyExpenses,
        monthlyEmiCommitments: prediction.monthlyEmiCommitments,
        availableBalance: prediction.availableBalance,
        remainingPercent: prediction.remainingPercent,
        riskLevel: prediction.riskLevel,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        monthlyIncome: prediction.monthlyIncome,
        monthlyExpenses: prediction.monthlyExpenses,
        monthlyEmiCommitments: prediction.monthlyEmiCommitments,
        availableBalance: prediction.availableBalance,
        remainingPercent: prediction.remainingPercent,
        riskLevel: prediction.riskLevel,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
