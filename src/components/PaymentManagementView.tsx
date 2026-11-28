import React, { useMemo, useState } from 'react';
import { Banknote, Plus, Search, Wallet } from 'lucide-react';
import type {
  AccountMethod,
  EnrichedAccount,
  EnrichedCustomerAdvance,
  EnrichedPayment,
  EnrichedPurchase,
  EnrichedUsdOrder,
  EnrichedUsdOrderPayment,
  PaymentMethod,
} from '../types';
import { formatBdt, formatDateTime, formatNumber } from '../lib/ledger';

interface PaymentManagementViewProps {
  accounts: EnrichedAccount[];
  purchases: EnrichedPurchase[];
  payments: EnrichedPayment[];
  advances: EnrichedCustomerAdvance[];
  usdOrders: EnrichedUsdOrder[];
  usdOrderPayments?: EnrichedUsdOrderPayment[];
  onAddPayment: (purchase: EnrichedPurchase) => void;
  onCollectUsdPayment: (order: EnrichedUsdOrder) => void;
  onViewPurchase: (purchase: EnrichedPurchase) => void;
  onOpenAdvanceModal: () => void;
  onCreateAccount: (payload: {
    name: string;
    method: AccountMethod;
    accountNumber: string;
    openingBalance: number;
  }) => Promise<void>;
}

