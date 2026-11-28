import React, { useMemo, useState } from 'react';
import { Banknote, Eye, Pencil, Plus, RefreshCw, Search, Send } from 'lucide-react';
import type { EnrichedUsdOrder, UsdOrderStatus } from '../types';
import { formatBdt, formatNumber } from '../lib/ledger';

export type UsdOrderListMode =
  | 'dashboard'
  | 'all'
  | 'Pending'
  | 'Processing'
  | 'Completed'
  | 'Cancelled';

interface UsdOrdersViewProps {
  orders: EnrichedUsdOrder[];
  mode: UsdOrderListMode;
  onChangeMode: (mode: UsdOrderListMode) => void;
  onNewOrder: () => void;
  onViewOrder: (order: EnrichedUsdOrder) => void;
  onEditOrder: (order: EnrichedUsdOrder) => void;
  onChangeStatus: (order: EnrichedUsdOrder) => void;
  onDeliverUsd: (order: EnrichedUsdOrder) => void;
  onCollectPayment?: (order: EnrichedUsdOrder) => void;
  onOpenCustomerLedger: (customerId: string) => void;
}

const STATUS_TEXT_CLASS: Record<UsdOrderStatus, string> = {
  Pending: 'text-amber-700 font-semibold',
  Processing: 'text-sky-700 font-semibold',
  Completed: 'text-emerald-700 font-semibold',
  Cancelled: 'text-red-700 font-semibold',
};

const MODE_TITLES: Record<UsdOrderListMode, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'USD Order Dashboard (ডলার বিক্রি ওভারভিউ)',
    subtitle: 'Track order volumes, multi-currency sourcing costs, buyer collections, and fulfillment status',
  },
  all: {
    title: 'All USD Orders (সকল ডলার অর্ডার)',
    subtitle: 'Complete list of Pending, Processing, Completed, and Cancelled USD orders',
  },
  Pending: {
    title: 'Pending USD Orders',
    subtitle: 'অর্ডার গ্রহণ করা হয়েছে, কিন্তু কাজ শুরু হয়নি',
  },
  Processing: {
    title: 'Processing USD Orders',
    subtitle: 'অর্ডারের ডলার সংগ্রহ বা তৈরির কাজ চলছে',
  },
  Completed: {
    title: 'Completed USD Orders',
    subtitle: 'অর্ডারের ডলার সংগ্রহ ও সরবরাহ সম্পন্ন হয়েছে',
  },
  Cancelled: {
    title: 'Cancelled USD Orders',
    subtitle: 'অর্ডার বাতিল করা হয়েছে (Buyer / Seller কারণসহ)',
  },
};

