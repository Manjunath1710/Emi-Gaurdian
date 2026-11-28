import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type LoanStatus = 'Active' | 'Closed';

export type StoredPaymentStatus = 'Paid' | 'Pending';
export type DisplayPaymentStatus = 'Paid' | 'Pending' | 'Overdue';

export type RiskLevel = 'LOW RISK' | 'MEDIUM RISK' | 'HIGH RISK';

export type NavSection = 'dashboard' | 'loans' | 'payments' | 'predictor';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  currency: CurrencyCode;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LoanRecord {
  id: string;
  userId: string;
  loanName: string;
  bankName: string;
  loanAmount: number;
  emiAmount: number;
  interestRate: number;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  tenureMonths: number;
  status: LoanStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  loanId: string;
  loanName: string;
  bankName: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  paidDate: string; // YYYY-MM-DD or ''
  status: StoredPaymentStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CashflowRecord {
  userId: string;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyEmiCommitments: number;
  availableBalance: number;
  remainingPercent: number;
  riskLevel: RiskLevel;
  updatedAt?: Timestamp;
}

export interface RepaymentPrediction {
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyEmiCommitments: number;
  availableBalance: number;
  remainingPercent: number;
  riskLevel: RiskLevel;
  headline: string;
  suggestion: string;
  actionSteps: string[];
}