export const PaymentManagementView: React.FC<PaymentManagementViewProps> = ({
  accounts,
  purchases,
  payments,
  advances,
  usdOrders,
  usdOrderPayments = [],
  onAddPayment,
  onCollectUsdPayment,
  onViewPurchase,
  onOpenAdvanceModal,
  onCreateAccount,
}) => {
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');
  const [payerTypeFilter, setPayerTypeFilter] = useState<'All' | 'Self' | 'Other Customer'>('All');
  const [search, setSearch] = useState('');

  const [showNewAccount, setShowNewAccount] = useState(false);
  const [accName, setAccName] = useState('');
  const [accMethod, setAccMethod] = useState<AccountMethod>('Bank');
  const [accNumber, setAccNumber] = useState('');
  const [accOpening, setAccOpening] = useState('0');
  const [creatingAcc, setCreatingAcc] = useState(false);
  const [accError, setAccError] = useState<string | null>(null);

  const duePurchases = useMemo(
    () => purchases.filter((p) => p.dueBdt > 0.01),
    [purchases],
  );

  const openUsdReceivables = useMemo(
    () =>
      usdOrders.filter(
        (o) => o.status !== 'Cancelled' && o.netOrderReceivableBdt > 0.01,
      ),
    [usdOrders],
  );

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((pay) => {
      if (methodFilter !== 'All' && pay.method !== methodFilter) return false;
      if (payerTypeFilter !== 'All' && pay.paymentBy !== payerTypeFilter) return false;
      if (!q) return true;
      return (
        pay.paymentCode.toLowerCase().includes(q) ||
        pay.purchaseTxCode.toLowerCase().includes(q) ||
        pay.buyerCustomerName.toLowerCase().includes(q) ||
        pay.payerCustomerName.toLowerCase().includes(q) ||
        pay.accountName.toLowerCase().includes(q)
      );
    });
  }, [payments, methodFilter, payerTypeFilter, search]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccError(null);
    if (!accName.trim()) {
      setAccError('Account name is required.');
      return;
    }
    setCreatingAcc(true);
    try {
      await onCreateAccount({
        name: accName.trim(),
        method: accMethod,
        accountNumber: accNumber.trim(),
        openingBalance: Number(accOpening) || 0,
      });
      setAccName('');
      setAccNumber('');
      setAccOpening('0');
      setShowNewAccount(false);
    } catch (err) {
      setAccError(err instanceof Error ? err.message : 'Failed to add account.');
    } finally {
      setCreatingAcc(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Payment Accounts Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Payment Accounts (Cash · Bank · Wallet)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live balances across cash drawers, bank accounts, and mobile wallets
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewAccount((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {showNewAccount ? 'Cancel' : 'Add Account'}
          </button>
        </div>

        {showNewAccount && (
          <form
            onSubmit={handleCreateAccount}
            className="p-6 border-b border-slate-200 bg-slate-50/70 space-y-3"
          >
            {accError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                {accError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account Name *
                </label>
                <input
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="e.g. BRAC Bank SME"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account Type (নিজস্ব অ্যাকাউন্ট)
                </label>
                <select
                  value={accMethod}
                  onChange={(e) => setAccMethod(e.target.value as AccountMethod)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                  <option value="Wallet">Wallet</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account / Wallet No.
                </label>
                <input
                  type="text"
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                  placeholder="Account or phone number"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opening Balance (BDT)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={accOpening}
                  onChange={(e) => setAccOpening(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingAcc}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
              >
                {creatingAcc ? 'Saving...' : 'Save Payment Account'}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Account Name</th>
                <th className="py-2.5 px-4 font-semibold">Method</th>
                <th className="py-2.5 px-4 font-semibold">Account No.</th>
                <th className="py-2.5 px-4 font-semibold text-right">Opening</th>
                <th className="py-2.5 px-4 font-semibold text-right">USD Inflow (+)</th>
                <th className="py-2.5 px-4 font-semibold text-right">Advance Dep. (+)</th>
                <th className="py-2.5 px-4 font-semibold text-right">Supplier Outflow (-)</th>
                <th className="py-2.5 px-4 font-semibold text-right">Expenses / Charges (-)</th>
                <th className="py-2.5 px-4 font-semibold text-right">Current Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {accounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-900">{acc.name}</td>
                  <td className="py-3 px-4 text-slate-700">{acc.method}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">
                    {acc.accountNumber || '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {formatBdt(acc.openingBalance)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {formatBdt(acc.totalUsdOrderCollections)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-700">
                    {formatBdt(acc.totalAdvanceDeposits)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                    {formatBdt(acc.totalPurchaseOutflow)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                    {formatBdt(acc.totalExpensesOut + acc.totalCompanyExpenseCharge)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                    {formatBdt(acc.currentBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* USD Order Receivables Queue (ডলার অর্ডারের পেমেন্ট কালেকশন) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              USD Order Receivables (ডলার অর্ডারের বকেয়া কালেকশন)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ডলার বায়ারদের কাছ থেকে Cash, Bank বা Wallet একাউন্টে পেমেন্ট গ্রহণ করুন (সরাসরি একাউন্ট ব্যালেন্সে যোগ হবে)
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {openUsdReceivables.length} pending
          </span>
        </div>

        {openUsdReceivables.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            All active USD orders are fully collected or settled.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Order ID</th>
                  <th className="py-2.5 px-4 font-semibold">USD Buyer</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Order USD</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Order Value</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Collected / Settled</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Net Receivable</th>
                  <th className="py-2.5 px-4 font-semibold">Plan</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {openUsdReceivables.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {ord.orderCode}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {ord.customerName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      ${formatNumber(ord.orderUsd)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatBdt(ord.orderValueBdt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatBdt(
                        ord.directCollectedBdt +
                          ord.advanceAdjustedBdt +
                          ord.directSettledBdt,
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-amber-700">
                      {formatBdt(ord.netOrderReceivableBdt)}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {ord.expectedPaymentPlan || 'Bank'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onCollectUsdPayment(ord)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        Collect Cash / Bank / Wallet
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* USD Order Collection History */}
      {usdOrderPayments.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                USD Order Collections ({usdOrderPayments.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ডলার বায়ারদের থেকে অফিস একাউন্টে গৃহীত পেমেন্ট তালিকা
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Collection ID</th>
                  <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                  <th className="py-2.5 px-4 font-semibold">Order ID</th>
                  <th className="py-2.5 px-4 font-semibold">USD Buyer</th>
                  <th className="py-2.5 px-4 font-semibold">Account</th>
                  <th className="py-2.5 px-4 font-semibold">Notes</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount BDT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {usdOrderPayments.map((cp) => (
                  <tr key={cp.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {cp.collectionCode}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(cp.dateTime)}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-teal-700">
                      {cp.orderCode}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {cp.customerName}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {cp.method} · {cp.accountName}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{cp.notes || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      +{formatBdt(cp.amountBdt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Customer Advance Deposits (অ্যাডভান্স জমা) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Customer Advance Deposits (বায়ারের অ্যাডভান্স জমা)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              অগ্রিম জমানো টাকা যা পরবর্তীতে ডলার অর্ডার বা মুদ্রা কেনার সময় সমন্বয় করা যায়
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAdvanceModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Wallet className="w-3.5 h-3.5" />
            Record Advance Deposit
          </button>
        </div>

        {advances.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No customer advance deposits recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Advance ID</th>
                  <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                  <th className="py-2.5 px-4 font-semibold">Customer</th>
                  <th className="py-2.5 px-4 font-semibold">Received Account</th>
                  <th className="py-2.5 px-4 font-semibold">Notes</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount (BDT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {advances.map((adv) => (
                  <tr key={adv.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {adv.advanceCode}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(adv.dateTime)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {adv.customerName}{' '}
                      <span className="font-mono text-slate-400">({adv.customerCode})</span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {adv.method} · {adv.accountName}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{adv.notes || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {formatBdt(adv.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Pending / Due Purchases Queue */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Pending &amp; Partial Due Purchases (বকেয়া পরিশোধযোগ্য ক্রয়)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Record Self or Third-Party payments against any open purchase
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {duePurchases.length} open
          </span>
        </div>

        {duePurchases.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            All purchases are fully paid. Zero outstanding dues.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Transaction</th>
                  <th className="py-2.5 px-4 font-semibold">Supplier / Party</th>
                  <th className="py-2.5 px-4 font-semibold">Currency</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Total BDT</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Paid</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Due Amount</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {duePurchases.map((pur) => (
                  <tr
                    key={pur.id}
                    onClick={() => onViewPurchase(pur)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {pur.txCode}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {pur.customerName}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {pur.currencyAmount.toLocaleString()} {pur.currency}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatBdt(pur.totalBdt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatBdt(pur.paidPrincipalBdt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-red-700">
                      {formatBdt(pur.dueBdt)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          pur.status === 'Partial' ? 'text-amber-700' : 'text-red-700'
                        }`}
                      >
                        {pur.status}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onAddPayment(pur)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
                      >
                        Record Payment
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* All Payments Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              All Payment Entries ({filteredPayments.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Every payment with per-payment charge, payer type, and account trail
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search payer, buyer, tx..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(['All', 'Cash', 'Bank', 'Wallet', 'Advance', 'DirectBuyer'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    methodFilter === m
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m === 'DirectBuyer' ? 'Direct Buyer' : m}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Self', 'Other Customer'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPayerTypeFilter(t)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    payerTypeFilter === t
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'Other Customer' ? 'Third-Party' : t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Payment ID</th>
                <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                <th className="py-2.5 px-4 font-semibold">Purchase Tx</th>
                <th className="py-2.5 px-4 font-semibold">Supplier</th>
                <th className="py-2.5 px-4 font-semibold">Payer</th>
                <th className="py-2.5 px-4 font-semibold">Method / Account</th>
                <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                <th className="py-2.5 px-4 font-semibold text-right">Charge</th>
                <th className="py-2.5 px-4 font-semibold text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredPayments.map((pay) => (
                <tr key={pay.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono text-slate-700">{pay.paymentCode}</td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                    {formatDateTime(pay.dateTime)}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                    {pay.purchaseTxCode}
                  </td>
                  <td className="py-3 px-4 text-slate-800">{pay.buyerCustomerName}</td>
                  <td className="py-3 px-4">
                    <span className="font-medium text-slate-900">
                      {pay.payerCustomerName}
                    </span>
                    {pay.paymentBy === 'Other Customer' && (
                      <span className="text-amber-700 font-medium"> (Behalf)</span>
                    )}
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
                    {pay.chargeMode === 'company_expense' && pay.charge > 0 ? ' (Exp)' : ''}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatBdt(pay.totalPayment)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
