import type {
  CurrencyCode,
  CurrencyStockRow,
  Customer,
  DatabaseState,
  EnrichedAccount,
  EnrichedCustomerAdvance,
  EnrichedPayment,
  EnrichedPurchase,
  EnrichedUsdOrder,
  EnrichedUsdOrderPayment,
  PurchaseStatus,
} from '../types';

export const CURRENCIES: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'SAR', label: 'SAR — Saudi Riyal' },
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'AED', label: 'AED — UAE Dirham' },
];

export function formatBdt(amount: number): string {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
  const hasDecimal = Math.abs(rounded % 1) > 0.001;
  return `৳${rounded.toLocaleString('en-US', {
    minimumFractionDigits: hasDecimal ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(amount: number, maxDecimals = 2): string {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
  const hasDecimal = Math.abs(rounded % 1) > 0.001;
  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: hasDecimal ? Math.min(2, maxDecimals) : 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function enrichDatabaseState(db: DatabaseState): {
  purchases: EnrichedPurchase[];
  payments: EnrichedPayment[];
  advances: EnrichedCustomerAdvance[];
  accounts: EnrichedAccount[];
  usdOrders: EnrichedUsdOrder[];
  usdOrderPayments: EnrichedUsdOrderPayment[];
  customerMap: Map<string, Customer>;
} {
  const customerMap = new Map(db.customers.map((c) => [c.id, c]));
  const accountMap = new Map(db.accounts.map((a) => [a.id, a]));
  const purchaseMap = new Map(db.purchases.map((p) => [p.id, p]));
  const usdOrderMap = new Map((db.usdOrders ?? []).map((o) => [o.id, o]));

  const enrichedPayments: EnrichedPayment[] = db.payments
    .map((pay) => {
      const purchase = purchaseMap.get(pay.purchaseId);
      const buyer = purchase ? customerMap.get(purchase.customerId) : undefined;
      const payer = customerMap.get(pay.payerCustomerId);
      const account = pay.accountId ? accountMap.get(pay.accountId) : undefined;
      const linkedOrd = pay.linkedUsdOrderId
        ? usdOrderMap.get(pay.linkedUsdOrderId)
        : undefined;
      const channelTag = pay.directChannel ? ` (${pay.directChannel})` : '';
      const accountName =
        pay.method === 'Advance'
          ? 'Customer Advance Balance'
          : pay.method === 'DirectBuyer'
            ? pay.directSettlementTarget === 'usd_order' && linkedOrd
              ? `Direct${channelTag} → ${linkedOrd.orderCode}`
              : `Direct${channelTag} → Buyer Advance`
            : account?.name ?? 'Unknown Account';
      return {
        ...pay,
        purchaseTxCode: purchase?.txCode ?? '—',
        buyerCustomerId: purchase?.customerId ?? '',
        buyerCustomerName: buyer?.name ?? 'Unknown Buyer',
        payerCustomerName: payer?.name ?? 'Unknown Payer',
        accountName,
        linkedUsdOrderCode: linkedOrd?.orderCode,
        currency: purchase?.currency ?? 'SAR',
        currencyAmount: purchase?.currencyAmount ?? 0,
      };
    })
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

  const enrichedUsdOrderPayments: EnrichedUsdOrderPayment[] = (db.usdOrderPayments ?? [])
    .map((col) => {
      const ord = usdOrderMap.get(col.orderId);
      const cust = customerMap.get(col.customerId);
      const acc = accountMap.get(col.accountId);
      return {
        ...col,
        orderCode: ord?.orderCode ?? '—',
        customerName: cust?.name ?? 'Unknown Buyer',
        accountName: acc?.name ?? 'Unknown Account',
      };
    })
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

  const enrichedAdvances: EnrichedCustomerAdvance[] = (db.advances ?? [])
    .map((adv) => {
      const cust = customerMap.get(adv.customerId);
      const acc = accountMap.get(adv.accountId);
      return {
        ...adv,
        customerName: cust?.name ?? 'Unknown Customer',
        customerCode: cust?.code ?? '—',
        accountName: acc?.name ?? 'Unknown Account',
      };
    })
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

  const paymentsByPurchase = new Map<string, EnrichedPayment[]>();
  for (const pay of enrichedPayments) {
    const list = paymentsByPurchase.get(pay.purchaseId) ?? [];
    list.push(pay);
    paymentsByPurchase.set(pay.purchaseId, list);
  }

  const enrichedPurchases: EnrichedPurchase[] = db.purchases
    .map((pur) => {
      const buyer = customerMap.get(pur.customerId);
      const purPayments = (paymentsByPurchase.get(pur.id) ?? []).slice().sort(
        (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
      );
      const paidPrincipalBdt = purPayments.reduce((s, p) => s + p.amount, 0);
      const totalPaymentChargeBdt = purPayments.reduce((s, p) => s + p.charge, 0);
      const customerChargeBdt = purPayments
        .filter((p) => p.chargeMode === 'customer')
        .reduce((s, p) => s + p.charge, 0);
      const companyExpenseChargeBdt = purPayments
        .filter((p) => p.chargeMode === 'company_expense')
        .reduce((s, p) => s + p.charge, 0);
      const dueBdt = Math.max(0, Math.round((pur.totalBdt - paidPrincipalBdt) * 100) / 100);

      let status: PurchaseStatus = 'Due';
      if (dueBdt <= 0.01) {
        status = 'Paid';
      } else if (paidPrincipalBdt > 0) {
        status = 'Partial';
      }

      const linkedOrd = pur.linkedUsdOrderId
        ? usdOrderMap.get(pur.linkedUsdOrderId)
        : undefined;
      const linkedOrdCust = linkedOrd ? customerMap.get(linkedOrd.customerId) : undefined;

      const splitAllocations = (db.purchaseAllocations ?? [])
        .filter((a) => a.purchaseId === pur.id)
        .map((a) => {
          const targetOrd = usdOrderMap.get(a.usdOrderId);
          const targetCust = targetOrd ? customerMap.get(targetOrd.customerId) : undefined;
          return {
            ...a,
            usdOrderCode: targetOrd?.orderCode ?? '—',
            usdOrderCustomerName: targetCust?.name ?? 'Unknown Buyer',
          };
        });

      const splitAllocatedAmount = splitAllocations.reduce(
        (s, a) => s + a.allocatedForeignAmount,
        0,
      );
      const allocatedForeignAmount =
        splitAllocations.length > 0
          ? splitAllocatedAmount
          : pur.linkedUsdOrderId
            ? pur.currencyAmount
            : 0;
      const unallocatedForeignAmount = Math.max(
        0,
        Math.round((pur.currencyAmount - allocatedForeignAmount) * 100) / 100,
      );

      return {
        ...pur,
        customerName: buyer?.name ?? 'Unknown Customer',
        customerCode: buyer?.code ?? '—',
        linkedUsdOrderCode: linkedOrd?.orderCode,
        linkedUsdOrderCustomerName: linkedOrdCust?.name,
        allocations: splitAllocations,
        allocatedForeignAmount,
        unallocatedForeignAmount,
        payments: purPayments,
        paidPrincipalBdt,
        totalPaymentChargeBdt,
        customerChargeBdt,
        companyExpenseChargeBdt,
        dueBdt,
        status,
      };
    })
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

  const transfers = db.transfers ?? [];
  const expenses = db.expenses ?? [];

  const enrichedAccounts: EnrichedAccount[] = db.accounts.map((acc) => {
    const accPurchasePayments = enrichedPayments.filter((p) => p.accountId === acc.id);
    const accUsdCollections = enrichedUsdOrderPayments.filter((c) => c.accountId === acc.id);
    const totalUsdOrderCollections = accUsdCollections.reduce((s, c) => s + c.amountBdt, 0);
    const totalPurchaseOutflow = accPurchasePayments.reduce((s, p) => s + p.amount, 0);
    const totalAdvanceDeposits = enrichedAdvances
      .filter((a) => a.accountId === acc.id)
      .reduce((s, a) => s + a.amount, 0);
    const totalCustomerChargeCollected = accPurchasePayments
      .filter((p) => p.chargeMode === 'customer')
      .reduce((s, p) => s + p.charge, 0);
    const totalCompanyExpenseCharge = accPurchasePayments
      .filter((p) => p.chargeMode === 'company_expense')
      .reduce((s, p) => s + p.charge, 0);
    const totalTransfersIn = transfers
      .filter((t) => t.toAccountId === acc.id)
      .reduce((s, t) => s + t.amount, 0);
    const totalTransfersOut = transfers
      .filter((t) => t.fromAccountId === acc.id)
      .reduce((s, t) => s + t.amount + t.fee, 0);
    const totalExpensesOut = expenses
      .filter((e) => e.accountId === acc.id)
      .reduce((s, e) => s + e.amount, 0);

    // Real FX trading cashflow:
    // + USD Buyer payments (USD Order collections + Buyer Advance deposits) + Transfers In
    // - Currency Supplier payouts (Purchase outflows) - Company charges - Transfers Out - Office Expenses
    const currentBalance =
      acc.openingBalance +
      totalUsdOrderCollections +
      totalAdvanceDeposits +
      totalTransfersIn -
      totalPurchaseOutflow -
      totalCompanyExpenseCharge -
      totalTransfersOut -
      totalExpensesOut;

    return {
      ...acc,
      totalInflowPrincipal: totalUsdOrderCollections,
      totalUsdOrderCollections,
      totalPurchaseOutflow,
      totalAdvanceDeposits,
      totalCustomerChargeCollected,
      totalCompanyExpenseCharge,
      totalTransfersIn,
      totalTransfersOut,
      totalExpensesOut,
      currentBalance,
      transactionCount: accPurchasePayments.length + accUsdCollections.length,
    };
  });

  const enrichedUsdOrders: EnrichedUsdOrder[] = (db.usdOrders ?? [])
    .map((ord) => {
      const buyer = customerMap.get(ord.customerId);
      const orderValueBdt =
        Math.round((ord.orderUsd * ord.usdRate + Number.EPSILON) * 100) / 100;
      const estimatedProfitBdt =
        Math.round((orderValueBdt - ord.totalCostBdt + Number.EPSILON) * 100) / 100;

      const deliveries = (db.usdDeliveries ?? [])
        .filter((d) => d.orderId === ord.id)
        .slice()
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      const rawDelivered = deliveries.reduce((s, d) => s + d.deliveredUsd, 0);
      const deliveredUsd =
        ord.status === 'Completed' && rawDelivered === 0 ? ord.orderUsd : rawDelivered;
      const remainingUsd =
        ord.status === 'Cancelled'
          ? 0
          : Math.max(0, Math.round((ord.orderUsd - deliveredUsd) * 100) / 100);

      const advanceAdjustments = (db.usdOrderAdjustments ?? [])
        .filter((a) => a.orderId === ord.id)
        .slice()
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      const advanceAdjustedBdt = advanceAdjustments.reduce((s, a) => s + a.amountBdt, 0);

      const directSettlements = enrichedPayments
        .filter(
          (p) =>
            p.method === 'DirectBuyer' &&
            p.directSettlementTarget === 'usd_order' &&
            p.linkedUsdOrderId === ord.id,
        )
        .slice()
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
      const directSettledBdt = directSettlements.reduce((s, p) => s + p.amount, 0);

      const orderPayments = enrichedUsdOrderPayments
        .filter((c) => c.orderId === ord.id)
        .slice()
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
      const directCollectedBdt = orderPayments.reduce((s, c) => s + c.amountBdt, 0);

      const netOrderReceivableBdt =
        ord.status === 'Cancelled'
          ? 0
          : Math.max(
              0,
              Math.round(
                (orderValueBdt - advanceAdjustedBdt - directSettledBdt - directCollectedBdt) *
                  100,
              ) / 100,
            );

      const directLinkedPurchases = enrichedPurchases
        .filter((p) => p.linkedUsdOrderId === ord.id && p.allocations.length === 0)
        .map((p) => ({
          id: p.id,
          txCode: p.txCode,
          customerName: p.customerName,
          currency: p.currency,
          currencyAmount: p.currencyAmount,
          totalBdt: p.totalBdt,
        }));

      const splitAllocatedPurchases = (db.purchaseAllocations ?? [])
        .filter((a) => a.usdOrderId === ord.id)
        .map((a) => {
          const srcPurchase = enrichedPurchases.find((p) => p.id === a.purchaseId);
          return {
            id: a.id,
            txCode: `${srcPurchase?.txCode ?? 'CP'} (${a.allocationCode})`,
            customerName: srcPurchase?.customerName ?? 'Unknown Seller',
            currency: srcPurchase?.currency ?? 'SAR',
            currencyAmount: a.allocatedForeignAmount,
            totalBdt: a.allocatedBdtCost,
          };
        });

      const effectiveSourceCurrency = ord.sourceCurrency || 'SAR';
      const linkedPurchases = [...directLinkedPurchases, ...splitAllocatedPurchases];
      const actualSourcedSar = linkedPurchases
        .filter((p) => p.currency === 'SAR')
        .reduce((s, p) => s + p.currencyAmount, 0);
      const actualSourcedSourceAmount = linkedPurchases
        .filter((p) => p.currency === effectiveSourceCurrency)
        .reduce((s, p) => s + p.currencyAmount, 0);
      const actualSourcedCostBdt = linkedPurchases.reduce((s, p) => s + p.totalBdt, 0);

      return {
        ...ord,
        customerName: buyer?.name ?? 'Unknown Buyer',
        customerCode: buyer?.code ?? '—',
        effectiveSourceCurrency,
        orderValueBdt,
        estimatedProfitBdt,
        deliveries,
        deliveredUsd,
        remainingUsd,
        advanceAdjustments,
        advanceAdjustedBdt,
        directSettlements,
        directSettledBdt,
        orderPayments,
        directCollectedBdt,
        netOrderReceivableBdt,
        linkedPurchases,
        actualSourcedSar,
        actualSourcedSourceAmount,
        actualSourcedCostBdt,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    purchases: enrichedPurchases,
    payments: enrichedPayments,
    advances: enrichedAdvances,
    accounts: enrichedAccounts,
    usdOrders: enrichedUsdOrders,
    usdOrderPayments: enrichedUsdOrderPayments,
    customerMap,
  };
}

export function getCurrencyStockSummary(
  db: DatabaseState,
  enriched: {
    purchases: EnrichedPurchase[];
    usdOrders: EnrichedUsdOrder[];
  },
): CurrencyStockRow[] {
  const nameMap = new Map<string, string>();
  for (const c of CURRENCIES) {
    nameMap.set(c.code, c.label.split('—')[1]?.trim() || c.code);
  }
  for (const mc of db.currencies ?? []) {
    nameMap.set(mc.code, mc.name);
  }

  const codes = new Set<string>();
  for (const pur of enriched.purchases) codes.add(pur.currency);
  for (const mc of db.currencies ?? []) {
    if (mc.active) codes.add(mc.code);
  }
  if (enriched.usdOrders.length > 0) {
    codes.add('USD');
    codes.add('SAR');
  }

  const totalDeliveredUsd = enriched.usdOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((s, o) => s + o.deliveredUsd, 0);

  const rows: CurrencyStockRow[] = [];
  for (const code of codes) {
    const matching = enriched.purchases.filter((p) => p.currency === code);
    const purchasedQty = matching.reduce((s, p) => s + p.currencyAmount, 0);
    const purchasedCostBdt = matching.reduce((s, p) => s + p.totalBdt, 0);
    const allocatedQty = matching.reduce((s, p) => s + p.allocatedForeignAmount, 0);
    const avgBuyRateBdt =
      purchasedQty > 0
        ? purchasedCostBdt / purchasedQty
        : db.settings.defaultRates[code] ?? 0;

    const allocatedOrDeliveredQty =
      code === 'USD'
        ? Math.max(allocatedQty, totalDeliveredUsd)
        : allocatedQty;

    const availableQty =
      Math.round((purchasedQty - allocatedOrDeliveredQty + Number.EPSILON) * 100) / 100;

    if (purchasedQty === 0 && allocatedOrDeliveredQty === 0) continue;

    rows.push({
      currency: code,
      name: nameMap.get(code) ?? code,
      purchasedQty,
      purchasedCostBdt,
      avgBuyRateBdt,
      allocatedOrDeliveredQty,
      availableQty,
      estimatedStockValueBdt:
        Math.round((availableQty * avgBuyRateBdt + Number.EPSILON) * 100) / 100,
    });
  }

  return rows.sort((a, b) => b.purchasedCostBdt - a.purchasedCostBdt);
}

export interface CustomerSummary {
  customer: Customer;
  purchaseCount: number;
  totalCurrencyValueBdt: number;
  totalPurchaseChargeBdt: number;
  totalPurchaseBdt: number;
  totalPaidOnOwnPurchasesBdt: number;
  totalDueBdt: number;
  paidSelfBdt: number;
  paidByOthersForMeBdt: number;
  paidOnBehalfOfOthersPrincipalBdt: number;
  paidOnBehalfOfOthersChargeBdt: number;
  paidOnBehalfOfOthersCount: number;
  totalAdvanceDepositedBdt: number;
  totalDirectSettledToAdvanceBdt: number;
  totalDirectSettledToUsdOrdersBdt: number;
  totalAdvanceUsedInPurchasesBdt: number;
  totalAdvanceUsedInUsdOrdersBdt: number;
  availableAdvanceBdt: number;
  usdOrderCount: number;
  totalUsdOrdered: number;
  totalUsdDelivered: number;
  totalUsdDue: number;
  totalUsdOrderCollectedBdt: number;
  totalUsdOrderReceivableBdt: number;
}

export function getCustomerSummary(
  customer: Customer,
  purchases: EnrichedPurchase[],
  payments: EnrichedPayment[],
  advances: EnrichedCustomerAdvance[] = [],
  usdOrders: EnrichedUsdOrder[] = [],
): CustomerSummary {
  const ownPurchases = purchases.filter((p) => p.customerId === customer.id);
  const totalCurrencyValueBdt = ownPurchases.reduce((s, p) => s + p.currencyValueBdt, 0);
  const totalPurchaseChargeBdt = ownPurchases.reduce((s, p) => s + p.purchaseCharge, 0);
  const totalPurchaseBdt = ownPurchases.reduce((s, p) => s + p.totalBdt, 0);
  const totalPaidOnOwnPurchasesBdt = ownPurchases.reduce((s, p) => s + p.paidPrincipalBdt, 0);
  const totalDueBdt = ownPurchases.reduce((s, p) => s + p.dueBdt, 0);

  const paymentsForOwnPurchases = payments.filter((p) => p.buyerCustomerId === customer.id);
  const paidSelfBdt = paymentsForOwnPurchases
    .filter((p) => p.payerCustomerId === customer.id)
    .reduce((s, p) => s + p.amount, 0);
  const paidByOthersForMeBdt = paymentsForOwnPurchases
    .filter((p) => p.payerCustomerId !== customer.id)
    .reduce((s, p) => s + p.amount, 0);

  const paidOnBehalf = payments.filter(
    (p) => p.payerCustomerId === customer.id && p.buyerCustomerId !== customer.id,
  );
  const paidOnBehalfOfOthersPrincipalBdt = paidOnBehalf.reduce((s, p) => s + p.amount, 0);
  const paidOnBehalfOfOthersChargeBdt = paidOnBehalf.reduce((s, p) => s + p.charge, 0);

  const totalAdvanceDepositedBdt = advances
    .filter((a) => a.customerId === customer.id)
    .reduce((s, a) => s + a.amount, 0);
  const totalDirectSettledToAdvanceBdt = payments
    .filter(
      (p) =>
        p.payerCustomerId === customer.id &&
        p.method === 'DirectBuyer' &&
        p.directSettlementTarget !== 'usd_order',
    )
    .reduce((s, p) => s + p.amount, 0);
  const totalDirectSettledToUsdOrdersBdt = payments
    .filter(
      (p) =>
        p.payerCustomerId === customer.id &&
        p.method === 'DirectBuyer' &&
        p.directSettlementTarget === 'usd_order',
    )
    .reduce((s, p) => s + p.amount, 0);
  const totalAdvanceUsedInPurchasesBdt = payments
    .filter((p) => p.payerCustomerId === customer.id && p.method === 'Advance')
    .reduce((s, p) => s + p.totalPayment, 0);

  const ownUsdOrders = usdOrders.filter(
    (o) => o.customerId === customer.id && o.status !== 'Cancelled',
  );
  const totalAdvanceUsedInUsdOrdersBdt = usdOrders
    .filter((o) => o.customerId === customer.id)
    .reduce((s, o) => s + o.advanceAdjustedBdt, 0);

  const availableAdvanceBdt = Math.max(
    0,
    Math.round(
      (totalAdvanceDepositedBdt +
        totalDirectSettledToAdvanceBdt -
        totalAdvanceUsedInPurchasesBdt -
        totalAdvanceUsedInUsdOrdersBdt) *
        100,
    ) / 100,
  );

  const totalUsdOrdered = ownUsdOrders.reduce((s, o) => s + o.orderUsd, 0);
  const totalUsdDelivered = ownUsdOrders.reduce((s, o) => s + o.deliveredUsd, 0);
  const totalUsdDue = ownUsdOrders.reduce((s, o) => s + o.remainingUsd, 0);
  const totalUsdOrderCollectedBdt = ownUsdOrders.reduce(
    (s, o) => s + o.directCollectedBdt + o.directSettledBdt + o.advanceAdjustedBdt,
    0,
  );
  const totalUsdOrderReceivableBdt = ownUsdOrders.reduce(
    (s, o) => s + o.netOrderReceivableBdt,
    0,
  );

  return {
    customer,
    purchaseCount: ownPurchases.length,
    totalCurrencyValueBdt,
    totalPurchaseChargeBdt,
    totalPurchaseBdt,
    totalPaidOnOwnPurchasesBdt,
    totalDueBdt,
    paidSelfBdt,
    paidByOthersForMeBdt,
    paidOnBehalfOfOthersPrincipalBdt,
    paidOnBehalfOfOthersChargeBdt,
    paidOnBehalfOfOthersCount: paidOnBehalf.length,
    totalAdvanceDepositedBdt,
    totalDirectSettledToAdvanceBdt,
    totalDirectSettledToUsdOrdersBdt,
    totalAdvanceUsedInPurchasesBdt,
    totalAdvanceUsedInUsdOrdersBdt,
    availableAdvanceBdt,
    usdOrderCount: ownUsdOrders.length,
    totalUsdOrdered,
    totalUsdDelivered,
    totalUsdDue,
    totalUsdOrderCollectedBdt,
    totalUsdOrderReceivableBdt,
  };
}
