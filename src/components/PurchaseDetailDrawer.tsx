import React, { useState } from 'react';
import { Layers, Plus, Printer, Trash2, UserCheck, X } from 'lucide-react';
import type { EnrichedPurchase, EnrichedUsdOrder } from '../types';
import { formatBdt, formatDateTime, formatNumber } from '../lib/ledger';

interface PurchaseDetailDrawerProps {
  purchase: EnrichedPurchase;
  usdOrders?: EnrichedUsdOrder[];
  onClose: () => void;
  onAddPayment: (purchase: EnrichedPurchase) => void;
  onOpenCustomerLedger: (customerId: string) => void;
  onOpenReceipt?: (purchase: EnrichedPurchase) => void;
  onCreateAllocation?: (
    purchaseId: string,
    payload: { usdOrderId: string; allocatedForeignAmount: number; notes?: string },
  ) => Promise<void>;
  onDeleteAllocation?: (allocationId: string) => Promise<void>;
}

export const PurchaseDetailDrawer: React.FC<PurchaseDetailDrawerProps> = ({
  purchase,
  usdOrders = [],
  onClose,
  onAddPayment,
  onOpenCustomerLedger,
  onOpenReceipt,
  onCreateAllocation,
  onDeleteAllocation,
}) => {
  const activeOrders = usdOrders.filter((o) => o.status !== 'Cancelled');
  const [showAllocForm, setShowAllocForm] = useState(false);
  const [allocOrderId, setAllocOrderId] = useState(activeOrders[0]?.id ?? '');
  const [allocQtyStr, setAllocQtyStr] = useState(
    String(purchase.unallocatedForeignAmount || purchase.currencyAmount),
  );
  const [allocNote, setAllocNote] = useState('');
  const [allocBusy, setAllocBusy] = useState(false);
  const [allocErr, setAllocErr] = useState<string | null>(null);

  const handleAllocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateAllocation) return;
    setAllocErr(null);
    const qty = Number(allocQtyStr);
    if (!allocOrderId) {
      setAllocErr('Select a target USD order.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setAllocErr('Allocation quantity must be greater than zero.');
      return;
    }
    setAllocBusy(true);
    try {
      await onCreateAllocation(purchase.id, {
        usdOrderId: allocOrderId,
        allocatedForeignAmount: qty,
        notes: allocNote.trim(),
      });
      setShowAllocForm(false);
      setAllocNote('');
    } catch (err) {
      setAllocErr(err instanceof Error ? err.message : 'Failed to allocate.');
    } finally {
      setAllocBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40">
      <div className="bg-white w-full max-w-2xl h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900">{purchase.txCode}</span>
              <span>·</span>
              <span>{formatDateTime(purchase.dateTime)}</span>
              <span>·</span>
              <span
                className={`font-semibold ${
                  purchase.status === 'Paid'
                    ? 'text-emerald-700'
                    : purchase.status === 'Partial'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {purchase.status}
              </span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-1">
              {purchase.customerName} — {formatNumber(purchase.currencyAmount)} {purchase.currency}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenReceipt && (
              <button
                type="button"
                onClick={() => onOpenReceipt(purchase)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Receipt / WhatsApp
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Purchase Summary */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Purchase Summary (মুদ্রা ক্রয় হিসাব)
              </h4>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCustomerLedger(purchase.customerId);
                }}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                View Buyer Ledger
              </button>
            </div>

            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">
                  Currency Value ({formatNumber(purchase.currencyAmount)} {purchase.currency} @{' '}
                  {formatNumber(purchase.exchangeRate)})
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {formatBdt(purchase.currencyValueBdt)}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Purchase Charge</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {formatBdt(purchase.purchaseCharge)}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between bg-slate-50 font-semibold">
                <span className="text-slate-900">Purchase Total</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatBdt(purchase.totalBdt)}
                </span>
              </div>
              {purchase.linkedUsdOrderCode && (
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Primary Linked USD Order</span>
                  <span className="font-mono font-semibold text-teal-700">
                    {purchase.linkedUsdOrderCode}
                    {purchase.linkedUsdOrderCustomerName
                      ? ` · ${purchase.linkedUsdOrderCustomerName}`
                      : ''}
                  </span>
                </div>
              )}
            </div>
            {purchase.notes && (
              <p className="text-xs text-slate-500">Note: {purchase.notes}</p>
            )}
          </section>

          {/* Split SAR / Currency Allocation to USD Orders */}
          {(onCreateAllocation || purchase.allocations.length > 0) && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-teal-700" />
                    USD Order Sourcing Split ({formatNumber(purchase.allocatedForeignAmount)} /{' '}
                    {formatNumber(purchase.currencyAmount)} {purchase.currency})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Unallocated:{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {formatNumber(purchase.unallocatedForeignAmount)} {purchase.currency}
                    </span>
                  </p>
                </div>
                {onCreateAllocation &&
                  purchase.unallocatedForeignAmount > 0.01 &&
                  activeOrders.length > 0 &&
                  !showAllocForm && (
                    <button
                      type="button"
                      onClick={() => {
                        setAllocOrderId(activeOrders[0]?.id ?? '');
                        setAllocQtyStr(String(purchase.unallocatedForeignAmount));
                        setAllocErr(null);
                        setShowAllocForm(true);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-teal-700 border border-teal-200 hover:bg-teal-50 rounded-lg whitespace-nowrap"
                    >
                      + Split to USD Order
                    </button>
                  )}
              </div>

              {showAllocForm && (
                <form
                  onSubmit={handleAllocSubmit}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                >
                  {allocErr && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                      {allocErr}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Target USD Order
                      </label>
                      <select
                        value={allocOrderId}
                        onChange={(e) => setAllocOrderId(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        {activeOrders.map((ord) => (
                          <option key={ord.id} value={ord.id}>
                            {ord.orderCode} · {ord.customerName} (${formatNumber(ord.orderUsd)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Qty ({purchase.currency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={allocQtyStr}
                        onChange={(e) => setAllocQtyStr(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={allocNote}
                      onChange={(e) => setAllocNote(e.target.value)}
                      placeholder="Optional note"
                      className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAllocForm(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 bg-white border border-slate-300 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={allocBusy}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
                    >
                      {allocBusy ? 'Saving...' : 'Allocate'}
                    </button>
                  </div>
                </form>
              )}

              {purchase.allocations.length > 0 && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  {purchase.allocations.map((alc) => (
                    <div
                      key={alc.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono font-semibold text-slate-900">
                          {alc.allocationCode}
                        </span>
                        <span className="text-slate-400"> → </span>
                        <span className="font-mono font-semibold text-teal-700">
                          {alc.usdOrderCode}
                        </span>
                        <span className="text-slate-500"> · {alc.usdOrderCustomerName}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatNumber(alc.allocatedForeignAmount)} {purchase.currency} (
                          {formatBdt(alc.allocatedBdtCost)})
                        </span>
                        {onDeleteAllocation && (
                          <button
                            type="button"
                            onClick={() => void onDeleteAllocation(alc.id)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                            title="Remove allocation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Payment History */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h4 className="text-sm font-semibold text-slate-900">
                Payment History ({purchase.payments.length})
              </h4>
              {purchase.dueBdt > 0.01 && (
                <button
                  type="button"
                  onClick={() => onAddPayment(purchase)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Payment
                </button>
              )}
            </div>

            {purchase.payments.length === 0 ? (
              <div className="p-5 border border-dashed border-slate-300 rounded-lg text-center text-sm text-slate-500">
                No payments recorded yet for this purchase.
              </div>
            ) : (
              <div className="space-y-3">
                {purchase.payments.map((pay, idx) => (
                  <div
                    key={pay.id}
                    className="p-4 border border-slate-200 rounded-lg bg-white space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                        <span>Payment {String(idx + 1).padStart(2, '0')}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-500">{pay.paymentCode}</span>
                        <span className="text-slate-400">·</span>
                        <span>
                          {pay.method === 'DirectBuyer'
                            ? `Direct Buyer${pay.directChannel ? ` (${pay.directChannel})` : ''}`
                            : pay.method}
                        </span>
                      </div>
                      <span className="text-slate-500">{formatDateTime(pay.dateTime)}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {pay.method === 'DirectBuyer' ? 'USD Buyer:' : 'Payer:'}{' '}
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenCustomerLedger(pay.payerCustomerId);
                            }}
                            className="font-medium text-teal-700 hover:underline"
                          >
                            {pay.payerCustomerName}
                          </button>
                        </span>
                        {pay.paymentBy === 'Other Customer' && (
                          <span className="text-amber-700 font-medium">
                            (Paid on behalf of {purchase.customerName})
                          </span>
                        )}
                      </div>
                      <span>
                        {pay.method === 'DirectBuyer'
                          ? `Settlement: ${pay.accountName}${pay.directReference ? ` · Ref: ${pay.directReference}` : ''} (No Office Cash/Bank)`
                          : `Account: ${pay.accountName}`}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 block">Payment Amount</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatBdt(pay.amount)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">
                          Payment Charge{' '}
                          {pay.chargeMode === 'company_expense' ? '(Expense)' : '(Customer)'}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatBdt(pay.charge)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block">Total</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatBdt(pay.totalPayment)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Final Reconciliation */}
          <section className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Purchase</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatBdt(purchase.totalBdt)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Payment (মূল টাকা)</span>
              <span className="font-mono tabular-nums font-medium text-emerald-700">
                {formatBdt(purchase.paidPrincipalBdt)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Payment Charge</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatBdt(purchase.totalPaymentChargeBdt)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-semibold">
              <span className="text-slate-900">Due Amount</span>
              <span
                className={`font-mono tabular-nums text-base ${
                  purchase.dueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatBdt(purchase.dueBdt)}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
