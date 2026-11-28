import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { AccountMethod, Customer, PaymentAccount } from '../types';
import { formatBdt } from '../lib/ledger';

interface AdvanceDepositModalProps {
  customers: Customer[];
  accounts: PaymentAccount[];
  preselectedCustomerId?: string;
  onClose: () => void;
  onSubmitAdvance: (payload: {
    customerId: string;
    accountId: string;
    amount: number;
    notes?: string;
  }) => Promise<void>;
}

export const AdvanceDepositModal: React.FC<AdvanceDepositModalProps> = ({
  customers,
  accounts,
  preselectedCustomerId,
  onClose,
  onSubmitAdvance,
}) => {
  const [customerId, setCustomerId] = useState<string>(
    preselectedCustomerId || customers[0]?.id || '',
  );
  const [method, setMethod] = useState<AccountMethod>('Bank');
  const [accountId, setAccountId] = useState<string>(
    accounts.find((a) => a.method === 'Bank')?.id ?? accounts[0]?.id ?? '',
  );
  const [amountStr, setAmountStr] = useState<string>('50000');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchingAccounts = accounts.filter((a) => a.method === method);
  const amount = Math.max(0, Number(amountStr) || 0);

  const handleMethodChange = (nextMethod: AccountMethod) => {
    setMethod(nextMethod);
    const firstMatch = accounts.find((a) => a.method === nextMethod);
    if (firstMatch) setAccountId(firstMatch.id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerId) {
      setError('Please select a customer.');
      return;
    }
    if (!accountId) {
      setError('Please select a Cash, Bank, or Wallet account.');
      return;
    }
    if (amount <= 0) {
      setError('Advance amount must be greater than zero.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitAdvance({
        customerId,
        accountId,
        amount,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record advance deposit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Record Customer Advance Deposit (অ্যাডভান্স জমা)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              কাস্টমারের অগ্রিম টাকা জমা নিন, যা পরবর্তীতে ডলার/মুদ্রা কেনার সময় এডজাস্ট করা যাবে
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Customer / Buyer *
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="">Select Customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Received Via
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['Cash', 'Bank', 'Wallet'] as AccountMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleMethodChange(m)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      method === m
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Deposit Account ({method})
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {matchingAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.accountNumber})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Advance Amount (BDT) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Advance for next week USD order"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <span className="text-slate-600">Advance Credit Added to Customer</span>
            <span className="font-mono tabular-nums font-bold text-emerald-700 text-sm">
              {formatBdt(amount)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Advance Deposit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
