import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Printer, Search } from 'lucide-react';
import type {
  AccountTransfer,
  Customer,
  EnrichedAccount,
  EnrichedCustomerAdvance,
  EnrichedPayment,
  EnrichedPurchase,
  EnrichedUsdOrder,
  EnrichedUsdOrderPayment,
  OfficeExpense,
  PaymentMethod,
  StaffMember,
} from '../types';
import {
  formatBdt,
  formatDateKey,
  formatDateTime,
  formatNumber,
  getCustomerSummary,
} from '../lib/ledger';

export type ReportSection = 'period' | 'party' | 'profit' | 'balances' | 'operations';

type TimeScope = 'daily' | 'monthly' | 'yearly' | 'range' | 'all';

interface ReportsViewProps {
  purchases: EnrichedPurchase[];
  payments: EnrichedPayment[];
  usdOrders: EnrichedUsdOrder[];
  usdOrderPayments?: EnrichedUsdOrderPayment[];
  accounts: EnrichedAccount[];
  advances: EnrichedCustomerAdvance[];
  customers: Customer[];
  staffMembers: StaffMember[];
  expenses?: OfficeExpense[];
  transfers?: AccountTransfer[];
  activeSection: ReportSection;
  onChangeSection: (section: ReportSection) => void;
  onViewPurchase: (purchase: EnrichedPurchase) => void;
  onViewUsdOrder: (order: EnrichedUsdOrder) => void;
  onOpenCustomerLedger: (customerId: string) => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toDateKey(raw: string): string {
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
    return formatDateKey(raw) || raw.slice(0, 10);
  }
  return formatDateKey(raw);
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  purchases,
  payments,
  usdOrders,
  usdOrderPayments = [],
  accounts,
  advances,
  customers,
  staffMembers,
  expenses = [],
  transfers = [],
  activeSection,
  onChangeSection,
  onViewPurchase,
  onViewUsdOrder,
  onOpenCustomerLedger,
}) => {
  const todayKey = formatDateKey(new Date().toISOString());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = formatDateKey(yesterdayDate.toISOString());
  const currentMonthKey = todayKey.slice(0, 7);
  const currentYear = todayKey.slice(0, 4);

  const [scope, setScope] = useState<TimeScope>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [selectedYear, setSelectedYear] = useState<string>(currentYear);
  const [rangeStart, setRangeStart] = useState<string>(`${currentMonthKey}-01`);
  const [rangeEnd, setRangeEnd] = useState<string>(todayKey);

  const [balanceFilter, setBalanceFilter] = useState<
    'all' | 'purchase_due' | 'usd_due' | 'has_advance'
  >('all');
  const [balanceSearch, setBalanceSearch] = useState('');
  const [usdFulfillmentOnlyPending, setUsdFulfillmentOnlyPending] = useState(false);
  const [selectedPartyId, setSelectedPartyId] = useState<string>(
    () => customers[0]?.id || '',
  );
  const [partySearch, setPartySearch] = useState('');

  const availableYears = useMemo(() => {
    const years = new Set<string>([currentYear]);
    for (const p of purchases) years.add(toDateKey(p.dateTime).slice(0, 4));
    for (const pay of payments) years.add(toDateKey(pay.dateTime).slice(0, 4));
    for (const ord of usdOrders) years.add(toDateKey(ord.orderDate).slice(0, 4));
    for (const adv of advances) years.add(toDateKey(adv.dateTime).slice(0, 4));
    return Array.from(years)
      .filter((y) => /^\d{4}$/.test(y))
      .sort((a, b) => b.localeCompare(a));
  }, [purchases, payments, usdOrders, advances, currentYear]);

  const matchesScope = (rawDate: string): boolean => {
    if (scope === 'all') return true;
    const key = toDateKey(rawDate);
    if (!key) return false;
    if (scope === 'daily') return key === selectedDate;
    if (scope === 'monthly') return key.startsWith(selectedMonth);
    if (scope === 'yearly') return key.startsWith(selectedYear);
    if (scope === 'range') {
      if (rangeStart && key < rangeStart) return false;
      if (rangeEnd && key > rangeEnd) return false;
      return true;
    }
    return true;
  };

  const scopeLabel = useMemo(() => {
    if (scope === 'daily') {
      if (selectedDate === todayKey) return `Daily Report · Today (${selectedDate})`;
      if (selectedDate === yesterdayKey) return `Daily Report · Yesterday (${selectedDate})`;
      return `Daily Report · ${selectedDate}`;
    }
    if (scope === 'monthly') {
      const [y, m] = selectedMonth.split('-');
      const monthName = MONTH_NAMES[Math.max(0, Number(m) - 1)] ?? selectedMonth;
      return `Monthly Report · ${monthName} ${y}`;
    }
    if (scope === 'yearly') return `Yearly Report · ${selectedYear}`;
    if (scope === 'range') return `Custom Range · ${rangeStart || '...'} to ${rangeEnd || '...'}`;
    return 'All Time Report';
  }, [scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd, todayKey, yesterdayKey]);

  const filteredPurchases = useMemo(
    () => purchases.filter((p) => matchesScope(p.dateTime)),
    [purchases, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd],
  );

  const filteredPayments = useMemo(
    () => payments.filter((p) => matchesScope(p.dateTime)),
    [payments, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd],
  );

  const filteredUsdOrders = useMemo(
    () => usdOrders.filter((o) => matchesScope(o.orderDate)),
    [usdOrders, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd],
  );

  const filteredUsdOrderPayments = useMemo(
    () => usdOrderPayments.filter((c) => matchesScope(c.dateTime)),
    [usdOrderPayments, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd],
  );

  const filteredAdvances = useMemo(
    () => advances.filter((a) => matchesScope(a.dateTime)),
    [advances, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd],
  );

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => matchesScope(e.dateTime)),
    [expenses, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd],
  );

  const filteredTransfers = useMemo(
    () => transfers.filter((t) => matchesScope(t.dateTime)),
    [transfers, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd],
  );

  const activeUsdOrders = useMemo(
    () => filteredUsdOrders.filter((o) => o.status !== 'Cancelled'),
    [filteredUsdOrders],
  );

  const cancelledUsdOrders = useMemo(
    () => filteredUsdOrders.filter((o) => o.status === 'Cancelled'),
    [filteredUsdOrders],
  );

  const metrics = useMemo(() => {
    const totalCurrencyValueBdt = filteredPurchases.reduce(
      (s, p) => s + p.currencyValueBdt,
      0,
    );
    const totalPurchaseCharges = filteredPurchases.reduce(
      (s, p) => s + p.purchaseCharge,
      0,
    );
    const totalPurchaseBdt = filteredPurchases.reduce((s, p) => s + p.totalBdt, 0);
    const totalPurchaseDueBdt = filteredPurchases.reduce((s, p) => s + p.dueBdt, 0);

    const totalPaymentPrincipal = filteredPayments.reduce((s, p) => s + p.amount, 0);
    const totalCustomerPaymentCharge = filteredPayments
      .filter((p) => p.chargeMode === 'customer')
      .reduce((s, p) => s + p.charge, 0);
    const totalCompanyExpenseCharge = filteredPayments
      .filter((p) => p.chargeMode === 'company_expense')
      .reduce((s, p) => s + p.charge, 0);
    const totalOfficeExpenses = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const totalTransferFees = filteredTransfers.reduce((s, t) => s + t.fee, 0);

    const totalDirectBuyerBdt = filteredPayments
      .filter((p) => p.method === 'DirectBuyer')
      .reduce((s, p) => s + p.amount, 0);

    const totalUsdCollectedBdt = filteredUsdOrderPayments.reduce(
      (s, c) => s + c.amountBdt,
      0,
    );

    const totalAdvanceDepositedBdt = filteredAdvances.reduce((s, a) => s + a.amount, 0);

    const totalOrderUsd = activeUsdOrders.reduce((s, o) => s + o.orderUsd, 0);
    const totalDeliveredUsd = activeUsdOrders.reduce((s, o) => s + o.deliveredUsd, 0);
    const totalPendingUsd = activeUsdOrders.reduce((s, o) => s + o.remainingUsd, 0);
    const totalOrderValueBdt = activeUsdOrders.reduce((s, o) => s + o.orderValueBdt, 0);
    const totalOrderCostBdt = activeUsdOrders.reduce((s, o) => s + o.totalCostBdt, 0);
    const grossUsdMarginBdt = activeUsdOrders.reduce(
      (s, o) => s + o.estimatedProfitBdt,
      0,
    );
    const totalOperatingExpense =
      totalCompanyExpenseCharge + totalOfficeExpenses + totalTransferFees;
    const netProfitBdt =
      Math.round((grossUsdMarginBdt - totalOperatingExpense) * 100) / 100;
    const profitMarginPct =
      totalOrderValueBdt > 0 ? (netProfitBdt / totalOrderValueBdt) * 100 : 0;

    return {
      totalCurrencyValueBdt,
      totalPurchaseCharges,
      totalPurchaseBdt,
      totalPurchaseDueBdt,
      totalPaymentPrincipal,
      totalUsdCollectedBdt,
      totalCustomerPaymentCharge,
      totalCompanyExpenseCharge,
      totalOfficeExpenses,
      totalTransferFees,
      totalOperatingExpense,
      totalDirectBuyerBdt,
      totalAdvanceDepositedBdt,
      totalOrderUsd,
      totalDeliveredUsd,
      totalPendingUsd,
      totalOrderValueBdt,
      totalOrderCostBdt,
      grossUsdMarginBdt,
      netProfitBdt,
      profitMarginPct,
    };
  }, [
    filteredPurchases,
    filteredPayments,
    filteredUsdOrderPayments,
    filteredAdvances,
    filteredExpenses,
    filteredTransfers,
    activeUsdOrders,
  ]);

  // Day-by-Day breakdown for Monthly scope
  const monthlyDailyRows = useMemo(() => {
    if (scope !== 'monthly') return [];
    const map = new Map<
      string,
      {
        date: string;
        purchaseCount: number;
        purchaseBdt: number;
        paymentBdt: number;
        usdCollectedBdt: number;
        companyExpenseBdt: number;
        orderCount: number;
        orderUsd: number;
        orderValueBdt: number;
        orderCostBdt: number;
        netProfitBdt: number;
      }
    >();

    const ensure = (date: string) => {
      let row = map.get(date);
      if (!row) {
        row = {
          date,
          purchaseCount: 0,
          purchaseBdt: 0,
          paymentBdt: 0,
          usdCollectedBdt: 0,
          companyExpenseBdt: 0,
          orderCount: 0,
          orderUsd: 0,
          orderValueBdt: 0,
          orderCostBdt: 0,
          netProfitBdt: 0,
        };
        map.set(date, row);
      }
      return row;
    };

    for (const p of filteredPurchases) {
      const r = ensure(toDateKey(p.dateTime));
      r.purchaseCount += 1;
      r.purchaseBdt += p.totalBdt;
    }
    for (const pay of filteredPayments) {
      const r = ensure(toDateKey(pay.dateTime));
      r.paymentBdt += pay.amount;
      if (pay.chargeMode === 'company_expense') r.companyExpenseBdt += pay.charge;
    }
    for (const col of filteredUsdOrderPayments) {
      const r = ensure(toDateKey(col.dateTime));
      r.usdCollectedBdt += col.amountBdt;
    }
    for (const exp of filteredExpenses) {
      const r = ensure(toDateKey(exp.dateTime));
      r.companyExpenseBdt += exp.amount;
    }
    for (const ord of activeUsdOrders) {
      const r = ensure(toDateKey(ord.orderDate));
      r.orderCount += 1;
      r.orderUsd += ord.orderUsd;
      r.orderValueBdt += ord.orderValueBdt;
      r.orderCostBdt += ord.totalCostBdt;
    }

    return Array.from(map.values())
      .map((r) => ({
        ...r,
        netProfitBdt: r.orderValueBdt - r.orderCostBdt - r.companyExpenseBdt,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    scope,
    filteredPurchases,
    filteredPayments,
    filteredUsdOrderPayments,
    filteredExpenses,
    activeUsdOrders,
  ]);

  // 12-Month breakdown for Yearly scope
  const yearlyMonthlyRows = useMemo(() => {
    if (scope !== 'yearly') return [];
    return MONTH_NAMES.map((name, idx) => {
      const prefix = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      const mPurchases = purchases.filter((p) => toDateKey(p.dateTime).startsWith(prefix));
      const mPayments = payments.filter((p) => toDateKey(p.dateTime).startsWith(prefix));
      const mCollections = usdOrderPayments.filter((c) =>
        toDateKey(c.dateTime).startsWith(prefix),
      );
      const mExpenses = expenses.filter((e) => toDateKey(e.dateTime).startsWith(prefix));
      const mOrders = usdOrders.filter(
        (o) => o.status !== 'Cancelled' && toDateKey(o.orderDate).startsWith(prefix),
      );
      const purchaseBdt = mPurchases.reduce((s, p) => s + p.totalBdt, 0);
      const paymentBdt = mPayments.reduce((s, p) => s + p.amount, 0);
      const usdCollectedBdt = mCollections.reduce((s, c) => s + c.amountBdt, 0);
      const companyExpenseBdt =
        mPayments
          .filter((p) => p.chargeMode === 'company_expense')
          .reduce((s, p) => s + p.charge, 0) +
        mExpenses.reduce((s, e) => s + e.amount, 0);
      const orderUsd = mOrders.reduce((s, o) => s + o.orderUsd, 0);
      const orderValueBdt = mOrders.reduce((s, o) => s + o.orderValueBdt, 0);
      const orderCostBdt = mOrders.reduce((s, o) => s + o.totalCostBdt, 0);
      const netProfitBdt = orderValueBdt - orderCostBdt - companyExpenseBdt;
      return {
        monthKey: prefix,
        monthName: name,
        purchaseCount: mPurchases.length,
        purchaseBdt,
        paymentBdt,
        usdCollectedBdt,
        companyExpenseBdt,
        orderCount: mOrders.length,
        orderUsd,
        orderValueBdt,
        orderCostBdt,
        netProfitBdt,
      };
    });
  }, [scope, selectedYear, purchases, payments, usdOrderPayments, expenses, usdOrders]);

  const currencyBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        currency: string;
        txCount: number;
        totalForeign: number;
        totalValueBdt: number;
        totalChargeBdt: number;
        totalBdt: number;
      }
    >();
    for (const p of filteredPurchases) {
      const existing = map.get(p.currency) ?? {
        currency: p.currency,
        txCount: 0,
        totalForeign: 0,
        totalValueBdt: 0,
        totalChargeBdt: 0,
        totalBdt: 0,
      };
      existing.txCount += 1;
      existing.totalForeign += p.currencyAmount;
      existing.totalValueBdt += p.currencyValueBdt;
      existing.totalChargeBdt += p.purchaseCharge;
      existing.totalBdt += p.totalBdt;
      map.set(p.currency, existing);
    }
    return Array.from(map.values());
  }, [filteredPurchases]);

  const methodBreakdown = useMemo(() => {
    const methods: PaymentMethod[] = ['Cash', 'Bank', 'Wallet', 'Advance', 'DirectBuyer'];
    return methods.map((m) => {
      const rows = filteredPayments.filter((p) => p.method === m);
      return {
        method: m,
        count: rows.length,
        principal: rows.reduce((s, r) => s + r.amount, 0),
        customerCharge: rows
          .filter((r) => r.chargeMode === 'customer')
          .reduce((s, r) => s + r.charge, 0),
        companyExpense: rows
          .filter((r) => r.chargeMode === 'company_expense')
          .reduce((s, r) => s + r.charge, 0),
      };
    });
  }, [filteredPayments]);

  const directBuyerPayments = useMemo(
    () => filteredPayments.filter((p) => p.method === 'DirectBuyer'),
    [filteredPayments],
  );

  const fulfillmentRows = useMemo(() => {
    if (!usdFulfillmentOnlyPending) return activeUsdOrders;
    return activeUsdOrders.filter(
      (o) => o.remainingUsd > 0.001 || o.netOrderReceivableBdt > 0.01,
    );
  }, [activeUsdOrders, usdFulfillmentOnlyPending]);

  // Customer Due vs Advance sheet (Always live overall balances)
  const customerSummaries = useMemo(() => {
    return customers.map((c) =>
      getCustomerSummary(c, purchases, payments, advances, usdOrders),
    );
  }, [customers, purchases, payments, advances, usdOrders]);

  const filteredCustomerSummaries = useMemo(() => {
    const q = balanceSearch.trim().toLowerCase();
    return customerSummaries.filter((s) => {
      if (balanceFilter === 'purchase_due' && s.totalDueBdt <= 0.01) return false;
      if (balanceFilter === 'usd_due' && s.totalUsdDue <= 0.001) return false;
      if (balanceFilter === 'has_advance' && s.availableAdvanceBdt <= 0.01) return false;
      if (!q) return true;
      return (
        s.customer.name.toLowerCase().includes(q) ||
        s.customer.code.toLowerCase().includes(q) ||
        s.customer.phone.toLowerCase().includes(q)
      );
    });
  }, [customerSummaries, balanceFilter, balanceSearch]);

  const balanceTotals = useMemo(() => {
    return {
      totalPurchaseDue: customerSummaries.reduce((s, c) => s + c.totalDueBdt, 0),
      totalUsdDue: customerSummaries.reduce((s, c) => s + c.totalUsdDue, 0),
      totalAvailableAdvance: customerSummaries.reduce(
        (s, c) => s + c.availableAdvanceBdt,
        0,
      ),
      dueCustomerCount: customerSummaries.filter((c) => c.totalDueBdt > 0.01).length,
      advanceCustomerCount: customerSummaries.filter(
        (c) => c.availableAdvanceBdt > 0.01,
      ).length,
    };
  }, [customerSummaries]);

  // Staff Performance (within period)
  const staffStats = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        role: string;
        deliveriesCount: number;
        deliveredUsd: number;
        completedOrdersCount: number;
      }
    >();

    for (const st of staffMembers) {
      map.set(st.name.toLowerCase(), {
        name: st.name,
        role: st.role,
        deliveriesCount: 0,
        deliveredUsd: 0,
        completedOrdersCount: 0,
      });
    }

    const ensure = (name: string) => {
      const key = name.trim().toLowerCase() || 'unassigned';
      let item = map.get(key);
      if (!item) {
        item = {
          name: name.trim() || 'Unassigned',
          role: 'Operator',
          deliveriesCount: 0,
          deliveredUsd: 0,
          completedOrdersCount: 0,
        };
        map.set(key, item);
      }
      return item;
    };

    for (const ord of usdOrders) {
      if (ord.status === 'Completed' && ord.completedBy) {
        const compDate = ord.completionDate || ord.orderDate;
        if (matchesScope(compDate)) {
          ensure(ord.completedBy).completedOrdersCount += 1;
        }
      }
      for (const del of ord.deliveries) {
        if (matchesScope(del.deliveryDate)) {
          const entry = ensure(del.deliveredBy);
          entry.deliveriesCount += 1;
          entry.deliveredUsd += del.deliveredUsd;
        }
      }
    }

    return Array.from(map.values()).sort(
      (a, b) =>
        b.deliveredUsd - a.deliveredUsd ||
        b.completedOrdersCount - a.completedOrdersCount,
    );
  }, [staffMembers, usdOrders, scope, selectedDate, selectedMonth, selectedYear, rangeStart, rangeEnd]);

  // Cancellation Reason breakdown
  const cancellationBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { reason: string; count: number; cancelledUsd: number; byBuyer: number; bySeller: number }
    >();
    for (const ord of cancelledUsdOrders) {
      const reason = ord.cancellationReason || 'Unspecified';
      const row = map.get(reason) ?? {
        reason,
        count: 0,
        cancelledUsd: 0,
        byBuyer: 0,
        bySeller: 0,
      };
      row.count += 1;
      row.cancelledUsd += ord.orderUsd;
      if (ord.cancelledBy === 'Buyer') row.byBuyer += 1;
      else row.bySeller += 1;
      map.set(reason, row);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [cancelledUsdOrders]);

  const accountTotals = useMemo(() => {
    return {
      opening: accounts.reduce((s, a) => s + a.openingBalance, 0),
      usdInflow: accounts.reduce((s, a) => s + a.totalUsdOrderCollections, 0),
      advances: accounts.reduce((s, a) => s + a.totalAdvanceDeposits, 0),
      purchaseOutflow: accounts.reduce((s, a) => s + a.totalPurchaseOutflow, 0),
      custCharges: accounts.reduce((s, a) => s + a.totalCustomerChargeCollected, 0),
      transfersNet: accounts.reduce(
        (s, a) => s + a.totalTransfersIn - a.totalTransfersOut,
        0,
      ),
      officeExp: accounts.reduce((s, a) => s + a.totalExpensesOut, 0),
      compExpense: accounts.reduce((s, a) => s + a.totalCompanyExpenseCharge, 0),
      closing: accounts.reduce((s, a) => s + a.currentBalance, 0),
    };
  }, [accounts]);

  // Individual Party / Customer Report calculations
  const filteredPartyOptions = useMemo(() => {
    const q = partySearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [customers, partySearch]);

  const activeParty = useMemo(
    () => customers.find((c) => c.id === selectedPartyId) ?? customers[0] ?? null,
    [customers, selectedPartyId],
  );

  const activePartyLiveSummary = useMemo(() => {
    if (!activeParty) return null;
    return getCustomerSummary(activeParty, purchases, payments, advances, usdOrders);
  }, [activeParty, purchases, payments, advances, usdOrders]);

  const partyReport = useMemo(() => {
    if (!activeParty) {
      return {
        purchases: [] as EnrichedPurchase[],
        ownPayments: [] as EnrichedPayment[],
        paymentsForOthers: [] as EnrichedPayment[],
        advances: [] as EnrichedCustomerAdvance[],
        usdOrders: [] as EnrichedUsdOrder[],
        deliveries: [] as Array<{
          id: string;
          deliveryCode: string;
          order: EnrichedUsdOrder;
          deliveryDate: string;
          deliveredUsd: number;
          deliveredBy: string;
          notes: string;
        }>,
        timeline: [] as Array<{
          id: string;
          sortTime: number;
          dateTimeLabel: string;
          type:
            | 'Purchase'
            | 'Payment (Own)'
            | 'Paid for Other / Direct'
            | 'Advance Deposit'
            | 'USD Order'
            | 'USD Collection'
            | 'USD Delivery'
            | 'Advance Adjusted';
          refCode: string;
          description: string;
          methodOrDetail: string;
          bdtAmount: number | null;
          usdAmount: number | null;
          purchaseRef?: EnrichedPurchase;
          orderRef?: EnrichedUsdOrder;
        }>,
        totals: {
          purchaseBdt: 0,
          purchaseDueBdt: 0,
          ownPaymentBdt: 0,
          paidForOthersBdt: 0,
          advanceDepositBdt: 0,
          usdOrdered: 0,
          usdOrderValueBdt: 0,
          usdDelivered: 0,
        },
      };
    }

    const pid = activeParty.id;
    const pPurchases = filteredPurchases.filter((p) => p.customerId === pid);
    const pOwnPayments = filteredPayments.filter((p) => p.buyerCustomerId === pid);
    const pPaymentsForOthers = filteredPayments.filter(
      (p) => p.payerCustomerId === pid && p.buyerCustomerId !== pid,
    );
    const pAdvances = filteredAdvances.filter((a) => a.customerId === pid);
    const pUsdOrders = filteredUsdOrders.filter((o) => o.customerId === pid);

    const pDeliveries: Array<{
      id: string;
      deliveryCode: string;
      order: EnrichedUsdOrder;
      deliveryDate: string;
      deliveredUsd: number;
      deliveredBy: string;
      notes: string;
    }> = [];

    const timeline: Array<{
      id: string;
      sortTime: number;
      dateTimeLabel: string;
      type:
        | 'Purchase'
        | 'Payment (Own)'
        | 'Paid for Other / Direct'
        | 'Advance Deposit'
        | 'USD Order'
        | 'USD Collection'
        | 'USD Delivery'
        | 'Advance Adjusted';
      refCode: string;
      description: string;
      methodOrDetail: string;
      bdtAmount: number | null;
      usdAmount: number | null;
      purchaseRef?: EnrichedPurchase;
      orderRef?: EnrichedUsdOrder;
    }> = [];

    for (const pur of pPurchases) {
      timeline.push({
        id: `pur-${pur.id}`,
        sortTime: new Date(pur.dateTime).getTime(),
        dateTimeLabel: formatDateTime(pur.dateTime),
        type: 'Purchase',
        refCode: pur.txCode,
        description: `${formatNumber(pur.currencyAmount)} ${pur.currency} @ ${formatNumber(pur.exchangeRate)}${pur.linkedUsdOrderCode ? ` → ${pur.linkedUsdOrderCode}` : ''}`,
        methodOrDetail: `Charge ${formatBdt(pur.purchaseCharge)} · Due ${formatBdt(pur.dueBdt)}`,
        bdtAmount: pur.totalBdt,
        usdAmount: null,
        purchaseRef: pur,
      });
    }

    for (const pay of pOwnPayments) {
      const pur = purchases.find((x) => x.id === pay.purchaseId);
      timeline.push({
        id: `pay-own-${pay.id}`,
        sortTime: new Date(pay.dateTime).getTime(),
        dateTimeLabel: formatDateTime(pay.dateTime),
        type: 'Payment (Own)',
        refCode: pay.paymentCode,
        description: `Against ${pay.purchaseTxCode}${pay.payerCustomerId !== pid ? ` · Paid by ${pay.payerCustomerName}` : ''}`,
        methodOrDetail: `${pay.method === 'DirectBuyer' ? 'Direct Buyer' : pay.method} · ${pay.accountName}`,
        bdtAmount: pay.amount,
        usdAmount: null,
        purchaseRef: pur,
      });
    }

    for (const pay of pPaymentsForOthers) {
      const pur = purchases.find((x) => x.id === pay.purchaseId);
      timeline.push({
        id: `pay-other-${pay.id}`,
        sortTime: new Date(pay.dateTime).getTime(),
        dateTimeLabel: formatDateTime(pay.dateTime),
        type: 'Paid for Other / Direct',
        refCode: pay.paymentCode,
        description: `Settled ${pay.purchaseTxCode} for ${pay.buyerCustomerName} (${formatNumber(pay.currencyAmount)} ${pay.currency})`,
        methodOrDetail:
          pay.method === 'DirectBuyer'
            ? pay.directSettlementTarget === 'usd_order' && pay.linkedUsdOrderCode
              ? `Direct → ${pay.linkedUsdOrderCode}`
              : 'Direct → Buyer Advance'
            : `${pay.method} · ${pay.accountName}`,
        bdtAmount: pay.amount,
        usdAmount: null,
        purchaseRef: pur,
      });
    }

    for (const adv of pAdvances) {
      timeline.push({
        id: `adv-${adv.id}`,
        sortTime: new Date(adv.dateTime).getTime(),
        dateTimeLabel: formatDateTime(adv.dateTime),
        type: 'Advance Deposit',
        refCode: adv.advanceCode,
        description: adv.notes || 'Buyer advance deposit',
        methodOrDetail: `${adv.method} · ${adv.accountName}`,
        bdtAmount: adv.amount,
        usdAmount: null,
      });
    }

    for (const ord of pUsdOrders) {
      timeline.push({
        id: `ord-${ord.id}`,
        sortTime: new Date(`${ord.orderDate}T12:00:00`).getTime(),
        dateTimeLabel: ord.orderDate,
        type: 'USD Order',
        refCode: ord.orderCode,
        description: `$${formatNumber(ord.orderUsd)} @ ${formatNumber(ord.usdRate)} · Req ${formatNumber(ord.requiredSar)} ${ord.effectiveSourceCurrency}`,
        methodOrDetail: `Status: ${ord.status}`,
        bdtAmount: ord.orderValueBdt,
        usdAmount: ord.orderUsd,
        orderRef: ord,
      });
    }

    for (const col of filteredUsdOrderPayments.filter((c) => c.customerId === pid)) {
      const ord = usdOrders.find((o) => o.id === col.orderId);
      timeline.push({
        id: `col-${col.id}`,
        sortTime: new Date(col.dateTime).getTime(),
        dateTimeLabel: formatDateTime(col.dateTime),
        type: 'USD Collection',
        refCode: col.collectionCode,
        description: `Collected for ${col.orderCode}${col.notes ? ` · ${col.notes}` : ''}`,
        methodOrDetail: `${col.method} · ${col.accountName}`,
        bdtAmount: col.amountBdt,
        usdAmount: null,
        orderRef: ord,
      });
    }

    for (const ord of usdOrders) {
      if (ord.customerId !== pid) continue;
      for (const del of ord.deliveries) {
        if (!matchesScope(del.deliveryDate)) continue;
        pDeliveries.push({
          id: del.id,
          deliveryCode: del.deliveryCode,
          order: ord,
          deliveryDate: del.deliveryDate,
          deliveredUsd: del.deliveredUsd,
          deliveredBy: del.deliveredBy,
          notes: del.notes,
        });
        timeline.push({
          id: `del-${del.id}`,
          sortTime: new Date(`${del.deliveryDate}T14:00:00`).getTime(),
          dateTimeLabel: del.deliveryDate,
          type: 'USD Delivery',
          refCode: del.deliveryCode,
          description: `Delivered for ${ord.orderCode}${del.notes ? ` · ${del.notes}` : ''}`,
          methodOrDetail: `By ${del.deliveredBy}`,
          bdtAmount: null,
          usdAmount: del.deliveredUsd,
          orderRef: ord,
        });
      }
      for (const adj of ord.advanceAdjustments) {
        if (!matchesScope(adj.dateTime)) continue;
        timeline.push({
          id: `adj-${adj.id}`,
          sortTime: new Date(adj.dateTime).getTime(),
          dateTimeLabel: formatDateTime(adj.dateTime),
          type: 'Advance Adjusted',
          refCode: adj.adjustmentCode,
          description: `Adjusted against ${ord.orderCode}${adj.notes ? ` · ${adj.notes}` : ''}`,
          methodOrDetail: 'Advance Balance',
          bdtAmount: adj.amountBdt,
          usdAmount: null,
          orderRef: ord,
        });
      }
    }

    timeline.sort((a, b) => b.sortTime - a.sortTime);

    const activeOrders = pUsdOrders.filter((o) => o.status !== 'Cancelled');

    return {
      purchases: pPurchases,
      ownPayments: pOwnPayments,
      paymentsForOthers: pPaymentsForOthers,
      advances: pAdvances,
      usdOrders: pUsdOrders,
      deliveries: pDeliveries,
      timeline,
      totals: {
        purchaseBdt: pPurchases.reduce((s, p) => s + p.totalBdt, 0),
        purchaseDueBdt: pPurchases.reduce((s, p) => s + p.dueBdt, 0),
        ownPaymentBdt: pOwnPayments.reduce((s, p) => s + p.amount, 0),
        paidForOthersBdt: pPaymentsForOthers.reduce((s, p) => s + p.amount, 0),
        advanceDepositBdt: pAdvances.reduce((s, a) => s + a.amount, 0),
        usdOrdered: activeOrders.reduce((s, o) => s + o.orderUsd, 0),
        usdOrderValueBdt: activeOrders.reduce((s, o) => s + o.orderValueBdt, 0),
        usdDelivered: pDeliveries.reduce((s, d) => s + d.deliveredUsd, 0),
      },
    };
  }, [
    activeParty,
    filteredPurchases,
    filteredPayments,
    filteredUsdOrderPayments,
    filteredAdvances,
    filteredUsdOrders,
    purchases,
    usdOrders,
    scope,
    selectedDate,
    selectedMonth,
    selectedYear,
    rangeStart,
    rangeEnd,
  ]);

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];
    let fileSlug = `${activeSection}-${scope}`;

    if (activeSection === 'party') {
      headers = [
        'Party Code',
        'Party Name',
        'DateTime',
        'Activity Type',
        'Reference',
        'Description',
        'Method / Detail',
        'Amount BDT',
        'Amount USD',
      ];
      rows = partyReport.timeline.map((item) => [
        activeParty?.code ?? '',
        `"${(activeParty?.name ?? '').replace(/"/g, '""')}"`,
        `"${item.dateTimeLabel.replace(/"/g, '""')}"`,
        item.type,
        item.refCode,
        `"${item.description.replace(/"/g, '""')}"`,
        `"${item.methodOrDetail.replace(/"/g, '""')}"`,
        item.bdtAmount ?? '',
        item.usdAmount ?? '',
      ]);
      fileSlug = `party-${activeParty?.code ?? 'customer'}-${scope === 'daily' ? selectedDate : scope}`;
    } else if (activeSection === 'period') {
      if (scope === 'monthly') {
        headers = [
          'Date',
          'Purchases',
          'Purchase BDT',
          'Supplier Paid BDT',
          'USD Collected BDT',
          'USD Orders',
          'Order USD',
          'USD Sale BDT',
          'Sourcing Cost BDT',
          'Company Expense BDT',
          'Est Net Profit BDT',
        ];
        rows = monthlyDailyRows.map((r) => [
          r.date,
          r.purchaseCount,
          r.purchaseBdt,
          r.paymentBdt,
          r.usdCollectedBdt,
          r.orderCount,
          r.orderUsd,
          r.orderValueBdt,
          r.orderCostBdt,
          r.companyExpenseBdt,
          r.netProfitBdt,
        ]);
      } else if (scope === 'yearly') {
        headers = [
          'Month',
          'Purchases',
          'Purchase BDT',
          'Supplier Paid BDT',
          'USD Collected BDT',
          'USD Orders',
          'Order USD',
          'USD Sale BDT',
          'Sourcing Cost BDT',
          'Company Expense BDT',
          'Est Net Profit BDT',
        ];
        rows = yearlyMonthlyRows.map((r) => [
          r.monthKey,
          r.purchaseCount,
          r.purchaseBdt,
          r.paymentBdt,
          r.usdCollectedBdt,
          r.orderCount,
          r.orderUsd,
          r.orderValueBdt,
          r.orderCostBdt,
          r.companyExpenseBdt,
          r.netProfitBdt,
        ]);
      } else {
        headers = [
          'Tx ID',
          'DateTime',
          'Seller/Customer',
          'Currency',
          'Amount',
          'Rate',
          'Purchase Total BDT',
          'Paid BDT',
          'Pay Charge BDT',
          'Due BDT',
          'Status',
        ];
        rows = filteredPurchases.map((p) => [
          p.txCode,
          p.dateTime,
          `"${p.customerName.replace(/"/g, '""')}"`,
          p.currency,
          p.currencyAmount,
          p.exchangeRate,
          p.totalBdt,
          p.paidPrincipalBdt,
          p.totalPaymentChargeBdt,
          p.dueBdt,
          p.status,
        ]);
      }
    } else if (activeSection === 'profit') {
      headers = [
        'Order ID',
        'Order Date',
        'Buyer',
        'Source Currency',
        'Order USD',
        'Delivered USD',
        'Pending USD',
        'Sale Value BDT',
        'Est Sourcing Cost BDT',
        'Est Margin BDT',
        'Net Receivable BDT',
        'Status',
      ];
      rows = activeUsdOrders.map((o) => [
        o.orderCode,
        o.orderDate,
        `"${o.customerName.replace(/"/g, '""')}"`,
        o.effectiveSourceCurrency,
        o.orderUsd,
        o.deliveredUsd,
        o.remainingUsd,
        o.orderValueBdt,
        o.totalCostBdt,
        o.estimatedProfitBdt,
        o.netOrderReceivableBdt,
        o.status,
      ]);
    } else if (activeSection === 'balances') {
      headers = [
        'Code',
        'Customer Name',
        'Phone',
        'Purchases BDT',
        'Paid BDT',
        'Purchase Due BDT',
        'USD Ordered',
        'USD Delivered',
        'USD Pending',
        'Available Advance BDT',
      ];
      rows = filteredCustomerSummaries.map((s) => [
        s.customer.code,
        `"${s.customer.name.replace(/"/g, '""')}"`,
        `"${s.customer.phone.replace(/"/g, '""')}"`,
        s.totalPurchaseBdt,
        s.totalPaidOnOwnPurchasesBdt,
        s.totalDueBdt,
        s.totalUsdOrdered,
        s.totalUsdDelivered,
        s.totalUsdDue,
        s.availableAdvanceBdt,
      ]);
      fileSlug = 'customer-due-advance-sheet';
    } else {
      headers = [
        'Account Name',
        'Method',
        'Account No',
        'Opening Balance',
        'USD Inflow (+)',
        'Advance Deposits (+)',
        'Supplier Outflow (-)',
        'Customer Charges',
        'Transfers Net',
        'Office Expenses (-)',
        'Company Expenses (-)',
        'Closing Balance',
      ];
      rows = accounts.map((a) => [
        `"${a.name.replace(/"/g, '""')}"`,
        a.method,
        `"${a.accountNumber.replace(/"/g, '""')}"`,
        a.openingBalance,
        a.totalUsdOrderCollections,
        a.totalAdvanceDeposits,
        a.totalPurchaseOutflow,
        a.totalCustomerChargeCollected,
        a.totalTransfersIn - a.totalTransfersOut,
        a.totalExpensesOut,
        a.totalCompanyExpenseCharge,
        a.currentBalance,
      ]);
      fileSlug = 'accounts-cashflow';
    }

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mudrakhata-${fileSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const SECTION_TABS: Array<{ id: ReportSection; label: string; sub: string }> = [
    { id: 'period', label: 'Daily · Monthly · Yearly', sub: 'সময়ভিত্তিক রিপোর্ট' },
    { id: 'party', label: 'Party / Customer Report', sub: 'ডেইলি পার্টি রিপোর্ট' },
    { id: 'profit', label: 'Profit & USD Fulfillment', sub: 'লাভ-ক্ষতি ও ডেলিভারি' },
    { id: 'balances', label: 'Customer Due & Advance', sub: 'বকেয়া ও এডভান্স' },
    { id: 'operations', label: 'Accounts, Charges & Staff', sub: 'ক্যাশফ্লো ও স্টাফ' },
  ];

  const showTimeFilterBar = activeSection !== 'balances';

  return (
    <div className="space-y-6">
      {/* Report Category Header + Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Business &amp; Financial Reports (ব্যবসায়িক ও আর্থিক রিপোর্ট)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeSection === 'balances'
                ? 'Live customer receivables, pending USD deliveries, and available advance balances'
                : scopeLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Report Section Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {SECTION_TABS.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeSection(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Time Period Controls */}
        {showTimeFilterBar && (
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'daily', label: 'Daily (দৈনিক)' },
                  { id: 'monthly', label: 'Monthly (মাসিক)' },
                  { id: 'yearly', label: 'Yearly (বাৎসরিক)' },
                  { id: 'range', label: 'Date Range' },
                  { id: 'all', label: 'All Time' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    scope === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {scope === 'daily' && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayKey)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                      selectedDate === todayKey
                        ? 'bg-teal-50 border-teal-300 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(yesterdayKey)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                      selectedDate === yesterdayKey
                        ? 'bg-teal-50 border-teal-300 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Yesterday
                  </button>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </>
              )}

              {scope === 'monthly' && (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                />
              )}

              {scope === 'yearly' && (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                >
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              )}

              {scope === 'range' && (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={rangeStart}
                    onChange={(e) => setRangeStart(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="date"
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 1: DAILY · MONTHLY · YEARLY DAY-BOOK */}
      {activeSection === 'period' && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Currency Purchases</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBdt(metrics.totalPurchaseBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {filteredPurchases.length} tx · Charge {formatBdt(metrics.totalPurchaseCharges)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">USD Collected / Supplier Paid</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {formatBdt(metrics.totalUsdCollectedBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Sup. Paid: {formatBdt(metrics.totalPaymentPrincipal)} · Direct{' '}
                {formatBdt(metrics.totalDirectBuyerBdt)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">USD Orders (Active)</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBdt(metrics.totalOrderValueBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                ${formatNumber(metrics.totalOrderUsd)} ({activeUsdOrders.length} orders)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Estimated Net Profit</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                  metrics.netProfitBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatBdt(metrics.netProfitBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Margin {metrics.profitMarginPct.toFixed(1)}% · Exp{' '}
                {formatBdt(metrics.totalOperatingExpense)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Purchase Due / Advance</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                  metrics.totalPurchaseDueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatBdt(metrics.totalPurchaseDueBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Adv Deposit: {formatBdt(metrics.totalAdvanceDepositedBdt)}
              </div>
            </div>
          </div>

          {/* Monthly Day-by-Day Table */}
          {scope === 'monthly' && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Day-by-Day Monthly Breakdown ({selectedMonth})
                </h3>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {monthlyDailyRows.length} active days
                </span>
              </div>
              {monthlyDailyRows.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No transactions recorded in {selectedMonth}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Date</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Purchases</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Purchase BDT</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Supplier Paid</th>
                        <th className="py-2.5 px-4 font-semibold text-right">USD Collected</th>
                        <th className="py-2.5 px-4 font-semibold text-right">USD Orders</th>
                        <th className="py-2.5 px-4 font-semibold text-right">USD Sale BDT</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Sourcing Cost</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Net Profit BDT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {monthlyDailyRows.map((row) => (
                        <tr
                          key={row.date}
                          onClick={() => {
                            setSelectedDate(row.date);
                            setScope('daily');
                          }}
                          className="hover:bg-slate-50 cursor-pointer"
                          title="Click to inspect daily report"
                        >
                          <td className="py-3 px-4 font-mono font-semibold text-teal-800">
                            {row.date}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {row.purchaseCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {formatBdt(row.purchaseBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                            {formatBdt(row.paymentBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                            {formatBdt(row.usdCollectedBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {row.orderCount} (${formatNumber(row.orderUsd)})
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {formatBdt(row.orderValueBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {formatBdt(row.orderCostBdt)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                              row.netProfitBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {formatBdt(row.netProfitBdt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Yearly 12-Month Breakdown Table */}
          {scope === 'yearly' && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  12-Month Annual Comparison ({selectedYear})
                </h3>
                <span className="text-xs text-slate-500">
                  Click a month row to drill into monthly detail
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Month</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Purchases</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Purchase BDT</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Supplier Paid</th>
                      <th className="py-2.5 px-4 font-semibold text-right">USD Collected</th>
                      <th className="py-2.5 px-4 font-semibold text-right">USD Sold</th>
                      <th className="py-2.5 px-4 font-semibold text-right">USD Sale BDT</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Sourcing Cost</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Company Exp</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Net Profit BDT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {yearlyMonthlyRows.map((row) => (
                      <tr
                        key={row.monthKey}
                        onClick={() => {
                          setSelectedMonth(row.monthKey);
                          setScope('monthly');
                        }}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-2.5 px-4 font-medium text-teal-800">
                          {row.monthName} <span className="text-slate-400 font-mono">{selectedYear}</span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          {row.purchaseCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatBdt(row.purchaseBdt)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                          {formatBdt(row.paymentBdt)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {formatBdt(row.usdCollectedBdt)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          ${formatNumber(row.orderUsd)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatBdt(row.orderValueBdt)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatBdt(row.orderCostBdt)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                          {formatBdt(row.companyExpenseBdt)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                            row.netProfitBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {formatBdt(row.netProfitBdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-900">
                      <td className="py-3 px-4">Annual Total ({selectedYear})</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {filteredPurchases.length}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatBdt(metrics.totalPurchaseBdt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        {formatBdt(metrics.totalPaymentPrincipal)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {formatBdt(metrics.totalUsdCollectedBdt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ${formatNumber(metrics.totalOrderUsd)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatBdt(metrics.totalOrderValueBdt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatBdt(metrics.totalOrderCostBdt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        {formatBdt(metrics.totalCompanyExpenseCharge)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          metrics.netProfitBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatBdt(metrics.netProfitBdt)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}

          {/* Currency & Payment Method Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">
                  Currency-Wise Purchase Summary
                </h3>
              </div>
              {currencyBreakdown.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No currency purchases in this period.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Currency</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Tx</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Foreign Qty</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Value BDT</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Charge</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Total BDT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {currencyBreakdown.map((row) => (
                        <tr key={row.currency} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {row.currency}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {row.txCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {formatNumber(row.totalForeign)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatBdt(row.totalValueBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {formatBdt(row.totalChargeBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatBdt(row.totalBdt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">
                  Payment Collection by Method (Cash · Bank · Wallet · Advance · Direct Buyer)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Method</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Count</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Principal</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Customer Charge</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Company Expense</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {methodBreakdown.map((row) => (
                      <tr key={row.method} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {row.method === 'DirectBuyer' ? 'Direct Buyer' : row.method}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                          {row.count}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatBdt(row.principal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatBdt(row.customerCharge)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                          {formatBdt(row.companyExpense)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Purchase Transactions in Period */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Purchase Transactions in Period ({filteredPurchases.length})
              </h3>
            </div>
            {filteredPurchases.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No purchase transactions recorded for this period filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Tx ID</th>
                      <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                      <th className="py-2.5 px-4 font-semibold">Seller / Customer</th>
                      <th className="py-2.5 px-4 font-semibold">Currency</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Purchase Total</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Paid</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Pay Charges</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Due</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredPurchases.map((pur) => (
                      <tr
                        key={pur.id}
                        onClick={() => onViewPurchase(pur)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                          {pur.txCode}
                        </td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {formatDateTime(pur.dateTime)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {pur.customerName}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700">
                          {formatNumber(pur.currencyAmount)} {pur.currency}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatBdt(pur.totalBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {formatBdt(pur.paidPrincipalBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatBdt(pur.totalPaymentChargeBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* SECTION 2: PROFIT, USD FULFILLMENT & DIRECT BUYER SETTLEMENTS */}
      {activeSection === 'profit' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Gross USD Sales Value</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBdt(metrics.totalOrderValueBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                ${formatNumber(metrics.totalOrderUsd)} across {activeUsdOrders.length} active orders
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Sourcing + Operating Exp</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBdt(metrics.totalOrderCostBdt + metrics.totalOperatingExpense)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Sourcing Cost: {formatBdt(metrics.totalOrderCostBdt)} · Exp:{' '}
                {formatBdt(metrics.totalOperatingExpense)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Net Profit &amp; Margin</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                  metrics.netProfitBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatBdt(metrics.netProfitBdt)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Net Margin: {metrics.profitMarginPct.toFixed(2)}%
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">USD Delivered vs Pending</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
                ${formatNumber(metrics.totalPendingUsd)} pending
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Delivered: ${formatNumber(metrics.totalDeliveredUsd)} · Direct Paid: {formatBdt(metrics.totalDirectBuyerBdt)}
              </div>
            </div>
          </div>

          {/* Order-wise Profit & Margin Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Order-Wise Profit &amp; Margin Report (অর্ডার-ভিত্তিক লাভ-ক্ষতি)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sale Value (USD × Rate) minus Foreign Currency Sourcing Cost
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {activeUsdOrders.length} orders
              </span>
            </div>
            {activeUsdOrders.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No active USD orders in this period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Order ID</th>
                      <th className="py-2.5 px-4 font-semibold">Date</th>
                      <th className="py-2.5 px-4 font-semibold">Buyer</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Order USD</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Sale Value</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Est. Sourcing Cost</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Linked Cost</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Est. Profit</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Margin %</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeUsdOrders.map((ord) => {
                      const pct =
                        ord.orderValueBdt > 0
                          ? (ord.estimatedProfitBdt / ord.orderValueBdt) * 100
                          : 0;
                      return (
                        <tr
                          key={ord.id}
                          onClick={() => onViewUsdOrder(ord)}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                            {ord.orderCode}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500">
                            {ord.orderDate}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {ord.customerName}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            ${formatNumber(ord.orderUsd)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {formatBdt(ord.orderValueBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {formatBdt(ord.totalCostBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {ord.actualSourcedCostBdt > 0
                              ? formatBdt(ord.actualSourcedCostBdt)
                              : '—'}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                              ord.estimatedProfitBdt >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {formatBdt(ord.estimatedProfitBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                            {pct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-700">
                            {ord.status}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* USD Fulfillment & Pending Delivery Report */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  USD Delivery &amp; Pending Receivable Report (ডলার ডেলিভারি ও পাওনা)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tracks delivered USD vs remaining buyer entitlement and net BDT receivable
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUsdFulfillmentOnlyPending((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                  usdFulfillmentOnlyPending
                    ? 'bg-teal-50 border-teal-300 text-teal-800'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {usdFulfillmentOnlyPending ? 'Showing Pending Only' : 'Show Pending Only'}
              </button>
            </div>
            {fulfillmentRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No matching USD orders for delivery/receivable tracking.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Order ID</th>
                      <th className="py-2.5 px-4 font-semibold">Buyer</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Ordered $</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Delivered $</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Pending $</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Advance Adj.</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Collected / Direct</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Net Receivable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {fulfillmentRows.map((ord) => (
                      <tr
                        key={ord.id}
                        onClick={() => onViewUsdOrder(ord)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                          {ord.orderCode}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {ord.customerName}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          ${formatNumber(ord.orderUsd)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                          ${formatNumber(ord.deliveredUsd)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            ord.remainingUsd > 0.001 ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          ${formatNumber(ord.remainingUsd)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatBdt(ord.advanceAdjustedBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700">
                          {formatBdt(ord.directCollectedBdt + ord.directSettledBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatBdt(ord.netOrderReceivableBdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Direct Buyer -> Seller Settlements */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Direct Buyer → Seller Settlement Report (ডিরেক্ট বায়ার পেমেন্ট)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Foreign currency purchase payments settled directly by USD buyers to currency suppliers
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-teal-700 tabular-nums">
                Total: {formatBdt(metrics.totalDirectBuyerBdt)}
              </span>
            </div>
            {directBuyerPayments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No Direct Buyer settlements recorded in this period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Pay Code</th>
                      <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                      <th className="py-2.5 px-4 font-semibold">Currency Purchase</th>
                      <th className="py-2.5 px-4 font-semibold">Currency Supplier</th>
                      <th className="py-2.5 px-4 font-semibold">USD Buyer (Payer)</th>
                      <th className="py-2.5 px-4 font-semibold">Adjustment Target &amp; Channel</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Amount BDT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {directBuyerPayments.map((pay) => (
                      <tr key={pay.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                          {pay.paymentCode}
                        </td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {formatDateTime(pay.dateTime)}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700">
                          {pay.purchaseTxCode} ({formatNumber(pay.currencyAmount)} {pay.currency})
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {pay.buyerCustomerName}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {pay.payerCustomerName}
                        </td>
                        <td className="py-3 px-4 text-teal-700 font-medium">
                          {pay.directSettlementTarget === 'usd_order' && pay.linkedUsdOrderCode
                            ? `USD Order ${pay.linkedUsdOrderCode}`
                            : 'Buyer Advance Credit'}
                          {pay.directChannel ? ` · via ${pay.directChannel}` : ''}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatBdt(pay.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* SECTION 3: CUSTOMER DUE & ADVANCE BALANCE SHEET */}
      {activeSection === 'balances' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Purchase Due</div>
              <div className="text-lg font-bold font-mono tabular-nums text-red-700 mt-1">
                {formatBdt(balanceTotals.totalPurchaseDue)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {balanceTotals.dueCustomerCount} customers with open due
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total USD Pending Delivery</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
                ${formatNumber(balanceTotals.totalUsdDue)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Buyer entitlement awaiting USD delivery
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Available Buyer Advance Held</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {formatBdt(balanceTotals.totalAvailableAdvance)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {balanceTotals.advanceCustomerCount} customers holding advance
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Active Customers</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {customers.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Click any customer row to open full ledger
              </div>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All Customers' },
                    { id: 'purchase_due', label: 'Purchase Due' },
                    { id: 'usd_due', label: 'USD Pending' },
                    { id: 'has_advance', label: 'Has Advance' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setBalanceFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      balanceFilter === f.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={balanceSearch}
                  onChange={(e) => setBalanceSearch(e.target.value)}
                  placeholder="Search name, code, phone..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {filteredCustomerSummaries.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No customers match the selected balance filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Customer</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Purchases BDT</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Paid BDT</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Purchase Due</th>
                      <th className="py-2.5 px-4 font-semibold text-right">USD Ordered</th>
                      <th className="py-2.5 px-4 font-semibold text-right">USD Delivered</th>
                      <th className="py-2.5 px-4 font-semibold text-right">USD Pending</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Available Advance</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredCustomerSummaries.map((s) => (
                      <tr
                        key={s.customer.id}
                        onClick={() => onOpenCustomerLedger(s.customer.id)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{s.customer.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {s.customer.code} · {s.customer.phone}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatBdt(s.totalPurchaseBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {formatBdt(s.totalPaidOnOwnPurchasesBdt)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            s.totalDueBdt > 0.01 ? 'text-red-700' : 'text-slate-400'
                          }`}
                        >
                          {formatBdt(s.totalDueBdt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          ${formatNumber(s.totalUsdOrdered)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                          ${formatNumber(s.totalUsdDelivered)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            s.totalUsdDue > 0.001 ? 'text-amber-700' : 'text-slate-400'
                          }`}
                        >
                          ${formatNumber(s.totalUsdDue)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            s.availableAdvanceBdt > 0.01 ? 'text-teal-700' : 'text-slate-400'
                          }`}
                        >
                          {formatBdt(s.availableAdvanceBdt)}
                        </td>
                        <td
                          className="py-3 px-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPartyId(s.customer.id);
                              onChangeSection('party');
                            }}
                            className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
                          >
                            Party Report
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* SECTION 4: ACCOUNTS CASHFLOW, CHARGES & STAFF / CANCELLATION */}
      {activeSection === 'operations' && (
        <>
          {/* Account Cashflow Statement */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Cash · Bank · Wallet Account Cashflow Statement (অ্যাকাউন্ট ক্যাশফ্লো)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live cumulative opening, inflows, advance deposits, charges, and closing balance
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
                Total Balance: {formatBdt(accountTotals.closing)}
              </span>
            </div>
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
                    <th className="py-2.5 px-4 font-semibold text-right">Cust. Charges</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Transfers Net</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Office Exp.</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Co. Charges</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Closing Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {accounts.map((acc) => {
                    const trfNet = acc.totalTransfersIn - acc.totalTransfersOut;
                    return (
                      <tr key={acc.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">{acc.name}</td>
                        <td className="py-3 px-4 text-slate-600">{acc.method}</td>
                        <td className="py-3 px-4 font-mono text-slate-500">
                          {acc.accountNumber || '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatBdt(acc.openingBalance)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {formatBdt(acc.totalUsdOrderCollections)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700">
                          {formatBdt(acc.totalAdvanceDeposits)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                          {formatBdt(acc.totalPurchaseOutflow)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatBdt(acc.totalCustomerChargeCollected)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums ${
                            trfNet > 0
                              ? 'text-emerald-700'
                              : trfNet < 0
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {trfNet > 0 ? `+${formatBdt(trfNet)}` : formatBdt(trfNet)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                          {formatBdt(acc.totalExpensesOut)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                          {formatBdt(acc.totalCompanyExpenseCharge)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatBdt(acc.currentBalance)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-900">
                    <td colSpan={3} className="py-3 px-4">
                      All Accounts Total ({accounts.length})
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatBdt(accountTotals.opening)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatBdt(accountTotals.usdInflow)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700">
                      {formatBdt(accountTotals.advances)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                      {formatBdt(accountTotals.purchaseOutflow)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatBdt(accountTotals.custCharges)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatBdt(accountTotals.transfersNet)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                      {formatBdt(accountTotals.officeExp)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                      {formatBdt(accountTotals.compExpense)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatBdt(accountTotals.closing)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Charges & Expense Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Purchase Charges (Period)</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBdt(metrics.totalPurchaseCharges)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Added onto currency purchase bills
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Customer-Paid Payment Charges</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {formatBdt(metrics.totalCustomerPaymentCharge)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Collected from payer alongside principal
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Company Expense Charges</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
                {formatBdt(metrics.totalCompanyExpenseCharge)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Absorbed by company &amp; deducted from profit
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Office Expenses &amp; Transfer Fees</div>
              <div className="text-lg font-bold font-mono tabular-nums text-red-700 mt-1">
                {formatBdt(metrics.totalOfficeExpenses + metrics.totalTransferFees)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {filteredExpenses.length} vouchers · Fees {formatBdt(metrics.totalTransferFees)}
              </div>
            </div>
          </div>

          {/* Staff Performance & Cancellation Reason Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">
                  Staff Delivery &amp; Completion Report (স্টাফ পারফরম্যান্স)
                </h3>
              </div>
              {staffStats.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No staff delivery or completion activity in this period.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Staff Name</th>
                        <th className="py-2.5 px-4 font-semibold">Role</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Deliveries</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Delivered USD</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Completed Orders</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {staffStats.map((st) => (
                        <tr key={st.name} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-semibold text-slate-900">{st.name}</td>
                          <td className="py-3 px-4 text-slate-500">{st.role}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {st.deliveriesCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                            ${formatNumber(st.deliveredUsd)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                            {st.completedOrdersCount}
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
                  Cancelled Orders &amp; Reasons (বাতিলকৃত অর্ডার বিশ্লেষণ)
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  {cancelledUsdOrders.length} cancelled
                </span>
              </div>
              {cancellationBreakdown.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No cancelled USD orders in this period.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <th className="py-2.5 px-4 font-semibold">Cancellation Reason</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Count</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Cancelled USD</th>
                        <th className="py-2.5 px-4 font-semibold text-right">By Buyer / Seller</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {cancellationBreakdown.map((row) => (
                        <tr key={row.reason} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-medium text-slate-900">{row.reason}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700 font-semibold">
                            {row.count}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            ${formatNumber(row.cancelledUsd)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                            {row.byBuyer} / {row.bySeller}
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

      {/* SECTION 5: INDIVIDUAL PARTY / CUSTOMER DAILY & PERIOD REPORT */}
      {activeSection === 'party' && (
        <>
          {/* Party Selector Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
              <div className="w-full sm:w-56">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Search Party / Customer
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={partySearch}
                    onChange={(e) => setPartySearch(e.target.value)}
                    placeholder="Filter name, code, phone..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="flex-1 min-w-[240px] max-w-md">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Select Party / Customer (পার্টি নির্বাচন করুন)
                </label>
                <select
                  value={activeParty?.id ?? ''}
                  onChange={(e) => setSelectedPartyId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {filteredPartyOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeParty && (
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-semibold text-slate-900">
                    {activeParty.name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {activeParty.code} · {activeParty.phone || 'No phone'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCustomerLedger(activeParty.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Open Full Ledger
                </button>
              </div>
            )}
          </div>

          {!activeParty || !activePartyLiveSummary ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              No customers found. Add a customer first to view their individual daily report.
            </div>
          ) : (
            <>
              {/* Period + Live Overall KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Period Purchases (ক্রয়)</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {formatBdt(partyReport.totals.purchaseBdt)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {partyReport.purchases.length} tx · Period Due {formatBdt(partyReport.totals.purchaseDueBdt)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Period Payments (পেমেন্ট)</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {formatBdt(
                      partyReport.totals.ownPaymentBdt +
                        partyReport.totals.paidForOthersBdt,
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Own: {formatBdt(partyReport.totals.ownPaymentBdt)} · Direct/Other:{' '}
                    {formatBdt(partyReport.totals.paidForOthersBdt)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Period USD Orders &amp; Delivery</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                    ${formatNumber(partyReport.totals.usdOrdered)} / $
                    {formatNumber(partyReport.totals.usdDelivered)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Order Value: {formatBdt(partyReport.totals.usdOrderValueBdt)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Live Total Purchase Due</div>
                  <div
                    className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                      activePartyLiveSummary.totalDueBdt > 0.01
                        ? 'text-red-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatBdt(activePartyLiveSummary.totalDueBdt)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Live USD Pending: ${formatNumber(activePartyLiveSummary.totalUsdDue)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Live Available Advance</div>
                  <div
                    className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                      activePartyLiveSummary.availableAdvanceBdt > 0.01
                        ? 'text-teal-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {formatBdt(activePartyLiveSummary.availableAdvanceBdt)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Period Adv Deposit: {formatBdt(partyReport.totals.advanceDepositBdt)}
                  </div>
                </div>
              </div>

              {/* Unified Chronological Party Activity Statement */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {activeParty.name} ({activeParty.code}) — Activity Statement
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      All currency purchases, payments, direct buyer settlements, advances, USD orders &amp; deliveries in {scopeLabel}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {partyReport.timeline.length} entries
                  </span>
                </div>

                {partyReport.timeline.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No transactions recorded for {activeParty.name} in {scopeLabel}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                          <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                          <th className="py-2.5 px-4 font-semibold">Type</th>
                          <th className="py-2.5 px-4 font-semibold">Reference</th>
                          <th className="py-2.5 px-4 font-semibold">Particulars / Details</th>
                          <th className="py-2.5 px-4 font-semibold">Method / Info</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Amount BDT</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Amount USD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {partyReport.timeline.map((item) => {
                          const isClickable = Boolean(item.purchaseRef || item.orderRef);
                          const typeColor =
                            item.type === 'Purchase'
                              ? 'text-slate-900'
                              : item.type === 'Payment (Own)' ||
                                  item.type === 'Advance Deposit' ||
                                  item.type === 'USD Collection'
                                ? 'text-emerald-700'
                                : item.type === 'Paid for Other / Direct'
                                  ? 'text-teal-700'
                                  : item.type === 'USD Delivery'
                                    ? 'text-amber-700'
                                    : 'text-slate-700';

                          return (
                            <tr
                              key={item.id}
                              onClick={() => {
                                if (item.purchaseRef) onViewPurchase(item.purchaseRef);
                                else if (item.orderRef) onViewUsdOrder(item.orderRef);
                              }}
                              className={
                                isClickable
                                  ? 'hover:bg-slate-50 cursor-pointer'
                                  : 'hover:bg-slate-50'
                              }
                            >
                              <td className="py-3 px-4 text-slate-500 whitespace-nowrap font-mono">
                                {item.dateTimeLabel}
                              </td>
                              <td className={`py-3 px-4 font-semibold whitespace-nowrap ${typeColor}`}>
                                {item.type}
                              </td>
                              <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                {item.refCode}
                              </td>
                              <td className="py-3 px-4 text-slate-800">
                                {item.description}
                              </td>
                              <td className="py-3 px-4 text-slate-500">
                                {item.methodOrDetail}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                                {item.bdtAmount !== null ? formatBdt(item.bdtAmount) : '—'}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-teal-700">
                                {item.usdAmount !== null
                                  ? `$${formatNumber(item.usdAmount)}`
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Category Breakdown Tables for Selected Party */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Party Currency Purchases ({partyReport.purchases.length})
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      {formatBdt(partyReport.totals.purchaseBdt)}
                    </span>
                  </div>
                  {partyReport.purchases.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-500">
                      No currency purchases for this party in the selected period.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Tx ID</th>
                            <th className="py-2.5 px-4 font-semibold">Currency</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Total</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Paid</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Due</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {partyReport.purchases.map((pur) => (
                            <tr
                              key={pur.id}
                              onClick={() => onViewPurchase(pur)}
                              className="hover:bg-slate-50 cursor-pointer"
                            >
                              <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                                {pur.txCode}
                              </td>
                              <td className="py-3 px-4 font-mono text-slate-700">
                                {formatNumber(pur.currencyAmount)} {pur.currency}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                                {formatBdt(pur.totalBdt)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                                {formatBdt(pur.paidPrincipalBdt)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
                                {formatBdt(pur.dueBdt)}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-700">
                                {pur.status}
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
                      Party USD Orders ({partyReport.usdOrders.length})
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      ${formatNumber(partyReport.totals.usdOrdered)}
                    </span>
                  </div>
                  {partyReport.usdOrders.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-500">
                      No USD orders for this party in the selected period.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Order ID</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Order $</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Delivered $</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Pending $</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Value BDT</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {partyReport.usdOrders.map((ord) => (
                            <tr
                              key={ord.id}
                              onClick={() => onViewUsdOrder(ord)}
                              className="hover:bg-slate-50 cursor-pointer"
                            >
                              <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                                {ord.orderCode}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                                ${formatNumber(ord.orderUsd)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                                ${formatNumber(ord.deliveredUsd)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-amber-700">
                                ${formatNumber(ord.remainingUsd)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                                {formatBdt(ord.orderValueBdt)}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-700">
                                {ord.status}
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
        </>
      )}
    </div>
  );
};
