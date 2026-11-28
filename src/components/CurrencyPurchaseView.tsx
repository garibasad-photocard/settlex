import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type {
  AppSettings,
  ChargePreset,
  CurrencyCode,
  Customer,
  EnrichedPurchase,
  EnrichedUsdOrder,
  MasterCurrency,
  PartyType,
  PaymentAccount,
  PurchaseStatus,
} from '../types';
import type { PurchasePaymentDraft } from '../lib/api';
import { formatBdt, formatDateTime, formatNumber } from '../lib/ledger';
import { NewPurchaseWorkflow } from './NewPurchaseWorkflow';

interface CurrencyPurchaseViewProps {
  customers: Customer[];
  accounts: PaymentAccount[];
  purchases: EnrichedPurchase[];
  usdOrders: EnrichedUsdOrder[];
  currencies?: MasterCurrency[];
  chargePresets?: ChargePreset[];
  settings: AppSettings;
  customerAdvanceBalances: Record<string, number>;
  showNewForm: boolean;
  preselectedCustomerId?: string;
  selectedCurrencyFilter?: 'ALL' | CurrencyCode;
  onSelectCurrencyFilter?: (currency: 'ALL' | CurrencyCode) => void;
  onOpenNewForm: () => void;
  onCloseNewForm: () => void;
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
  onViewPurchase: (purchase: EnrichedPurchase) => void;
  onAddPayment: (purchase: EnrichedPurchase) => void;
  onOpenCustomerLedger: (customerId: string) => void;
}

