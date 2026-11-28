import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { Database, Menu, Plus } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  addLoanWithInitialPayment,
  deleteLoanAndPayments,
  ensureUserProfile,
  markPaymentAsPaid,
  saveCashflowPrediction,
  updateLoanDetails,
  updateUserProfileSettings,
  type LoanInput,
} from './services/firestoreService';
import { loadDemoDataForUser } from './utils/demoData';
import {
  getPaymentDisplayStatus,
  getTodayISO,
  isPaymentDueSoon,
} from './utils/finance';
import type {
  CashflowRecord,
  CurrencyCode,
  LoanRecord,
  NavSection,
  PaymentRecord,
  RepaymentPrediction,
  UserProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { LoansView } from './components/LoansView';
import { PaymentsView } from './components/PaymentsView';
import { PredictorView } from './components/PredictorView';
import { LoanModal } from './components/LoanModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FirebaseGuideModal } from './components/FirebaseGuideModal';

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [cashflow, setCashflow] = useState<CashflowRecord | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // Modals & Busy States
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [savingLoan, setSavingLoan] = useState(false);

  const [loanToDelete, setLoanToDelete] = useState<LoanRecord | null>(null);
  const [deletingLoan, setDeletingLoan] = useState(false);

  const [demoConfirmOpen, setDemoConfirmOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [savingCashflow, setSavingCashflow] = useState(false);

  // 1. Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const userProf = await ensureUserProfile(firebaseUser);
          setProfile(userProf);
        } catch (err) {
          console.error(err);
        }
      } else {
        setProfile(null);
        setLoans([]);
        setPayments([]);
        setCashflow(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // 2. Real-time Firestore Listeners (only active when authenticated)
  useEffect(() => {
    if (!authReady || !user) return;
    setDataLoading(true);

    const unsubUser = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }
    );

    const loansQuery = query(
      collection(db, 'loans'),
      where('userId', '==', user.uid)
    );
    const unsubLoans = onSnapshot(
      loansQuery,
      (snapshot) => {
        const items: LoanRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LoanRecord, 'id'>),
        }));
        items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        setLoans(items);
        setDataLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'loans');
      }
    );

    const paymentsQuery = query(
      collection(db, 'payments'),
      where('userId', '==', user.uid)
    );
    const unsubPayments = onSnapshot(
      paymentsQuery,
      (snapshot) => {
        const items: PaymentRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PaymentRecord, 'id'>),
        }));
        setPayments(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'payments');
      }
    );

    const unsubCashflow = onSnapshot(
      doc(db, 'cashflow', user.uid),
      (snap) => {
        if (snap.exists()) {
          setCashflow(snap.data() as CashflowRecord);
        } else {
          setCashflow(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `cashflow/${user.uid}`);
      }
    );

    return () => {
      unsubUser();
      unsubLoans();
      unsubPayments();
      unsubCashflow();
    };
  }, [authReady, user]);

  const currency: CurrencyCode = profile?.currency || 'INR';
  const today = getTodayISO();

  const alertCount = useMemo(() => {
    return payments.filter((p) => {
      const status = getPaymentDisplayStatus(p, today);
      return status === 'Overdue' || isPaymentDueSoon(p, today);
    }).length;
  }, [payments, today]);

  const handleSaveLoan = async (input: LoanInput) => {
    if (!user) return;
    setSavingLoan(true);
    try {
      if (editingLoan) {
        const pendingForLoan = payments.filter(
          (p) => p.loanId === editingLoan.id && p.status === 'Pending'
        );
        await updateLoanDetails(editingLoan.id, input, pendingForLoan);
      } else {
        await addLoanWithInitialPayment(user.uid, input);
      }
      setLoanModalOpen(false);
      setEditingLoan(null);
    } finally {
      setSavingLoan(false);
    }
  };

  const handleConfirmDeleteLoan = async () => {
    if (!loanToDelete) return;
    setDeletingLoan(true);
    try {
      const relatedPayments = payments.filter((p) => p.loanId === loanToDelete.id);
      await deleteLoanAndPayments(loanToDelete.id, relatedPayments);
      setLoanToDelete(null);
    } finally {
      setDeletingLoan(false);
    }
  };

  const handleMarkPaid = async (payment: PaymentRecord) => {
    if (!user) return;
    setBusyPaymentId(payment.id);
    try {
      const parentLoan = loans.find((l) => l.id === payment.loanId);
      const otherPending = payments.filter(
        (p) => p.loanId === payment.loanId && p.id !== payment.id && p.status === 'Pending'
      );
      await markPaymentAsPaid(user.uid, payment, parentLoan, otherPending);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleSavePrediction = async (prediction: RepaymentPrediction) => {
    if (!user) return;
    setSavingCashflow(true);
    try {
      await saveCashflowPrediction(user.uid, prediction);
    } finally {
      setSavingCashflow(false);
    }
  };

  const handleLoadDemoTrigger = () => {
    if (loans.length > 0 || payments.length > 0) {
      setDemoConfirmOpen(true);
    } else {
      void executeLoadDemo();
    }
  };

  const executeLoadDemo = async () => {
    if (!user) return;
    setLoadingDemo(true);
    try {
      await loadDemoDataForUser(user.uid, currency, loans, payments);
      setDemoConfirmOpen(false);
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleChangeCurrency = async (nextCurrency: CurrencyCode) => {
    if (!user || !profile) return;
    await updateUserProfileSettings(user.uid, profile.fullName, nextCurrency);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const sectionMeta: Record<NavSection, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Financial Dashboard',
      subtitle: 'Active loans, upcoming EMI alerts, and monthly repayment overview',
    },
    loans: {
      title: 'Loan Management',
      subtitle: 'Add, edit, and organize your active and closed loan accounts',
    },
    payments: {
      title: 'EMI Payment Tracker',
      subtitle: 'Monitor due dates, resolve late alerts, and track payment history',
    },
    predictor: {
      title: 'Smart Repayment Predictor',
      subtitle: 'Assess monthly cash flow and predict repayment difficulty risk',
    },
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">
          Loading EMI Guardian...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen onOpenGuide={() => setGuideOpen(true)} />
        <FirebaseGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeSection={activeSection}
        alertCount={alertCount}
        profile={profile}
        currency={currency}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectSection={setActiveSection}
        onChangeCurrency={handleChangeCurrency}
        onOpenGuide={() => setGuideOpen(true)}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#0F213E] truncate">
                {sectionMeta[activeSection].title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {sectionMeta[activeSection].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={loadingDemo}
              onClick={handleLoadDemoTrigger}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-600/40 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {loadingDemo ? 'Loading...' : 'Load Demo Data'}
              </span>
              <span className="sm:hidden">Demo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingLoan(null);
                setLoanModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F213E] hover:bg-[#19335E] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Loan</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
          {dataLoading && loans.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : activeSection === 'dashboard' ? (
            <DashboardView
              loans={loans}
              payments={payments}
              cashflow={cashflow}
              currency={currency}
              busyPaymentId={busyPaymentId}
              onMarkPaid={handleMarkPaid}
              onNavigate={setActiveSection}
              onAddLoan={() => {
                setEditingLoan(null);
                setLoanModalOpen(true);
              }}
              onLoadDemo={handleLoadDemoTrigger}
            />
          ) : activeSection === 'loans' ? (
            <LoansView
              loans={loans}
              currency={currency}
              onAddLoan={() => {
                setEditingLoan(null);
                setLoanModalOpen(true);
              }}
              onEditLoan={(loan) => {
                setEditingLoan(loan);
                setLoanModalOpen(true);
              }}
              onDeleteLoan={(loan) => setLoanToDelete(loan)}
            />
          ) : activeSection === 'payments' ? (
            <PaymentsView
              payments={payments}
              currency={currency}
              busyPaymentId={busyPaymentId}
              onMarkPaid={handleMarkPaid}
            />
          ) : (
            <PredictorView
              loans={loans}
              cashflow={cashflow}
              currency={currency}
              saving={savingCashflow}
              onSavePrediction={handleSavePrediction}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <LoanModal
        open={loanModalOpen}
        editingLoan={editingLoan}
        currency={currency}
        busy={savingLoan}
        onClose={() => {
          setLoanModalOpen(false);
          setEditingLoan(null);
        }}
        onSave={handleSaveLoan}
      />

      <ConfirmDialog
        open={Boolean(loanToDelete)}
        title="Delete Loan Record"
        message={
          loanToDelete
            ? `Are you sure you want to delete "${loanToDelete.loanName}" (${loanToDelete.bankName})? All associated EMI payment records for this loan will also be removed.`
            : ''
        }
        confirmLabel="Delete Loan"
        tone="danger"
        busy={deletingLoan}
        onConfirm={handleConfirmDeleteLoan}
        onCancel={() => setLoanToDelete(null)}
      />

      <ConfirmDialog
        open={demoConfirmOpen}
        title="Load Sample Demo Data"
        message="Loading sample demo data will replace your current loans and payment records with 4 example loans (including overdue, due-soon, and paid history) and a sample cash-flow assessment."
        confirmLabel="Replace & Load Demo"
        tone="primary"
        busy={loadingDemo}
        onConfirm={executeLoadDemo}
        onCancel={() => setDemoConfirmOpen(false)}
      />

      <FirebaseGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
