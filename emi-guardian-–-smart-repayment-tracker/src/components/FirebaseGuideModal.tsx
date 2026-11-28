import { X, ShieldCheck, Database, KeyRound, CheckCircle2 } from 'lucide-react';
import { firebaseProjectInfo } from '../firebase';

interface FirebaseGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function FirebaseGuideModal({ open, onClose }: FirebaseGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="firebase-guide-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#0F213E] text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h2 id="firebase-guide-title" className="text-base font-semibold">
              Firebase Setup & Security Reference
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-700">
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#0F213E] flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-600" />
              Connected Firebase Project
            </h3>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1.5 text-xs font-mono-num">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Project ID:</span>
                <span className="text-slate-900 font-semibold">{firebaseProjectInfo.projectId}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Firestore Database:</span>
                <span className="text-slate-900 font-semibold break-all text-right">
                  {firebaseProjectInfo.databaseId}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Auth Domain:</span>
                <span className="text-slate-900 font-semibold">{firebaseProjectInfo.authDomain}</span>
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#0F213E] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-600" />
              Enabling Email/Password Sign-In
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Google Sign-In is pre-enabled for your project. To also enable Email &amp; Password registration and login:
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <li>
                Open the{' '}
                <span className="font-semibold text-[#0F213E]">Firebase Console</span> for project{' '}
                <code className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-xs">
                  {firebaseProjectInfo.projectId}
                </code>.
              </li>
              <li>
                Navigate to <span className="font-semibold">Authentication</span> &rarr;{' '}
                <span className="font-semibold">Sign-in method</span>.
              </li>
              <li>
                Click <span className="font-semibold">Add new provider</span> &rarr;{' '}
                <span className="font-semibold">Email/Password</span>, toggle <span className="font-semibold">Enable</span>, and save.
              </li>
            </ol>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#0F213E] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Firestore Collections &amp; Security Rules
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Your database uses four collections with strict per-user isolation enforced in{' '}
              <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs">firestore.rules</code>:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-slate-200 rounded-lg p-3">
                <div className="font-semibold text-[#0F213E]">users/{'{userId}'}</div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Stores fullName, email, and currency. Readable and writable only by the owner UID.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <div className="font-semibold text-[#0F213E]">loans/{'{loanId}'}</div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Stores loanAmount, emiAmount, interestRate, startDate, dueDate, and status per userId.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <div className="font-semibold text-[#0F213E]">payments/{'{paymentId}'}</div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tracks Pending and Paid EMIs linked to a verified user-owned loanId.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <div className="font-semibold text-[#0F213E]">cashflow/{'{userId}'}</div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Persists monthly income, expenses, EMI commitments, and calculated risk level.
                </p>
              </div>
            </div>
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#0F213E] text-white text-sm font-semibold hover:bg-[#19335E] transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
