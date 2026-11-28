import React, { useMemo, useState } from 'react';
import { MessageSquareText, Plus, Search, Wallet } from 'lucide-react';
import type {
  Customer,
  EnrichedCustomerAdvance,
  EnrichedPayment,
  EnrichedPurchase,
  EnrichedUsdOrder,
} from '../types';
import {
  formatBdt,
  formatDateTime,
  formatNumber,
  getCustomerSummary,
  type CustomerSummary,
} from '../lib/ledger';

interface CustomerLedgerViewProps {
  customers: Customer[];
  purchases: EnrichedPurchase[];
  payments: EnrichedPayment[];
  advances: EnrichedCustomerAdvance[];
  usdOrders: EnrichedUsdOrder[];
  selectedCustomerId: string;
  onSelectCustomer: (customerId: string) => void;
  onAddPayment: (purchase: EnrichedPurchase) => void;
  onViewPurchase: (purchase: EnrichedPurchase) => void;
  onStartNewPurchaseForCustomer: (customerId: string) => void;
  onOpenAdvanceModal: (customerId: string) => void;
  onDeliverUsd: (order: EnrichedUsdOrder) => void;
  onCollectUsdPayment?: (order: EnrichedUsdOrder) => void;
  onViewUsdOrder: (order: EnrichedUsdOrder) => void;
  onOpenDueReceipt?: (customer: Customer, summary: CustomerSummary) => void;
}

