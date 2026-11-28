import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Check,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AccountMethod,
  AppSettings,
  ChargePreset,
  CurrencyCode,
  Customer,
  DirectSettlementTarget,
  EnrichedUsdOrder,
  MasterCurrency,
  PartyType,
  PaymentAccount,
  PaymentBy,
  PaymentMethod,
} from '../types';
import type { PurchasePaymentDraft } from '../lib/api';
import { CURRENCIES, formatBdt, formatNumber } from '../lib/ledger';

type SimpleRowMode = 'office' | 'direct_buyer' | 'third_party_or_advance';

interface DraftPaymentRow {
  localId: string;
  rowMode: SimpleRowMode;
  paymentBy: PaymentBy;
  payerCustomerId: string;
  method: PaymentMethod;
  accountId: string;
  directSettlementTarget: DirectSettlementTarget;
  linkedUsdOrderId: string;
  directChannel: AccountMethod;
  directReference: string;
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
  lockedCurrency?: CurrencyCode;
  onCreateCustomer: (payload: {
    name: string;
    partyType?: PartyType;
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

const LAST_PURCHASE_ACCOUNT_KEY = 'mudrakhata_last_purchase_account_id';

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function getPreferredSupplierId(
  customers: Customer[],
  preselectedCustomerId?: string,
): string {
  if (preselectedCustomerId) return preselectedCustomerId;
  const supplierFirst = customers.find(
    (c) => c.partyType === 'Supplier' || c.partyType === 'Both',
  );
  return supplierFirst?.id ?? customers[0]?.id ?? '';
}

function getRememberedAccount(accounts: PaymentAccount[]): PaymentAccount | undefined {
  try {
    const savedId = window.localStorage.getItem(LAST_PURCHASE_ACCOUNT_KEY);
    if (savedId) {
      const found = accounts.find((a) => a.id === savedId);
      if (found) return found;
    }
  } catch {
    // ignore storage errors
  }
  return accounts.find((a) => a.method === 'Bank') ?? accounts[0];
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
  lockedCurrency,
  onCreateCustomer,
  onSubmitPurchase,
  onCancel,
}) => {
  const sortedSuppliers = useMemo(() => {
    const rank = (pt?: PartyType) => (pt === 'Supplier' ? 0 : pt === 'Both' ? 1 : 2);
    return [...customers].sort((a, b) => rank(a.partyType) - rank(b.partyType));
  }, [customers]);

  const sortedBuyers = useMemo(() => {
    const rank = (pt?: PartyType) => (pt === 'UsdBuyer' ? 0 : pt === 'Both' ? 1 : 2);
    return [...customers].sort((a, b) => rank(a.partyType) - rank(b.partyType));
  }, [customers]);

  const [customerId, setCustomerId] = useState<string>(() =>
    getPreferredSupplierId(customers, preselectedCustomerId),
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPartyType, setNewCustPartyType] = useState<PartyType>('Supplier');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const initialCurr = lockedCurrency || 'SAR';
  const [currencyUnlocked, setCurrencyUnlocked] = useState(false);
  const [dateTimeInput, setDateTimeInput] = useState(() => toLocalDateTimeInput(new Date()));
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurr);
  const [exchangeRateStr, setExchangeRateStr] = useState<string>(() => {
    const matched = (currencies ?? []).find((c) => c.code === initialCurr);
    return String(matched?.defaultRateBdt ?? settings.defaultRates[initialCurr] ?? 33.5);
  });
  const [currencyAmountStr, setCurrencyAmountStr] = useState<string>('1000');
  const [purchaseChargeStr, setPurchaseChargeStr] = useState<string>('0');
  const [linkedUsdOrderId, setLinkedUsdOrderId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  const [draftPayments, setDraftPayments] = useState<DraftPaymentRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeUsdOrders = useMemo(
    () => usdOrders.filter((o) => o.status !== 'Cancelled'),
    [usdOrders],
  );

  const currencyOptions = useMemo(() => {
    const active = (currencies ?? []).filter((c) => c.active && c.code !== 'USD');
    if (active.length > 0) {
      return active.map((c) => ({
        code: c.code,
        label: `${c.code} — ${c.name}`,
        rate: c.defaultRateBdt,
      }));
    }
    return CURRENCIES.filter((c) => c.code !== 'USD').map((c) => ({
      code: c.code,
      label: c.label,
      rate: settings.defaultRates[c.code] ?? 0,
    }));
  }, [currencies, settings.defaultRates]);

  useEffect(() => {
    if (lockedCurrency) {
      setCurrency(lockedCurrency);
      setCurrencyUnlocked(false);
      const matched = currencyOptions.find((c) => c.code === lockedCurrency);
      const defaultRate = matched?.rate || settings.defaultRates[lockedCurrency];
      if (defaultRate) {
        setExchangeRateStr(String(defaultRate));
      }
    }
  }, [lockedCurrency, currencyOptions, settings.defaultRates]);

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
    if (!q) return sortedSuppliers;
    return sortedSuppliers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [sortedSuppliers, customerSearch]);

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
      setError('Please enter a supplier/party name.');
      return;
    }
    setError(null);
    setCreatingCustomer(true);
    try {
      const created = await onCreateCustomer({
        name: newCustName.trim(),
        partyType: newCustPartyType,
        phone: newCustPhone.trim(),
        address: newCustAddress.trim(),
        notes: '',
      });
      setCustomerId(created.id);
      setShowNewCustomerForm(false);
      setNewCustName('');
      setNewCustPartyType('Supplier');
      setNewCustPhone('');
      setNewCustAddress('');
      setCustomerSearch('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create supplier.');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const getDefaultAccountForMethod = (method: PaymentMethod): string => {
    if (method === 'Advance' || method === 'DirectBuyer') return '';
    const remembered = getRememberedAccount(accounts);
    if (remembered && remembered.method === method) return remembered.id;
    return accounts.find((a) => a.method === method)?.id ?? accounts[0]?.id ?? '';
  };

  const getDefaultBuyerForDirect = (): string => {
    if (linkedUsdOrderId) {
      const tagged = activeUsdOrders.find((o) => o.id === linkedUsdOrderId);
      if (tagged) return tagged.customerId;
    }
    const openOrder = activeUsdOrders.find((o) => o.netOrderReceivableBdt > 0.01);
    if (openOrder) return openOrder.customerId;
    return (
      sortedBuyers.find((c) => c.id !== customerId)?.id ??
      sortedBuyers[0]?.id ??
      ''
    );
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

  const buildRow = (
    mode: SimpleRowMode,
    amountValue: number,
  ): DraftPaymentRow => {
    if (mode === 'direct_buyer') {
      const buyerId = getDefaultBuyerForDirect();
      const ordId = getDefaultOrderForBuyer(buyerId);
      return {
        localId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        rowMode: 'direct_buyer',
        paymentBy: 'Other Customer',
        payerCustomerId: buyerId,
        method: 'DirectBuyer',
        accountId: '',
        directSettlementTarget: ordId ? 'usd_order' : 'advance',
        linkedUsdOrderId: ordId,
        directChannel: 'Bank',
        directReference: '',
        amountStr: amountValue > 0 ? String(amountValue) : '',
        chargeStr: '0',
        notes: '',
      };
    }

    if (mode === 'third_party_or_advance') {
      const availSelf = customerId ? customerAdvanceBalances[customerId] ?? 0 : 0;
      const defaultMethod: PaymentMethod = availSelf > 0.01 ? 'Advance' : 'Bank';
      const defaultBy: PaymentBy = availSelf > 0.01 ? 'Self' : 'Other Customer';
      const otherCust =
        sortedBuyers.find((c) => c.id !== customerId)?.id ?? customers[0]?.id ?? '';
      return {
        localId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        rowMode: 'third_party_or_advance',
        paymentBy: defaultBy,
        payerCustomerId: otherCust,
        method: defaultMethod,
        accountId: getDefaultAccountForMethod(defaultMethod),
        directSettlementTarget: 'advance',
        linkedUsdOrderId: '',
        directChannel: 'Bank',
        directReference: '',
        amountStr: amountValue > 0 ? String(amountValue) : '',
        chargeStr: '0',
        notes: '',
      };
    }

    const remembered = getRememberedAccount(accounts);
    const defaultMethod: PaymentMethod = remembered?.method ?? 'Bank';
    return {
      localId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      rowMode: 'office',
      paymentBy: 'Self',
      payerCustomerId: customerId,
      method: defaultMethod,
      accountId: remembered?.id ?? getDefaultAccountForMethod(defaultMethod),
      directSettlementTarget: 'advance',
      linkedUsdOrderId: '',
      directChannel: 'Bank',
      directReference: '',
      amountStr: amountValue > 0 ? String(amountValue) : '',
      chargeStr: '0',
      notes: '',
    };
  };

  const applyQuickPaymentPreset = (
    preset: 'due' | 'office_full' | 'direct_full' | 'add_split',
  ) => {
    if (preset === 'due') {
      setDraftPayments([]);
      return;
    }
    if (preset === 'office_full') {
      setDraftPayments([buildRow('office', totalBdt)]);
      return;
    }
    if (preset === 'direct_full') {
      setDraftPayments([buildRow('direct_buyer', totalBdt)]);
      return;
    }
    setDraftPayments((prev) => [
      ...prev,
      buildRow('office', dueBdt > 0 ? dueBdt : 0),
    ]);
  };

  const switchRowMode = (localId: string, nextMode: SimpleRowMode) => {
    setDraftPayments((prev) =>
      prev.map((row) => {
        if (row.localId !== localId) return row;
        const fresh = buildRow(nextMode, Number(row.amountStr) || dueBdt);
        return {
          ...fresh,
          localId: row.localId,
          amountStr: row.amountStr,
          chargeStr: row.chargeStr,
          notes: row.notes,
        };
      }),
    );
  };

  const updatePaymentRow = (localId: string, patch: Partial<DraftPaymentRow>) => {
    setDraftPayments((prev) =>
      prev.map((row) => {
        if (row.localId !== localId) return row;
        const updated = { ...row, ...patch };
        if (patch.method && patch.method !== row.method) {
          updated.accountId = getDefaultAccountForMethod(patch.method);
          if (patch.method === 'DirectBuyer') {
            updated.rowMode = 'direct_buyer';
            updated.paymentBy = 'Other Customer';
            const preferredBuyer = updated.payerCustomerId || getDefaultBuyerForDirect();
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
      setError('Please select or create a currency supplier.');
      return;
    }
    if (rate <= 0 || currencyAmount <= 0) {
      setError('Exchange rate and currency amount must be greater than zero.');
      return;
    }
    if (totalPaidPrincipal > totalBdt + 0.01) {
      setError(
        `Total payment (${formatBdt(totalPaidPrincipal)}) exceeds Total Purchase (${formatBdt(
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
        setError(`Payment 0${i + 1}: Amount must be greater than zero.`);
        return;
      }
      if (!Number.isFinite(charge) || charge < 0) {
        setError(`Payment 0${i + 1}: Charge cannot be negative.`);
        return;
      }
      if (row.paymentBy === 'Other Customer' && !row.payerCustomerId) {
        setError(`Payment 0${i + 1}: Please select the USD Buyer / Payer.`);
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
            `Payment 0${i + 1}: ${payerName}'s available advance is ${formatBdt(avail)}.`,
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
              `Payment 0${i + 1}: Select an open USD Order for this buyer or switch target to Buyer Advance.`,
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
        setError(`Payment 0${i + 1}: Please select an Office Account.`);
        return;
      } else {
        try {
          window.localStorage.setItem(LAST_PURCHASE_ACCOUNT_KEY, row.accountId);
        } catch {
          // ignore storage errors
        }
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
              directChannel: row.directChannel,
              directReference: row.directReference.trim(),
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
      setError(err instanceof Error ? err.message : 'Failed to save purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const activePresetBadge =
    draftPayments.length === 0
      ? 'due'
      : draftPayments.length === 1 &&
          draftPayments[0].rowMode === 'office' &&
          Math.abs((Number(draftPayments[0].amountStr) || 0) - totalBdt) < 0.01
        ? 'office_full'
        : draftPayments.length === 1 &&
            draftPayments[0].rowMode === 'direct_buyer' &&
            Math.abs((Number(draftPayments[0].amountStr) || 0) - totalBdt) < 0.01
          ? 'direct_full'
          : 'custom';

  return (
    <form
      onSubmit={handleCompleteTransaction}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Quick {currency} Purchase Entry (সহজ মুদ্রা ক্রয় এন্ট্রি)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            সাপ্লায়ার, পরিমাণ ও রেট দিয়ে সেভ করুন · পেমেন্ট ১-ক্লিকে সিলেক্ট করা যাবে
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

      {error && (
        <div className="mx-6 mt-5 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Step 1: Supplier Select */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Supplier (কার কাছ থেকে {currency} কিনছেন) *
              </h3>
              <button
                type="button"
                onClick={() => setShowNewCustomerForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showNewCustomerForm ? 'Cancel' : '+ New Supplier'}
              </button>
            </div>

            {showNewCustomerForm ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Party Name *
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
                      Party Type
                    </label>
                    <select
                      value={newCustPartyType}
                      onChange={(e) => setNewCustPartyType(e.target.value as PartyType)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="Supplier">Currency Supplier</option>
                      <option value="Both">Both (Supplier &amp; Buyer)</option>
                      <option value="UsdBuyer">USD Buyer</option>
                    </select>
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
                    {creatingCustomer ? 'Saving...' : 'Save & Select'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search supplier..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="sm:col-span-7 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select Supplier / Party...</option>
                  {filteredCustomers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                      {c.partyType ? ` [${c.partyType === 'UsdBuyer' ? 'USD Buyer' : c.partyType}]` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>

          <hr className="border-slate-200" />

          {/* Step 2: Essential 3-field Currency & Rate */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              2. Currency, Amount &amp; Rate (মুদ্রা, পরিমাণ ও রেট) *
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-medium text-slate-700 flex items-center gap-1">
                    Currency *
                    {lockedCurrency && !currencyUnlocked && (
                      <Lock className="w-3 h-3 text-teal-700" />
                    )}
                  </label>
                  {lockedCurrency && (
                    <button
                      type="button"
                      onClick={() => setCurrencyUnlocked((u) => !u)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline"
                    >
                      {currencyUnlocked ? (
                        <>
                          <Lock className="w-3 h-3" /> Lock {lockedCurrency}
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3 h-3" /> Change
                        </>
                      )}
                    </button>
                  )}
                </div>
                <select
                  value={currency}
                  disabled={Boolean(lockedCurrency && !currencyUnlocked)}
                  onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 disabled:text-slate-700"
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
                  Amount ({currency}) *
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Buy Rate (BDT / 1 {currency}) *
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
            </div>

            {/* Collapsible Optional Fields */}
            <div>
              <button
                type="button"
                onClick={() => setShowOptionalDetails((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-700"
              >
                {showOptionalDetails ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                Date, Purchase Charge, USD Order Link &amp; Notes (ঐচ্ছিক)
              </button>

              {showOptionalDetails && (
                <div className="mt-3 p-4 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={dateTimeInput}
                      onChange={(e) => setDateTimeInput(e.target.value)}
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
                          className="text-[11px] font-medium text-teal-700 hover:underline"
                        >
                          +{purchaseChargePresets[0].name} (৳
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
                      For USD Order (কোন ডলার অর্ডারের জন্য)
                    </label>
                    <select
                      value={linkedUsdOrderId}
                      onChange={(e) => setLinkedUsdOrderId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="">None / General Vault Stock</option>
                      {activeUsdOrders.map((ord) => (
                        <option key={ord.id} value={ord.id}>
                          {ord.orderCode} · {ord.customerName} (${formatNumber(ord.orderUsd)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Reference Note
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Batch or slip note"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Step 3: 1-Click Payment Mode */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  3. Payment Option (পেমেন্ট কিভাবে হচ্ছে — ১ ক্লিকে বেছে নিন)
                </h3>
              </div>
              {draftPayments.length > 0 && (
                <button
                  type="button"
                  onClick={() => applyQuickPaymentPreset('add_split')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Split Payment
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => applyQuickPaymentPreset('due')}
                className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                  activePresetBadge === 'due'
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">বকেয়া রাখুন (Due)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">পরে পেমেন্ট হবে</div>
              </button>

              <button
                type="button"
                onClick={() => applyQuickPaymentPreset('office_full')}
                className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                  activePresetBadge === 'office_full'
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">অফিস থেকে ফুল পেইড</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Cash / Bank / Wallet</div>
              </button>

              <button
                type="button"
                onClick={() => applyQuickPaymentPreset('direct_full')}
                className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                  activePresetBadge === 'direct_full'
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">বায়ার সরাসরি দেবে</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Buyer → Supplier</div>
              </button>

              <button
                type="button"
                onClick={() => applyQuickPaymentPreset('add_split')}
                className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                  activePresetBadge === 'custom'
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold">আংশিক / একাধিক</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Split / Advance</div>
              </button>
            </div>

            {draftPayments.length > 0 && (
              <div className="space-y-3 pt-1">
                {draftPayments.map((row, idx) => {
                  const rowAmount = Math.max(0, Number(row.amountStr) || 0);
                  const rowCharge = Math.max(0, Number(row.chargeStr) || 0);
                  const matchingAccounts = accounts.filter((a) => a.method === row.method);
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
                      className="p-4 border border-slate-200 rounded-lg bg-slate-50/70 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                          {(
                            [
                              { id: 'office', label: 'অফিস অ্যাকাউন্ট' },
                              { id: 'direct_buyer', label: 'বায়ার সরাসরি (Direct)' },
                              { id: 'third_party_or_advance', label: 'অ্যাডভান্স / ৩য় পক্ষ' },
                            ] as const
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => switchRowMode(row.localId, mode.id)}
                              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                                row.rowMode === mode.id
                                  ? 'bg-teal-700 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-[11px] font-mono text-slate-500">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <button
                            type="button"
                            onClick={() => removePaymentRow(row.localId)}
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>

                      {row.rowMode === 'office' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Channel
                            </label>
                            <div className="grid grid-cols-3 gap-1 p-1 bg-white border border-slate-300 rounded-lg">
                              {(['Cash', 'Bank', 'Wallet'] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => updatePaymentRow(row.localId, { method: m })}
                                  className={`py-1.5 text-[11px] font-medium rounded ${
                                    row.method === m
                                      ? 'bg-teal-700 text-white'
                                      : 'text-slate-600 hover:bg-slate-100'
                                  }`}
                                >
                                  {m}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Office Account ({row.method}) *
                            </label>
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
                          </div>
                        </div>
                      )}

                      {row.rowMode === 'direct_buyer' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              USD Buyer (কে সরাসরি দিলো) *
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
                              value={row.directChannel}
                              onChange={(e) =>
                                updatePaymentRow(row.localId, {
                                  directChannel: e.target.value as AccountMethod,
                                })
                              }
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                            >
                              <option value="Bank">Bank Transfer</option>
                              <option value="Wallet">Wallet (bKash / Nagad)</option>
                              <option value="Cash">Cash</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Adjust Against (সমন্বয়)
                            </label>
                            {buyerUsdOrders.length > 0 && row.directSettlementTarget === 'usd_order' ? (
                              <select
                                value={row.linkedUsdOrderId}
                                onChange={(e) => {
                                  if (e.target.value === '__ADVANCE__') {
                                    updatePaymentRow(row.localId, {
                                      directSettlementTarget: 'advance',
                                      linkedUsdOrderId: '',
                                    });
                                  } else {
                                    updatePaymentRow(row.localId, {
                                      directSettlementTarget: 'usd_order',
                                      linkedUsdOrderId: e.target.value,
                                    });
                                  }
                                }}
                                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                              >
                                {buyerUsdOrders.map((ord) => (
                                  <option key={ord.id} value={ord.id}>
                                    {ord.orderCode} (Due {formatBdt(ord.netOrderReceivableBdt)})
                                  </option>
                                ))}
                                <option value="__ADVANCE__">+ Credit Buyer Advance</option>
                              </select>
                            ) : (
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
                                {buyerUsdOrders.length > 0 && (
                                  <option value="usd_order">USD Order Receivable</option>
                                )}
                                <option value="advance">
                                  Credit Buyer Advance (+{formatBdt(rowAmount)})
                                </option>
                              </select>
                            )}
                          </div>

                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={row.directReference}
                              onChange={(e) =>
                                updatePaymentRow(row.localId, {
                                  directReference: e.target.value,
                                })
                              }
                              placeholder="Direct Ref / TxID / Bank Slip (Optional)"
                              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                          </div>
                        </div>
                      )}

                      {row.rowMode === 'third_party_or_advance' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Payer
                            </label>
                            <select
                              value={row.paymentBy === 'Self' ? '__SELF__' : row.payerCustomerId}
                              onChange={(e) => {
                                if (e.target.value === '__SELF__') {
                                  updatePaymentRow(row.localId, {
                                    paymentBy: 'Self',
                                    payerCustomerId: customerId,
                                  });
                                } else {
                                  updatePaymentRow(row.localId, {
                                    paymentBy: 'Other Customer',
                                    payerCustomerId: e.target.value,
                                  });
                                }
                              }}
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                            >
                              <option value="__SELF__">
                                Self ({selectedCustomer?.name ?? 'Supplier'})
                              </option>
                              {customers
                                .filter((c) => c.id !== customerId)
                                .map((c) => (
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
                              value={row.method}
                              onChange={(e) =>
                                updatePaymentRow(row.localId, {
                                  method: e.target.value as PaymentMethod,
                                })
                              }
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                            >
                              <option value="Advance">
                                Advance Balance ({formatBdt(payerAvailAdvance)})
                              </option>
                              <option value="Bank">Bank Account</option>
                              <option value="Wallet">Mobile Wallet</option>
                              <option value="Cash">Cash Counter</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              {row.method === 'Advance' ? 'Available Advance' : 'Account'}
                            </label>
                            {row.method === 'Advance' ? (
                              <div
                                className={`px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono font-semibold ${
                                  payerAvailAdvance > 0.01 ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {formatBdt(payerAvailAdvance)}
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
                                    {acc.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Amount & Optional Charge Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-medium text-slate-700">
                              Amount (BDT) *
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
                              Charge (Optional)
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
                            Note (Optional)
                          </label>
                          <input
                            type="text"
                            value={row.notes}
                            onChange={(e) =>
                              updatePaymentRow(row.localId, { notes: e.target.value })
                            }
                            placeholder="Ref / slip..."
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>
                      </div>
                      {rowCharge > 0 && (
                        <div className="text-[11px] text-slate-500">
                          {settings.paymentChargeMode === 'customer'
                            ? `Charge ${formatBdt(rowCharge)} added to payer total`
                            : `Charge ${formatBdt(rowCharge)} recorded as Company Expense`}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Live Summary */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4 sticky top-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Purchase Summary (মোট হিসাব)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedCustomer ? `Supplier: ${selectedCustomer.name}` : 'Select a supplier'}
              </p>
            </div>

            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <dt>
                  {formatNumber(currencyAmount)} {currency} × {formatNumber(rate)}
                </dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatBdt(currencyValueBdt)}
                </dd>
              </div>
              {purchaseCharge > 0 && (
                <div className="flex items-center justify-between text-slate-600">
                  <dt>Purchase Charge</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {formatBdt(purchaseCharge)}
                  </dd>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <dt className="font-semibold text-slate-900">Total Purchase</dt>
                <dd className="font-mono tabular-nums text-base font-bold text-slate-900">
                  {formatBdt(totalBdt)}
                </dd>
              </div>
            </dl>

            <dl className="space-y-2 text-sm pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between text-slate-600">
                <dt>Paid Now</dt>
                <dd className="font-mono tabular-nums font-medium text-emerald-700">
                  {formatBdt(totalPaidPrincipal)}
                </dd>
              </div>
              {totalPaymentCharge > 0 && (
                <div className="flex items-center justify-between text-slate-600 text-xs">
                  <dt>
                    {settings.paymentChargeMode === 'customer'
                      ? 'Payment Charge'
                      : 'Expense Charge'}
                  </dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {formatBdt(totalPaymentCharge)}
                  </dd>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <dt className="font-semibold text-slate-900">Supplier Due</dt>
                <dd
                  className={`font-mono tabular-nums text-lg font-bold ${
                    dueBdt > 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {formatBdt(dueBdt)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-xs">
                <dt className="text-slate-500">Status</dt>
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
              {submitting ? 'Saving...' : 'Save Purchase & Update Ledger'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
