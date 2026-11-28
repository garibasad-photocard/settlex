import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { AccountMethod, EnrichedAccount, EnrichedUsdOrder, PaymentAccount } from '../types';
import { formatBdt, formatNumber } from '../lib/ledger';

interface UsdOrderPaymentModalProps {
  order: EnrichedUsdOrder;
  accounts: Array<PaymentAccount | EnrichedAccount>;
  onClose: () => void;
  onCollectPayment: (
    orderId: string,
    payload: {
      dateTime?: string;
      accountId: string;
      amountBdt: number;
      charge?: number;
      notes?: string;
    },
  ) => Promise<void>;
}

const LAST_COLLECT_ACCOUNT_KEY = 'mudrakhata_last_collect_account_id';

export const UsdOrderPaymentModal: React.FC<UsdOrderPaymentModalProps> = ({
  order,
  accounts,
  onClose,
  onCollectPayment,
}) => {
  const initialSelection = useMemo(() => {
    const planMethod: AccountMethod | null =
      order.expectedPaymentPlan === 'Cash' ||
      order.expectedPaymentPlan === 'Bank' ||
      order.expectedPaymentPlan === 'Wallet'
        ? order.expectedPaymentPlan
        : null;
    try {
      const savedId = window.localStorage.getItem(LAST_COLLECT_ACCOUNT_KEY);
      if (savedId) {
        const savedAcc = accounts.find((a) => a.id === savedId);
        if (savedAcc && (!planMethod || savedAcc.method === planMethod)) {
          return { method: savedAcc.method, accountId: savedAcc.id };
        }
      }
    } catch {
      // ignore storage errors
    }
    const fallbackMethod: AccountMethod = planMethod ?? 'Bank';
    const fallbackAcc = accounts.find((a) => a.method === fallbackMethod) ?? accounts[0];
    return { method: fallbackAcc?.method ?? fallbackMethod, accountId: fallbackAcc?.id ?? '' };
  }, [accounts, order.expectedPaymentPlan]);

  const [method, setMethod] = useState<AccountMethod>(initialSelection.method);
  const [accountId, setAccountId] = useState<string>(initialSelection.accountId);
  const [amountStr, setAmountStr] = useState<string>(String(order.netOrderReceivableBdt));
  const [chargeStr, setChargeStr] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchingAccounts = useMemo(
    () => accounts.filter((a) => a.method === method),
    [accounts, method],
  );

  const amountBdt = Math.max(0, Number(amountStr) || 0);
  const charge = Math.max(0, Number(chargeStr) || 0);
  const remainingAfter = Math.max(
    0,
    Math.round((order.netOrderReceivableBdt - amountBdt) * 100) / 100,
  );

  const handleMethodChange = (nextMethod: AccountMethod) => {
    setMethod(nextMethod);
    const first = accounts.find((a) => a.method === nextMethod);
    if (first) setAccountId(first.id);
    else setAccountId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!accountId) {
      setError(`Please select a ${method} account to receive this payment.`);
      return;
    }
    if (amountBdt <= 0) {
      setError('Collection amount must be greater than zero.');
      return;
    }
    if (amountBdt > order.netOrderReceivableBdt + 0.01) {
      setError(
        `Amount exceeds remaining receivable (${formatBdt(order.netOrderReceivableBdt)}).`,
      );
      return;
    }

    try {
      window.localStorage.setItem(LAST_COLLECT_ACCOUNT_KEY, accountId);
    } catch {
      // ignore storage errors
    }

    setSubmitting(true);
    try {
      await onCollectPayment(order.id, {
        accountId,
        amountBdt,
        charge,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to collect USD order payment.');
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
              Collect USD Order Payment — {order.orderCode}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Buyer: {order.customerName} · ${formatNumber(order.orderUsd)} USD @{' '}
              {formatBdt(order.usdRate)}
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
          <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div>
              <div className="text-slate-500">Order Value</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-0.5">
                {formatBdt(order.orderValueBdt)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Already Settled</div>
              <div className="font-mono tabular-nums font-semibold text-emerald-700 text-sm mt-0.5">
                {formatBdt(
                  order.advanceAdjustedBdt +
                    order.directSettledBdt +
                    order.directCollectedBdt,
                )}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Net Receivable</div>
              <div className="font-mono tabular-nums font-semibold text-red-700 text-sm mt-0.5">
                {formatBdt(order.netOrderReceivableBdt)}
              </div>
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Receiving Channel (কোন মাধ্যমে টাকা এসেছে)
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['Cash', 'Bank', 'Wallet'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleMethodChange(m)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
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
              Receiving Account ({method}) *
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {matchingAccounts.length === 0 ? (
                <option value="">No {method} account configured</option>
              ) : (
                matchingAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.accountNumber})
                    {'currentBalance' in acc
                      ? ` · Bal ${formatBdt(acc.currentBalance)}`
                      : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">
                  Amount Collected (BDT) *
                </label>
                <button
                  type="button"
                  onClick={() => setAmountStr(String(order.netOrderReceivableBdt))}
                  className="text-[11px] font-medium text-teal-700 hover:underline"
                >
                  Full Due
                </button>
              </div>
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
                Fee / Charge (Optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={chargeStr}
                onChange={(e) => setChargeStr(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reference / Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. bKash TxID, Bank deposit ref, or cash slip"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <div>
              <div className="text-slate-600">Account Balance Impact</div>
              <div className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
                +{formatBdt(amountBdt)} inflow
              </div>
            </div>
            <div className="text-right">
              <div className="text-slate-500">Remaining Order Receivable</div>
              <div
                className={`font-mono tabular-nums font-bold text-sm mt-0.5 ${
                  remainingAfter <= 0.01 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {formatBdt(remainingAfter)}
              </div>
            </div>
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
              {submitting ? 'Recording...' : 'Confirm Collection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
