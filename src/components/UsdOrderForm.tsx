import React, { useMemo, useState } from 'react';
import { Check, Search, UserPlus, X } from 'lucide-react';
import type {
  AppSettings,
  Customer,
  EnrichedUsdOrder,
  MasterCurrency,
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
    phone: string;
    address: string;
    notes: string;
  }) => Promise<Customer>;
  onSubmitOrder: (payload: {
    orderDate: string;
    customerId: string;
    orderUsd: number;
    usdRate: number;
    requiredSar: number;
    sarRate: number;
    totalCostBdt: number;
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
  const masterSar = (currencies ?? []).find((c) => c.code === 'SAR');

  const [orderDate, setOrderDate] = useState<string>(
    editingOrder?.orderDate ?? todayDateInput(),
  );
  const [customerId, setCustomerId] = useState<string>(
    editingOrder?.customerId ?? customers[0]?.id ?? '',
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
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
      : String(masterSar?.usdConversionRate ?? 3.75),
  );
  const [manualRequiredSarStr, setManualRequiredSarStr] = useState<string>(
    editingOrder ? String(editingOrder.requiredSar) : '3750',
  );
  const [sarRateStr, setSarRateStr] = useState<string>(
    editingOrder
      ? String(editingOrder.sarRate)
      : String(masterSar?.defaultRateBdt ?? settings.defaultRates.SAR ?? 33.5),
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

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setError('Customer name is required.');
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
      setShowNewCustomer(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setCustomerSearch('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create customer.');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customerId) {
      setError('Please select a Customer / Buyer.');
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
        requiredSar,
        sarRate,
        totalCostBdt,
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
              : 'USD Order Entry (নতুন ডলার বিক্রির অর্ডার)'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Order ID: {isEdit ? editingOrder?.orderCode : `${nextOrderCode} (Auto-generated)`} · USD Sale &amp; SAR Sourcing Cost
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
        <div className="lg:col-span-8 space-y-6">
          {/* 1. USD Order Information */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. USD Order Information (ডলার অর্ডারের তথ্য)
                </h3>
                <p className="text-xs text-slate-500">
                  Order ID, Order Date, Customer / Buyer, Order USD, and USD Rate (BDT)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCustomer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-lg whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showNewCustomer ? 'Cancel New' : 'New Customer'}
              </button>
            </div>

            {showNewCustomer && (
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
                      placeholder="e.g. আরিফ (Arif)"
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
                    {creatingCustomer ? 'Saving...' : 'Save & Select Buyer'}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Order ID (Auto)
                </label>
                <input
                  type="text"
                  readOnly
                  value={isEdit ? editingOrder?.orderCode ?? '' : nextOrderCode}
                  className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg font-mono font-semibold text-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Order Date *
                </label>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Search Customer
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Filter buyer..."
                    className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Customer / Buyer *
                </label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select Buyer...</option>
                  {filteredCustomers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>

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
                  USD Rate (BDT) *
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
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* 2. SAR & Cost Information */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  2. SAR &amp; Cost Information (SAR ও খরচ হিসাব)
                </h3>
                <p className="text-xs text-slate-500">
                  অর্ডারকৃত USD থেকে স্বয়ংক্রিয়ভাবে Required SAR ও Total Cost (BDT) হিসাব করুন
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'usd_to_sar', label: 'Auto (USD → SAR Rate)' },
                    { id: 'bdt_parity', label: 'Auto (BDT ÷ SAR Rate)' },
                    { id: 'manual', label: 'Manual SAR' },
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
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      sarCalcMode === m.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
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
                    USD → SAR Rate (1 USD = ? SAR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={usdToSarRateStr}
                    onChange={(e) => setUsdToSarRateStr(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Required SAR {sarCalcMode !== 'manual' ? '(Auto)' : ''}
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
                  SAR Rate (BDT)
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

              <div className={sarCalcMode === 'usd_to_sar' ? '' : 'lg:col-span-2'}>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Total Cost (BDT)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !autoCalcCost;
                      setAutoCalcCost(next);
                      if (!next) {
                        setManualTotalCostStr(String(computedTotalCost));
                      }
                    }}
                    className="text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    {autoCalcCost ? 'Edit manually' : 'Auto-calc'}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!isEdit && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Initial Status
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    {(['Pending', 'Processing'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setInitialStatus(st)}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                          initialStatus === st
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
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
                {selectedCustomer ? `Buyer: ${selectedCustomer.name}` : 'Select a buyer'}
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
                  SAR Sourcing ({formatNumber(requiredSar)} SAR × {formatNumber(sarRate)})
                </dt>
                <dd className="font-mono tabular-nums text-slate-700">
                  {formatBdt(computedTotalCost)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Total Cost (BDT)</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900">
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
