import React, { useState } from 'react';
import { ArrowDown, Check, Download, RotateCcw, Upload } from 'lucide-react';
import type {
  AppSettings,
  CurrencyCode,
  DatabaseState,
  MasterCurrency,
  PaymentChargeMode,
} from '../types';
import { CURRENCIES } from '../lib/ledger';

interface SettingsWorkflowViewProps {
  settings: AppSettings;
  currencies?: MasterCurrency[];
  onUpdateSettings: (payload: Partial<AppSettings>) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onDownloadBackup?: () => Promise<DatabaseState>;
  onRestoreBackup?: (data: unknown) => Promise<void>;
}

const WORKFLOW_STEPS = [
  {
    title: 'Customer Select',
    subtitle: 'আগের কাস্টমার নির্বাচন অথবা নতুন কাস্টমার',
    phase: 'purchase',
  },
  {
    title: 'Currency Purchase Entry',
    subtitle: 'Currency + Rate + Amount + Purchase Charge',
    phase: 'purchase',
  },
  {
    title: 'Purchase Summary',
    subtitle: 'মোট টাকা ও চার্জ হিসাব',
    phase: 'purchase',
  },
  {
    title: 'Payment Entry',
    subtitle: 'Self / Other Customer + Cash / Bank / Wallet',
    phase: 'payment',
  },
  {
    title: 'Payment Charge & Due Calculation',
    subtitle: 'প্রতিটি পেমেন্টে আলাদা চার্জ',
    phase: 'payment',
  },
  {
    title: 'Complete Transaction & Ledger Update',
    subtitle: 'Buyer ও Payer উভয়ের লেজার আপডেট',
    phase: 'payment',
  },
];

