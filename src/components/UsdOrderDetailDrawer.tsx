import React, { useState } from 'react';
import { Banknote, Pencil, Printer, RefreshCw, Send, X } from 'lucide-react';
import type { EnrichedUsdOrder, UsdOrderStatus } from '../types';
import { formatBdt, formatDateTime, formatNumber } from '../lib/ledger';

interface UsdOrderDetailDrawerProps {
  order: EnrichedUsdOrder;
  buyerAvailableAdvanceBdt: number;
  onClose: () => void;
  onEdit: (order: EnrichedUsdOrder) => void;
  onChangeStatus: (order: EnrichedUsdOrder) => void;
  onDeliverUsd: (order: EnrichedUsdOrder) => void;
  onCollectPayment?: (order: EnrichedUsdOrder) => void;
  onAdjustAdvance: (
    orderId: string,
    payload: { amountBdt: number; notes?: string },
  ) => Promise<void>;
  onOpenCustomerLedger: (customerId: string) => void;
  onOpenReceipt?: (order: EnrichedUsdOrder) => void;
}

const STATUS_COLOR: Record<UsdOrderStatus, string> = {
  Pending: 'text-amber-700',
  Processing: 'text-sky-700',
  Completed: 'text-emerald-700',
  Cancelled: 'text-red-700',
};

const STATUS_SUBTEXT: Record<UsdOrderStatus, string> = {
  Pending: 'অর্ডার গ্রহণ করা হয়েছে, কিন্তু কাজ শুরু হয়নি।',
  Processing: 'অর্ডারের ডলার সংগ্রহ বা আংশিক সরবরাহ চলছে।',
  Completed: 'অর্ডারের ডলার সংগ্রহ ও সরবরাহ সম্পন্ন হয়েছে।',
  Cancelled: 'অর্ডার বাতিল করা হয়েছে।',
};

