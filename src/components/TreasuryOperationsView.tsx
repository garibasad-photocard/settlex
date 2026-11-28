import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  ClipboardCheck,
  History,
  Layers,
  Plus,
  Receipt,
  Search,
  Trash2,
  Vault,
} from 'lucide-react';
import type {
  DatabaseState,
  EnrichedAccount,
  EnrichedPurchase,
  EnrichedUsdOrder,
} from '../types';
import {
  formatBdt,
  formatDateKey,
  formatDateTime,
  formatNumber,
  getCurrencyStockSummary,
} from '../lib/ledger';

export type TreasurySection = 'vault' | 'transfers_expenses' | 'day_close' | 'audit';

interface TreasuryOperationsViewProps {
  activeSection: TreasurySection;
  onChangeSection: (section: TreasurySection) => void;
  db: DatabaseState;
  purchases: EnrichedPurchase[];
  usdOrders: EnrichedUsdOrder[];
  accounts: EnrichedAccount[];
  onCreateTransfer: (payload: {
    dateTime?: string;
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    fee?: number;
    notes?: string;
  }) => Promise<void>;
  onCreateExpense: (payload: {
    dateTime?: string;
    category: string;
    accountId: string;
    amount: number;
    paidBy?: string;
    notes?: string;
  }) => Promise<void>;
  onCreateDayClose: (payload: {
    closeDate: string;
    closedBy: string;
    accountSnapshots: Array<{ accountId: string; actualBalance: number }>;
    notes?: string;
  }) => Promise<void>;
  onCreateAllocation: (
    purchaseId: string,
    payload: {
      usdOrderId: string;
      allocatedForeignAmount: number;
      notes?: string;
    },
  ) => Promise<void>;
  onDeleteAllocation: (allocationId: string) => Promise<void>;
  onViewPurchase: (purchase: EnrichedPurchase) => void;
  onViewUsdOrder: (order: EnrichedUsdOrder) => void;
}

