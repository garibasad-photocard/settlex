import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type {
  AppSettings,
  ChargePreset,
  Customer,
  DirectSettlementTarget,
  EnrichedPurchase,
  EnrichedUsdOrder,
  PaymentAccount,
  PaymentBy,
  PaymentMethod,
} from '../types';
import { formatBdt, formatDateTime, formatNumber } from '../lib/ledger';

interface AddPaymentModalProps {
  purchase: EnrichedPurchase;
  customers: Customer[];
  accounts: PaymentAccount[];
  settings: AppSettings;
  usdOrders: EnrichedUsdOrder[];
  chargePresets?: ChargePreset[];
  customerAdvanceBalances: Record<string, number>;
  onClose: () => void;
  onSubmitPayment: (payload: {
    purchaseId: string;
    paymentBy: PaymentBy;
    payerCustomerId?: string;
    method: PaymentMethod;
    accountId: string;
    directSettlementTarget?: DirectSettlementTarget;
    linkedUsdOrderId?: string;
    amount: number;
    charge: number;
    notes?: string;
  }) => Promise<void>;
}

export const AddPaymentModal: React.FC<AddPaymentModalProps> = ({
  purchase,
  customers,
  accounts,
  settings,
  usdOrders,
  chargePresets,
  customerAdvanceBalances,
  onClose,
  onSubmitPayment,
}) => {
  const otherCustomers = customers.filter((c) => c.id !== purchase.customerId);
  const activeUsdOrders = useMemo(
    () => usdOrders.filter((o) => o.status !== 'Cancelled'),
    [usdOrders],
  );
  const [paymentBy, setPaymentBy] = useState<PaymentBy>('Self');
  const [payerCustomerId, setPayerCustomerId] = useState<string>(otherCustomers[0]?.id ?? '');
  const [method, setMethod] = useState<PaymentMethod>('Bank');
  const [accountId, setAccountId] = useState<string>(
    accounts.find((a) => a.method === 'Bank')?.id ?? accounts[0]?.id ?? '',
  );
  const [directSettlementTarget, setDirectSettlementTarget] =
    useState<DirectSettlementTarget>('usd_order');
  const [linkedUsdOrderId, setLinkedUsdOrderId] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>(String(purchase.dueBdt));
  const [chargeStr, setChargeStr] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchingAccounts = accounts.filter((a) => a.method === method);
  const effectivePayerId =
    paymentBy === 'Other Customer' ? payerCustomerId : purchase.customerId;
  const payerAvailableAdvance = effectivePayerId
    ? customerAdvanceBalances[effectivePayerId] ?? 0
    : 0;
  const buyerUsdOrders = useMemo(
    () =>
      activeUsdOrders.filter(
        (o) => o.customerId === effectivePayerId && o.netOrderReceivableBdt > 0.01,
      ),
    [activeUsdOrders, effectivePayerId],
  );
  const paymentChargePresets = useMemo(
    () =>
      (chargePresets ?? []).filter(
        (p) => p.active && (p.category === 'payment_charge' || p.category === 'expense'),
      ),
    [chargePresets],
  );
  const amount = Math.max(0, Number(amountStr) || 0);
  const charge = Math.max(0, Number(chargeStr) || 0);
  const totalPayment =
    settings.paymentChargeMode === 'customer' ? amount + charge : amount;
  const remainingAfter = Math.max(0, Math.round((purchase.dueBdt - amount) * 100) / 100);

  const pickDefaultOrder = (buyerId: string) => {
    if (purchase.linkedUsdOrderId) {
      const tagged = activeUsdOrders.find(
        (o) =>
          o.id === purchase.linkedUsdOrderId &&
          o.customerId === buyerId &&
          o.netOrderReceivableBdt > 0.01,
      );
      if (tagged) return tagged.id;
    }
    return (
      activeUsdOrders.find(
        (o) => o.customerId === buyerId && o.netOrderReceivableBdt > 0.01,
      )?.id ?? ''
    );
  };

  const handleMethodChange = (nextMethod: PaymentMethod) => {
    setMethod(nextMethod);
    if (nextMethod === 'Advance') {
      setAccountId('');
      return;
    }
    if (nextMethod === 'DirectBuyer') {
      setAccountId('');
      setPaymentBy('Other Customer');
      const taggedOrder = purchase.linkedUsdOrderId
        ? activeUsdOrders.find((o) => o.id === purchase.linkedUsdOrderId)
        : undefined;
      const buyerId =
        payerCustomerId ||
        taggedOrder?.customerId ||
        otherCustomers[0]?.id ||
        customers[0]?.id ||
        '';
      setPayerCustomerId(buyerId);
      const ordId = pickDefaultOrder(buyerId);
      setLinkedUsdOrderId(ordId);
      setDirectSettlementTarget(ordId ? 'usd_order' : 'advance');
      return;
    }
    const firstMatch = accounts.find((a) => a.method === nextMethod);
    if (firstMatch) setAccountId(firstMatch.id);
  };

  const handlePayerChange = (nextPayerId: string) => {
    setPayerCustomerId(nextPayerId);
    if (method === 'DirectBuyer') {
      const ordId = pickDefaultOrder(nextPayerId);
      setLinkedUsdOrderId(ordId);
      setDirectSettlementTarget(ordId ? 'usd_order' : 'advance');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (amount <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    if (amount > purchase.dueBdt + 0.01) {
      setError(`Amount cannot exceed remaining due (${formatBdt(purchase.dueBdt)}).`);
      return;
    }
    if (paymentBy === 'Other Customer' && !payerCustomerId) {
      setError('Please select the Payer / USD Buyer.');
      return;
    }
    if (method === 'Advance') {
      if (totalPayment > payerAvailableAdvance + 0.01) {
        setError(
          `Available advance balance (${formatBdt(
            payerAvailableAdvance,
          )}) is less than ${formatBdt(totalPayment)}.`,
        );
        return;
      }
    } else if (method === 'DirectBuyer') {
      if (directSettlementTarget === 'usd_order') {
        const targetOrder = buyerUsdOrders.find((o) => o.id === linkedUsdOrderId);
        if (!targetOrder) {
          setError(
            'Please select a valid USD Order for this buyer, or switch target to Buyer Advance.',
          );
          return;
        }
        if (amount > targetOrder.netOrderReceivableBdt + 0.01) {
          setError(
            `Amount exceeds ${targetOrder.orderCode} remaining receivable (${formatBdt(
              targetOrder.netOrderReceivableBdt,
            )}).`,
          );
          return;
        }
      }
    } else if (!accountId) {
      setError('Please select a Payment Account.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitPayment({
        purchaseId: purchase.id,
        paymentBy,
        payerCustomerId:
          paymentBy === 'Other Customer' ? payerCustomerId : purchase.customerId,
        method,
        accountId: method === 'Advance' || method === 'DirectBuyer' ? '' : accountId,
        ...(method === 'DirectBuyer'
          ? {
              directSettlementTarget,
              linkedUsdOrderId:
                directSettlementTarget === 'usd_order' ? linkedUsdOrderId : undefined,
            }
          : {}),
        amount,
        charge,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Record Payment for {purchase.txCode}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Buyer: {purchase.customerName} · {formatNumber(purchase.currencyAmount)}{' '}
              {purchase.currency} · {formatDateTime(purchase.dateTime)}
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
          {/* Purchase Summary Strip */}
          <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div>
              <div className="text-slate-500">Total Purchase</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-0.5">
                {formatBdt(purchase.totalBdt)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Paid Principal</div>
              <div className="font-mono tabular-nums font-semibold text-emerald-700 text-sm mt-0.5">
                {formatBdt(purchase.paidPrincipalBdt)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Current Due</div>
              <div className="font-mono tabular-nums font-semibold text-red-700 text-sm mt-0.5">
                {formatBdt(purchase.dueBdt)}
              </div>
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment By
              </label>
              <select
                value={paymentBy}
                disabled={method === 'DirectBuyer'}
                onChange={(e) => setPaymentBy(e.target.value as PaymentBy)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100"
              >
                <option value="Self">Self ({purchase.customerName})</option>
                <option value="Other Customer">Other Customer / USD Buyer</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {method === 'DirectBuyer'
                  ? 'USD Buyer (সরাসরি পেমেন্টকারী)'
                  : 'Payer Customer'}
              </label>
              {paymentBy === 'Other Customer' ? (
                <select
                  value={payerCustomerId}
                  onChange={(e) => handlePayerChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select Payer / USD Buyer...</option>
                  {(method === 'DirectBuyer' ? customers : otherCustomers).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  readOnly
                  value={purchase.customerName}
                  className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
                />
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Method (Direct Buyer = ডলার বায়ার সরাসরি সেলারকে পরিশোধ)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'Cash', label: 'Cash' },
                    { id: 'Bank', label: 'Bank' },
                    { id: 'Wallet', label: 'Wallet' },
                    { id: 'Advance', label: 'Advance' },
                    { id: 'DirectBuyer', label: 'Direct Buyer' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleMethodChange(m.id)}
                    className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      method === m.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'DirectBuyer' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Adjust Toward (কোথায় সমন্বয় হবে)
                  </label>
                  <select
                    value={directSettlementTarget}
                    onChange={(e) =>
                      setDirectSettlementTarget(e.target.value as DirectSettlementTarget)
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="usd_order">USD Order Receivable</option>
                    <option value="advance">Buyer Advance Balance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {directSettlementTarget === 'usd_order'
                      ? 'Target USD Order'
                      : 'Cash/Bank Impact'}
                  </label>
                  {directSettlementTarget === 'usd_order' ? (
                    buyerUsdOrders.length === 0 ? (
                      <div className="px-3 py-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg">
                        No open USD orders for this buyer. Switch to Buyer Advance.
                      </div>
                    ) : (
                      <select
                        value={linkedUsdOrderId}
                        onChange={(e) => setLinkedUsdOrderId(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="">Select USD Order...</option>
                        {buyerUsdOrders.map((ord) => (
                          <option key={ord.id} value={ord.id}>
                            {ord.orderCode} · Due {formatBdt(ord.netOrderReceivableBdt)}
                          </option>
                        ))}
                      </select>
                    )
                  ) : (
                    <div className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-600">
                      Credits +{formatBdt(amount)} to buyer&apos;s Advance (No Cash/Bank entry)
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {method === 'Advance'
                    ? 'Advance Balance Source'
                    : `Payment Account (${method})`}
                </label>
                {method === 'Advance' ? (
                  <div className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                    <span className="text-slate-600">Available Advance</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        payerAvailableAdvance > 0.01 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {formatBdt(payerAvailableAdvance)}
                    </span>
                  </div>
                ) : (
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
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Amount (মূল পেমেন্ট)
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
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-medium text-slate-700">
                  Payment Charge (BDT)
                </label>
                {paymentChargePresets.length > 0 && (
                  <select
                    aria-label="Apply charge preset"
                    value=""
                    onChange={(e) => {
                      const preset = paymentChargePresets.find((p) => p.id === e.target.value);
                      if (preset) {
                        setChargeStr(String(preset.defaultAmountBdt));
                        if (!notes) setNotes(preset.name);
                      }
                    }}
                    className="text-[11px] text-teal-700 font-medium bg-transparent focus:outline-none cursor-pointer"
                  >
                    <option value="">Preset...</option>
                    {paymentChargePresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (৳{p.defaultAmountBdt})
                      </option>
                    ))}
                  </select>
                )}
              </div>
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
              Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Transfer reference or receipt note"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Calculation Preview */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <div className="space-y-0.5">
              <div className="text-slate-600">
                Total Payment ({settings.paymentChargeMode === 'customer' ? 'Principal + Charge' : 'Principal only'}):{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatBdt(totalPayment)}
                </span>
              </div>
              {settings.paymentChargeMode === 'company_expense' && charge > 0 && (
                <div className="text-amber-700">
                  Company Expense Charge: <span className="font-mono">{formatBdt(charge)}</span>
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-slate-500">Due After Payment</div>
              <div
                className={`font-mono tabular-nums font-bold text-sm ${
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
              {submitting ? 'Recording...' : 'Confirm Payment & Update Ledger'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