export const UsdOrderDetailDrawer: React.FC<UsdOrderDetailDrawerProps> = ({
  order,
  buyerAvailableAdvanceBdt,
  onClose,
  onEdit,
  onChangeStatus,
  onDeliverUsd,
  onCollectPayment,
  onAdjustAdvance,
  onOpenCustomerLedger,
  onOpenReceipt,
}) => {
  const [showAdvanceBox, setShowAdvanceBox] = useState(false);
  const [adjAmountStr, setAdjAmountStr] = useState('');
  const [adjNotes, setAdjNotes] = useState('');
  const [adjSubmitting, setAdjSubmitting] = useState(false);
  const [adjError, setAdjError] = useState<string | null>(null);

  const openAdvanceAdjust = () => {
    const suggested = Math.min(buyerAvailableAdvanceBdt, order.netOrderReceivableBdt);
    setAdjAmountStr(suggested > 0 ? String(suggested) : '');
    setAdjNotes('');
    setAdjError(null);
    setShowAdvanceBox(true);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjError(null);
    const amountBdt = Number(adjAmountStr);
    if (!Number.isFinite(amountBdt) || amountBdt <= 0) {
      setAdjError('Amount must be greater than zero.');
      return;
    }
    setAdjSubmitting(true);
    try {
      await onAdjustAdvance(order.id, { amountBdt, notes: adjNotes.trim() });
      setShowAdvanceBox(false);
    } catch (err) {
      setAdjError(err instanceof Error ? err.message : 'Failed to adjust advance.');
    } finally {
      setAdjSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40">
      <div className="bg-white w-full max-w-2xl h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900">
                {order.orderCode}
              </span>
              <span>·</span>
              <span>Order Date: {order.orderDate}</span>
              <span>·</span>
              <span className={`font-semibold ${STATUS_COLOR[order.status]}`}>
                {order.status}
              </span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-1">
              {order.customerName} — {formatNumber(order.orderUsd)} USD
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenReceipt && (
              <button
                type="button"
                onClick={() => onOpenReceipt(order)}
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
          {/* Action Strip */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Status:{' '}
                <span className={STATUS_COLOR[order.status]}>{order.status}</span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {STATUS_SUBTEXT[order.status]}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {order.status !== 'Cancelled' &&
                order.netOrderReceivableBdt > 0.01 &&
                onCollectPayment && (
                  <button
                    type="button"
                    onClick={() => onCollectPayment(order)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    Collect Payment
                  </button>
                )}
              {order.status !== 'Cancelled' && order.remainingUsd > 0.01 && (
                <button
                  type="button"
                  onClick={() => onDeliverUsd(order)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Send className="w-3.5 h-3.5" />
                  Deliver USD
                </button>
              )}
              <button
                type="button"
                onClick={() => onEdit(order)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => onChangeStatus(order)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Status
              </button>
            </div>
          </div>

          {/* USD Delivery & Remaining Due (পাওনা) */}
          {order.status !== 'Cancelled' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  USD Delivery &amp; Remaining Due (ডলার সরবরাহ ও পাওনা)
                </h4>
                {order.remainingUsd > 0.01 && (
                  <button
                    type="button"
                    onClick={() => onDeliverUsd(order)}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    + Record Partial / Full Delivery
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                <div>
                  <div className="text-slate-500">Ordered USD</div>
                  <div className="font-mono tabular-nums font-bold text-slate-900 text-base mt-0.5">
                    ${formatNumber(order.orderUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Delivered USD</div>
                  <div className="font-mono tabular-nums font-bold text-emerald-700 text-base mt-0.5">
                    ${formatNumber(order.deliveredUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Remaining Due (পাওনা)</div>
                  <div
                    className={`font-mono tabular-nums font-bold text-base mt-0.5 ${
                      order.remainingUsd > 0.01 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    ${formatNumber(order.remainingUsd)}
                  </div>
                </div>
              </div>

              {order.deliveries.length > 0 && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  {order.deliveries.map((del) => (
                    <div
                      key={del.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <span className="font-mono font-semibold text-slate-900">
                          {del.deliveryCode}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-600">{del.deliveryDate}</span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-600">By {del.deliveredBy}</span>
                        {del.notes && (
                          <div className="text-slate-500 mt-0.5">{del.notes}</div>
                        )}
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                        +${formatNumber(del.deliveredUsd)} USD
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Buyer Advance BDT Adjustment */}
          {order.status !== 'Cancelled' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Buyer Advance Adjustment (অ্যাডভান্স সমন্বয়)
                  </h4>
                  <p className="text-xs text-slate-500">
                    {order.customerName}&apos;s Available Advance:{' '}
                    <span className="font-mono font-semibold text-emerald-700">
                      {formatBdt(buyerAvailableAdvanceBdt)}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {order.netOrderReceivableBdt > 0.01 && onCollectPayment && (
                    <button
                      type="button"
                      onClick={() => onCollectPayment(order)}
                      className="px-3 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200 hover:bg-emerald-50 rounded-lg whitespace-nowrap"
                    >
                      + Collect Cash / Bank / Wallet
                    </button>
                  )}
                  {buyerAvailableAdvanceBdt > 0.01 &&
                    order.netOrderReceivableBdt > 0.01 &&
                    !showAdvanceBox && (
                      <button
                        type="button"
                        onClick={openAdvanceAdjust}
                        className="px-3 py-1.5 text-xs font-semibold text-teal-700 border border-teal-200 hover:bg-teal-50 rounded-lg whitespace-nowrap"
                      >
                        Adjust from Advance
                      </button>
                    )}
                </div>
              </div>

              {showAdvanceBox && (
                <form
                  onSubmit={handleAdjustSubmit}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                >
                  {adjError && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                      {adjError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Adjust Amount (BDT)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={adjAmountStr}
                        onChange={(e) => setAdjAmountStr(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Note
                      </label>
                      <input
                        type="text"
                        value={adjNotes}
                        onChange={(e) => setAdjNotes(e.target.value)}
                        placeholder="Adjusted against USD order"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAdvanceBox(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 bg-white border border-slate-300 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={adjSubmitting}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
                    >
                      {adjSubmitting ? 'Applying...' : 'Apply Advance'}
                    </button>
                  </div>
                </form>
              )}

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Order Sale Value (BDT)</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatBdt(order.orderValueBdt)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">
                    Cash / Bank / Wallet Collected (অফিস একাউন্টে গ্রহণ)
                  </span>
                  <span className="font-mono tabular-nums font-medium text-emerald-700">
                    {formatBdt(order.directCollectedBdt)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Advance Adjusted</span>
                  <span className="font-mono tabular-nums font-medium text-emerald-700">
                    {formatBdt(order.advanceAdjustedBdt)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">
                    Direct {order.effectiveSourceCurrency} Payments by Buyer (সেলারকে সরাসরি পরিশোধ)
                  </span>
                  <span className="font-mono tabular-nums font-medium text-teal-700">
                    {formatBdt(order.directSettledBdt)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between bg-slate-50 font-semibold">
                  <span className="text-slate-900">Net Order Receivable (BDT)</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatBdt(order.netOrderReceivableBdt)}
                  </span>
                </div>
              </div>

              {order.orderPayments.length > 0 && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  <div className="px-4 py-2 bg-slate-50 font-semibold text-slate-700">
                    Office Account Collections ({order.orderPayments.length})
                  </div>
                  {order.orderPayments.map((cp) => (
                    <div
                      key={cp.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <span className="font-mono font-semibold text-slate-900">
                          {cp.collectionCode}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-700">
                          {cp.method} · {cp.accountName}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-500">{formatDateTime(cp.dateTime)}</span>
                        {cp.notes && (
                          <div className="text-slate-500 mt-0.5">{cp.notes}</div>
                        )}
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                        +{formatBdt(cp.amountBdt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {order.directSettlements.length > 0 && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  <div className="px-4 py-2 bg-slate-50 font-semibold text-slate-700">
                    Direct Buyer → Currency Supplier Settlements ({order.directSettlements.length})
                  </div>
                  {order.directSettlements.map((pay) => (
                    <div
                      key={pay.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <span className="font-mono font-semibold text-slate-900">
                          {pay.paymentCode}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-600">
                          Pur Tx{' '}
                          <span className="font-mono font-medium text-slate-800">
                            {pay.purchaseTxCode}
                          </span>
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-600">
                          Supplier: {pay.buyerCustomerName}
                          {pay.directChannel ? ` (${pay.directChannel})` : ''}
                        </span>
                        {pay.notes && (
                          <div className="text-slate-500 mt-0.5">{pay.notes}</div>
                        )}
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-teal-700 shrink-0">
                        +{formatBdt(pay.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 1. USD Order Information */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                1. USD Order Information
              </h4>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCustomerLedger(order.customerId);
                }}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Open Buyer Ledger
              </button>
            </div>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Order ID</span>
                <span className="font-mono font-semibold text-slate-900">
                  {order.orderCode}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Order Date</span>
                <span className="font-mono text-slate-900">{order.orderDate}</span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Customer / Buyer</span>
                <span className="font-medium text-slate-900">
                  {order.customerName} ({order.customerCode})
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Order USD</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  ${formatNumber(order.orderUsd)}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">USD Rate (BDT)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatBdt(order.usdRate)}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Sourcing & Cost Information */}
          <section className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-900">
              2. {order.effectiveSourceCurrency} Sourcing &amp; Cost Information
            </h4>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Sourcing Currency</span>
                <span className="font-mono font-semibold text-slate-900">
                  {order.effectiveSourceCurrency}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Expected Payment Plan</span>
                <span className="font-medium text-slate-900">
                  {order.expectedPaymentPlan || 'Bank'}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">
                  Required {order.effectiveSourceCurrency}
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {formatNumber(order.requiredSar)} {order.effectiveSourceCurrency}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">
                  {order.effectiveSourceCurrency} Rate (BDT)
                </span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatBdt(order.sarRate)}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Total Cost (BDT)</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatBdt(order.totalCostBdt)}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between bg-slate-50 font-semibold">
                <span className="text-slate-900">Estimated Margin (Sale − Cost)</span>
                <span
                  className={`font-mono tabular-nums ${
                    order.estimatedProfitBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatBdt(order.estimatedProfitBdt)}
                </span>
              </div>
            </div>

            {order.linkedPurchases.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    Linked {order.effectiveSourceCurrency} Sourcing Purchases ({order.linkedPurchases.length})
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    Actual Sourced:{' '}
                    <span className="font-semibold text-slate-900">
                      {formatNumber(order.actualSourcedSourceAmount)} {order.effectiveSourceCurrency}
                    </span>{' '}
                    ({formatBdt(order.actualSourcedCostBdt)} vs Est.{' '}
                    {formatBdt(order.totalCostBdt)})
                  </span>
                </div>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  {order.linkedPurchases.map((lp) => (
                    <div
                      key={lp.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <span className="font-mono font-semibold text-slate-900">
                          {lp.txCode}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-700">{lp.customerName}</span>
                        <span className="text-slate-400"> · </span>
                        <span className="font-mono text-slate-700">
                          {formatNumber(lp.currencyAmount)} {lp.currency}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                        {formatBdt(lp.totalBdt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {order.notes && (
              <p className="text-xs text-slate-500">Notes: {order.notes}</p>
            )}
          </section>

          {/* Completion Information */}
          {order.status === 'Completed' && (
            <section className="space-y-3">
              <h4 className="text-sm font-semibold text-emerald-900">
                Completion Information (অর্ডার সম্পন্ন তথ্য)
              </h4>
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-lg divide-y divide-emerald-200 text-sm">
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Completion Date</span>
                  <span className="font-mono font-medium text-slate-900">
                    {order.completionDate || '—'}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Completed By</span>
                  <span className="font-medium text-slate-900">
                    {order.completedBy || '—'}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Completion Time (Auto)</span>
                  <span className="font-mono text-xs text-slate-700">
                    {order.completionTime ? formatDateTime(order.completionTime) : '—'}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Cancellation Information */}
          {order.status === 'Cancelled' && (
            <section className="space-y-3">
              <h4 className="text-sm font-semibold text-red-900">
                Cancellation Information (অর্ডার বাতিল তথ্য)
              </h4>
              <div className="border border-red-200 bg-red-50/40 rounded-lg divide-y divide-red-200 text-sm">
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Cancellation Date</span>
                  <span className="font-mono font-medium text-slate-900">
                    {order.cancellationDate || '—'}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Cancelled By</span>
                  <span className="font-semibold text-red-700">
                    {order.cancelledBy || '—'}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600 shrink-0">Cancellation Reason</span>
                  <span className="font-medium text-slate-900 text-right">
                    {order.cancellationReason || '—'}
                  </span>
                </div>
                {order.cancellationRemarks && (
                  <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                    <span className="text-slate-600 shrink-0">Remarks</span>
                    <span className="text-slate-700 text-right">
                      {order.cancellationRemarks}
                    </span>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