export const SettingsWorkflowView: React.FC<SettingsWorkflowViewProps> = ({
  settings,
  currencies,
  onUpdateSettings,
  onResetDemo,
  onDownloadBackup,
  onRestoreBackup,
}) => {
  const currencyList =
    currencies && currencies.length > 0
      ? currencies.map((c) => ({ code: c.code, label: c.name }))
      : CURRENCIES;
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(settings.defaultRates);
  const [savingMode, setSavingMode] = useState(false);
  const [savingRates, setSavingRates] = useState(false);
  const [ratesSavedMsg, setRatesSavedMsg] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    data: Partial<DatabaseState>;
  } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleModeChange = async (mode: PaymentChargeMode) => {
    setSavingMode(true);
    try {
      await onUpdateSettings({ paymentChargeMode: mode });
    } finally {
      setSavingMode(false);
    }
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRates(true);
    setRatesSavedMsg(false);
    try {
      await onUpdateSettings({ defaultRates: rates });
      setRatesSavedMsg(true);
    } finally {
      setSavingRates(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetDemo();
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  };

  const handleDownloadJson = async () => {
    if (!onDownloadBackup) return;
    setDownloadingBackup(true);
    setBackupMessage(null);
    try {
      const snapshot = await onDownloadBackup();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `mudrakhata-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setBackupMessage({ type: 'success', text: 'Full JSON backup downloaded.' });
    } catch (err) {
      setBackupMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to download backup.',
      });
    } finally {
      setDownloadingBackup(false);
    }
  };

  const handleSelectRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupMessage(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      if (
        !parsed ||
        !Array.isArray(parsed.customers) ||
        !Array.isArray(parsed.accounts) ||
        !Array.isArray(parsed.purchases) ||
        !Array.isArray(parsed.payments)
      ) {
        setBackupMessage({
          type: 'error',
          text: 'Invalid backup file. Must be a MudraKhata JSON backup.',
        });
        return;
      }
      setPendingRestore({ fileName: file.name, data: parsed });
    } catch {
      setBackupMessage({
        type: 'error',
        text: 'Unable to parse JSON file. Please select a valid backup.',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!onRestoreBackup || !pendingRestore) return;
    setRestoring(true);
    setBackupMessage(null);
    try {
      await onRestoreBackup(pendingRestore.data);
      setPendingRestore(null);
      setBackupMessage({
        type: 'success',
        text: 'Workspace database restored successfully from JSON backup.',
      });
    } catch (err) {
      setBackupMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Restore failed.',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Payment Charge Allocation Setting */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Payment Charge Rule (পেমেন্ট চার্জ হিসাবের নিয়ম)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            প্রতিটি পেমেন্টের সাথে যুক্ত চার্জ কাস্টমার বহন করবে নাকি প্রতিষ্ঠান নিজে Expense হিসেবে বহন করবে তা নির্ধারণ করুন
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            disabled={savingMode}
            onClick={() => handleModeChange('customer')}
            className={`text-left p-4 rounded-xl border transition-colors ${
              settings.paymentChargeMode === 'customer'
                ? 'border-teal-700 bg-teal-50/50'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                1. Added to Customer Payment (Default)
              </span>
              {settings.paymentChargeMode === 'customer' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                  <Check className="w-3.5 h-3.5" />
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              কাস্টমারের পেমেন্ট চার্জ মূল টাকার সাথে যোগ হবে (যেমন: ৳২০,০০০ + ৳৫০ চার্জ = ৳২০,০৫০)।
              Due হিসাবের ক্ষেত্রে শুধু মূল টাকা (৳২০,০০০) বাদ যাবে।
            </p>
          </button>

          <button
            type="button"
            disabled={savingMode}
            onClick={() => handleModeChange('company_expense')}
            className={`text-left p-4 rounded-xl border transition-colors ${
              settings.paymentChargeMode === 'company_expense'
                ? 'border-teal-700 bg-teal-50/50'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                2. Absorbed as Company Expense
              </span>
              {settings.paymentChargeMode === 'company_expense' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                  <Check className="w-3.5 h-3.5" />
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              প্রতিষ্ঠান নিজে পেমেন্ট চার্জ বহন করবে। কাস্টমার শুধু মূল টাকা পরিশোধ করবে এবং চার্জটি আলাদা
              Company Expense হিসেবে রিপোর্টে রেকর্ড হবে।
            </p>
          </button>
        </div>
      </section>

      {/* Core Business Rules & 6-Step Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Complete Currency Purchase Workflow (৬ ধাপের মূল কাজের প্রবাহ)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              End-to-end transaction pipeline from customer selection to ledger update
            </p>
          </div>

          <div className="space-y-2">
            {WORKFLOW_STEPS.map((step, idx) => (
              <React.Fragment key={step.title}>
                <div
                  className={`px-4 py-3 rounded-lg border text-center ${
                    step.phase === 'purchase'
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-teal-50/40 border-teal-200'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900">
                    {idx + 1}. {step.title}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">{step.subtitle}</div>
                </div>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <div className="flex justify-center">
                    <ArrowDown className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-6">
          {/* 3 Foundational Rules */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              System Accounting Rules (সিস্টেমের মূল ৩টি নিয়ম)
            </h3>
            <ol className="space-y-2.5 text-xs text-slate-600 list-decimal list-inside">
              <li>
                <span className="font-semibold text-slate-900">Purchase Charge:</span>{' '}
                মুদ্রা কেনার মূল মূল্যের (Amount × Rate) সাথে সরাসরি যোগ হয়ে Total BDT তৈরি করে।
              </li>
              <li>
                <span className="font-semibold text-slate-900">Per-Payment Charge:</span>{' '}
                একটি Purchase-এর বিপরীতে যতবার ইচ্ছা Payment Entry করা যায় এবং প্রতিটি পেমেন্টে আলাদা চার্জ প্রযোজ্য হয়।
              </li>
              <li>
                <span className="font-semibold text-slate-900">Third-Party Payment:</span>{' '}
                অন্য কাস্টমার পেমেন্ট করলে সেটি তার নিজস্ব মুদ্রা ক্রয় হিসেবে নয়, বরং{' '}
                <span className="font-medium text-amber-700">Paid on Behalf of</span> হিসেবে লেজারে রেকর্ড হয়।
              </li>
            </ol>
          </section>

          {/* Default Exchange Rates */}
          <form
            onSubmit={handleSaveRates}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Default Exchange Rates (BDT)
              </h3>
              {ratesSavedMsg && (
                <span className="text-xs font-medium text-emerald-700">Saved</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {currencyList.map((cur) => (
                <div key={cur.code} className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    {cur.code}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={rates[cur.code] ?? 0}
                    onChange={(e) =>
                      setRates((prev) => ({
                        ...prev,
                        [cur.code]: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-24 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono tabular-nums text-right focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              disabled={savingRates}
              className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-50"
            >
              {savingRates ? 'Saving Rates...' : 'Save Default Rates'}
            </button>
          </form>

          {/* Database Backup & Restore */}
          {(onDownloadBackup || onRestoreBackup) && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Database Backup &amp; Restore (JSON ব্যাকআপ ও রিস্টোর)
              </h3>
              <p className="text-xs text-slate-500">
                সব কাস্টমার, মুদ্রা ক্রয়, পেমেন্ট, USD অর্ডার ও ভল্ট ডাটা JSON ফাইল হিসেবে সেভ বা রিস্টোর করুন।
              </p>

              {backupMessage && (
                <div
                  className={`px-3 py-2 text-xs rounded-lg border ${
                    backupMessage.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {backupMessage.text}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {onDownloadBackup && (
                  <button
                    type="button"
                    disabled={downloadingBackup}
                    onClick={() => void handleDownloadJson()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingBackup ? 'Downloading...' : 'Download JSON Backup'}
                  </button>
                )}
                {onRestoreBackup && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Restore JSON Backup</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => void handleSelectRestoreFile(e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {pendingRestore && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2 text-xs">
                  <div className="font-semibold text-amber-900">
                    Restore from &quot;{pendingRestore.fileName}&quot;?
                  </div>
                  <div className="text-amber-800">
                    Contains {pendingRestore.data.customers?.length ?? 0} customers,{' '}
                    {pendingRestore.data.purchases?.length ?? 0} purchases,{' '}
                    {pendingRestore.data.payments?.length ?? 0} payments, and{' '}
                    {pendingRestore.data.usdOrders?.length ?? 0} USD orders. Current data will be replaced.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => void handleConfirmRestore()}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg disabled:opacity-50"
                    >
                      {restoring ? 'Restoring...' : 'Confirm Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingRestore(null)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Reset Demo Data */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Reset Workspace Data
            </h3>
            <p className="text-xs text-slate-500">
              Restore the sample Rahim / Karim split-payment &amp; daily multiple-purchase dataset.
            </p>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to Sample Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={handleReset}
                  className="px-3 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-50"
                >
                  {resetting ? 'Resetting...' : 'Confirm Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
