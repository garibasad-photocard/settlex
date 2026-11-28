import React, { useMemo, useState } from 'react';
import { Check, Copy, MessageSquareText, Printer, X } from 'lucide-react';
import type { Customer, EnrichedPurchase, EnrichedUsdOrder } from '../types';
import {
  formatBdt,
  formatDateTime,
  formatNumber,
  type CustomerSummary,
} from '../lib/ledger';

export type ReceiptTarget =
  | { type: 'purchase'; purchase: EnrichedPurchase }
  | { type: 'usd_order'; order: EnrichedUsdOrder }
  | { type: 'customer_due'; customer: Customer; summary: CustomerSummary };

interface ReceiptModalProps {
  target: ReceiptTarget;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ target, onClose }) => {
  const [copied, setCopied] = useState(false);

  const whatsappText = useMemo(() => {
    if (target.type === 'purchase') {
      const p = target.purchase;
      const lines = [
        `*MudraKhata — Currency Purchase Voucher*`,
        `Tx ID: ${p.txCode}`,
        `Date: ${formatDateTime(p.dateTime)}`,
        `Party: ${p.customerName} (${p.customerCode})`,
        `Currency: ${formatNumber(p.currencyAmount)} ${p.currency} @ ${formatNumber(p.exchangeRate)}`,
        `Currency Value: ${formatBdt(p.currencyValueBdt)}`,
        ...(p.purchaseCharge > 0 ? [`Purchase Charge: ${formatBdt(p.purchaseCharge)}`] : []),
        `Total Bill: ${formatBdt(p.totalBdt)}`,
        `Paid Principal: ${formatBdt(p.paidPrincipalBdt)}`,
        ...(p.totalPaymentChargeBdt > 0
          ? [`Payment Charges: ${formatBdt(p.totalPaymentChargeBdt)}`]
          : []),
        `Due Balance: ${formatBdt(p.dueBdt)}`,
        `Status: ${p.status}`,
      ];
      if (p.linkedUsdOrderCode) {
        lines.push(`Linked USD Order: ${p.linkedUsdOrderCode}`);
      }
      if (p.notes) {
        lines.push(`Note: ${p.notes}`);
      }
      return lines.join('\n');
    }

    if (target.type === 'usd_order') {
      const o = target.order;
      const lines = [
        `*MudraKhata — USD Order Summary*`,
        `Order ID: ${o.orderCode}`,
        `Order Date: ${o.orderDate}`,
        `Buyer: ${o.customerName} (${o.customerCode})`,
        `Order USD: $${formatNumber(o.orderUsd)} @ ${formatBdt(o.usdRate)}`,
        `Sourcing: ${formatNumber(o.requiredSar)} ${o.effectiveSourceCurrency}`,
        `Order Value: ${formatBdt(o.orderValueBdt)}`,
        `Delivered USD: $${formatNumber(o.deliveredUsd)}`,
        `Remaining USD Due (পাওনা): $${formatNumber(o.remainingUsd)}`,
        ...(o.directCollectedBdt > 0
          ? [`Cash/Bank/Wallet Collected: ${formatBdt(o.directCollectedBdt)}`]
          : []),
        ...(o.advanceAdjustedBdt > 0
          ? [`Advance Adjusted: ${formatBdt(o.advanceAdjustedBdt)}`]
          : []),
        ...(o.directSettledBdt > 0
          ? [
              `Direct ${o.effectiveSourceCurrency} Settled: ${formatBdt(
                o.directSettledBdt,
              )}`,
            ]
          : []),
        `Net BDT Receivable: ${formatBdt(o.netOrderReceivableBdt)}`,
        `Status: ${o.status}`,
      ];
      return lines.join('\n');
    }

    const { customer, summary } = target;
    const lines = [
      `*MudraKhata — Customer Balance Statement*`,
      `Customer: ${customer.name} (${customer.code})`,
      ...(customer.phone ? [`Phone: ${customer.phone}`] : []),
      `---`,
      `Total Purchases: ${formatBdt(summary.totalPurchaseBdt)} (${summary.purchaseCount} tx)`,
      `Settled on Purchases: ${formatBdt(summary.totalPaidOnOwnPurchasesBdt)}`,
      `Purchase Due (বকেয়া): ${formatBdt(summary.totalDueBdt)}`,
      `Available Advance: ${formatBdt(summary.availableAdvanceBdt)}`,
      `USD Ordered: $${formatNumber(summary.totalUsdOrdered)}`,
      `USD Delivered: $${formatNumber(summary.totalUsdDelivered)}`,
      `USD Pending Due (ডলার পাওনা): $${formatNumber(summary.totalUsdDue)}`,
    ];
    return lines.join('\n');
  }, [target]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const title =
    target.type === 'purchase'
      ? `Purchase Receipt · ${target.purchase.txCode}`
      : target.type === 'usd_order'
        ? `USD Order Slip · ${target.order.orderCode}`
        : `Customer Statement · ${target.customer.name}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl my-8 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 print:hidden">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              প্রিন্ট করুন অথবা WhatsApp-এর জন্য রেডি টেক্সট কপি করুন
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Printable Voucher Body */}
          <div className="border border-slate-200 rounded-xl p-5 space-y-4 bg-white">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <div className="text-base font-bold text-slate-900">MudraKhata</div>
                <div className="text-xs text-slate-500">
                  Currency Exchange &amp; Settlement Voucher
                </div>
              </div>
              <div className="text-right text-xs text-slate-500 font-mono">
                {target.type === 'purchase' && (
                  <>
                    <div className="font-semibold text-slate-900">
                      {target.purchase.txCode}
                    </div>
                    <div>{formatDateTime(target.purchase.dateTime)}</div>
                  </>
                )}
                {target.type === 'usd_order' && (
                  <>
                    <div className="font-semibold text-slate-900">
                      {target.order.orderCode}
                    </div>
                    <div>Date: {target.order.orderDate}</div>
                  </>
                )}
                {target.type === 'customer_due' && (
                  <>
                    <div className="font-semibold text-slate-900">
                      {target.customer.code}
                    </div>
                    <div>{new Date().toLocaleDateString('en-US')}</div>
                  </>
                )}
              </div>
            </div>

            {target.type === 'purchase' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-slate-500">Customer / Seller</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {target.purchase.customerName} ({target.purchase.customerCode})
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-500">Status</div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        target.purchase.status === 'Paid'
                          ? 'text-emerald-700'
                          : target.purchase.status === 'Partial'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {target.purchase.status}
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">
                      {formatNumber(target.purchase.currencyAmount)} {target.purchase.currency}{' '}
                      @ {formatNumber(target.purchase.exchangeRate)}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900">
                      {formatBdt(target.purchase.currencyValueBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Purchase Charge</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatBdt(target.purchase.purchaseCharge)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between bg-slate-50 font-semibold">
                    <span>Total Purchase BDT</span>
                    <span className="font-mono tabular-nums">
                      {formatBdt(target.purchase.totalBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Paid Principal</span>
                    <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                      {formatBdt(target.purchase.paidPrincipalBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Payment Charges</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatBdt(target.purchase.totalPaymentChargeBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between font-semibold">
                    <span>Remaining Due</span>
                    <span
                      className={`font-mono tabular-nums ${
                        target.purchase.dueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatBdt(target.purchase.dueBdt)}
                    </span>
                  </div>
                </div>

                {target.purchase.payments.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-700">Payments Recorded</div>
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                      {target.purchase.payments.map((pay) => (
                        <div
                          key={pay.id}
                          className="px-3.5 py-2 flex items-center justify-between gap-2"
                        >
                          <span>
                            <span className="font-mono font-semibold text-slate-900">
                              {pay.paymentCode}
                            </span>{' '}
                            ·{' '}
                            {pay.method === 'DirectBuyer'
                              ? `Direct Buyer${pay.directChannel ? ` (${pay.directChannel})` : ''}`
                              : pay.method}{' '}
                            · {pay.payerCustomerName}
                          </span>
                          <span className="font-mono tabular-nums font-medium text-slate-900">
                            {formatBdt(pay.amount)}
                            {pay.charge > 0 ? ` (+${formatBdt(pay.charge)})` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {target.type === 'usd_order' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-slate-500">Buyer</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {target.order.customerName} ({target.order.customerCode})
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-500">Status</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {target.order.status}
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">
                      Ordered USD (${formatNumber(target.order.orderUsd)} @{' '}
                      {formatBdt(target.order.usdRate)})
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatBdt(target.order.orderValueBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Delivered USD</span>
                    <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                      ${formatNumber(target.order.deliveredUsd)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Remaining USD Due (পাওনা)</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        target.order.remainingUsd > 0.01 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      ${formatNumber(target.order.remainingUsd)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">
                      Cash / Bank / Wallet Collected
                    </span>
                    <span className="font-mono tabular-nums text-emerald-700 font-medium">
                      {formatBdt(target.order.directCollectedBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Advance Adjusted</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatBdt(target.order.advanceAdjustedBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">
                      Direct Buyer ({target.order.effectiveSourceCurrency}) Paid
                    </span>
                    <span className="font-mono tabular-nums text-teal-700">
                      {formatBdt(target.order.directSettledBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between bg-slate-50 font-semibold">
                    <span>Net Receivable (BDT)</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatBdt(target.order.netOrderReceivableBdt)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {target.type === 'customer_due' && (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-slate-500">Customer</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {target.customer.name} ({target.customer.code})
                    {target.customer.phone ? ` · ${target.customer.phone}` : ''}
                  </div>
                  {target.customer.address && (
                    <div className="text-slate-500 mt-0.5">{target.customer.address}</div>
                  )}
                </div>

                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">
                      Total Purchases ({target.summary.purchaseCount} tx)
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900">
                      {formatBdt(target.summary.totalPurchaseBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Settled on Purchases</span>
                    <span className="font-mono tabular-nums text-emerald-700 font-medium">
                      {formatBdt(target.summary.totalPaidOnOwnPurchasesBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between bg-slate-50 font-semibold">
                    <span>Purchase Due Balance (বকেয়া)</span>
                    <span
                      className={`font-mono tabular-nums ${
                        target.summary.totalDueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatBdt(target.summary.totalDueBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">Available Advance (অ্যাডভান্স)</span>
                    <span className="font-mono tabular-nums font-semibold text-teal-700">
                      {formatBdt(target.summary.availableAdvanceBdt)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 flex justify-between">
                    <span className="text-slate-600">USD Ordered / Delivered</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      ${formatNumber(target.summary.totalUsdOrdered)} / $
                      {formatNumber(target.summary.totalUsdDelivered)}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between font-semibold">
                    <span>Pending USD Due (ডলার পাওনা)</span>
                    <span
                      className={`font-mono tabular-nums ${
                        target.summary.totalUsdDue > 0.01 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      ${formatNumber(target.summary.totalUsdDue)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* WhatsApp Text Share Box */}
          <div className="space-y-2.5 print:hidden">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <MessageSquareText className="w-4 h-4 text-teal-700" />
                <span>WhatsApp Share Summary</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy WhatsApp Text
                  </>
                )}
              </button>
            </div>
            <textarea
              readOnly
              rows={7}
              value={whatsappText}
              className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
