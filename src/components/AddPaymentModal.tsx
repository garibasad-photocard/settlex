import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import type {
  AccountMethod,
  AppSettings,
  ChargePreset,
  Customer,
  DirectSettlementTarget,
  EnrichedPurchase,
  EnrichedUsdOrder,
  PartyType,
  PaymentAccount,
  PaymentBy,
  PaymentMethod,
} from '../types';
import { formatBdt, formatDateTime, formatNumber } from '../lib/ledger';

type SimplePaymentMode = 'office' | 'direct_buyer' | 'advance_or_other';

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
    directChannel?: AccountMethod;
    directReference?: string;
    amount: number;
    charge: number;
    notes?: string;
  }) => Promise<void>;
}

const LAST_PURCHASE_ACCOUNT_KEY = 'mudrakhata_last_purchase_account_id';

function getRememberedAccount(accounts: PaymentAccount[]): PaymentAccount | undefined {
  try {
    const saved = window.localStorage.getItem(LAST_PURCHASE_ACCOUNT_KEY);
    if (saved) {
      const found = accounts.find((a) => a.id === saved);
      if (found) return found;
    }
  } catch {
    // ignore storage errors
  }
  return accounts.find((a) => a.method === 'Bank') ?? accounts[0];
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
  const sortedBuyers = useMemo(() => {
    const rank = (pt?: PartyType) => (pt === 'UsdBuyer' ? 0 : pt === 'Both' ? 1 : 2);
    return [...customers].sort((a, b) => rank(a.partyType) - rank(b.partyType));
  }, [customers]);

  const otherCustomers = sortedBuyers.filter((c) => c.id !== purchase.customerId);
  const activeUsdOrders = useMemo(
    () => usdOrders.filter((o) => o.status !== 'Cancelled'),
    [usdOrders],
  );

  const rememberedAccount = getRememberedAccount(accounts);
  const [mode, setMode] = useState<SimplePaymentMode>('office');
  const [paymentBy, setPaymentBy] = useState<PaymentBy>('Self');
  const [payerCustomerId, setPayerCustomerId] = useState<string>(
    otherCustomers[0]?.id ?? customers[0]?.id ?? '',
  );
  const [method, setMethod] = useState<PaymentMethod>(rememberedAccount?.method ?? 'Bank');
  const [accountId, setAccountId] = useState<string>(rememberedAccount?.id ?? '');
  const [directSettlementTarget, setDirectSettlementTarget] =
    useState<DirectSettlementTarget>('usd_order');
  const [linkedUsdOrderId, setLinkedUsdOrderId] = useState<string>('');
  const [directChannel, setDirectChannel] = useState<AccountMethod>('Bank');
  const [directReference, setDirectReference] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>(String(purchase.dueBdt));
  const [chargeStr, setChargeStr] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');
  const [showOptional, setShowOptional] = useState(false);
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

  const handleModeChange = (nextMode: SimplePaymentMode) => {
    setMode(nextMode);
    if (nextMode === 'office') {
      setPaymentBy('Self');
      const rem = getRememberedAccount(accounts);
      const nextMethod: PaymentMethod = rem?.method ?? 'Bank';
      setMethod(nextMethod);
      setAccountId(rem?.id ?? accounts.find((a) => a.method === nextMethod)?.id ?? '');
      return;
    }
    if (nextMode === 'direct_buyer') {
      setMethod('DirectBuyer');
      setAccountId('');
      setPaymentBy('Other Customer');
      const taggedOrder = purchase.linkedUsdOrderId
        ? activeUsdOrders.find((o) => o.id === purchase.linkedUsdOrderId)
        : undefined;
      const openOrder = activeUsdOrders.find((o) => o.netOrderReceivableBdt > 0.01);
      const buyerId =
        taggedOrder?.customerId ||
        openOrder?.customerId ||
        otherCustomers[0]?.id ||
        customers[0]?.id ||
        '';
      setPayerCustomerId(buyerId);
      const ordId = pickDefaultOrder(buyerId);
      setLinkedUsdOrderId(ordId);
      setDirectSettlementTarget(ordId ? 'usd_order' : 'advance');
      return;
    }
    // advance_or_other
    const selfAdv = customerAdvanceBalances[purchase.customerId] ?? 0;
    if (selfAdv > 0.01) {
      setPaymentBy('Self');
      setMethod('Advance');
      setAccountId('');
    } else {
      setPaymentBy('Other Customer');
      setPayerCustomerId(otherCustomers[0]?.id ?? '');
      setMethod('Bank');
      setAccountId(accounts.find((a) => a.method === 'Bank')?.id ?? accounts[0]?.id ?? '');
    }
  };

  const handleOfficeChannelChange = (ch: AccountMethod) => {
    setMethod(ch);
    const rem = getRememberedAccount(accounts);
    if (rem && rem.method === ch) {
      setAccountId(rem.id);
    } else {
      setAccountId(accounts.find((a) => a.method === ch)?.id ?? '');
    }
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
      setError('Please select the USD Buyer / Payer.');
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
            'Select an open USD Order for this buyer, or switch target to Buyer Advance.',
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
      setError('Please select an Office Account.');
      return;
    } else {
      try {
        window.localStorage.setItem(LAST_PURCHASE_ACCOUNT_KEY, accountId);
      } catch {
        // ignore storage errors
      }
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
              directChannel,
              directReference: directReference.trim(),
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
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Pay Supplier Due — {purchase.txCode}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Supplier: {purchase.customerName} · {formatNumber(purchase.currencyAmount)}{' '}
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
          <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div>
              <div className="text-slate-500">Total Purchase</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-0.5">
                {formatBdt(purchase.totalBdt)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Paid</div>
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

          {/* 3 Clear Payment Modes */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              How is this paid? (কিভাবে পরিশোধ হচ্ছে)
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'office', label: 'অফিস অ্যাকাউন্ট' },
                  { id: 'direct_buyer', label: 'বায়ার সরাসরি (Direct)' },
                  { id: 'advance_or_other', label: 'অ্যাডভান্স / ৩য় পক্ষ' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleModeChange(item.id)}
                  className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors ${
                    mode === item.id
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {mode === 'office' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['Cash', 'Bank', 'Wallet'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => handleOfficeChannelChange(ch)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      method === ch
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Office Account ({method}) *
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
          )}

          {mode === 'direct_buyer' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    USD Buyer (কে সরাসরি পরিশোধ করলো) *
                  </label>
                  <select
                    value={payerCustomerId}
                    onChange={(e) => handlePayerChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Select USD Buyer...</option>
                    {sortedBuyers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Buyer Paid Via (মাধ্যম)
                  </label>
                  <select
                    value={directChannel}
                    onChange={(e) => setDirectChannel(e.target.value as AccountMethod)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="Bank">Bank Transfer</option>
                    <option value="Wallet">Wallet (bKash / Nagad)</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Adjust Against (কোন হিসাব সমন্বয়)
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
                      : 'Advance Credit'}
                  </label>
                  {directSettlementTarget === 'usd_order' ? (
                    buyerUsdOrders.length === 0 ? (
                      <div className="px-3 py-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg">
                        No open USD orders. Switch to Buyer Advance.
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
                      Credits +{formatBdt(amount)} to Buyer Advance (No cash impact)
                    </div>
                  )}
                </div>
              </div>

              <input
                type="text"
                value={directReference}
                onChange={(e) => setDirectReference(e.target.value)}
                placeholder="Direct Slip / TxID / Bank Ref (Optional)"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          )}

          {mode === 'advance_or_other' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payer
                </label>
                <select
                  value={paymentBy === 'Self' ? '__SELF__' : payerCustomerId}
                  onChange={(e) => {
                    if (e.target.value === '__SELF__') {
                      setPaymentBy('Self');
                    } else {
                      setPaymentBy('Other Customer');
                      setPayerCustomerId(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="__SELF__">Self ({purchase.customerName})</option>
                  {otherCustomers.map((c) => (
                    <option key={c.id} value={c.id}>
                      3rd Party: {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Method
                </label>
                <select
                  value={method}
                  onChange={(e) => {
                    const nextM = e.target.value as PaymentMethod;
                    setMethod(nextM);
                    if (nextM !== 'Advance' && nextM !== 'DirectBuyer') {
                      setAccountId(
                        accounts.find((a) => a.method === nextM)?.id ?? accounts[0]?.id ?? '',
                      );
                    } else {
                      setAccountId('');
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="Advance">
                    Advance Balance ({formatBdt(payerAvailableAdvance)})
                  </option>
                  <option value="Bank">Bank</option>
                  <option value="Wallet">Wallet</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              {method !== 'Advance' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Account ({method})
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
              )}
            </div>
          )}

          {/* Amount Input with 1-Click Full Due */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Payment Amount (BDT) *
              </label>
              <button
                type="button"
                onClick={() => setAmountStr(String(purchase.dueBdt))}
                className="text-[11px] font-medium text-teal-700 hover:underline"
              >
                Full Due ({formatBdt(purchase.dueBdt)})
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

          {/* Optional Charge & Note */}
          <div>
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-700"
            >
              {showOptional ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              + Payment Charge &amp; Note (ঐচ্ছিক)
            </button>

            {showOptional && (
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-xs font-medium text-slate-700">
                      Charge (BDT)
                    </label>
                    {paymentChargePresets.length > 0 && (
                      <select
                        aria-label="Apply charge preset"
                        value=""
                        onChange={(e) => {
                          const preset = paymentChargePresets.find(
                            (p) => p.id === e.target.value,
                          );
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Note
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Transfer reference..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <div>
              <div className="text-slate-600">
                Total ({settings.paymentChargeMode === 'customer' ? 'Principal + Charge' : 'Principal'}):{' '}
                <span className="font-mono font-semibold text-slate-900">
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
              <div className="text-slate-500">Due After</div>
              <div
                className={`font-mono tabular-nums font-bold text-sm ${
                  remainingAfter <= 0.01 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {formatBdt(remainingAfter)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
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
              {submitting ? 'Saving...' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