export const CustomerLedgerView: React.FC<CustomerLedgerViewProps> = ({
  customers,
  purchases,
  payments,
  advances,
  usdOrders,
  selectedCustomerId,
  onSelectCustomer,
  onAddPayment,
  onViewPurchase,
  onStartNewPurchaseForCustomer,
  onOpenAdvanceModal,
  onDeliverUsd,
  onCollectUsdPayment,
  onViewUsdOrder,
  onOpenDueReceipt,
}) => {
  const [search, setSearch] = useState('');

  const customerSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .map((c) => getCustomerSummary(c, purchases, payments, advances, usdOrders))
      .filter(
        (s) =>
          !q ||
          s.customer.name.toLowerCase().includes(q) ||
          s.customer.code.toLowerCase().includes(q) ||
          s.customer.phone.toLowerCase().includes(q),
      );
  }, [customers, purchases, payments, advances, usdOrders, search]);

  const activeCustomer =
    customers.find((c) => c.id === selectedCustomerId) ?? customers[0] ?? null;

  const activeSummary = activeCustomer
    ? getCustomerSummary(activeCustomer, purchases, payments, advances, usdOrders)
    : null;

  const ownPurchases = useMemo(
    () =>
      activeCustomer
        ? purchases.filter((p) => p.customerId === activeCustomer.id)
        : [],
    [activeCustomer, purchases],
  );

  const ownUsdOrders = useMemo(
    () =>
      activeCustomer
        ? usdOrders.filter((o) => o.customerId === activeCustomer.id)
        : [],
    [activeCustomer, usdOrders],
  );

  const ownAdvances = useMemo(
    () =>
      activeCustomer
        ? advances.filter((a) => a.customerId === activeCustomer.id)
        : [],
    [activeCustomer, advances],
  );

  const ownDirectAdvanceCredits = useMemo(
    () =>
      activeCustomer
        ? payments.filter(
            (p) =>
              p.payerCustomerId === activeCustomer.id &&
              p.method === 'DirectBuyer' &&
              p.directSettlementTarget !== 'usd_order',
          )
        : [],
    [activeCustomer, payments],
  );

  const advanceUsageEntries = useMemo(() => {
    if (!activeCustomer) return [];
    const purchaseUses = payments
      .filter((p) => p.payerCustomerId === activeCustomer.id && p.method === 'Advance')
      .map((p) => ({
        id: p.id,
        code: p.paymentCode,
        dateTime: p.dateTime,
        type: 'Purchase Payment',
        ref: `${p.purchaseTxCode} (${p.buyerCustomerName})`,
        amountBdt: p.totalPayment,
        notes: p.notes,
      }));
    const usdOrderUses = usdOrders
      .filter((o) => o.customerId === activeCustomer.id)
      .flatMap((o) =>
        o.advanceAdjustments.map((adj) => ({
          id: adj.id,
          code: adj.adjustmentCode,
          dateTime: adj.dateTime,
          type: 'USD Order Adj.',
          ref: `${o.orderCode} ($${formatNumber(o.orderUsd)})`,
          amountBdt: adj.amountBdt,
          notes: adj.notes,
        })),
      );
    return [...purchaseUses, ...usdOrderUses].sort(
      (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime(),
    );
  }, [activeCustomer, payments, usdOrders]);

  const paymentsAppliedToOwnPurchases = useMemo(
    () =>
      activeCustomer
        ? payments.filter((p) => p.buyerCustomerId === activeCustomer.id)
        : [],
    [activeCustomer, payments],
  );

  const paidOnBehalfOfOthers = useMemo(
    () =>
      activeCustomer
        ? payments.filter(
            (p) =>
              p.payerCustomerId === activeCustomer.id &&
              p.buyerCustomerId !== activeCustomer.id,
          )
        : [],
    [activeCustomer, payments],
  );

  if (!activeCustomer || !activeSummary) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        No customers found. Create a customer first to view their ledger.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Sidebar: Customer Directory Selector */}
      <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col max-h-[760px]">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Select Customer Ledger
          </h3>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-200 overflow-y-auto">
          {customerSummaries.map((sum) => {
            const isSelected = sum.customer.id === activeCustomer.id;
            return (
              <button
                key={sum.customer.id}
                type="button"
                onClick={() => onSelectCustomer(sum.customer.id)}
                className={`w-full text-left px-4 py-3 transition-colors ${
                  isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 truncate">
                    {sum.customer.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {sum.customer.code}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {sum.purchaseCount} pur
                    {sum.usdOrderCount > 0 ? ` · ${sum.usdOrderCount} USD` : ''}
                  </span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      sum.totalDueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    Due {formatBdt(sum.totalDueBdt)}
                  </span>
                </div>
                {(sum.availableAdvanceBdt > 0.01 || sum.totalUsdDue > 0.01) && (
                  <div className="mt-0.5 flex items-center justify-between text-[11px]">
                    <span className="text-emerald-700 font-mono tabular-nums">
                      {sum.availableAdvanceBdt > 0.01
                        ? `Adv ${formatBdt(sum.availableAdvanceBdt)}`
                        : ''}
                    </span>
                    <span className="text-amber-700 font-mono tabular-nums">
                      {sum.totalUsdDue > 0.01
                        ? `USD Due $${formatNumber(sum.totalUsdDue)}`
                        : ''}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Content: Detailed Customer Ledger */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-6">
        {/* Customer Header & Summary KPIs */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-medium text-slate-700">
                  {activeCustomer.code}
                </span>
                {activeCustomer.phone && (
                  <>
                    <span>·</span>
                    <span>{activeCustomer.phone}</span>
                  </>
                )}
                {activeCustomer.address && (
                  <>
                    <span>·</span>
                    <span>{activeCustomer.address}</span>
                  </>
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                {activeCustomer.name} — Customer Ledger
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenDueReceipt && (
                <button
                  type="button"
                  onClick={() => onOpenDueReceipt(activeCustomer, activeSummary)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  Due Reminder / Print
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenAdvanceModal(activeCustomer.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-700 bg-white border border-teal-200 hover:bg-teal-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Wallet className="w-3.5 h-3.5" />
                Deposit Advance
              </button>
              <button
                type="button"
                onClick={() => onStartNewPurchaseForCustomer(activeCustomer.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                New Purchase for {activeCustomer.name.split(' ')[0]}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4 pt-4 border-t border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Own Currency Purchases</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatBdt(activeSummary.totalPurchaseBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {activeSummary.purchaseCount} transactions
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Settled on Purchases</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                {formatBdt(activeSummary.totalPaidOnOwnPurchasesBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Self: {formatBdt(activeSummary.paidSelfBdt)} · Others:{' '}
                {formatBdt(activeSummary.paidByOthersForMeBdt)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Purchase Due Balance</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  activeSummary.totalDueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatBdt(activeSummary.totalDueBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Outstanding payable
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Available Advance (BDT)</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  activeSummary.availableAdvanceBdt > 0.01
                    ? 'text-emerald-700'
                    : 'text-slate-900'
                }`}
              >
                {formatBdt(activeSummary.availableAdvanceBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Deposited {formatBdt(activeSummary.totalAdvanceDepositedBdt)}
                {activeSummary.totalDirectSettledToAdvanceBdt > 0
                  ? ` + Direct ${formatBdt(activeSummary.totalDirectSettledToAdvanceBdt)}`
                  : ''}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">USD Order Due (পাওনা)</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  activeSummary.totalUsdDue > 0.01 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                ${formatNumber(activeSummary.totalUsdDue)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Delivered ${formatNumber(activeSummary.totalUsdDelivered)} / $
                {formatNumber(activeSummary.totalUsdOrdered)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Paid on Behalf</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatBdt(activeSummary.paidOnBehalfOfOthersPrincipalBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {activeSummary.paidOnBehalfOfOthersCount} third-party payments
              </div>
            </div>
          </div>
        </div>

        {/* Section A: Own Currency Purchases */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Currency Purchases as Buyer (নিজস্ব মুদ্রা ক্রয়)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                একই দিনে একাধিক ক্রয় থাকলে প্রতিটি আলাদা Transaction ID হিসেবে এখানে দেখা যাবে
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {ownPurchases.length} records
            </span>
          </div>

          {ownPurchases.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {activeCustomer.name} has not purchased any foreign currency directly.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Transaction</th>
                    <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                    <th className="py-2.5 px-4 font-semibold">Currency</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Total BDT</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Paid</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Due</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ownPurchases.map((pur) => (
                    <tr
                      key={pur.id}
                      onClick={() => onViewPurchase(pur)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {pur.txCode}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(pur.dateTime)}
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-medium">
                        {pur.currency}{' '}
                        <span className="text-slate-400 font-mono">
                          @{formatNumber(pur.exchangeRate)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {formatNumber(pur.currencyAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatBdt(pur.totalBdt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {formatBdt(pur.paidPrincipalBdt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-red-700">
                        {formatBdt(pur.dueBdt)}
                      </td>
                      <td className="py-3 px-4">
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
                        className="py-3 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {pur.dueBdt > 0.01 ? (
                          <button
                            type="button"
                            onClick={() => onAddPayment(pur)}
                            className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
                          >
                            + Pay
                          </button>
                        ) : (
                          <span className="text-slate-400">Settled</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section B: Payments Received Against Own Purchases (Self + Third-Party Payers) */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Payments Applied to {activeCustomer.name}&apos;s Purchases
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Shows Payer, Payment Account, and Purchase Transaction reference
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {paymentsAppliedToOwnPurchases.length} payments
            </span>
          </div>

          {paymentsAppliedToOwnPurchases.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No payments received yet against {activeCustomer.name}&apos;s purchases.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Payment ID</th>
                    <th className="py-2.5 px-4 font-semibold">Purchase Tx</th>
                    <th className="py-2.5 px-4 font-semibold">Payer</th>
                    <th className="py-2.5 px-4 font-semibold">Payment Account</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Principal</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Charge</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Total Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paymentsAppliedToOwnPurchases.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {pay.paymentCode}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {pay.purchaseTxCode}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-900">
                          {pay.payerCustomerName}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span
                          className={
                            pay.paymentBy === 'Other Customer'
                              ? 'text-amber-700 font-medium'
                              : 'text-slate-500'
                          }
                        >
                          {pay.paymentBy === 'Other Customer' ? 'Third-Party' : 'Self'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {pay.method === 'DirectBuyer'
                          ? `Direct Buyer${pay.directChannel ? ` (${pay.directChannel})` : ''}`
                          : pay.method}{' '}
                        · {pay.accountName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-medium">
                        {formatBdt(pay.amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatBdt(pay.charge)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatBdt(pay.totalPayment)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section C: Paid on Behalf of Others (Third-Party Ledger Entry) */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Paid on Behalf of Others (অন্য কাস্টমারের পক্ষে পরিশোধ)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                অন্যের কেনাকাটার বিপরীতে পরিশোধকৃত টাকা — এটি {activeCustomer.name}-এর নিজস্ব মুদ্রা ক্রয় হিসেবে গণ্য হয় না
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {paidOnBehalfOfOthers.length} entries
            </span>
          </div>

          {paidOnBehalfOfOthers.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              {activeCustomer.name} has not made any third-party payments on behalf of other customers.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Payment ID</th>
                    <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                    <th className="py-2.5 px-4 font-semibold">Entry Type / Buyer</th>
                    <th className="py-2.5 px-4 font-semibold">Purchase Tx</th>
                    <th className="py-2.5 px-4 font-semibold">Payment Account</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Principal</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Charge</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Total Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paidOnBehalfOfOthers.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {pay.paymentCode}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(pay.dateTime)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-amber-700">
                          {pay.method === 'DirectBuyer'
                            ? `Direct Buyer Pay for ${pay.buyerCustomerName}`
                            : `Paid on Behalf of ${pay.buyerCustomerName}`}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {pay.purchaseTxCode} ({formatNumber(pay.currencyAmount)} {pay.currency})
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {pay.method === 'DirectBuyer'
                          ? `Direct Buyer${pay.directChannel ? ` (${pay.directChannel})` : ''}`
                          : pay.method}{' '}
                        · {pay.accountName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatBdt(pay.amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatBdt(pay.charge)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatBdt(pay.totalPayment)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section D: USD Orders & Partial Delivery Due (পাওনা) */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                USD Orders &amp; Delivery Due (ডলার অর্ডার ও পাওনা)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                অর্ডারকৃত ডলার, আংশিক সরবরাহ এবং বায়ারের অবশিষ্ট USD পাওনা
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {ownUsdOrders.length} orders
            </span>
          </div>

          {ownUsdOrders.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No USD orders recorded for {activeCustomer.name}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Order ID</th>
                    <th className="py-2.5 px-4 font-semibold">Date</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Order USD</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Delivered USD</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Due USD (পাওনা)</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Advance Adj.</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Collected / Direct</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Net Due (BDT)</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ownUsdOrders.map((ord) => (
                    <tr
                      key={ord.id}
                      onClick={() => onViewUsdOrder(ord)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {ord.orderCode}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {ord.orderDate}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        ${formatNumber(ord.orderUsd)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        ${formatNumber(ord.deliveredUsd)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                          ord.remainingUsd > 0.01 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        ${formatNumber(ord.remainingUsd)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatBdt(ord.advanceAdjustedBdt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700">
                        <div>{formatBdt(ord.directCollectedBdt + ord.directSettledBdt)}</div>
                        {ord.directCollectedBdt > 0 && ord.directSettledBdt > 0 && (
                          <div className="text-[10px] text-slate-500">
                            Off {formatBdt(ord.directCollectedBdt)} · Dir{' '}
                            {formatBdt(ord.directSettledBdt)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatBdt(ord.netOrderReceivableBdt)}
                      </td>
                      <td className="py-3 px-4 font-semibold">
                        <span
                          className={
                            ord.status === 'Completed'
                              ? 'text-emerald-700'
                              : ord.status === 'Processing'
                                ? 'text-sky-700'
                                : ord.status === 'Cancelled'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                          }
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          {ord.status !== 'Cancelled' &&
                            ord.netOrderReceivableBdt > 0.01 &&
                            onCollectUsdPayment && (
                              <button
                                type="button"
                                onClick={() => onCollectUsdPayment(ord)}
                                className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
                              >
                                + Collect
                              </button>
                            )}
                          {ord.status !== 'Cancelled' && ord.remainingUsd > 0.01 ? (
                            <button
                              type="button"
                              onClick={() => onDeliverUsd(ord)}
                              className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
                            >
                              + Deliver
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onViewUsdOrder(ord)}
                              className="text-xs text-slate-500 hover:text-slate-900"
                            >
                              View
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section E: Advance Deposits & Adjustments */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Advance Deposits &amp; Adjustments (অ্যাডভান্স জমা ও সমন্বয়)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Deposited {formatBdt(activeSummary.totalAdvanceDepositedBdt)}
                {activeSummary.totalDirectSettledToAdvanceBdt > 0
                  ? ` · Direct Pay Credit ${formatBdt(activeSummary.totalDirectSettledToAdvanceBdt)}`
                  : ''}{' '}
                · Used{' '}
                {formatBdt(
                  activeSummary.totalAdvanceUsedInPurchasesBdt +
                    activeSummary.totalAdvanceUsedInUsdOrdersBdt,
                )}{' '}
                · Available{' '}
                <span className="font-mono font-semibold text-emerald-700">
                  {formatBdt(activeSummary.availableAdvanceBdt)}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenAdvanceModal(activeCustomer.id)}
              className="px-3 py-1.5 text-xs font-semibold text-teal-700 border border-teal-200 hover:bg-teal-50 rounded-lg whitespace-nowrap"
            >
              + Deposit Advance
            </button>
          </div>

          {ownAdvances.length === 0 &&
          ownDirectAdvanceCredits.length === 0 &&
          advanceUsageEntries.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No advance deposits or adjustments recorded for {activeCustomer.name}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Ref Code</th>
                    <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                    <th className="py-2.5 px-4 font-semibold">Entry Type</th>
                    <th className="py-2.5 px-4 font-semibold">Account / Target</th>
                    <th className="py-2.5 px-4 font-semibold">Notes</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Amount (BDT)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ownAdvances.map((adv) => (
                    <tr key={adv.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {adv.advanceCode}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(adv.dateTime)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-emerald-700">
                        Advance Deposit
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {adv.method} · {adv.accountName}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{adv.notes || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        +{formatBdt(adv.amount)}
                      </td>
                    </tr>
                  ))}
                  {ownDirectAdvanceCredits.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {pay.paymentCode}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(pay.dateTime)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-teal-700">
                        Direct Pay Credit{pay.directChannel ? ` (${pay.directChannel})` : ''}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {pay.purchaseTxCode} ({pay.buyerCustomerName})
                      </td>
                      <td className="py-3 px-4 text-slate-500">{pay.notes || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        +{formatBdt(pay.amount)}
                      </td>
                    </tr>
                  ))}
                  {advanceUsageEntries.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {u.code}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(u.dateTime)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-amber-700">{u.type}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{u.ref}</td>
                      <td className="py-3 px-4 text-slate-500">{u.notes || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-amber-700">
                        -{formatBdt(u.amountBdt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
