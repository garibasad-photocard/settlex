import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  ChargePreset,
  CurrencyCode,
  Customer,
  DirectSettlementTarget,
  EnrichedUsdOrder,
  MasterCurrency,
  PaymentAccount,
  PaymentBy,
  PaymentMethod,
} from '../types';
import type { PurchasePaymentDraft } from '../lib/api';
import { CURRENCIES, formatBdt, formatNumber } from '../lib/ledger';

interface DraftPaymentRow {
  localId: string;
  paymentBy: PaymentBy;
  payerCustomerId: string;
  method: PaymentMethod;
  accountId: string;
  directSettlementTarget: DirectSettlementTarget;
  linkedUsdOrderId: string;
  amountStr: string;
  chargeStr: string;
  notes: string;
}

interface NewPurchaseWorkflowProps {
  customers: Customer[];
  accounts: PaymentAccount[];
  settings: AppSettings;
  usdOrders: EnrichedUsdOrder[];
  currencies?: MasterCurrency[];
  chargePresets?: ChargePreset[];
  customerAdvanceBalances: Record<string, number>;
  preselectedCustomerId?: string;
  onCreateCustomer: (payload: {
    name: string;
    phone: string;
    address: string;
    notes: string;
  }) => Promise<Customer>;
  onSubmitPurchase: (payload: {
    customerId: string;
    dateTime?: string;
    currency: CurrencyCode;
    exchangeRate: number;
    currencyAmount: number;
    purchaseCharge: number;
    linkedUsdOrderId?: string;
    notes?: string;
    payments: PurchasePaymentDraft[];
  }) => Promise<void>;
  onCancel: () => void;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export const NewPurchaseWorkflow: React.FC<NewPurchaseWorkflowProps> = ({
  customers,
  accounts,
  settings,
  usdOrders,
  currencies,
  chargePresets,
  customerAdvanceBalances,
  preselectedCustomerId,
  onCreateCustomer,
  onSubmitPurchase,
  onCancel,
}) => {
  const [customerId, setCustomerId] = useState<string>(
    preselectedCustomerId || customers[0]?.id || '',
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const [dateTimeInput, setDateTimeInput] = useState(() => toLocalDateTimeInput(new Date()));
  const [currency, setCurrency] = useState<CurrencyCode>('SAR');
  const [exchangeRateStr, setExchangeRateStr] = useState<string>(
    String(settings.defaultRates.SAR ?? 33.5),
  );
  const [currencyAmountStr, setCurrencyAmountStr] = useState<string>('1000');
  const [purchaseChargeStr, setPurchaseChargeStr] = useState<string>('300');
  const [linkedUsdOrderId, setLinkedUsdOrderId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [draftPayments, setDraftPayments] = useState<DraftPaymentRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeUsdOrders = useMemo(
    () => usdOrders.filter((o) => o.status !== 'Cancelled'),
    [usdOrders],
  );

  const currencyOptions = useMemo(() => {
    const active = (currencies ?? []).filter((c) => c.active);
    if (active.length > 0) {
      return active.map((c) => ({
        code: c.code,
        label: `${c.code} — ${c.name}`,
        rate: c.defaultRateBdt,
      }));
    }
    return CURRENCIES.map((c) => ({
      code: c.code,
      label: c.label,
      rate: settings.defaultRates[c.code] ?? 0,
    }));
  }, [currencies, settings.defaultRates]);

  const purchaseChargePresets = useMemo(
    () =>
      (chargePresets ?? []).filter(
        (p) => p.active && p.category === 'purchase_charge',
      ),
    [chargePresets],
  );

  const paymentChargePresets = useMemo(
    () =>
      (chargePresets ?? []).filter(
        (p) => p.active && (p.category === 'payment_charge' || p.category === 'expense'),
      ),
    [chargePresets],
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [customers, customerSearch]);

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

  const rate = Math.max(0, Number(exchangeRateStr) || 0);
  const currencyAmount = Math.max(0, Number(currencyAmountStr) || 0);
  const purchaseCharge = Math.max(0, Number(purchaseChargeStr) || 0);
  const currencyValueBdt = Math.round((currencyAmount * rate + Number.EPSILON) * 100) / 100;
  const totalBdt = Math.round((currencyValueBdt + purchaseCharge + Number.EPSILON) * 100) / 100;

  const totalPaidPrincipal = draftPayments.reduce(
    (sum, p) => sum + Math.max(0, Number(p.amountStr) || 0),
    0,
  );
  const totalPaymentCharge = draftPayments.reduce(
    (sum, p) => sum + Math.max(0, Number(p.chargeStr) || 0),
    0,
  );
  const dueBdt = Math.max(0, Math.round((totalBdt - totalPaidPrincipal) * 100) / 100);

  const resultingStatus =
    dueBdt <= 0.01 && totalBdt > 0
      ? 'Paid'
      : totalPaidPrincipal > 0
        ? 'Partial'
        : 'Due';

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency);
    const matched = currencyOptions.find((c) => c.code === nextCurrency);
    const defaultRate = matched?.rate || settings.defaultRates[nextCurrency];
    if (defaultRate) {
      setExchangeRateStr(String(defaultRate));
    }
  };

  const handleAddInlineCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) {
      setError('Please enter a customer name.');
      return;
    }
    setError(null);
    setCreatingCustomer(true);
    try {
      const created = await onCreateCustomer({
        name: newCustName.trim(),
        phone: newCustPhone.trim(),
        address: newCustAddress.trim(),
        notes: '',
      });
      setCustomerId(created.id);
      setShowNewCustomerForm(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setCustomerSearch('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create customer.');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const getDefaultAccountForMethod = (method: PaymentMethod): string => {
    if (method === 'Advance' || method === 'DirectBuyer') return '';
    return accounts.find((a) => a.method === method)?.id ?? accounts[0]?.id ?? '';
  };

  const getDefaultOrderForBuyer = (buyerId: string): string => {
    if (linkedUsdOrderId) {
      const tagged = activeUsdOrders.find(
        (o) =>
          o.id === linkedUsdOrderId &&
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

  const handleAddPaymentRow = (initialMethod?: PaymentMethod) => {
    const defaultMethod: PaymentMethod =
      initialMethod ?? (draftPayments.length === 0 ? 'Bank' : 'Wallet');
    const taggedOrder = linkedUsdOrderId
      ? activeUsdOrders.find((o) => o.id === linkedUsdOrderId)
      : undefined;
    const otherCust =
      taggedOrder?.customerId ||
      customers.find((c) => c.id !== customerId)?.id ||
      customers[0]?.id ||
      '';
    const defaultOrderId = getDefaultOrderForBuyer(otherCust);
    const isDirect = defaultMethod === 'DirectBuyer';
    setDraftPayments((prev) => [
      ...prev,
      {
        localId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        paymentBy: isDirect ? 'Other Customer' : 'Self',
        payerCustomerId: otherCust,
        method: defaultMethod,
        accountId: getDefaultAccountForMethod(defaultMethod),
        directSettlementTarget: defaultOrderId ? 'usd_order' : 'advance',
        linkedUsdOrderId: defaultOrderId,
        amountStr: dueBdt > 0 ? String(dueBdt) : '',
        chargeStr: '0',
        notes: '',
      },
    ]);
  };

  const updatePaymentRow = (localId: string, patch: Partial<DraftPaymentRow>) => {
    setDraftPayments((prev) =>
      prev.map((row) => {
        if (row.localId !== localId) return row;
        const updated = { ...row, ...patch };
        if (patch.method && patch.method !== row.method) {
          updated.accountId = getDefaultAccountForMethod(patch.method);
          if (patch.method === 'DirectBuyer') {
            updated.paymentBy = 'Other Customer';
            const taggedOrder = linkedUsdOrderId
              ? activeUsdOrders.find((o) => o.id === linkedUsdOrderId)
              : undefined;
            const preferredBuyer =
              updated.payerCustomerId ||
              taggedOrder?.customerId ||
              customers.find((c) => c.id !== customerId)?.id ||
              customers[0]?.id ||
              '';
            updated.payerCustomerId = preferredBuyer;
            const buyerOrderId = getDefaultOrderForBuyer(preferredBuyer);
            updated.linkedUsdOrderId = buyerOrderId;
            updated.directSettlementTarget = buyerOrderId ? 'usd_order' : 'advance';
          }
        }
        if (
          patch.payerCustomerId !== undefined &&
          patch.payerCustomerId !== row.payerCustomerId &&
          updated.method === 'DirectBuyer'
        ) {
          const buyerOrderId = getDefaultOrderForBuyer(patch.payerCustomerId);
          updated.linkedUsdOrderId = buyerOrderId;
          updated.directSettlementTarget = buyerOrderId ? 'usd_order' : 'advance';
        }
        return updated;
      }),
    );
  };

  const removePaymentRow = (localId: string) => {
    setDraftPayments((prev) => prev.filter((row) => row.localId !== localId));
  };

  const handleCompleteTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customerId) {
      setError('Step 1: Please select or create a customer.');
      return;
    }
    if (rate <= 0 || currencyAmount <= 0) {
      setError('Step 2: Exchange rate and currency amount must be greater than zero.');
      return;
    }
    if (totalPaidPrincipal > totalBdt + 0.01) {
      setError(
        `Total payment principal (${formatBdt(totalPaidPrincipal)}) exceeds Total Purchase (${formatBdt(
          totalBdt,
        )}).`,
      );
      return;
    }

    const preparedPayments: PurchasePaymentDraft[] = [];
    const advanceUsedByPayer: Record<string, number> = {};
    const directAdvanceCreditedByPayer: Record<string, number> = {};
    const orderSettledNow: Record<string, number> = {};

    for (let i = 0; i < draftPayments.length; i++) {
      const row = draftPayments[i];
      const amount = Number(row.amountStr);
      const charge = Number(row.chargeStr || '0');
      if (!Number.isFinite(amount) || amount <= 0) {
        setError(`Payment 0${i + 1}: Payment amount must be greater than zero.`);
        return;
      }
      if (!Number.isFinite(charge) || charge < 0) {
        setError(`Payment 0${i + 1}: Payment charge cannot be negative.`);
        return;
      }
      if (row.paymentBy === 'Other Customer' && !row.payerCustomerId) {
        setError(`Payment 0${i + 1}: Please select the Payer / USD Buyer.`);
        return;
      }
      const effectivePayerId =
        row.paymentBy === 'Other Customer' ? row.payerCustomerId : customerId;
      if (row.method === 'Advance') {
        const deduct =
          settings.paymentChargeMode === 'customer' ? amount + charge : amount;
        advanceUsedByPayer[effectivePayerId] =
          (advanceUsedByPayer[effectivePayerId] ?? 0) + deduct;
        const avail =
          (customerAdvanceBalances[effectivePayerId] ?? 0) +
          (directAdvanceCreditedByPayer[effectivePayerId] ?? 0);
        if (advanceUsedByPayer[effectivePayerId] > avail + 0.01) {
          const payerName =
            customers.find((c) => c.id === effectivePayerId)?.name ?? 'Customer';
          setError(
            `Payment 0${i + 1}: ${payerName}'s available advance balance is ${formatBdt(
              avail,
            )}.`,
          );
          return;
        }
      } else if (row.method === 'DirectBuyer') {
        if (row.directSettlementTarget === 'usd_order') {
          const targetOrder = activeUsdOrders.find(
            (o) => o.id === row.linkedUsdOrderId && o.customerId === effectivePayerId,
          );
          if (!targetOrder) {
            setError(
              `Payment 0${i + 1}: Select a valid USD Order for this buyer or switch target to Buyer Advance.`,
            );
            return;
          }
          orderSettledNow[targetOrder.id] =
            (orderSettledNow[targetOrder.id] ?? 0) + amount;
          if (orderSettledNow[targetOrder.id] > targetOrder.netOrderReceivableBdt + 0.01) {
            setError(
              `Payment 0${i + 1}: Amount exceeds ${targetOrder.orderCode} remaining receivable (${formatBdt(
                targetOrder.netOrderReceivableBdt,
              )}).`,
            );
            return;
          }
        } else {
          directAdvanceCreditedByPayer[effectivePayerId] =
            (directAdvanceCreditedByPayer[effectivePayerId] ?? 0) + amount;
        }
      } else if (!row.accountId) {
        setError(`Payment 0${i + 1}: Please select a Payment Account.`);
        return;
      }
      preparedPayments.push({
        paymentBy: row.paymentBy,
        payerCustomerId: effectivePayerId,
        method: row.method,
        accountId:
          row.method === 'Advance' || row.method === 'DirectBuyer' ? '' : row.accountId,
        ...(row.method === 'DirectBuyer'
          ? {
              directSettlementTarget: row.directSettlementTarget,
              linkedUsdOrderId:
                row.directSettlementTarget === 'usd_order'
                  ? row.linkedUsdOrderId
                  : undefined,
            }
          : {}),
        amount,
        charge,
        notes: row.notes,
      });
    }

    setSubmitting(true);
    try {
      await onSubmitPurchase({
        customerId,
        dateTime: dateTimeInput ? new Date(dateTimeInput).toISOString() : undefined,
        currency,
        exchangeRate: rate,
        currencyAmount,
        purchaseCharge,
        linkedUsdOrderId: linkedUsdOrderId || undefined,
        notes,
        payments: preparedPayments,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleCompleteTransaction}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            New Currency Purchase Workflow
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Customer Select · Purchase Entry · Summary · Multi-Payment &amp; Charges · Ledger Update
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          Close
        </button>
      </div>

      {/* Horizontal 6-Step Progress Ribbon */}
      <div className="px-6 py-3 border-b border-slate-200 bg-white overflow-x-auto">
        <div className="flex items-center gap-2 text-xs text-slate-600 min-w-max">
          <span className={customerId ? 'text-teal-700 font-semibold' : 'font-medium text-slate-900'}>
            1. Customer Select
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          <span className={totalBdt > 0 ? 'text-teal-700 font-semibold' : 'font-medium'}>
            2. Purchase Entry
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          <span className={totalBdt > 0 ? 'text-teal-700 font-semibold' : 'font-medium'}>
            3. Purchase Summary
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          <span className={draftPayments.length > 0 ? 'text-teal-700 font-semibold' : 'font-medium'}>
            4. Payment Entry
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-medium">5. Charge &amp; Due</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-medium">6. Ledger Update</span>
        </div>
      </div>

      {error && (
        <div className="mx-6 mt-5 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Steps 1, 2, 4 */}
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Customer Select */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. Customer Select (কাস্টমার নির্বাচন)
                </h3>
                <p className="text-xs text-slate-500">
                  আগের কাস্টমার নির্বাচন করুন অথবা সরাসরি নতুন কাস্টমার যোগ করুন
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCustomerForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showNewCustomerForm ? 'Cancel New' : 'New Customer'}
              </button>
            </div>

            {showNewCustomerForm ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      placeholder="e.g. তারেক (Tareq)"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={newCustPhone}
                      onChange={(e) => setNewCustPhone(e.target.value)}
                      placeholder="+880 17..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Address
                    </label>
                    <input
                      type="text"
                      value={newCustAddress}
                      onChange={(e) => setNewCustAddress(e.target.value)}
                      placeholder="Dhaka"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={creatingCustomer}
                    onClick={handleAddInlineCustomer}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {creatingCustomer ? 'Saving...' : 'Save & Select Customer'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer by name, code, phone..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select Customer...</option>
                  {filteredCustomers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {selectedCustomer && (
              <div className="text-xs text-slate-600 flex items-center justify-between pt-1">
                <span>
                  Selected Buyer Advance Balance (অ্যাডভান্স জমা):
                </span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    (customerAdvanceBalances[selectedCustomer.id] ?? 0) > 0.01
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                  }`}
                >
                  {formatBdt(customerAdvanceBalances[selectedCustomer.id] ?? 0)}
                </span>
              </div>
            )}
          </section>

          <hr className="border-slate-200" />

          {/* Step 2: Currency Purchase Entry */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                2. Currency Purchase Entry (মুদ্রা ক্রয় তথ্য)
              </h3>
              <p className="text-xs text-slate-500">
                Formula: Total BDT = (Currency Amount × Exchange Rate) + Purchase Charge
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date &amp; Time (Auto)
                </label>
                <input
                  type="datetime-local"
                  value={dateTimeInput}
                  onChange={(e) => setDateTimeInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {currencyOptions.map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {cur.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Exchange Rate (BDT / 1 {currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={exchangeRateStr}
                  onChange={(e) => setExchangeRateStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency Amount ({currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={currencyAmountStr}
                  onChange={(e) => setCurrencyAmountStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Purchase Charge (BDT)
                  </label>
                  {purchaseChargePresets.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPurchaseChargeStr(
                          String(purchaseChargePresets[0].defaultAmountBdt),
                        )
                      }
                      className="text-[11px] font-medium text-teal-700 hover:underline whitespace-nowrap"
                    >
                      {purchaseChargePresets[0].name} (৳
                      {purchaseChargePresets[0].defaultAmountBdt})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={purchaseChargeStr}
                  onChange={(e) => setPurchaseChargeStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  For USD Order (কোন ডলার অর্ডারের জন্য — ঐচ্ছিক)
                </label>
                <select
                  value={linkedUsdOrderId}
                  onChange={(e) => setLinkedUsdOrderId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">None / General Purchase</option>
                  {activeUsdOrders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.orderCode} · {ord.customerName} (${formatNumber(ord.orderUsd)} USD)
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Note (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Batch or invoice note"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Step 4 & 5: Multi-Payment Entry */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  4. Payment Entry (এক বা একাধিক পেমেন্ট যোগ করুন)
                </h3>
                <p className="text-xs text-slate-500">
                  Cash / Bank / Wallet / Advance অথবা সরাসরি USD Buyer দিয়ে SAR বিক্রেতাকে পেমেন্ট (Direct Buyer)
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleAddPaymentRow()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Payment Row
              </button>
            </div>

            {draftPayments.length === 0 ? (
              <div className="p-5 border border-dashed border-slate-300 rounded-lg text-center bg-slate-50/50 space-y-3">
                <p className="text-sm text-slate-600">
                  No payments attached yet. Submitting now will record this purchase as{' '}
                  <span className="font-semibold text-red-700">Due ({formatBdt(totalBdt)})</span>.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddPaymentRow()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 bg-white rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add First Payment (Cash / Bank / Wallet)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPaymentRow('DirectBuyer')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 border border-slate-300 bg-white rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Direct Buyer Payment (বায়ার সরাসরি সেলারকে)
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {draftPayments.map((row, idx) => {
                  const rowAmount = Math.max(0, Number(row.amountStr) || 0);
                  const rowCharge = Math.max(0, Number(row.chargeStr) || 0);
                  const rowTotal =
                    settings.paymentChargeMode === 'customer'
                      ? rowAmount + rowCharge
                      : rowAmount;
                  const matchingAccounts = accounts.filter((a) => a.method === row.method);
                  const otherCustomers = customers.filter((c) => c.id !== customerId);
                  const effectivePayerId =
                    row.paymentBy === 'Other Customer' ? row.payerCustomerId : customerId;
                  const payerAvailAdvance = effectivePayerId
                    ? customerAdvanceBalances[effectivePayerId] ?? 0
                    : 0;
                  const buyerUsdOrders = activeUsdOrders.filter(
                    (o) =>
                      o.customerId === effectivePayerId && o.netOrderReceivableBdt > 0.01,
                  );

                  return (
                    <div
                      key={row.localId}
                      className="p-4 border border-slate-200 rounded-lg bg-slate-50/60 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                          <span>Payment {String(idx + 1).padStart(2, '0')}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 font-normal">
                            {row.method === 'DirectBuyer'
                              ? 'Direct USD Buyer → Seller (No Cash/Bank)'
                              : row.paymentBy === 'Other Customer'
                                ? 'Third-Party Payment'
                                : 'Self Payment'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removePaymentRow(row.localId)}
                          className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Payment By
                          </label>
                          <select
                            value={row.paymentBy}
                            disabled={row.method === 'DirectBuyer'}
                            onChange={(e) =>
                              updatePaymentRow(row.localId, {
                                paymentBy: e.target.value as PaymentBy,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100"
                          >
                            <option value="Self">Self ({selectedCustomer?.name ?? 'Seller'})</option>
                            <option value="Other Customer">Other Customer / USD Buyer</option>
                          </select>
                        </div>

                        {row.paymentBy === 'Other Customer' ? (
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              {row.method === 'DirectBuyer'
                                ? 'USD Buyer (সরাসরি পেমেন্টকারী)'
                                : 'Payer Customer (অন্য কাস্টমার হলে)'}
                            </label>
                            <select
                              value={row.payerCustomerId}
                              onChange={(e) =>
                                updatePaymentRow(row.localId, {
                                  payerCustomerId: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                            >
                              <option value="">Select Payer / USD Buyer...</option>
                              {(row.method === 'DirectBuyer' ? customers : otherCustomers).map(
                                (c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.code} · {c.name}
                                  </option>
                                ),
                              )}
                            </select>
                          </div>
                        ) : (
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Payer Customer
                            </label>
                            <input
                              type="text"
                              readOnly
                              value={selectedCustomer?.name ?? 'Select Party First'}
                              className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Payment Method (Direct Buyer = ডলার বায়ার সরাসরি সেলারকে পরিশোধ)
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 bg-white border border-slate-300 rounded-lg">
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
                                onClick={() => updatePaymentRow(row.localId, { method: m.id })}
                                className={`py-1.5 px-2 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                                  row.method === m.id
                                    ? 'bg-teal-700 text-white'
                                    : 'text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {row.method === 'DirectBuyer' ? (
                          <>
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                Adjust Toward (কোথায় সমন্বয় হবে)
                              </label>
                              <select
                                value={row.directSettlementTarget}
                                onChange={(e) =>
                                  updatePaymentRow(row.localId, {
                                    directSettlementTarget: e.target
                                      .value as DirectSettlementTarget,
                                  })
                                }
                                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                              >
                                <option value="usd_order">USD Order Receivable</option>
                                <option value="advance">Buyer Advance Balance</option>
                              </select>
                            </div>

                            {row.directSettlementTarget === 'usd_order' ? (
                              <div className="sm:col-span-2">
                                <label className="block text-xs font-medium text-slate-700 mb-1">
                                  Target USD Order (ডলার অর্ডার নির্বাচন)
                                </label>
                                {buyerUsdOrders.length === 0 ? (
                                  <div className="px-3 py-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg">
                                    No open USD orders with receivable for this buyer. Switch &quot;Adjust Toward&quot; to Buyer Advance Balance.
                                  </div>
                                ) : (
                                  <select
                                    value={row.linkedUsdOrderId}
                                    onChange={(e) =>
                                      updatePaymentRow(row.localId, {
                                        linkedUsdOrderId: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                                  >
                                    <option value="">Select USD Order...</option>
                                    {buyerUsdOrders.map((ord) => (
                                      <option key={ord.id} value={ord.id}>
                                        {ord.orderCode} · ${formatNumber(ord.orderUsd)} USD · Due{' '}
                                        {formatBdt(ord.netOrderReceivableBdt)}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            ) : (
                              <div className="sm:col-span-2">
                                <label className="block text-xs font-medium text-slate-700 mb-1">
                                  Cash/Bank Impact
                                </label>
                                <div className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-600">
                                  Paid directly to SAR Seller · Credits{' '}
                                  <span className="font-mono font-semibold text-emerald-700">
                                    +{formatBdt(rowAmount)}
                                  </span>{' '}
                                  to buyer&apos;s Advance Balance (No Cash/Bank entry)
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="sm:col-span-3">
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              {row.method === 'Advance'
                                ? 'Advance Adjustment Source'
                                : `Payment Account (${row.method})`}
                            </label>
                            {row.method === 'Advance' ? (
                              <div className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg flex items-center justify-between">
                                <span className="text-slate-600">Available Advance</span>
                                <span
                                  className={`font-mono tabular-nums font-semibold ${
                                    payerAvailAdvance > 0.01 ? 'text-emerald-700' : 'text-red-700'
                                  }`}
                                >
                                  {formatBdt(payerAvailAdvance)}
                                </span>
                              </div>
                            ) : (
                              <select
                                value={row.accountId}
                                onChange={(e) =>
                                  updatePaymentRow(row.localId, { accountId: e.target.value })
                                }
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
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-medium text-slate-700">
                              Payment Amount (BDT)
                            </label>
                            {dueBdt > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updatePaymentRow(row.localId, {
                                    amountStr: String(dueBdt + rowAmount),
                                  })
                                }
                                className="text-[11px] font-medium text-teal-700 hover:underline"
                              >
                                Fill Due
                              </button>
                            )}
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={row.amountStr}
                            onChange={(e) =>
                              updatePaymentRow(row.localId, { amountStr: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="text-xs font-medium text-slate-700">
                              Payment Charge (পেমেন্ট চার্জ)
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
                                    updatePaymentRow(row.localId, {
                                      chargeStr: String(preset.defaultAmountBdt),
                                      notes: row.notes || preset.name,
                                    });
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
                            value={row.chargeStr}
                            onChange={(e) =>
                              updatePaymentRow(row.localId, { chargeStr: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Total Payment (অটো হিসাব)
                          </label>
                          <input
                            type="text"
                            readOnly
                            value={formatBdt(rowTotal)}
                            className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg font-mono tabular-nums font-semibold text-slate-900"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
                        <span className="text-slate-500">
                          {row.method === 'DirectBuyer'
                            ? `Direct settlement: Buyer gets ${formatBdt(rowAmount)} credit · Cash/Bank unchanged`
                            : settings.paymentChargeMode === 'customer'
                              ? 'Charge added to payer total'
                              : 'Charge recorded as Company Expense'}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          Total Payment: {formatBdt(rowTotal)}
                          {settings.paymentChargeMode === 'company_expense' && rowCharge > 0
                            ? ` (Company Expense: ${formatBdt(rowCharge)})`
                            : ''}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Step 3 & Step 5 & Step 6 Live Summary */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-5 sticky top-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                3. Purchase Summary (মোট হিসাব)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedCustomer ? `Buyer: ${selectedCustomer.name}` : 'Select a customer'}
              </p>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <dt>
                  Currency Value ({formatNumber(currencyAmount)} {currency} × {formatNumber(rate)})
                </dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatBdt(currencyValueBdt)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Purchase Charge</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatBdt(purchaseCharge)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                <dt className="font-semibold text-slate-900">Total Purchase</dt>
                <dd className="font-mono tabular-nums text-base font-bold text-slate-900">
                  {formatBdt(totalBdt)}
                </dd>
              </div>
            </dl>

            <hr className="border-slate-200" />

            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                5. Payment &amp; Due Calculation
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Charge Rule:{' '}
                {settings.paymentChargeMode === 'customer'
                  ? 'Added to Customer Payment'
                  : 'Company Expense'}
              </p>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <dt>Total Payment (মূল টাকা)</dt>
                <dd className="font-mono tabular-nums font-medium text-emerald-700">
                  {formatBdt(totalPaidPrincipal)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>
                  {settings.paymentChargeMode === 'customer'
                    ? 'Total Payment Charge (Customer)'
                    : 'Payment Charge (Company Expense)'}
                </dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatBdt(totalPaymentCharge)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                <dt className="font-semibold text-slate-900">Due Amount</dt>
                <dd
                  className={`font-mono tabular-nums text-lg font-bold ${
                    dueBdt > 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {formatBdt(dueBdt)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-xs">
                <dt className="text-slate-500">Transaction Status</dt>
                <dd
                  className={`font-semibold ${
                    resultingStatus === 'Paid'
                      ? 'text-emerald-700'
                      : resultingStatus === 'Partial'
                        ? 'text-amber-700'
                        : 'text-red-700'
                  }`}
                >
                  {resultingStatus}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Saving Transaction...'
                : 'Complete Transaction & Update Ledger'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
