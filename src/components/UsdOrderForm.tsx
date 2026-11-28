import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Search, UserPlus, X } from 'lucide-react';
import type {
  AppSettings,
  CurrencyCode,
  Customer,
  EnrichedUsdOrder,
  ExpectedPaymentPlan,
  MasterCurrency,
  PartyType,
  UsdOrderStatus,
} from '../types';
import { formatBdt, formatNumber } from '../lib/ledger';

interface UsdOrderFormProps {
  customers: Customer[];
  settings: AppSettings;
  currencies?: MasterCurrency[];
  nextOrderCode: string;
  editingOrder?: EnrichedUsdOrder | null;
  onCreateCustomer: (payload: {
    name: string;
    partyType?: PartyType;
    phone: string;
    address: string;
    notes: string;
  }) => Promise<Customer>;
  onSubmitOrder: (payload: {
    orderDate: string;
    customerId: string;
    orderUsd: number;
    usdRate: number;
    sourceCurrency?: CurrencyCode;
    requiredSar: number;
    sarRate: number;
    totalCostBdt: number;
    expectedPaymentPlan?: ExpectedPaymentPlan;
    notes?: string;
    status?: UsdOrderStatus;
  }) => Promise<void>;
  onCancel?: () => void;
}

function todayDateInput(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const UsdOrderForm: React.FC<UsdOrderFormProps> = ({
  customers,
  settings,
  currencies,
  nextOrderCode,
  editingOrder,
  onCreateCustomer,
  onSubmitOrder,
  onCancel,
}) => {
  const isEdit = Boolean(editingOrder);
  const masterUsd = (currencies ?? []).find((c) => c.code === 'USD');

  const sortedBuyers = useMemo(() => {
    const rank = (pt?: PartyType) => (pt === 'UsdBuyer' ? 0 : pt === 'Both' ? 1 : 2);
    return [...customers].sort((a, b) => rank(a.partyType) - rank(b.partyType));
  }, [customers]);

  const sourcingCurrencies = useMemo(() => {
    const active = (currencies ?? []).filter((c) => c.active && c.code !== 'USD');
    const list: MasterCurrency[] =
      active.length > 0
        ? [...active]
        : [
            {
              code: 'SAR',
              name: 'Saudi Riyal',
              defaultRateBdt: settings.defaultRates.SAR ?? 33.5,
              usdConversionRate: 3.75,
              active: true,
            },
            {
              code: 'AED',
              name: 'UAE Dirham',
              defaultRateBdt: settings.defaultRates.AED ?? 32.95,
              usdConversionRate: 3.67,
              active: true,
            },
          ];
    const editCur = editingOrder?.sourceCurrency || editingOrder?.effectiveSourceCurrency;
    if (editCur && editCur !== 'USD' && !list.some((c) => c.code === editCur)) {
      const matched = (currencies ?? []).find((c) => c.code === editCur);
      list.push(
        matched ?? {
          code: editCur,
          name: editCur,
          defaultRateBdt: editingOrder?.sarRate ?? settings.defaultRates[editCur] ?? 33.5,
          active: true,
        },
      );
    }
    return list;
  }, [currencies, editingOrder, settings.defaultRates]);

  const initialSourceCurrency =
    editingOrder?.sourceCurrency ||
    editingOrder?.effectiveSourceCurrency ||
    sourcingCurrencies[0]?.code ||
    'SAR';
  const initialSourceMaster = sourcingCurrencies.find(
    (c) => c.code === initialSourceCurrency,
  );

  const [sourceCurrency, setSourceCurrency] = useState<CurrencyCode>(initialSourceCurrency);
  const [expectedPaymentPlan, setExpectedPaymentPlan] = useState<ExpectedPaymentPlan>(
    editingOrder?.expectedPaymentPlan ?? 'Bank',
  );

  const [orderDate, setOrderDate] = useState<string>(
    editingOrder?.orderDate ?? todayDateInput(),
  );
  const [customerId, setCustomerId] = useState<string>(() => {
    if (editingOrder?.customerId) return editingOrder.customerId;
    const preferred = customers.find(
      (c) => c.partyType === 'UsdBuyer' || c.partyType === 'Both',
    );
    return preferred?.id ?? customers[0]?.id ?? '';
  });
  const [customerSearch, setCustomerSearch] = useState('');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPartyType, setNewCustPartyType] = useState<PartyType>('UsdBuyer');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const [orderUsdStr, setOrderUsdStr] = useState<string>(
    editingOrder ? String(editingOrder.orderUsd) : '1000',
  );
  const [usdRateStr, setUsdRateStr] = useState<string>(
    editingOrder
      ? String(editingOrder.usdRate)
      : String(masterUsd?.defaultRateBdt ?? settings.defaultRates.USD ?? 122),
  );
  const [sarCalcMode, setSarCalcMode] = useState<'usd_to_sar' | 'bdt_parity' | 'manual'>(
    editingOrder ? 'manual' : 'usd_to_sar',
  );
  const [usdToSarRateStr, setUsdToSarRateStr] = useState<string>(
    editingOrder && editingOrder.orderUsd > 0
      ? String(Math.round((editingOrder.requiredSar / editingOrder.orderUsd) * 10000) / 10000)
      : String(initialSourceMaster?.usdConversionRate ?? 3.75),
  );
  const [manualRequiredSarStr, setManualRequiredSarStr] = useState<string>(
    editingOrder ? String(editingOrder.requiredSar) : '3750',
  );
  const [sarRateStr, setSarRateStr] = useState<string>(
    editingOrder
      ? String(editingOrder.sarRate)
      : String(
          initialSourceMaster?.defaultRateBdt ??
            settings.defaultRates[initialSourceCurrency] ??
            33.5,
        ),
  );

  const initialAutoCost = useMemo(() => {
    if (!editingOrder) return true;
    const expected =
      Math.round((editingOrder.requiredSar * editingOrder.sarRate + Number.EPSILON) * 100) /
      100;
    return Math.abs(expected - editingOrder.totalCostBdt) < 0.05;
  }, [editingOrder]);

  const [autoCalcCost, setAutoCalcCost] = useState<boolean>(initialAutoCost);
  const [manualTotalCostStr, setManualTotalCostStr] = useState<string>(
    editingOrder ? String(editingOrder.totalCostBdt) : '',
  );
  const [initialStatus, setInitialStatus] = useState<UsdOrderStatus>(
    editingOrder?.status ?? 'Pending',
  );
  const [notes, setNotes] = useState<string>(editingOrder?.notes ?? '');
  const [showSourcingAdvanced, setShowSourcingAdvanced] = useState<boolean>(isEdit);

  const handleSourceCurrencyChange = (nextCode: CurrencyCode) => {
    setSourceCurrency(nextCode);
    const matched = sourcingCurrencies.find((c) => c.code === nextCode);
    const nextBdtRate = matched?.defaultRateBdt ?? settings.defaultRates[nextCode];
    if (nextBdtRate && nextBdtRate > 0) {
      setSarRateStr(String(nextBdtRate));
    }
    if (matched?.usdConversionRate && matched.usdConversionRate > 0) {
      setUsdToSarRateStr(String(matched.usdConversionRate));
    } else if (nextCode === 'AED') {
      setUsdToSarRateStr('3.67');
    } else if (nextCode === 'SAR') {
      setUsdToSarRateStr('3.75');
    }
  };

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return sortedBuyers;
    return sortedBuyers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [sortedBuyers, customerSearch]);

  const orderUsd = Math.max(0, Number(orderUsdStr) || 0);
  const usdRate = Math.max(0, Number(usdRateStr) || 0);
  const usdToSarRate = Math.max(0, Number(usdToSarRateStr) || 0);
  const sarRate = Math.max(0, Number(sarRateStr) || 0);

  const orderSaleValueBdt =
    Math.round((orderUsd * usdRate + Number.EPSILON) * 100) / 100;

  const requiredSar = useMemo(() => {
    if (sarCalcMode === 'usd_to_sar') {
      return Math.round((orderUsd * usdToSarRate + Number.EPSILON) * 100) / 100;
    }
    if (sarCalcMode === 'bdt_parity') {
      if (sarRate <= 0) return 0;
      return Math.round((orderSaleValueBdt / sarRate + Number.EPSILON) * 100) / 100;
    }
    return Math.max(0, Number(manualRequiredSarStr) || 0);
  }, [sarCalcMode, orderUsd, usdToSarRate, orderSaleValueBdt, sarRate, manualRequiredSarStr]);

  const computedTotalCost =
    Math.round((requiredSar * sarRate + Number.EPSILON) * 100) / 100;
  const totalCostBdt = autoCalcCost
    ? computedTotalCost
    : Math.max(0, Number(manualTotalCostStr) || 0);

  const estimatedMarginBdt =
    Math.round((orderSaleValueBdt - totalCostBdt + Number.EPSILON) * 100) / 100;

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

  const handleAddInlineCustomer = async () => {
    if (!newCustName.trim()) {
      setError('Buyer name is required.');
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
      setShowNewCustomer(false);
      setNewCustName('');
      setNewCustPartyType('UsdBuyer');
      setNewCustPhone('');
      setNewCustAddress('');
      setCustomerSearch('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create buyer.');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customerId) {
      setError('Please select a USD Buyer.');
      return;
    }
    if (!orderDate) {
      setError('Please select an Order Date.');
      return;
    }
    if (orderUsd <= 0 || usdRate <= 0) {
      setError('Order USD and USD Rate (BDT) must be greater than zero.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitOrder({
        orderDate,
        customerId,
        orderUsd,
        usdRate,
        sourceCurrency,
        requiredSar,
        sarRate,
        totalCostBdt,
        expectedPaymentPlan,
        notes,
        status: isEdit ? undefined : initialStatus,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save USD order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {isEdit
              ? `Edit USD Order — ${editingOrder?.orderCode}`
              : 'Quick USD Order Entry (সহজ ডলার বিক্রির অর্ডার)'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Order ID: {isEdit ? editingOrder?.orderCode : `${nextOrderCode} (Auto)`} · বায়ার, USD ও সোর্স মুদ্রা দিলে বাকি হিসাব অটো হবে
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-lg whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        )}
      </div>

      {error && (
        <div className="mx-6 mt-5 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Buyer Select */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-slate-900">
                1. USD Buyer (ক্রেতা নির্বাচন) *
              </h3>
              <button
                type="button"
                onClick={() => setShowNewCustomer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-lg whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showNewCustomer ? 'Cancel' : '+ New Buyer'}
              </button>
            </div>

            {showNewCustomer ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Buyer Name *
                    </label>
                    <input
                      type="text"
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      placeholder="e.g. আরিফ (Arif)"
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
                      <option value="UsdBuyer">USD Buyer</option>
                      <option value="Both">Both (Supplier &amp; Buyer)</option>
                      <option value="Supplier">Currency Supplier</option>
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
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search buyer..."
                    className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="sm:col-span-7 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select USD Buyer...</option>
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

          {/* 2. Essential USD & Payment Plan Fields */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              2. Order Amount, Source Currency &amp; Payment Plan
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Order USD ($) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={orderUsdStr}
                  onChange={(e) => setOrderUsdStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sale Rate (BDT / $) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={usdRateStr}
                  onChange={(e) => setUsdRateStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Source Currency *
                </label>
                <select
                  value={sourceCurrency}
                  onChange={(e) => handleSourceCurrencyChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {sourcingCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Buyer Payment Plan
                </label>
                <select
                  value={expectedPaymentPlan}
                  onChange={(e) =>
                    setExpectedPaymentPlan(e.target.value as ExpectedPaymentPlan)
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="Bank">Bank (অফিস ব্যাংক)</option>
                  <option value="Cash">Cash (অফিস ক্যাশ)</option>
                  <option value="Wallet">Wallet (bKash / Nagad)</option>
                  <option value="DirectBuyer">Direct Buyer → Seller</option>
                  <option value="Mixed">Mixed (আংশিক)</option>
                </select>
              </div>
            </div>

            {/* Auto Sourcing Bar + Expandable Details */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-700">
                  <span className="font-semibold text-slate-900">Auto Sourcing:</span>{' '}
                  <span className="font-mono font-semibold text-teal-800">
                    {formatNumber(requiredSar)} {sourceCurrency}
                  </span>{' '}
                  @ {formatBdt(sarRate)} ={' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {formatBdt(totalCostBdt)}
                  </span>{' '}
                  cost
                </div>
                <button
                  type="button"
                  onClick={() => setShowSourcingAdvanced((v) => !v)}
                  className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                >
                  {showSourcingAdvanced ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  {showSourcingAdvanced
                    ? 'Hide Sourcing & Date Details'
                    : 'Edit Sourcing Rate, Date & Notes'}
                </button>
              </div>

              {showSourcingAdvanced && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      Sourcing Calculation Mode
                    </span>
                    <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                      {(
                        [
                          { id: 'usd_to_sar', label: `USD → ${sourceCurrency}` },
                          { id: 'bdt_parity', label: `BDT ÷ ${sourceCurrency}` },
                          { id: 'manual', label: `Manual ${sourceCurrency}` },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (m.id === 'manual' && sarCalcMode !== 'manual') {
                              setManualRequiredSarStr(String(requiredSar));
                            }
                            setSarCalcMode(m.id);
                          }}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                            sarCalcMode === m.id
                              ? 'bg-teal-700 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {sarCalcMode === 'usd_to_sar' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          1 USD = ? {sourceCurrency}
                        </label>
                        <input
                          type="number"
                          step="0.0001"
                          min="0"
                          value={usdToSarRateStr}
                          onChange={(e) => setUsdToSarRateStr(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Required {sourceCurrency}
                      </label>
                      {sarCalcMode === 'manual' ? (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={manualRequiredSarStr}
                          onChange={(e) => setManualRequiredSarStr(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      ) : (
                        <input
                          type="text"
                          readOnly
                          value={formatNumber(requiredSar)}
                          className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg font-mono tabular-nums font-semibold text-slate-800"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {sourceCurrency} Rate (BDT)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={sarRateStr}
                        onChange={(e) => setSarRateStr(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-slate-700">
                          Total Cost (BDT)
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !autoCalcCost;
                            setAutoCalcCost(next);
                            if (!next) setManualTotalCostStr(String(computedTotalCost));
                          }}
                          className="text-[11px] font-medium text-teal-700 hover:underline"
                        >
                          {autoCalcCost ? 'Manual' : 'Auto'}
                        </button>
                      </div>
                      {autoCalcCost ? (
                        <input
                          type="text"
                          readOnly
                          value={formatNumber(computedTotalCost)}
                          className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg font-mono tabular-nums font-semibold text-slate-800"
                        />
                      ) : (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={manualTotalCostStr}
                          onChange={(e) => setManualTotalCostStr(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Order Date
                      </label>
                      <input
                        type="date"
                        value={orderDate}
                        onChange={(e) => setOrderDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>

                    {!isEdit && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Initial Status
                        </label>
                        <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-slate-300 rounded-lg">
                          {(['Pending', 'Processing'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setInitialStatus(st)}
                              className={`py-1 text-xs font-medium rounded ${
                                initialStatus === st
                                  ? 'bg-teal-700 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className={isEdit ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Order Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Delivery or sourcing instruction..."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4">
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                USD Order Summary
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedCustomer ? `Buyer: ${selectedCustomer.name}` : 'Select a buyer'} · Plan:{' '}
                {expectedPaymentPlan}
              </p>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <dt>
                  Order Sale ({formatNumber(orderUsd)} USD × {formatNumber(usdRate)})
                </dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatBdt(orderSaleValueBdt)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>
                  {sourceCurrency} Needed ({formatNumber(requiredSar)} {sourceCurrency})
                </dt>
                <dd className="font-mono tabular-nums text-slate-700">
                  {formatBdt(totalCostBdt)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                <dt className="font-semibold text-slate-900">Estimated Margin</dt>
                <dd
                  className={`font-mono tabular-nums text-base font-bold ${
                    estimatedMarginBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatBdt(estimatedMarginBdt)}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Saving Order...'
                : isEdit
                  ? 'Save Order Changes'
                  : 'Create USD Order'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