export const UsdOrdersView: React.FC<UsdOrdersViewProps> = ({
  orders,
  mode,
  onChangeMode,
  onNewOrder,
  onViewOrder,
  onEditOrder,
  onChangeStatus,
  onDeliverUsd,
  onCollectPayment,
  onOpenCustomerLedger,
}) => {
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    return {
      all: orders.length,
      Pending: orders.filter((o) => o.status === 'Pending').length,
      Processing: orders.filter((o) => o.status === 'Processing').length,
      Completed: orders.filter((o) => o.status === 'Completed').length,
      Cancelled: orders.filter((o) => o.status === 'Cancelled').length,
    };
  }, [orders]);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
    const totalOrderUsd = activeOrders.reduce((s, o) => s + o.orderUsd, 0);
    const totalDeliveredUsd = activeOrders.reduce((s, o) => s + o.deliveredUsd, 0);
    const totalRemainingUsd = activeOrders.reduce((s, o) => s + o.remainingUsd, 0);
    const totalCostBdt = activeOrders.reduce((s, o) => s + o.totalCostBdt, 0);
    const totalSaleValueBdt = activeOrders.reduce((s, o) => s + o.orderValueBdt, 0);
    const totalReceivableBdt = activeOrders.reduce((s, o) => s + o.netOrderReceivableBdt, 0);
    const estimatedMarginBdt = totalSaleValueBdt - totalCostBdt;
    const byCurrency = new Map<string, number>();
    for (const o of activeOrders) {
      const code = o.effectiveSourceCurrency;
      byCurrency.set(code, (byCurrency.get(code) ?? 0) + o.requiredSar);
    }
    const sourcingBreakdown = Array.from(byCurrency.entries()).map(
      ([code, qty]) => `${formatNumber(qty)} ${code}`,
    );
    return {
      totalOrderUsd,
      totalDeliveredUsd,
      totalRemainingUsd,
      totalCostBdt,
      totalSaleValueBdt,
      totalReceivableBdt,
      estimatedMarginBdt,
      sourcingBreakdown,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (mode !== 'dashboard' && mode !== 'all' && o.status !== mode) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerCode.toLowerCase().includes(q) ||
        o.orderDate.toLowerCase().includes(q) ||
        o.notes.toLowerCase().includes(q)
      );
    });
  }, [orders, mode, search]);

  const heading = MODE_TITLES[mode];

  return (
    <div className="space-y-6">
      {/* Dashboard KPI Strip */}
      {mode === 'dashboard' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Active Order Volume</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                ${formatNumber(metrics.totalOrderUsd)} USD
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Sale Value: {formatBdt(metrics.totalSaleValueBdt)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Delivered vs Remaining Due (পাওনা)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                ${formatNumber(metrics.totalDeliveredUsd)} Delivered
              </div>
              <div className="text-xs font-medium text-amber-700 mt-1 font-mono tabular-nums">
                Due Payable: ${formatNumber(metrics.totalRemainingUsd)} USD
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Required Sourcing &amp; Buyer Receivable</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {metrics.sourcingBreakdown.length > 0
                  ? metrics.sourcingBreakdown.join(' · ')
                  : '0 SAR'}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Cost: {formatBdt(metrics.totalCostBdt)} · Due BDT:{' '}
                <span className="font-semibold text-amber-700">
                  {formatBdt(metrics.totalReceivableBdt)}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Estimated Gross Margin</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  metrics.estimatedMarginBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatBdt(metrics.estimatedMarginBdt)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Sale Value − Total Cost
              </div>
            </div>
          </div>

          {/* 4-Status Pipeline Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {(
              [
                {
                  status: 'Pending' as const,
                  label: 'Pending Orders',
                  desc: 'কাজ শুরু হয়নি',
                  count: counts.Pending,
                  color: 'text-amber-700',
                },
                {
                  status: 'Processing' as const,
                  label: 'Processing Orders',
                  desc: 'ডলার সংগ্রহ চলছে',
                  count: counts.Processing,
                  color: 'text-sky-700',
                },
                {
                  status: 'Completed' as const,
                  label: 'Completed Orders',
                  desc: 'সরবরাহ সম্পন্ন',
                  count: counts.Completed,
                  color: 'text-emerald-700',
                },
                {
                  status: 'Cancelled' as const,
                  label: 'Cancelled Orders',
                  desc: 'বাতিলকৃত অর্ডার',
                  count: counts.Cancelled,
                  color: 'text-red-700',
                },
              ]
            ).map((card) => (
              <button
                key={card.status}
                type="button"
                onClick={() => onChangeMode(card.status)}
                className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold ${card.color}`}>
                    {card.label}
                  </span>
                  <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                    {card.count}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1">{card.desc}</div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Order List / Management Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {heading.title} ({filteredOrders.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{heading.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Order ID, buyer..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'all', label: `All (${counts.all})` },
                  { id: 'Pending', label: `Pending (${counts.Pending})` },
                  { id: 'Processing', label: `Processing (${counts.Processing})` },
                  { id: 'Completed', label: `Completed (${counts.Completed})` },
                  { id: 'Cancelled', label: `Cancelled (${counts.Cancelled})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeMode(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    (mode === 'dashboard' && tab.id === 'all') || mode === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onNewOrder}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New USD Order
            </button>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No USD orders found in this view.
            </p>
            <button
              type="button"
              onClick={onNewOrder}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Create USD Order
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Order ID</th>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Customer</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    Order USD
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    Delivered / Due
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    USD Rate
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    Source Qty
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    Source Rate
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    Total Cost
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    Receivable / Plan
                  </th>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOrders.map((ord) => (
                  <tr
                    key={ord.id}
                    onClick={() => onViewOrder(ord)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {ord.orderCode}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {ord.orderDate}
                    </td>
                    <td
                      className="py-3 px-4 font-medium text-slate-900"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCustomerLedger(ord.customerId);
                      }}
                    >
                      <button
                        type="button"
                        className="text-left hover:text-teal-700 hover:underline font-medium"
                      >
                        {ord.customerName}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      ${formatNumber(ord.orderUsd)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {ord.status === 'Cancelled' ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <div>
                          <span className="text-emerald-700 font-medium">
                            ${formatNumber(ord.deliveredUsd)}
                          </span>
                          <span className="text-slate-400"> / </span>
                          <span
                            className={
                              ord.remainingUsd > 0.01
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-500'
                            }
                          >
                            Due ${formatNumber(ord.remainingUsd)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatBdt(ord.usdRate)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {formatNumber(ord.requiredSar)}{' '}
                      <span className="text-[11px] font-semibold text-slate-500">
                        {ord.effectiveSourceCurrency}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatBdt(ord.sarRate)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatBdt(ord.totalCostBdt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {ord.status === 'Cancelled' ? (
                        <span className="text-slate-400">—</span>
                      ) : ord.netOrderReceivableBdt <= 0.01 ? (
                        <div>
                          <span className="text-emerald-700 font-semibold">Settled</span>
                          <span className="block text-[11px] text-slate-500">
                            {ord.expectedPaymentPlan || 'Bank'}
                          </span>
                        </div>
                      ) : (
                        <div>
                          <span className="text-amber-700 font-semibold">
                            Due {formatBdt(ord.netOrderReceivableBdt)}
                          </span>
                          <span className="block text-[11px] text-slate-500">
                            Plan: {ord.expectedPaymentPlan || 'Bank'}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={STATUS_TEXT_CLASS[ord.status]}>
                        {ord.status}
                      </span>
                      {ord.status !== 'Cancelled' &&
                        ord.deliveredUsd > 0 &&
                        ord.remainingUsd > 0.01 && (
                          <span className="text-[11px] text-amber-700 block">
                            Partial delivery
                          </span>
                        )}
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        {ord.status !== 'Cancelled' &&
                          ord.netOrderReceivableBdt > 0.01 &&
                          onCollectPayment && (
                            <>
                              <button
                                type="button"
                                onClick={() => onCollectPayment(ord)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                              >
                                <Banknote className="w-3 h-3" />
                                Collect
                              </button>
                              <span className="text-slate-300">|</span>
                            </>
                          )}
                        {ord.status !== 'Cancelled' && ord.remainingUsd > 0.01 && (
                          <>
                            <button
                              type="button"
                              onClick={() => onDeliverUsd(ord)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                            >
                              <Send className="w-3 h-3" />
                              Deliver
                            </button>
                            <span className="text-slate-300">|</span>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onViewOrder(ord)}
                          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                        >
                          <Eye className="w-3 h-3" />
                          View
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => onEditOrder(ord)}
                          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => onChangeStatus(ord)}
                          className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-slate-900"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Status
                        </button>
                      </div>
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