export const CurrencyPurchaseView: React.FC<CurrencyPurchaseViewProps> = ({
  customers,
  accounts,
  purchases,
  usdOrders,
  currencies,
  chargePresets,
  settings,
  customerAdvanceBalances,
  showNewForm,
  preselectedCustomerId,
  selectedCurrencyFilter,
  onSelectCurrencyFilter,
  onOpenNewForm,
  onCloseNewForm,
  onCreateCustomer,
  onSubmitPurchase,
  onViewPurchase,
  onAddPayment,
  onOpenCustomerLedger,
}) => {
  const [internalCurrencyFilter, setInternalCurrencyFilter] = useState<'ALL' | CurrencyCode>('ALL');
  const activeCurrencyFilter = selectedCurrencyFilter ?? internalCurrencyFilter;
  const setCurrencyFilter = (curr: 'ALL' | CurrencyCode) => {
    if (onSelectCurrencyFilter) onSelectCurrencyFilter(curr);
    else setInternalCurrencyFilter(curr);
  };

  const [statusFilter, setStatusFilter] = useState<'All' | PurchaseStatus>('All');
  const [search, setSearch] = useState('');

  const currencyTabs = useMemo(() => {
    const codeMap = new Map<string, string>();
    for (const c of currencies ?? []) {
      if (c.active && c.code !== 'USD') {
        codeMap.set(c.code, c.name);
      }
    }
    for (const p of purchases) {
      if (p.currency !== 'USD' && !codeMap.has(p.currency)) {
        codeMap.set(p.currency, p.currency);
      }
    }
    return Array.from(codeMap.entries()).map(([code, name]) => ({
      code,
      name,
      count: purchases.filter((p) => p.currency === code).length,
    }));
  }, [currencies, purchases]);

  const currencyScopedPurchases = useMemo(() => {
    if (activeCurrencyFilter === 'ALL') return purchases;
    return purchases.filter((p) => p.currency === activeCurrencyFilter);
  }, [purchases, activeCurrencyFilter]);

  const summary = useMemo(() => {
    const totalForeignQty = currencyScopedPurchases.reduce((s, p) => s + p.currencyAmount, 0);
    const totalPurchaseBdt = currencyScopedPurchases.reduce((s, p) => s + p.totalBdt, 0);
    const totalPaidBdt = currencyScopedPurchases.reduce((s, p) => s + p.paidPrincipalBdt, 0);
    const totalPaymentChargeBdt = currencyScopedPurchases.reduce(
      (s, p) => s + p.totalPaymentChargeBdt,
      0,
    );
    const totalDueBdt = currencyScopedPurchases.reduce((s, p) => s + p.dueBdt, 0);
    const avgRateBdt = totalForeignQty > 0 ? totalPurchaseBdt / totalForeignQty : 0;
    return {
      totalForeignQty,
      avgRateBdt,
      totalPurchaseBdt,
      totalPaidBdt,
      totalPaymentChargeBdt,
      totalDueBdt,
    };
  }, [currencyScopedPurchases]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return currencyScopedPurchases.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.txCode.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q) ||
        p.currency.toLowerCase().includes(q) ||
        p.customerCode.toLowerCase().includes(q)
      );
    });
  }, [currencyScopedPurchases, statusFilter, search]);

  return (
    <div className="space-y-6">
      {/* Per-Currency Switcher Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setCurrencyFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeCurrencyFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Currencies ({purchases.length})
          </button>
          {currencyTabs.map((tab) => (
            <button
              key={tab.code}
              type="button"
              onClick={() => setCurrencyFilter(tab.code)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeCurrencyFilter === tab.code
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.code} ({tab.count})
            </button>
          ))}
        </div>

        {!showNewForm && (
          <button
            type="button"
            onClick={onOpenNewForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {activeCurrencyFilter === 'ALL'
              ? 'New Purchase'
              : `New ${activeCurrencyFilter} Purchase`}
          </button>
        )}
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">
            {activeCurrencyFilter === 'ALL'
              ? 'Total Currency Purchases'
              : `Total ${activeCurrencyFilter} Purchased`}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {activeCurrencyFilter === 'ALL'
              ? formatBdt(summary.totalPurchaseBdt)
              : `${formatNumber(summary.totalForeignQty)} ${activeCurrencyFilter}`}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {activeCurrencyFilter === 'ALL'
              ? `${currencyScopedPurchases.length} total transactions`
              : `${formatBdt(summary.totalPurchaseBdt)} · Avg ${formatBdt(summary.avgRateBdt)}`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Paid (মূল টাকা)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatBdt(summary.totalPaidBdt)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Applied toward purchase principal
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Payment Charges</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatBdt(summary.totalPaymentChargeBdt)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Mode:{' '}
            {settings.paymentChargeMode === 'customer'
              ? 'Customer Pays'
              : 'Company Expense'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Supplier Payable Due</div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              summary.totalDueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {formatBdt(summary.totalDueBdt)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {currencyScopedPurchases.filter((p) => p.dueBdt > 0.01).length} open transactions
          </div>
        </div>
      </div>

      {/* Interactive 6-Step Purchase Entry Workflow */}
      {showNewForm && (
        <NewPurchaseWorkflow
          customers={customers}
          accounts={accounts}
          settings={settings}
          usdOrders={usdOrders}
          currencies={currencies}
          chargePresets={chargePresets}
          customerAdvanceBalances={customerAdvanceBalances}
          preselectedCustomerId={preselectedCustomerId}
          lockedCurrency={
            activeCurrencyFilter !== 'ALL' ? activeCurrencyFilter : undefined
          }
          onCreateCustomer={onCreateCustomer}
          onSubmitPurchase={onSubmitPurchase}
          onCancel={onCloseNewForm}
        />
      )}

      {/* Purchase Transactions Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {activeCurrencyFilter === 'ALL'
                ? `Currency Purchase Transactions (${filteredPurchases.length})`
                : `${activeCurrencyFilter} Purchase Entries (${filteredPurchases.length})`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any transaction to view split payments, charges, and Direct Buyer settlements
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, supplier, currency..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Paid', 'Partial', 'Due'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {!showNewForm && (
              <button
                type="button"
                onClick={onOpenNewForm}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {activeCurrencyFilter === 'ALL'
                  ? 'New Purchase'
                  : `New ${activeCurrencyFilter}`}
              </button>
            )}
          </div>
        </div>

        {filteredPurchases.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No purchase transactions match your filter.
            </p>
            {!showNewForm && (
              <button
                type="button"
                onClick={onOpenNewForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Record {activeCurrencyFilter === 'ALL' ? 'Currency' : activeCurrencyFilter} Purchase
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Tx ID</th>
                  <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                  <th className="py-2.5 px-4 font-semibold">Supplier / Party</th>
                  <th className="py-2.5 px-4 font-semibold">Currency &amp; Rate</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Pur. Charge</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Total BDT</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Paid</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Due</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredPurchases.map((pur) => (
                  <tr
                    key={pur.id}
                    onClick={() => onViewPurchase(pur)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      <div>{pur.txCode}</div>
                      {pur.linkedUsdOrderCode && (
                        <div className="text-[11px] font-normal text-teal-700">
                          For {pur.linkedUsdOrderCode}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(pur.dateTime)}
                    </td>
                    <td
                      className="py-3 px-4 font-medium text-slate-900"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCustomerLedger(pur.customerId);
                      }}
                    >
                      <button
                        type="button"
                        className="text-left hover:text-teal-700 hover:underline font-medium"
                      >
                        {pur.customerName}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      <span className="font-semibold">{pur.currency}</span>{' '}
                      <span className="font-mono text-slate-500">
                        @{formatNumber(pur.exchangeRate)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatNumber(pur.currencyAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatBdt(pur.purchaseCharge)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatBdt(pur.totalBdt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatBdt(pur.paidPrincipalBdt)}
                      {pur.payments.length > 0 && (
                        <span className="text-slate-400"> ({pur.payments.length})</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
                      {formatBdt(pur.dueBdt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          pur.status === 'Paid'
                            ? 'text-emerald-700'
                            : pur.status === 'Partial'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {pur.status}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {pur.dueBdt > 0.01 ? (
                        <button
                          type="button"
                          onClick={() => onAddPayment(pur)}
                          className="text-xs font-semibold text-teal-700 hover:underline"
                        >
                          + Add Payment
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onViewPurchase(pur)}
                          className="text-xs text-slate-500 hover:text-slate-900"
                        >
                          Receipt
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