export const TreasuryOperationsView: React.FC<TreasuryOperationsViewProps> = ({
  activeSection,
  onChangeSection,
  db,
  purchases,
  usdOrders,
  accounts,
  onCreateTransfer,
  onCreateExpense,
  onCreateDayClose,
  onCreateAllocation,
  onDeleteAllocation,
  onViewPurchase,
  onViewUsdOrder,
}) => {
  const todayKey = formatDateKey(new Date().toISOString());

  // 1. Currency Stock & Split Allocation State
  const stockRows = useMemo(
    () => getCurrencyStockSummary(db, { purchases, usdOrders }),
    [db, purchases, usdOrders],
  );

  const allocatablePurchases = useMemo(
    () => purchases.filter((p) => p.unallocatedForeignAmount > 0.01),
    [purchases],
  );
  const activeUsdOrders = useMemo(
    () => usdOrders.filter((o) => o.status !== 'Cancelled'),
    [usdOrders],
  );

  const [allocPurchaseId, setAllocPurchaseId] = useState<string>('');
  const [allocOrderId, setAllocOrderId] = useState<string>('');
  const [allocAmountStr, setAllocAmountStr] = useState<string>('');
  const [allocNotes, setAllocNotes] = useState<string>('');
  const [allocSubmitting, setAllocSubmitting] = useState(false);
  const [allocError, setAllocError] = useState<string | null>(null);
  const [deletingAllocId, setDeletingAllocId] = useState<string | null>(null);

  useEffect(() => {
    if (!allocPurchaseId && allocatablePurchases.length > 0) {
      const first = allocatablePurchases[0];
      setAllocPurchaseId(first.id);
      setAllocAmountStr(String(first.unallocatedForeignAmount));
    } else if (
      allocPurchaseId &&
      !allocatablePurchases.some((p) => p.id === allocPurchaseId)
    ) {
      const next = allocatablePurchases[0];
      setAllocPurchaseId(next?.id ?? '');
      setAllocAmountStr(next ? String(next.unallocatedForeignAmount) : '');
    }
  }, [allocatablePurchases, allocPurchaseId]);

  useEffect(() => {
    if (!allocOrderId && activeUsdOrders.length > 0) {
      setAllocOrderId(activeUsdOrders[0].id);
    }
  }, [activeUsdOrders, allocOrderId]);

  const selectedAllocPurchase = allocatablePurchases.find((p) => p.id === allocPurchaseId);

  const handleAllocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAllocError(null);
    if (!allocPurchaseId || !allocOrderId) {
      setAllocError('Select both a currency purchase and target USD order.');
      return;
    }
    const qty = Number(allocAmountStr);
    if (!Number.isFinite(qty) || qty <= 0) {
      setAllocError('Allocated currency quantity must be greater than zero.');
      return;
    }
    setAllocSubmitting(true);
    try {
      await onCreateAllocation(allocPurchaseId, {
        usdOrderId: allocOrderId,
        allocatedForeignAmount: qty,
        notes: allocNotes.trim(),
      });
      setAllocNotes('');
    } catch (err) {
      setAllocError(err instanceof Error ? err.message : 'Failed to allocate currency.');
    } finally {
      setAllocSubmitting(false);
    }
  };

  const handleRemoveAllocation = async (id: string) => {
    setDeletingAllocId(id);
    try {
      await onDeleteAllocation(id);
    } finally {
      setDeletingAllocId(null);
    }
  };

  // 2. Account Transfer State
  const [fromAccId, setFromAccId] = useState<string>(accounts[0]?.id ?? '');
  const [toAccId, setToAccId] = useState<string>(accounts[1]?.id ?? accounts[0]?.id ?? '');
  const [trfAmountStr, setTrfAmountStr] = useState('');
  const [trfFeeStr, setTrfFeeStr] = useState('0');
  const [trfNotes, setTrfNotes] = useState('');
  const [trfSubmitting, setTrfSubmitting] = useState(false);
  const [trfError, setTrfError] = useState<string | null>(null);

  // 3. Office Expense State
  const activeStaff = useMemo(
    () => db.staffMembers.filter((s) => s.active),
    [db.staffMembers],
  );
  const expensePresets = useMemo(
    () => (db.chargePresets ?? []).filter((p) => p.active && p.category === 'expense'),
    [db.chargePresets],
  );

  const [expCategory, setExpCategory] = useState('');
  const [expAccountId, setExpAccountId] = useState<string>(accounts[0]?.id ?? '');
  const [expAmountStr, setExpAmountStr] = useState('');
  const [expPaidBy, setExpPaidBy] = useState<string>(activeStaff[0]?.name ?? 'Admin Desk');
  const [expNotes, setExpNotes] = useState('');
  const [expSubmitting, setExpSubmitting] = useState(false);
  const [expError, setExpError] = useState<string | null>(null);

  const accountNameMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts],
  );

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrfError(null);
    const amount = Number(trfAmountStr);
    const fee = Number(trfFeeStr || 0);
    if (!fromAccId || !toAccId || fromAccId === toAccId) {
      setTrfError('Select two different accounts for transfer.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setTrfError('Transfer amount must be greater than zero.');
      return;
    }
    setTrfSubmitting(true);
    try {
      await onCreateTransfer({
        fromAccountId: fromAccId,
        toAccountId: toAccId,
        amount,
        fee: Number.isFinite(fee) && fee >= 0 ? fee : 0,
        notes: trfNotes.trim(),
      });
      setTrfAmountStr('');
      setTrfFeeStr('0');
      setTrfNotes('');
    } catch (err) {
      setTrfError(err instanceof Error ? err.message : 'Failed to create transfer.');
    } finally {
      setTrfSubmitting(false);
    }
  };

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpError(null);
    const amount = Number(expAmountStr);
    if (!expCategory.trim()) {
      setExpError('Expense category is required.');
      return;
    }
    if (!expAccountId) {
      setExpError('Select payment account.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setExpError('Expense amount must be greater than zero.');
      return;
    }
    setExpSubmitting(true);
    try {
      await onCreateExpense({
        category: expCategory.trim(),
        accountId: expAccountId,
        amount,
        paidBy: expPaidBy.trim() || 'Admin Desk',
        notes: expNotes.trim(),
      });
      setExpCategory('');
      setExpAmountStr('');
      setExpNotes('');
    } catch (err) {
      setExpError(err instanceof Error ? err.message : 'Failed to save office expense.');
    } finally {
      setExpSubmitting(false);
    }
  };

  // 4. Daily Day-Close State
  const [closeDate, setCloseDate] = useState(todayKey);
  const [closedBy, setClosedBy] = useState<string>(activeStaff[0]?.name ?? 'Admin Desk');
  const [closeNotes, setCloseNotes] = useState('');
  const [actualBalances, setActualBalances] = useState<Record<string, string>>({});
  const [closeSubmitting, setCloseSubmitting] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [expandedCloseId, setExpandedCloseId] = useState<string | null>(null);

  useEffect(() => {
    setActualBalances((prev) => {
      const next: Record<string, string> = {};
      for (const acc of accounts) {
        next[acc.id] = prev[acc.id] ?? String(Math.round(acc.currentBalance * 100) / 100);
      }
      return next;
    });
  }, [accounts]);

  const syncDayCloseToSystem = () => {
    const next: Record<string, string> = {};
    for (const acc of accounts) {
      next[acc.id] = String(Math.round(acc.currentBalance * 100) / 100);
    }
    setActualBalances(next);
  };

  const dayCloseTotals = useMemo(() => {
    let sys = 0;
    let act = 0;
    for (const acc of accounts) {
      sys += acc.currentBalance;
      const parsed = Number(actualBalances[acc.id]);
      act += Number.isFinite(parsed) ? parsed : acc.currentBalance;
    }
    const variance = Math.round((act - sys + Number.EPSILON) * 100) / 100;
    return { sys, act, variance };
  }, [accounts, actualBalances]);

  const handleDayCloseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCloseError(null);
    if (!closedBy.trim()) {
      setCloseError('Closed By staff name is required.');
      return;
    }
    setCloseSubmitting(true);
    try {
      await onCreateDayClose({
        closeDate,
        closedBy: closedBy.trim(),
        accountSnapshots: accounts.map((acc) => {
          const parsed = Number(actualBalances[acc.id]);
          return {
            accountId: acc.id,
            actualBalance: Number.isFinite(parsed) ? parsed : acc.currentBalance,
          };
        }),
        notes: closeNotes.trim(),
      });
      setCloseNotes('');
    } catch (err) {
      setCloseError(err instanceof Error ? err.message : 'Failed to close day.');
    } finally {
      setCloseSubmitting(false);
    }
  };

  // 5. Audit Log State
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('ALL');

  const auditActionTypes = useMemo(() => {
    const set = new Set<string>();
    for (const l of db.auditLogs ?? []) set.add(l.action);
    return Array.from(set).sort();
  }, [db.auditLogs]);

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return (db.auditLogs ?? []).filter((entry) => {
      if (auditActionFilter !== 'ALL' && entry.action !== auditActionFilter) return false;
      if (!q) return true;
      return (
        entry.entityCode.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.actor.toLowerCase().includes(q) ||
        entry.entityType.toLowerCase().includes(q)
      );
    });
  }, [db.auditLogs, auditSearch, auditActionFilter]);

  const SECTION_TABS: Array<{ id: TreasurySection; label: string }> = [
    { id: 'vault', label: 'Currency Vault & Split Allocation' },
    { id: 'transfers_expenses', label: 'Transfers & Office Expenses' },
    { id: 'day_close', label: 'Daily Cash Closing' },
    { id: 'audit', label: 'Activity Audit Log' },
  ];

  const totalStockValueBdt = stockRows.reduce((s, r) => s + Math.max(0, r.estimatedStockValueBdt), 0);
  const totalExpensesBdt = (db.expenses ?? []).reduce((s, e) => s + e.amount, 0);
  const totalTransfersBdt = (db.transfers ?? []).reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header + Sub-nav */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Treasury, Currency Vault &amp; Operations (ট্রেজারি, ভল্ট ও দৈনিক ক্লোজিং)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live foreign currency inventory, split currency allocations, cash/bank transfers, office expenses &amp; day-close audit
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600">
            Total Cash/Bank/Wallet:{' '}
            <span className="font-semibold text-slate-900">
              {formatBdt(accounts.reduce((s, a) => s + a.currentBalance, 0))}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeSection(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeSection === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: CURRENCY VAULT & SPLIT SAR ALLOCATION */}
      {activeSection === 'vault' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Currencies in Vault</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {stockRows.length} Currencies
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Live inventory across purchases
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Est. Unallocated Stock Value</div>
              <div className="text-lg font-bold font-mono tabular-nums text-teal-700 mt-1">
                {formatBdt(totalStockValueBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Valued at weighted avg buy rate
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Unallocated Purchases</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
                {allocatablePurchases.length} Purchases
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Ready to assign to USD orders
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Split Allocations Recorded</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {(db.purchaseAllocations ?? []).length} Links
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Multi-order sourcing splits
              </div>
            </div>
          </div>

          {/* Foreign Currency Inventory Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
              <Vault className="w-4 h-4 text-teal-700" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Foreign Currency Stock &amp; Average Cost (বিদেশি মুদ্রার মজুদ ও গড় রেট)
                </h3>
                <p className="text-xs text-slate-500">
                  Tracks purchased volume, weighted average buy rate (BDT), allocated/delivered volume, and remaining stock
                </p>
              </div>
            </div>
            {stockRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No currency inventory data available yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Currency</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Purchased Qty</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Total Cost (BDT)</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Avg Buy Rate</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Allocated / Delivered</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Available Stock</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Est. Value (BDT)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {stockRows.map((row) => (
                      <tr key={row.currency} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-slate-900">
                            {row.currency}
                          </span>{' '}
                          <span className="text-slate-500">· {row.name}</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatNumber(row.purchasedQty)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatBdt(row.purchasedCostBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatBdt(row.avgBuyRateBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                          {formatNumber(row.allocatedOrDeliveredQty)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            row.availableQty > 0.01
                              ? 'text-emerald-700'
                              : row.availableQty < -0.01
                                ? 'text-red-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {formatNumber(row.availableQty)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatBdt(row.estimatedStockValueBdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Split SAR Allocation Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleAllocSubmit}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-teal-700" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Split Currency Allocation (এক ক্রয় থেকে একাধিক অর্ডার)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Allocate remaining SAR or foreign currency from one purchase to multiple USD orders
                  </p>
                </div>
              </div>

              {allocError && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {allocError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Source Currency Purchase *
                </label>
                <select
                  value={allocPurchaseId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setAllocPurchaseId(pid);
                    const found = allocatablePurchases.find((p) => p.id === pid);
                    setAllocAmountStr(found ? String(found.unallocatedForeignAmount) : '');
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {allocatablePurchases.length === 0 ? (
                    <option value="">All purchases fully allocated</option>
                  ) : (
                    allocatablePurchases.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.txCode} · {p.customerName} · Avail {formatNumber(p.unallocatedForeignAmount)}{' '}
                        {p.currency} / {formatNumber(p.currencyAmount)}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target USD Order *
                </label>
                <select
                  value={allocOrderId}
                  onChange={(e) => setAllocOrderId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {activeUsdOrders.length === 0 ? (
                    <option value="">No active USD orders</option>
                  ) : (
                    activeUsdOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderCode} · {o.customerName} · ${formatNumber(o.orderUsd)} (Req{' '}
                        {formatNumber(o.requiredSar)} {o.effectiveSourceCurrency})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Allocate Qty ({selectedAllocPurchase?.currency ?? 'Currency'}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={allocAmountStr}
                    onChange={(e) => setAllocAmountStr(e.target.value)}
                    disabled={!selectedAllocPurchase}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Proportional BDT Cost
                  </label>
                  <div className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums text-slate-800">
                    {selectedAllocPurchase && Number(allocAmountStr) > 0
                      ? formatBdt(
                          (selectedAllocPurchase.totalBdt * Number(allocAmountStr)) /
                            selectedAllocPurchase.currencyAmount,
                        )
                      : '৳0'}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={allocNotes}
                  onChange={(e) => setAllocNotes(e.target.value)}
                  placeholder="Optional split note"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={allocSubmitting || allocatablePurchases.length === 0 || activeUsdOrders.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {allocSubmitting ? 'Allocating...' : 'Allocate Currency to USD Order'}
              </button>
            </form>

            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Recorded Split Allocations ({(db.purchaseAllocations ?? []).length})
                </h3>
              </div>
              {(db.purchaseAllocations ?? []).length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No split allocations recorded yet. Use the form on the left to split any purchase across multiple USD orders.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Code</th>
                        <th className="py-2.5 px-4 font-semibold">Purchase Tx</th>
                        <th className="py-2.5 px-4 font-semibold">USD Order</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Qty</th>
                        <th className="py-2.5 px-4 font-semibold text-right">BDT Cost</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(db.purchaseAllocations ?? []).map((alc) => {
                        const pur = purchases.find((p) => p.id === alc.purchaseId);
                        const ord = usdOrders.find((o) => o.id === alc.usdOrderId);
                        return (
                          <tr key={alc.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                              {alc.allocationCode}
                            </td>
                            <td className="py-3 px-4">
                              {pur ? (
                                <button
                                  type="button"
                                  onClick={() => onViewPurchase(pur)}
                                  className="font-mono font-semibold text-teal-700 hover:underline"
                                >
                                  {pur.txCode}
                                </button>
                              ) : (
                                '—'
                              )}
                              {pur && (
                                <span className="text-slate-500"> · {pur.customerName}</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              {ord ? (
                                <button
                                  type="button"
                                  onClick={() => onViewUsdOrder(ord)}
                                  className="font-mono font-semibold text-teal-700 hover:underline"
                                >
                                  {ord.orderCode}
                                </button>
                              ) : (
                                '—'
                              )}
                              {ord && (
                                <span className="text-slate-500"> · {ord.customerName}</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                              {formatNumber(alc.allocatedForeignAmount)} {pur?.currency ?? 'SAR'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {formatBdt(alc.allocatedBdtCost)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                disabled={deletingAllocId === alc.id}
                                onClick={() => void handleRemoveAllocation(alc.id)}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                                title="Remove allocation"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* TAB 2: ACCOUNT TRANSFERS & OFFICE EXPENSES */}
      {activeSection === 'transfers_expenses' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Account Transfers</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBdt(totalTransfersBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {(db.transfers ?? []).length} internal transfers
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Office Expenses</div>
              <div className="text-lg font-bold font-mono tabular-nums text-red-700 mt-1">
                {formatBdt(totalExpensesBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {(db.expenses ?? []).length} vouchers · Deducted from Net Profit
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Active Accounts</div>
              <div className="text-lg font-bold font-mono tabular-nums text-teal-700 mt-1">
                {accounts.length} Accounts
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Balances update automatically
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Fund Transfer Form */}
            <form
              onSubmit={handleTransferSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-teal-700" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Account Fund Transfer (ক্যাশ ↔ ব্যাংক ↔ ওয়ালেট ট্রান্সফার)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Move funds between cash counter, bank accounts, and mobile wallets
                  </p>
                </div>
              </div>

              {trfError && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {trfError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    From Account *
                  </label>
                  <select
                    value={fromAccId}
                    onChange={(e) => setFromAccId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.method}) · {formatBdt(acc.currentBalance)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    To Account *
                  </label>
                  <select
                    value={toAccId}
                    onChange={(e) => setToAccId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.method}) · {formatBdt(acc.currentBalance)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Transfer Amount (BDT) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={trfAmountStr}
                    onChange={(e) => setTrfAmountStr(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Transfer Fee / Charge (BDT)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={trfFeeStr}
                    onChange={(e) => setTrfFeeStr(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={trfNotes}
                  onChange={(e) => setTrfNotes(e.target.value)}
                  placeholder="Cash deposit to bank / wallet cashout"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={trfSubmitting || accounts.length < 2}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
              >
                {trfSubmitting ? 'Recording Transfer...' : 'Record Fund Transfer'}
              </button>
            </form>

            {/* Office Expense Form */}
            <form
              onSubmit={handleExpenseSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-teal-700" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Office Expense Voucher (অফিস খরচ এন্ট্রি)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Deducts directly from chosen account balance and Net Profit report
                  </p>
                </div>
              </div>

              {expError && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {expError}
                </div>
              )}

              {expensePresets.length > 0 && (
                <div>
                  <div className="text-[11px] text-slate-500 mb-1.5">
                    Quick Expense Presets (মাস্টার ডাটা):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {expensePresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setExpCategory(preset.name);
                          if (preset.defaultAmountBdt > 0) {
                            setExpAmountStr(String(preset.defaultAmountBdt));
                          }
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md"
                      >
                        {preset.name}
                        {preset.defaultAmountBdt > 0 ? ` (${formatBdt(preset.defaultAmountBdt)})` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Expense Category *
                  </label>
                  <input
                    type="text"
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    placeholder="e.g. Office Rent, Staff Conveyance"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Paid From Account *
                  </label>
                  <select
                    value={expAccountId}
                    onChange={(e) => setExpAccountId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.method}) · {formatBdt(acc.currentBalance)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Expense Amount (BDT) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={expAmountStr}
                    onChange={(e) => setExpAmountStr(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Paid By
                  </label>
                  {activeStaff.length > 0 ? (
                    <select
                      value={expPaidBy}
                      onChange={(e) => setExpPaidBy(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {activeStaff.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                      <option value="Admin Desk">Admin Desk</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={expPaidBy}
                      onChange={(e) => setExpPaidBy(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Voucher details or receipt reference"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={expSubmitting}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-50"
              >
                {expSubmitting ? 'Saving Expense...' : 'Save Office Expense Voucher'}
              </button>
            </form>
          </div>

          {/* Transfer & Expense History Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Transfer History ({(db.transfers ?? []).length})
                </h3>
              </div>
              {(db.transfers ?? []).length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No account fund transfers recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Code</th>
                        <th className="py-2.5 px-4 font-semibold">From → To</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Fee</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(db.transfers ?? [])
                        .slice()
                        .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
                        .map((t) => (
                          <tr key={t.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4">
                              <div className="font-mono font-semibold text-slate-900">
                                {t.transferCode}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {formatDateTime(t.dateTime)}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-800">
                              <div>
                                {accountNameMap.get(t.fromAccountId) ?? '—'} →{' '}
                                {accountNameMap.get(t.toAccountId) ?? '—'}
                              </div>
                              {t.notes && (
                                <div className="text-[11px] text-slate-500">{t.notes}</div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatBdt(t.amount)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                              {formatBdt(t.fee)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Office Expense History ({(db.expenses ?? []).length})
                </h3>
              </div>
              {(db.expenses ?? []).length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No office expense vouchers recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Code</th>
                        <th className="py-2.5 px-4 font-semibold">Category &amp; Account</th>
                        <th className="py-2.5 px-4 font-semibold">Paid By</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(db.expenses ?? [])
                        .slice()
                        .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
                        .map((exp) => (
                          <tr key={exp.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4">
                              <div className="font-mono font-semibold text-slate-900">
                                {exp.expenseCode}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {formatDateTime(exp.dateTime)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{exp.category}</div>
                              <div className="text-[11px] text-slate-500">
                                {accountNameMap.get(exp.accountId) ?? '—'}
                                {exp.notes ? ` · ${exp.notes}` : ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-700">{exp.paidBy}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
                              {formatBdt(exp.amount)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* TAB 3: DAILY CASH CLOSING & RECONCILIATION */}
      {activeSection === 'day_close' && (
        <>
          <form
            onSubmit={handleDayCloseSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-teal-700" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Daily Cash &amp; Account Closing Reconciliation (দৈনিক ক্যাশ ক্লোজিং)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Verify actual physical cash &amp; bank/wallet balances against MudraKhata system balances
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={syncDayCloseToSystem}
                className="px-3 py-1.5 text-xs font-medium text-teal-700 border border-teal-200 hover:bg-teal-50 rounded-lg whitespace-nowrap"
              >
                Copy System Balances
              </button>
            </div>

            {closeError && (
              <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                {closeError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Closing Date *
                </label>
                <input
                  type="date"
                  value={closeDate}
                  onChange={(e) => setCloseDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Closed By *
                </label>
                {activeStaff.length > 0 ? (
                  <select
                    value={closedBy}
                    onChange={(e) => setClosedBy(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    {activeStaff.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.role})
                      </option>
                    ))}
                    <option value="Admin Desk">Admin Desk</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={closedBy}
                    onChange={(e) => setClosedBy(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Closing Remarks / Note
                </label>
                <input
                  type="text"
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  placeholder="Optional counter note"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Account</th>
                    <th className="py-2.5 px-4 font-semibold">Method</th>
                    <th className="py-2.5 px-4 font-semibold text-right">System Balance</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Actual Counted (BDT)</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {accounts.map((acc) => {
                    const actualVal = Number(actualBalances[acc.id]);
                    const resolvedActual = Number.isFinite(actualVal)
                      ? actualVal
                      : acc.currentBalance;
                    const diff =
                      Math.round((resolvedActual - acc.currentBalance + Number.EPSILON) * 100) /
                      100;
                    return (
                      <tr key={acc.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {acc.name}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{acc.method}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatBdt(acc.currentBalance)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={actualBalances[acc.id] ?? ''}
                            onChange={(e) =>
                              setActualBalances((prev) => ({
                                ...prev,
                                [acc.id]: e.target.value,
                              }))
                            }
                            className="w-36 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono tabular-nums text-right"
                          />
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                            Math.abs(diff) <= 0.01
                              ? 'text-emerald-700'
                              : diff > 0
                                ? 'text-teal-700'
                                : 'text-red-700'
                          }`}
                        >
                          {diff > 0 ? `+${formatBdt(diff)}` : formatBdt(diff)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-900">
                    <td colSpan={2} className="py-3 px-4">
                      Total Across {accounts.length} Accounts
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatBdt(dayCloseTotals.sys)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatBdt(dayCloseTotals.act)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        Math.abs(dayCloseTotals.variance) <= 0.01
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {dayCloseTotals.variance > 0
                        ? `+${formatBdt(dayCloseTotals.variance)}`
                        : formatBdt(dayCloseTotals.variance)}{' '}
                      ({Math.abs(dayCloseTotals.variance) <= 0.01 ? 'Matched' : 'Variance'})
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={closeSubmitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {closeSubmitting ? 'Saving Day Close...' : 'Confirm & Save Day Close'}
              </button>
            </div>
          </form>

          {/* Day Close History */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Historical Day-Close Records ({(db.dayCloses ?? []).length})
              </h3>
              <span className="text-xs text-slate-500">Click any row to inspect account breakdown</span>
            </div>
            {(db.dayCloses ?? []).length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No day-close reconciliations saved yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Close Code</th>
                      <th className="py-2.5 px-4 font-semibold">Close Date</th>
                      <th className="py-2.5 px-4 font-semibold">Closed By</th>
                      <th className="py-2.5 px-4 font-semibold text-right">System Total</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actual Total</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Variance</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(db.dayCloses ?? []).map((rec) => {
                      const isExpanded = expandedCloseId === rec.id;
                      return (
                        <React.Fragment key={rec.id}>
                          <tr
                            onClick={() =>
                              setExpandedCloseId((prev) => (prev === rec.id ? null : rec.id))
                            }
                            className="hover:bg-slate-50 cursor-pointer"
                          >
                            <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                              {rec.closeCode}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-700">{rec.closeDate}</td>
                            <td className="py-3 px-4 text-slate-800">{rec.closedBy}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {formatBdt(rec.systemTotalBalanceBdt)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                              {formatBdt(rec.actualTotalBalanceBdt)}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                                Math.abs(rec.totalVarianceBdt) <= 0.01
                                  ? 'text-emerald-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {formatBdt(rec.totalVarianceBdt)}
                            </td>
                            <td
                              className={`py-3 px-4 font-semibold ${
                                rec.status === 'Matched' ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {rec.status}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50/70">
                              <td colSpan={7} className="px-6 py-4">
                                <div className="space-y-2">
                                  <div className="text-[11px] font-semibold text-slate-700">
                                    Account Snapshots ({rec.closeCode})
                                    {rec.notes ? ` · Note: ${rec.notes}` : ''}
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                    {rec.accountSnapshots.map((snap) => (
                                      <div
                                        key={snap.accountId}
                                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg flex items-center justify-between text-[11px]"
                                      >
                                        <div>
                                          <div className="font-semibold text-slate-900">
                                            {snap.accountName}
                                          </div>
                                          <div className="text-slate-500">{snap.method}</div>
                                        </div>
                                        <div className="text-right font-mono tabular-nums">
                                          <div className="text-slate-900 font-medium">
                                            {formatBdt(snap.actualBalance)}
                                          </div>
                                          <div
                                            className={
                                              Math.abs(snap.variance) <= 0.01
                                                ? 'text-emerald-700'
                                                : 'text-red-700'
                                            }
                                          >
                                            Var: {formatBdt(snap.variance)}
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB 4: ACTIVITY AUDIT LOG */}
      {activeSection === 'audit' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-teal-700" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Workspace Activity Audit Log (অ্যাক্টিভিটি ও অডিট লগ)
                </h3>
                <p className="text-xs text-slate-500">
                  Chronological history of purchases, payments, transfers, expenses, day closes &amp; backups
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="ALL">All Actions ({(db.auditLogs ?? []).length})</option>
                {auditActionTypes.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search code, actor, summary..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {filteredAudits.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No audit log entries match your filter yet. New actions automatically appear here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                    <th className="py-2.5 px-4 font-semibold">Action</th>
                    <th className="py-2.5 px-4 font-semibold">Entity</th>
                    <th className="py-2.5 px-4 font-semibold">Actor</th>
                    <th className="py-2.5 px-4 font-semibold">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAudits.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {formatDateTime(entry.timestamp)}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-teal-700 whitespace-nowrap">
                        {entry.action}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-slate-500">{entry.entityType}</span>{' '}
                        <span className="font-mono font-semibold text-slate-900">
                          {entry.entityCode}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{entry.actor}</td>
                      <td className="py-3 px-4 text-slate-800">{entry.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
