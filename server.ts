import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AccountTransfer,
  AppSettings,
  AuditLogEntry,
  CancellationReasonMaster,
  CancelledBy,
  ChargePreset,
  ChargePresetCategory,
  CurrencyCode,
  Customer,
  CustomerAdvance,
  DatabaseState,
  DayCloseAccountSnapshot,
  DayCloseRecord,
  DeskRole,
  DirectSettlementTarget,
  ExpectedPaymentPlan,
  MasterCurrency,
  OfficeExpense,
  PartyType,
  Payment,
  PaymentAccount,
  PaymentChargeMode,
  Purchase,
  PurchaseAllocation,
  StaffMember,
  UsdDelivery,
  UsdOrder,
  UsdOrderAdvanceAdjustment,
  UsdOrderPayment,
  UsdOrderStatus,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'ledger-db.json');

function createSeedUsdOrders(now: Date): UsdOrder[] {
  const dateOnly = (daysOffset: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };
  const isoAt = (daysOffset: number, hour: number, min = 0): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysOffset);
    d.setHours(hour, min, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'ord_001',
      orderCode: 'ORD-001',
      orderDate: dateOnly(0),
      customerId: 'cust_rahim',
      orderUsd: 1000,
      usdRate: 122.5,
      sourceCurrency: 'SAR',
      requiredSar: 3750,
      sarRate: 32.1,
      totalCostBdt: 120375,
      expectedPaymentPlan: 'DirectBuyer',
      notes: '1,000 USD ordered — 700 USD delivered, 300 USD remaining due',
      status: 'Processing',
      createdBy: 'Admin Desk',
      createdAt: isoAt(0, 9, 30),
      updatedAt: isoAt(0, 11, 0),
    },
    {
      id: 'ord_002',
      orderCode: 'ORD-002',
      orderDate: dateOnly(0),
      customerId: 'cust_salman',
      orderUsd: 1500,
      usdRate: 122.8,
      sourceCurrency: 'AED',
      requiredSar: 5505,
      sarRate: 32.95,
      totalCostBdt: 181389.75,
      expectedPaymentPlan: 'Bank',
      notes: 'Sourcing USD via Dubai Dirham (AED) swap desk',
      status: 'Processing',
      createdBy: 'Admin Desk',
      createdAt: isoAt(0, 10, 15),
      updatedAt: isoAt(0, 11, 5),
    },
    {
      id: 'ord_003',
      orderCode: 'ORD-003',
      orderDate: dateOnly(-1),
      customerId: 'cust_nadia',
      orderUsd: 800,
      usdRate: 122.0,
      sourceCurrency: 'SAR',
      requiredSar: 3000,
      sarRate: 31.9,
      totalCostBdt: 95700,
      expectedPaymentPlan: 'Mixed',
      notes: 'Delivered USD to buyer after SAR conversion',
      status: 'Completed',
      completionDate: dateOnly(-1),
      completedBy: 'Tariqul Islam',
      completionTime: isoAt(-1, 16, 40),
      createdBy: 'Admin Desk',
      createdAt: isoAt(-1, 10, 0),
      updatedAt: isoAt(-1, 16, 40),
    },
    {
      id: 'ord_004',
      orderCode: 'ORD-004',
      orderDate: dateOnly(-1),
      customerId: 'cust_karim',
      orderUsd: 500,
      usdRate: 121.5,
      sourceCurrency: 'SAR',
      requiredSar: 1875,
      sarRate: 32.2,
      totalCostBdt: 60375,
      expectedPaymentPlan: 'Cash',
      notes: 'Rate moved before lock-in',
      status: 'Cancelled',
      cancellationDate: dateOnly(-1),
      cancelledBy: 'Buyer',
      cancellationReason: 'Exchange rate changed',
      cancellationRemarks: 'Buyer requested hold until next week',
      createdBy: 'Admin Desk',
      createdAt: isoAt(-1, 12, 20),
      updatedAt: isoAt(-1, 14, 10),
    },
  ];
}

function createSeedDeliveries(now: Date): UsdDelivery[] {
  const dateOnly = (daysOffset: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };
  const isoAt = (daysOffset: number, hour: number, min = 0): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysOffset);
    d.setHours(hour, min, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'del_001',
      deliveryCode: 'DEL-001',
      orderId: 'ord_001',
      deliveryDate: dateOnly(0),
      deliveredUsd: 700,
      deliveredBy: 'Tariqul Islam',
      notes: 'First tranche delivered (700 USD); 300 USD remaining due',
      createdAt: isoAt(0, 11, 0),
    },
    {
      id: 'del_002',
      deliveryCode: 'DEL-002',
      orderId: 'ord_002',
      deliveryDate: dateOnly(0),
      deliveredUsd: 500,
      deliveredBy: 'Tariqul Islam',
      notes: 'Initial partial delivery (500 USD)',
      createdAt: isoAt(0, 11, 5),
    },
    {
      id: 'del_003',
      deliveryCode: 'DEL-003',
      orderId: 'ord_003',
      deliveryDate: dateOnly(-1),
      deliveredUsd: 800,
      deliveredBy: 'Tariqul Islam',
      notes: 'Full 800 USD delivered',
      createdAt: isoAt(-1, 16, 40),
    },
  ];
}

function createSeedAdvances(now: Date): CustomerAdvance[] {
  const isoAt = (daysOffset: number, hour: number, min = 0): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysOffset);
    d.setHours(hour, min, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'adv_001',
      advanceCode: 'ADV-001',
      customerId: 'cust_rahim',
      dateTime: isoAt(-1, 11, 30),
      method: 'Bank',
      accountId: 'acc_bank_city',
      amount: 50000,
      notes: 'Advance deposit for upcoming USD & currency purchases',
      createdAt: isoAt(-1, 11, 30),
    },
    {
      id: 'adv_002',
      advanceCode: 'ADV-002',
      customerId: 'cust_nadia',
      dateTime: isoAt(0, 9, 0),
      method: 'Wallet',
      accountId: 'acc_wallet_bkash',
      amount: 25000,
      notes: 'Pre-deposited advance via bKash',
      createdAt: isoAt(0, 9, 0),
    },
  ];
}

function createSeedStaffMembers(now: Date): StaffMember[] {
  const iso = now.toISOString();
  return [
    {
      id: 'stf_003',
      code: 'STF-001',
      name: 'Admin Desk (Owner)',
      role: 'Owner / Full Access',
      deskRole: 'owner',
      phone: '',
      active: true,
      createdAt: iso,
    },
    {
      id: 'stf_001',
      code: 'STF-002',
      name: 'Tariqul Islam',
      role: 'Currency Desk (SAR / AED)',
      deskRole: 'currency_desk',
      phone: '+880 1712-000111',
      active: true,
      createdAt: iso,
    },
    {
      id: 'stf_004',
      code: 'STF-003',
      name: 'Nusrat Jahan',
      role: 'USD Order Desk',
      deskRole: 'usd_desk',
      phone: '+880 1912-000333',
      active: true,
      createdAt: iso,
    },
    {
      id: 'stf_002',
      code: 'STF-004',
      name: 'Mahmudul Hasan',
      role: 'Payment & Settlement Desk',
      deskRole: 'payment_desk',
      phone: '+880 1812-000222',
      active: true,
      createdAt: iso,
    },
  ];
}

function createSeedCurrencies(defaultRates: Record<string, number>): MasterCurrency[] {
  return [
    { code: 'SAR', name: 'Saudi Riyal', defaultRateBdt: defaultRates.SAR ?? 33.5, usdConversionRate: 3.75, active: true },
    { code: 'USD', name: 'US Dollar', defaultRateBdt: defaultRates.USD ?? 121.0, usdConversionRate: 1, active: true },
    { code: 'AED', name: 'UAE Dirham', defaultRateBdt: defaultRates.AED ?? 32.95, usdConversionRate: 3.67, active: true },
  ];
}

function createSeedCancellationReasons(): CancellationReasonMaster[] {
  return [
    { id: 'cr_001', label: 'Exchange rate changed', active: true },
    { id: 'cr_002', label: 'Buyer requested hold / cancel', active: true },
    { id: 'cr_003', label: 'SAR sourcing unavailable', active: true },
    { id: 'cr_004', label: 'Payment delay / timeout', active: true },
  ];
}

function createSeedChargePresets(): ChargePreset[] {
  return [
    {
      id: 'chg_001',
      name: 'Sourcing Desk Fee',
      category: 'purchase_charge',
      defaultAmountBdt: 300,
      active: true,
    },
    {
      id: 'chg_002',
      name: 'Bank Transfer Fee',
      category: 'payment_charge',
      defaultAmountBdt: 50,
      active: true,
    },
    {
      id: 'chg_003',
      name: 'Mobile Wallet Send Fee',
      category: 'payment_charge',
      defaultAmountBdt: 100,
      active: true,
    },
    {
      id: 'chg_004',
      name: 'Desk / Courier Expense',
      category: 'expense',
      defaultAmountBdt: 150,
      active: true,
    },
  ];
}

function createSeedState(): DatabaseState {
  const now = new Date();
  const todayIso = (hoursOffset: number, minutesOffset = 0): string => {
    const d = new Date(now);
    d.setHours(10 + hoursOffset, minutesOffset, 0, 0);
    return d.toISOString();
  };
  const yesterdayIso = (hours: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    d.setHours(hours, 15, 0, 0);
    return d.toISOString();
  };

  const defaultRates: Record<CurrencyCode, number> = {
    SAR: 33.5,
    USD: 121.0,
    AED: 32.95,
  };

  const customers: Customer[] = [
    {
      id: 'cust_rahim',
      code: 'CUST-001',
      name: 'রহিম (Rahim)',
      partyType: 'Both',
      phone: '+880 1711-234567',
      address: 'Motijheel Commercial Area, Dhaka',
      notes: 'Regular SAR supplier & USD buyer',
      createdAt: yesterdayIso(9),
    },
    {
      id: 'cust_karim',
      code: 'CUST-002',
      name: 'করিম (Karim)',
      partyType: 'Both',
      phone: '+880 1819-876543',
      address: 'Gulshan-1, Dhaka',
      notes: 'Often settles third-party wallet payments',
      createdAt: yesterdayIso(9),
    },
    {
      id: 'cust_salman',
      code: 'CUST-003',
      name: 'সালমান (Salman)',
      partyType: 'Both',
      phone: '+880 1912-345678',
      address: 'Agrabad, Chattogram',
      notes: 'Dubai AED supplier & corporate USD buyer',
      createdAt: yesterdayIso(10),
    },
    {
      id: 'cust_nadia',
      code: 'CUST-004',
      name: 'নাদিয়া (Nadia)',
      partyType: 'Both',
      phone: '+880 1614-998877',
      address: 'Banani, Dhaka',
      notes: 'SAR & AED client',
      createdAt: yesterdayIso(11),
    },
  ];

  const accounts: PaymentAccount[] = [
    {
      id: 'acc_cash_main',
      name: 'Main Cash Counter',
      method: 'Cash',
      accountNumber: 'CASH-01',
      openingBalance: 250000,
      createdAt: yesterdayIso(8),
    },
    {
      id: 'acc_bank_city',
      name: 'City Bank Corporate',
      method: 'Bank',
      accountNumber: '1102-448912-001',
      openingBalance: 1200000,
      createdAt: yesterdayIso(8),
    },
    {
      id: 'acc_bank_dbbl',
      name: 'Dutch-Bangla Bank',
      method: 'Bank',
      accountNumber: '101-120-0094812',
      openingBalance: 850000,
      createdAt: yesterdayIso(8),
    },
    {
      id: 'acc_wallet_bkash',
      name: 'bKash Merchant',
      method: 'Wallet',
      accountNumber: '01700-112233',
      openingBalance: 180000,
      createdAt: yesterdayIso(8),
    },
    {
      id: 'acc_wallet_nagad',
      name: 'Nagad Business',
      method: 'Wallet',
      accountNumber: '01800-445566',
      openingBalance: 125000,
      createdAt: yesterdayIso(8),
    },
  ];

  const purchases: Purchase[] = [
    {
      id: 'pur_001',
      txCode: 'CP-001',
      dateTime: todayIso(0, 15),
      customerId: 'cust_rahim',
      currency: 'SAR',
      exchangeRate: 33.5,
      currencyAmount: 1000,
      currencyValueBdt: 33500,
      purchaseCharge: 300,
      totalBdt: 33800,
      notes: 'Morning SAR batch — settled via split Bank + Third-Party Wallet',
      createdAt: todayIso(0, 15),
    },
    {
      id: 'pur_002',
      txCode: 'CP-002',
      dateTime: todayIso(2, 30),
      customerId: 'cust_rahim',
      currency: 'USD',
      exchangeRate: 121.0,
      currencyAmount: 500,
      currencyValueBdt: 60500,
      purchaseCharge: 500,
      totalBdt: 61000,
      notes: 'Afternoon USD purchase — partial bank transfer received',
      createdAt: todayIso(2, 30),
    },
    {
      id: 'pur_003',
      txCode: 'CP-003',
      dateTime: todayIso(4, 10),
      customerId: 'cust_rahim',
      currency: 'SAR',
      exchangeRate: 33.5,
      currencyAmount: 2000,
      currencyValueBdt: 67000,
      purchaseCharge: 400,
      totalBdt: 67400,
      notes: 'Evening SAR booking — awaiting settlement',
      createdAt: todayIso(4, 10),
    },
    {
      id: 'pur_004',
      txCode: 'CP-004',
      dateTime: yesterdayIso(14),
      customerId: 'cust_salman',
      currency: 'AED',
      exchangeRate: 32.95,
      currencyAmount: 2000,
      currencyValueBdt: 65900,
      purchaseCharge: 450,
      totalBdt: 66350,
      notes: 'AED trade settlement',
      createdAt: yesterdayIso(14),
    },
    {
      id: 'pur_005',
      txCode: 'CP-005',
      dateTime: yesterdayIso(16),
      customerId: 'cust_nadia',
      currency: 'AED',
      exchangeRate: 32.95,
      currencyAmount: 1600,
      currencyValueBdt: 52720,
      purchaseCharge: 230,
      totalBdt: 52950,
      notes: 'AED trade batch',
      createdAt: yesterdayIso(16),
    },
  ];

  const payments: Payment[] = [
    {
      id: 'pay_001',
      paymentCode: 'PAY-001',
      purchaseId: 'pur_001',
      dateTime: todayIso(0, 20),
      paymentBy: 'Self',
      payerCustomerId: 'cust_rahim',
      method: 'Bank',
      accountId: 'acc_bank_city',
      amount: 20000,
      charge: 50,
      chargeMode: 'customer',
      totalPayment: 20050,
      notes: 'Bank transfer tranche 1',
      createdAt: todayIso(0, 20),
    },
    {
      id: 'pay_002',
      paymentCode: 'PAY-002',
      purchaseId: 'pur_001',
      dateTime: todayIso(0, 45),
      paymentBy: 'Other Customer',
      payerCustomerId: 'cust_karim',
      method: 'Wallet',
      accountId: 'acc_wallet_bkash',
      amount: 13800,
      charge: 100,
      chargeMode: 'customer',
      totalPayment: 13900,
      notes: 'Settled on behalf of Rahim via bKash',
      createdAt: todayIso(0, 45),
    },
    {
      id: 'pay_003',
      paymentCode: 'PAY-003',
      purchaseId: 'pur_002',
      dateTime: todayIso(2, 40),
      paymentBy: 'Self',
      payerCustomerId: 'cust_rahim',
      method: 'Bank',
      accountId: 'acc_bank_dbbl',
      amount: 35000,
      charge: 100,
      chargeMode: 'customer',
      totalPayment: 35100,
      notes: 'Partial settlement against CP-002',
      createdAt: todayIso(2, 40),
    },
    {
      id: 'pay_004',
      paymentCode: 'PAY-004',
      purchaseId: 'pur_004',
      dateTime: yesterdayIso(15),
      paymentBy: 'Self',
      payerCustomerId: 'cust_salman',
      method: 'Cash',
      accountId: 'acc_cash_main',
      amount: 66350,
      charge: 0,
      chargeMode: 'customer',
      totalPayment: 66350,
      notes: 'Full cash payment at counter',
      createdAt: yesterdayIso(15),
    },
    {
      id: 'pay_005',
      paymentCode: 'PAY-005',
      purchaseId: 'pur_005',
      dateTime: yesterdayIso(17),
      paymentBy: 'Self',
      payerCustomerId: 'cust_nadia',
      method: 'Wallet',
      accountId: 'acc_wallet_nagad',
      amount: 30000,
      charge: 150,
      chargeMode: 'customer',
      totalPayment: 30150,
      notes: 'Initial Nagad installment',
      createdAt: yesterdayIso(17),
    },
  ];

  const settings: AppSettings = {
    paymentChargeMode: 'customer',
    defaultRates,
  };

  const usdOrders = createSeedUsdOrders(now);
  const usdDeliveries = createSeedDeliveries(now);
  const advances = createSeedAdvances(now);
  const usdOrderAdjustments: UsdOrderAdvanceAdjustment[] = [];
  const usdOrderPayments: UsdOrderPayment[] = [];
  const transfers: AccountTransfer[] = [];
  const expenses: OfficeExpense[] = [];
  const dayCloses: DayCloseRecord[] = [];
  const purchaseAllocations: PurchaseAllocation[] = [];
  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud_seed_001',
      timestamp: now.toISOString(),
      action: 'SYSTEM_SEED',
      entityType: 'System',
      entityCode: 'INIT',
      actor: 'System',
      summary: 'Initialized MudraKhata ledger workspace with sample transactions',
    },
  ];
  const staffMembers = createSeedStaffMembers(now);
  const currencies = createSeedCurrencies(defaultRates);
  const cancellationReasons = createSeedCancellationReasons();
  const chargePresets = createSeedChargePresets();

  return {
    customers,
    accounts,
    purchases,
    payments,
    advances,
    usdOrders,
    usdDeliveries,
    usdOrderAdjustments,
    usdOrderPayments,
    transfers,
    expenses,
    dayCloses,
    purchaseAllocations,
    auditLogs,
    staffMembers,
    currencies,
    cancellationReasons,
    chargePresets,
    settings,
  };
}

function readDb(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    const now = new Date();
    const seedSettings = createSeedState().settings;
    const activeSettings = parsed.settings ?? seedSettings;
    const needsMigration =
      !Array.isArray(parsed.usdOrders) ||
      !Array.isArray(parsed.usdDeliveries) ||
      !Array.isArray(parsed.advances) ||
      !Array.isArray(parsed.usdOrderAdjustments) ||
      !Array.isArray(parsed.usdOrderPayments) ||
      !Array.isArray(parsed.transfers) ||
      !Array.isArray(parsed.expenses) ||
      !Array.isArray(parsed.dayCloses) ||
      !Array.isArray(parsed.purchaseAllocations) ||
      !Array.isArray(parsed.auditLogs) ||
      !Array.isArray(parsed.staffMembers) ||
      !Array.isArray(parsed.currencies) ||
      !Array.isArray(parsed.cancellationReasons) ||
      !Array.isArray(parsed.chargePresets);

    if (needsMigration) {
      const migrated: DatabaseState = {
        customers: parsed.customers ?? [],
        accounts: parsed.accounts ?? [],
        purchases: parsed.purchases ?? [],
        payments: parsed.payments ?? [],
        advances: Array.isArray(parsed.advances)
          ? parsed.advances
          : createSeedAdvances(now),
        usdOrders: Array.isArray(parsed.usdOrders)
          ? parsed.usdOrders
          : createSeedUsdOrders(now),
        usdDeliveries: Array.isArray(parsed.usdDeliveries)
          ? parsed.usdDeliveries
          : createSeedDeliveries(now),
        usdOrderAdjustments: Array.isArray(parsed.usdOrderAdjustments)
          ? parsed.usdOrderAdjustments
          : [],
        usdOrderPayments: Array.isArray(parsed.usdOrderPayments)
          ? parsed.usdOrderPayments
          : [],
        transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
        dayCloses: Array.isArray(parsed.dayCloses) ? parsed.dayCloses : [],
        purchaseAllocations: Array.isArray(parsed.purchaseAllocations)
          ? parsed.purchaseAllocations
          : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        staffMembers: Array.isArray(parsed.staffMembers)
          ? parsed.staffMembers
          : createSeedStaffMembers(now),
        currencies: Array.isArray(parsed.currencies)
          ? parsed.currencies
          : createSeedCurrencies(activeSettings.defaultRates ?? seedSettings.defaultRates),
        cancellationReasons: Array.isArray(parsed.cancellationReasons)
          ? parsed.cancellationReasons
          : createSeedCancellationReasons(),
        chargePresets: Array.isArray(parsed.chargePresets)
          ? parsed.chargePresets
          : createSeedChargePresets(),
        settings: activeSettings,
      };
      migrated.staffMembers = migrated.staffMembers.map((s) => {
        if (s.deskRole) return s;
        const lower = `${s.role} ${s.name}`.toLowerCase();
        const inferred: DeskRole = lower.includes('owner') || lower.includes('admin')
          ? 'owner'
          : lower.includes('cash') || lower.includes('payment')
            ? 'payment_desk'
            : lower.includes('usd') || lower.includes('dollar')
              ? 'usd_desk'
              : 'currency_desk';
        return { ...s, deskRole: inferred };
      });
      fs.writeFileSync(DB_FILE, JSON.stringify(migrated, null, 2), 'utf-8');
      return migrated;
    }
    const existing = parsed as DatabaseState;
    if (Array.isArray(existing.staffMembers)) {
      existing.staffMembers = existing.staffMembers.map((s) => {
        if (s.deskRole) return s;
        const lower = `${s.role} ${s.name}`.toLowerCase();
        const inferred: DeskRole = lower.includes('owner') || lower.includes('admin')
          ? 'owner'
          : lower.includes('cash') || lower.includes('payment')
            ? 'payment_desk'
            : lower.includes('usd') || lower.includes('dollar')
              ? 'usd_desk'
              : 'currency_desk';
        return { ...s, deskRole: inferred };
      });
    }
    return existing;
  } catch {
    const seed = createSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function getCustomerAvailableAdvance(db: DatabaseState, customerId: string): number {
  const deposited = (db.advances ?? [])
    .filter((a) => a.customerId === customerId)
    .reduce((s, a) => s + a.amount, 0);
  const directAdvanceCredits = (db.payments ?? [])
    .filter(
      (p) =>
        p.payerCustomerId === customerId &&
        p.method === 'DirectBuyer' &&
        p.directSettlementTarget !== 'usd_order',
    )
    .reduce((s, p) => s + p.amount, 0);
  const usedInPurchases = (db.payments ?? [])
    .filter((p) => p.payerCustomerId === customerId && p.method === 'Advance')
    .reduce((s, p) => s + p.totalPayment, 0);
  const usedInUsdOrders = (db.usdOrderAdjustments ?? [])
    .filter((a) => a.customerId === customerId)
    .reduce((s, a) => s + a.amountBdt, 0);
  return Math.max(
    0,
    Math.round(
      (deposited + directAdvanceCredits - usedInPurchases - usedInUsdOrders) * 100,
    ) / 100,
  );
}

function getUsdOrderRemainingReceivable(db: DatabaseState, orderId: string): number {
  const order = (db.usdOrders ?? []).find((o) => o.id === orderId);
  if (!order || order.status === 'Cancelled') return 0;
  const orderValueBdt =
    Math.round((order.orderUsd * order.usdRate + Number.EPSILON) * 100) / 100;
  const advanceAdjusted = (db.usdOrderAdjustments ?? [])
    .filter((a) => a.orderId === order.id)
    .reduce((s, a) => s + a.amountBdt, 0);
  const directSettled = (db.payments ?? [])
    .filter(
      (p) =>
        p.method === 'DirectBuyer' &&
        p.directSettlementTarget === 'usd_order' &&
        p.linkedUsdOrderId === order.id,
    )
    .reduce((s, p) => s + p.amount, 0);
  const directCollected = (db.usdOrderPayments ?? [])
    .filter((c) => c.orderId === order.id)
    .reduce((s, c) => s + c.amountBdt, 0);
  return Math.max(
    0,
    Math.round((orderValueBdt - advanceAdjusted - directSettled - directCollected) * 100) / 100,
  );
}

function writeDb(state: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function getActor(req: express.Request): string {
  const raw = req.header('x-staff-actor') ?? '';
  const cleaned = raw.replace(/[\r\n\t]/g, ' ').trim().slice(0, 60);
  return cleaned || 'Operator';
}

function nextCode(prefix: string, existingCodes: string[]): string {
  let maxNum = 0;
  for (const code of existingCodes) {
    const match = code.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function appendAudit(
  db: DatabaseState,
  action: string,
  entityType: string,
  entityCode: string,
  actor: string,
  summary: string,
): void {
  if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
  db.auditLogs.unshift({
    id: generateId('aud'),
    timestamp: new Date().toISOString(),
    action,
    entityType,
    entityCode,
    actor: actor.trim() || 'System',
    summary,
  });
  if (db.auditLogs.length > 300) {
    db.auditLogs = db.auditLogs.slice(0, 300);
  }
}

function getAccountLiveBalance(db: DatabaseState, accountId: string): number {
  const acc = db.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  const usdOrderCollections = (db.usdOrderPayments ?? [])
    .filter((c) => c.accountId === acc.id)
    .reduce((s, c) => s + c.amountBdt, 0);
  const advanceDeposits = (db.advances ?? [])
    .filter((a) => a.accountId === acc.id)
    .reduce((s, a) => s + a.amount, 0);
  const purchaseOutflow = db.payments
    .filter((p) => p.accountId === acc.id)
    .reduce((s, p) => s + p.amount, 0);
  const compExpense = db.payments
    .filter((p) => p.accountId === acc.id && p.chargeMode === 'company_expense')
    .reduce((s, p) => s + p.charge, 0);
  const transfersIn = (db.transfers ?? [])
    .filter((t) => t.toAccountId === acc.id)
    .reduce((s, t) => s + t.amount, 0);
  const transfersOut = (db.transfers ?? [])
    .filter((t) => t.fromAccountId === acc.id)
    .reduce((s, t) => s + t.amount + t.fee, 0);
  const expensesOut = (db.expenses ?? [])
    .filter((e) => e.accountId === acc.id)
    .reduce((s, e) => s + e.amount, 0);

  return (
    Math.round(
      (acc.openingBalance +
        usdOrderCollections +
        advanceDeposits +
        transfersIn -
        purchaseOutflow -
        compExpense -
        transfersOut -
        expensesOut +
        Number.EPSILON) *
        100,
    ) / 100
  );
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/state', (_req, res) => {
    const db = readDb();
    res.json(db);
  });

  app.post('/api/reset-demo', (_req, res) => {
    const seed = createSeedState();
    writeDb(seed);
    res.json(seed);
  });

  app.post('/api/customers', (req, res) => {
    const db = readDb();
    const { name, partyType, phone, address, notes } = req.body as {
      name?: string;
      partyType?: PartyType;
      phone?: string;
      address?: string;
      notes?: string;
    };

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Customer name is required.' });
      return;
    }

    const validPartyType: PartyType =
      partyType === 'Supplier' || partyType === 'UsdBuyer' || partyType === 'Both'
        ? partyType
        : 'Both';

    const customer: Customer = {
      id: generateId('cust'),
      code: nextCode(
        'CUST',
        db.customers.map((c) => c.code),
      ),
      name: name.trim(),
      partyType: validPartyType,
      phone: (phone ?? '').trim(),
      address: (address ?? '').trim(),
      notes: (notes ?? '').trim(),
      createdAt: new Date().toISOString(),
    };

    db.customers.push(customer);
    writeDb(db);
    res.status(201).json({ customer, state: db });
  });

  app.put('/api/customers/:id', (req, res) => {
    const db = readDb();
    const idx = db.customers.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const { name, partyType, phone, address, notes } = req.body as {
      name?: string;
      partyType?: PartyType;
      phone?: string;
      address?: string;
      notes?: string;
    };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Customer name is required.' });
      return;
    }

    const validPartyType: PartyType =
      partyType === 'Supplier' || partyType === 'UsdBuyer' || partyType === 'Both'
        ? partyType
        : db.customers[idx].partyType ?? 'Both';

    db.customers[idx] = {
      ...db.customers[idx],
      name: name.trim(),
      partyType: validPartyType,
      phone: (phone ?? '').trim(),
      address: (address ?? '').trim(),
      notes: (notes ?? '').trim(),
    };
    writeDb(db);
    res.json({ customer: db.customers[idx], state: db });
  });

  app.post('/api/accounts', (req, res) => {
    const db = readDb();
    const { name, method, accountNumber, openingBalance } = req.body as {
      name?: string;
      method?: 'Cash' | 'Bank' | 'Wallet';
      accountNumber?: string;
      openingBalance?: number;
    };

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Account name is required.' });
      return;
    }
    if (method !== 'Cash' && method !== 'Bank' && method !== 'Wallet') {
      res.status(400).json({ error: 'Valid payment method (Cash, Bank, Wallet) is required.' });
      return;
    }

    const account: PaymentAccount = {
      id: generateId('acc'),
      name: name.trim(),
      method,
      accountNumber: (accountNumber ?? '').trim(),
      openingBalance: Number.isFinite(Number(openingBalance)) ? Number(openingBalance) : 0,
      createdAt: new Date().toISOString(),
    };

    db.accounts.push(account);
    writeDb(db);
    res.status(201).json({ account, state: db });
  });

  app.post('/api/purchases', (req, res) => {
    const db = readDb();
    const body = req.body as {
      customerId?: string;
      dateTime?: string;
      currency?: CurrencyCode;
      exchangeRate?: number;
      currencyAmount?: number;
      purchaseCharge?: number;
      linkedUsdOrderId?: string;
      notes?: string;
      payments?: Array<{
        paymentBy: 'Self' | 'Other Customer';
        payerCustomerId?: string;
        method: 'Cash' | 'Bank' | 'Wallet' | 'Advance' | 'DirectBuyer';
        accountId: string;
        directSettlementTarget?: DirectSettlementTarget;
        linkedUsdOrderId?: string;
        directChannel?: 'Cash' | 'Bank' | 'Wallet';
        directReference?: string;
        amount: number;
        charge: number;
        notes?: string;
      }>;
    };

    const buyer = db.customers.find((c) => c.id === body.customerId);
    if (!buyer) {
      res.status(400).json({ error: 'Valid customer is required.' });
      return;
    }

    const linkedPurchaseOrderId = body.linkedUsdOrderId?.trim() || undefined;
    if (
      linkedPurchaseOrderId &&
      !db.usdOrders.some((o) => o.id === linkedPurchaseOrderId)
    ) {
      res.status(400).json({ error: 'Linked USD order was not found.' });
      return;
    }

    const rate = Number(body.exchangeRate);
    const currencyAmount = Number(body.currencyAmount);
    const purchaseCharge = Number(body.purchaseCharge ?? 0);

    if (!Number.isFinite(rate) || rate <= 0) {
      res.status(400).json({ error: 'Exchange rate must be greater than 0.' });
      return;
    }
    if (!Number.isFinite(currencyAmount) || currencyAmount <= 0) {
      res.status(400).json({ error: 'Currency amount must be greater than 0.' });
      return;
    }
    if (!Number.isFinite(purchaseCharge) || purchaseCharge < 0) {
      res.status(400).json({ error: 'Purchase charge cannot be negative.' });
      return;
    }

    const currencyValueBdt = Math.round((currencyAmount * rate + Number.EPSILON) * 100) / 100;
    const totalBdt = Math.round((currencyValueBdt + purchaseCharge + Number.EPSILON) * 100) / 100;

    const incomingPayments = Array.isArray(body.payments) ? body.payments : [];
    const totalPrincipal = incomingPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    if (totalPrincipal > totalBdt + 0.01) {
      res.status(400).json({ error: 'Total payment principal cannot exceed Total BDT.' });
      return;
    }

    const actor = getActor(req);
    const purchaseDate = body.dateTime ? new Date(body.dateTime).toISOString() : new Date().toISOString();
    const purchase: Purchase = {
      id: generateId('pur'),
      txCode: nextCode(
        'CP',
        db.purchases.map((p) => p.txCode),
      ),
      dateTime: purchaseDate,
      customerId: buyer.id,
      currency: body.currency ?? 'SAR',
      exchangeRate: rate,
      currencyAmount,
      currencyValueBdt,
      purchaseCharge,
      totalBdt,
      ...(linkedPurchaseOrderId ? { linkedUsdOrderId: linkedPurchaseOrderId } : {}),
      notes: (body.notes ?? '').trim(),
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };

    const chargeMode: PaymentChargeMode = db.settings.paymentChargeMode;
    const createdPayments: Payment[] = [];
    const pendingAdvanceSpend = new Map<string, number>();
    const pendingDirectAdvanceCredits = new Map<string, number>();
    const pendingOrderSettlements = new Map<string, number>();

    for (const item of incomingPayments) {
      const amount = Number(item.amount);
      const charge = Number(item.charge ?? 0);
      if (!Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Each payment amount must be greater than 0.' });
        return;
      }
      if (!Number.isFinite(charge) || charge < 0) {
        res.status(400).json({ error: 'Payment charge cannot be negative.' });
        return;
      }

      const payerId =
        item.paymentBy === 'Other Customer' ? item.payerCustomerId || '' : buyer.id;
      const payerExists = db.customers.some((c) => c.id === payerId);
      if (!payerExists) {
        res.status(400).json({ error: 'Valid payer customer is required for each payment.' });
        return;
      }

      const totalPayment =
        chargeMode === 'customer'
          ? Math.round((amount + charge + Number.EPSILON) * 100) / 100
          : amount;

      let resolvedMethod: Payment['method'] = item.method;
      let resolvedAccountId = item.accountId;
      let resolvedTarget: DirectSettlementTarget | undefined;
      let resolvedOrderId: string | undefined;

      if (item.method === 'Advance') {
        const alreadyAllocated = pendingAdvanceSpend.get(payerId) ?? 0;
        const alreadyCredited = pendingDirectAdvanceCredits.get(payerId) ?? 0;
        const availableAdv =
          getCustomerAvailableAdvance(db, payerId) + alreadyCredited - alreadyAllocated;
        if (totalPayment > availableAdv + 0.01) {
          res.status(400).json({
            error: `Insufficient advance balance. Available: ৳${availableAdv.toFixed(2)}.`,
          });
          return;
        }
        pendingAdvanceSpend.set(payerId, alreadyAllocated + totalPayment);
        resolvedAccountId = '';
      } else if (item.method === 'DirectBuyer') {
        resolvedMethod = 'DirectBuyer';
        resolvedAccountId = '';
        resolvedTarget =
          item.directSettlementTarget === 'usd_order' ? 'usd_order' : 'advance';
        if (resolvedTarget === 'usd_order') {
          const targetOrd = db.usdOrders.find((o) => o.id === item.linkedUsdOrderId);
          if (!targetOrd || targetOrd.status === 'Cancelled') {
            res.status(400).json({
              error: 'Select a valid active USD Order for direct buyer settlement.',
            });
            return;
          }
          if (targetOrd.customerId !== payerId) {
            res.status(400).json({
              error: 'Selected USD Order does not belong to the selected USD Buyer.',
            });
            return;
          }
          const alreadySettledNow = pendingOrderSettlements.get(targetOrd.id) ?? 0;
          const remainingRec =
            getUsdOrderRemainingReceivable(db, targetOrd.id) - alreadySettledNow;
          if (amount > remainingRec + 0.01) {
            res.status(400).json({
              error: `Direct settlement (৳${amount}) exceeds ${targetOrd.orderCode} remaining receivable (৳${remainingRec.toFixed(2)}).`,
            });
            return;
          }
          pendingOrderSettlements.set(targetOrd.id, alreadySettledNow + amount);
          resolvedOrderId = targetOrd.id;
        } else {
          pendingDirectAdvanceCredits.set(
            payerId,
            (pendingDirectAdvanceCredits.get(payerId) ?? 0) + amount,
          );
        }
      } else {
        const account = db.accounts.find((a) => a.id === item.accountId);
        if (!account) {
          res.status(400).json({ error: 'Valid payment account is required for each payment.' });
          return;
        }
        resolvedMethod = account.method;
        resolvedAccountId = account.id;
      }

      const payCode = nextCode('PAY', [
        ...db.payments.map((p) => p.paymentCode),
        ...createdPayments.map((p) => p.paymentCode),
      ]);

      const directChannel =
        resolvedMethod === 'DirectBuyer' &&
        (item.directChannel === 'Cash' ||
          item.directChannel === 'Bank' ||
          item.directChannel === 'Wallet')
          ? item.directChannel
          : undefined;
      const directReference =
        resolvedMethod === 'DirectBuyer' ? (item.directReference ?? '').trim() : '';

      createdPayments.push({
        id: generateId('pay'),
        paymentCode: payCode,
        purchaseId: purchase.id,
        dateTime: purchaseDate,
        paymentBy: item.paymentBy,
        payerCustomerId: payerId,
        method: resolvedMethod,
        accountId: resolvedAccountId,
        ...(resolvedTarget ? { directSettlementTarget: resolvedTarget } : {}),
        ...(resolvedOrderId ? { linkedUsdOrderId: resolvedOrderId } : {}),
        ...(directChannel ? { directChannel } : {}),
        ...(directReference ? { directReference } : {}),
        amount,
        charge,
        chargeMode,
        totalPayment,
        notes: (item.notes ?? '').trim(),
        createdBy: actor,
        createdAt: new Date().toISOString(),
      });
    }

    db.purchases.push(purchase);
    db.payments.push(...createdPayments);
    appendAudit(
      db,
      'PURCHASE_CREATED',
      'Purchase',
      purchase.txCode,
      actor,
      `${buyer.name} · ${purchase.currencyAmount} ${purchase.currency} @ ${purchase.exchangeRate} (Total ৳${purchase.totalBdt})`,
    );
    writeDb(db);

    res.status(201).json({ purchase, payments: createdPayments, state: db });
  });

  app.post('/api/payments', (req, res) => {
    const db = readDb();
    const actor = getActor(req);
    const body = req.body as {
      purchaseId?: string;
      dateTime?: string;
      paymentBy?: 'Self' | 'Other Customer';
      payerCustomerId?: string;
      method?: 'Cash' | 'Bank' | 'Wallet' | 'Advance' | 'DirectBuyer';
      accountId?: string;
      directSettlementTarget?: DirectSettlementTarget;
      linkedUsdOrderId?: string;
      directChannel?: 'Cash' | 'Bank' | 'Wallet';
      directReference?: string;
      amount?: number;
      charge?: number;
      notes?: string;
    };

    const purchase = db.purchases.find((p) => p.id === body.purchaseId);
    if (!purchase) {
      res.status(404).json({ error: 'Purchase transaction not found.' });
      return;
    }

    const existingPaid = db.payments
      .filter((p) => p.purchaseId === purchase.id)
      .reduce((sum, p) => sum + p.amount, 0);
    const remainingDue = Math.max(0, Math.round((purchase.totalBdt - existingPaid) * 100) / 100);

    const amount = Number(body.amount);
    const charge = Number(body.charge ?? 0);

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than 0.' });
      return;
    }
    if (amount > remainingDue + 0.01) {
      res.status(400).json({
        error: `Payment amount (${amount}) exceeds remaining due (${remainingDue}).`,
      });
      return;
    }
    if (!Number.isFinite(charge) || charge < 0) {
      res.status(400).json({ error: 'Payment charge cannot be negative.' });
      return;
    }

    const paymentBy = body.paymentBy === 'Other Customer' ? 'Other Customer' : 'Self';
    const payerCustomerId =
      paymentBy === 'Other Customer' ? body.payerCustomerId || '' : purchase.customerId;
    if (!db.customers.some((c) => c.id === payerCustomerId)) {
      res.status(400).json({ error: 'Valid payer customer is required.' });
      return;
    }

    const chargeMode = db.settings.paymentChargeMode;
    const totalPayment =
      chargeMode === 'customer'
        ? Math.round((amount + charge + Number.EPSILON) * 100) / 100
        : amount;

    let resolvedMethod: Payment['method'] = 'Bank';
    let resolvedAccountId = '';
    let resolvedTarget: DirectSettlementTarget | undefined;
    let resolvedOrderId: string | undefined;

    if (body.method === 'Advance') {
      const availableAdv = getCustomerAvailableAdvance(db, payerCustomerId);
      if (totalPayment > availableAdv + 0.01) {
        res.status(400).json({
          error: `Insufficient advance balance. Available: ৳${availableAdv.toFixed(2)}.`,
        });
        return;
      }
      resolvedMethod = 'Advance';
      resolvedAccountId = '';
    } else if (body.method === 'DirectBuyer') {
      resolvedMethod = 'DirectBuyer';
      resolvedAccountId = '';
      resolvedTarget =
        body.directSettlementTarget === 'usd_order' ? 'usd_order' : 'advance';
      if (resolvedTarget === 'usd_order') {
        const targetOrd = db.usdOrders.find((o) => o.id === body.linkedUsdOrderId);
        if (!targetOrd || targetOrd.status === 'Cancelled') {
          res.status(400).json({
            error: 'Select a valid active USD Order for direct buyer settlement.',
          });
          return;
        }
        if (targetOrd.customerId !== payerCustomerId) {
          res.status(400).json({
            error: 'Selected USD Order does not belong to the selected USD Buyer.',
          });
          return;
        }
        const remainingRec = getUsdOrderRemainingReceivable(db, targetOrd.id);
        if (amount > remainingRec + 0.01) {
          res.status(400).json({
            error: `Direct settlement (৳${amount}) exceeds ${targetOrd.orderCode} remaining receivable (৳${remainingRec.toFixed(2)}).`,
          });
          return;
        }
        resolvedOrderId = targetOrd.id;
      }
    } else {
      const account = db.accounts.find((a) => a.id === body.accountId);
      if (!account) {
        res.status(400).json({ error: 'Valid payment account is required.' });
        return;
      }
      resolvedMethod = account.method;
      resolvedAccountId = account.id;
    }

    const directChannel =
      resolvedMethod === 'DirectBuyer' &&
      (body.directChannel === 'Cash' ||
        body.directChannel === 'Bank' ||
        body.directChannel === 'Wallet')
        ? body.directChannel
        : undefined;
    const directReference =
      resolvedMethod === 'DirectBuyer' ? (body.directReference ?? '').trim() : '';

    const payment: Payment = {
      id: generateId('pay'),
      paymentCode: nextCode(
        'PAY',
        db.payments.map((p) => p.paymentCode),
      ),
      purchaseId: purchase.id,
      dateTime: body.dateTime ? new Date(body.dateTime).toISOString() : new Date().toISOString(),
      paymentBy,
      payerCustomerId,
      method: resolvedMethod,
      accountId: resolvedAccountId,
      ...(resolvedTarget ? { directSettlementTarget: resolvedTarget } : {}),
      ...(resolvedOrderId ? { linkedUsdOrderId: resolvedOrderId } : {}),
      ...(directChannel ? { directChannel } : {}),
      ...(directReference ? { directReference } : {}),
      amount,
      charge,
      chargeMode,
      totalPayment,
      notes: (body.notes ?? '').trim(),
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };

    db.payments.push(payment);
    appendAudit(
      db,
      'PAYMENT_RECORDED',
      'Payment',
      payment.paymentCode,
      actor,
      `${payment.method}${directChannel ? ` (${directChannel})` : ''} ৳${payment.amount} on ${purchase.txCode}`,
    );
    writeDb(db);
    res.status(201).json({ payment, state: db });
  });

  app.post('/api/advances', (req, res) => {
    const db = readDb();
    const body = req.body as {
      customerId?: string;
      dateTime?: string;
      accountId?: string;
      amount?: number;
      notes?: string;
    };

    const customer = db.customers.find((c) => c.id === body.customerId);
    if (!customer) {
      res.status(400).json({ error: 'Valid customer is required.' });
      return;
    }
    const account = db.accounts.find((a) => a.id === body.accountId);
    if (!account) {
      res.status(400).json({ error: 'Valid Cash, Bank, or Wallet account is required.' });
      return;
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Advance amount must be greater than 0.' });
      return;
    }

    const actor = getActor(req);
    const advance: CustomerAdvance = {
      id: generateId('adv'),
      advanceCode: nextCode(
        'ADV',
        db.advances.map((a) => a.advanceCode),
      ),
      customerId: customer.id,
      dateTime: body.dateTime ? new Date(body.dateTime).toISOString() : new Date().toISOString(),
      method: account.method,
      accountId: account.id,
      amount: Math.round((amount + Number.EPSILON) * 100) / 100,
      notes: (body.notes ?? '').trim(),
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };

    db.advances.push(advance);
    appendAudit(
      db,
      'ADVANCE_DEPOSITED',
      'Advance',
      advance.advanceCode,
      actor,
      `${customer.name} deposited ৳${advance.amount} into ${account.name}`,
    );
    writeDb(db);
    res.status(201).json({ advance, state: db });
  });

  app.post('/api/usd-orders', (req, res) => {
    const db = readDb();
    const actor = getActor(req);
    const body = req.body as {
      orderDate?: string;
      customerId?: string;
      orderUsd?: number;
      usdRate?: number;
      sourceCurrency?: CurrencyCode;
      requiredSar?: number;
      sarRate?: number;
      totalCostBdt?: number;
      expectedPaymentPlan?: ExpectedPaymentPlan;
      notes?: string;
      status?: UsdOrderStatus;
    };

    const customer = db.customers.find((c) => c.id === body.customerId);
    if (!customer) {
      res.status(400).json({ error: 'Valid Customer / Buyer is required.' });
      return;
    }

    const orderUsd = Number(body.orderUsd);
    const usdRate = Number(body.usdRate);
    const requiredSar = Number(body.requiredSar);
    const sarRate = Number(body.sarRate);
    const totalCostBdt = Number(body.totalCostBdt);
    const sourceCurrency = (body.sourceCurrency ?? 'SAR').trim().toUpperCase() || 'SAR';
    const expectedPaymentPlan: ExpectedPaymentPlan =
      body.expectedPaymentPlan === 'Cash' ||
      body.expectedPaymentPlan === 'Bank' ||
      body.expectedPaymentPlan === 'Wallet' ||
      body.expectedPaymentPlan === 'DirectBuyer' ||
      body.expectedPaymentPlan === 'Mixed'
        ? body.expectedPaymentPlan
        : 'Mixed';

    if (!Number.isFinite(orderUsd) || orderUsd <= 0) {
      res.status(400).json({ error: 'Order USD must be greater than 0.' });
      return;
    }
    if (!Number.isFinite(usdRate) || usdRate <= 0) {
      res.status(400).json({ error: 'USD Rate (BDT) must be greater than 0.' });
      return;
    }
    if (!Number.isFinite(requiredSar) || requiredSar < 0) {
      res.status(400).json({ error: `Required ${sourceCurrency} cannot be negative.` });
      return;
    }
    if (!Number.isFinite(sarRate) || sarRate < 0) {
      res.status(400).json({ error: `${sourceCurrency} Rate (BDT) cannot be negative.` });
      return;
    }
    if (!Number.isFinite(totalCostBdt) || totalCostBdt < 0) {
      res.status(400).json({ error: 'Total Cost (BDT) cannot be negative.' });
      return;
    }

    const initialStatus: UsdOrderStatus =
      body.status === 'Processing' ? 'Processing' : 'Pending';
    const nowIso = new Date().toISOString();

    const order: UsdOrder = {
      id: generateId('ord'),
      orderCode: nextCode(
        'ORD',
        db.usdOrders.map((o) => o.orderCode),
      ),
      orderDate: (body.orderDate || nowIso.slice(0, 10)).trim(),
      customerId: customer.id,
      orderUsd,
      usdRate,
      sourceCurrency,
      requiredSar,
      sarRate,
      totalCostBdt: Math.round((totalCostBdt + Number.EPSILON) * 100) / 100,
      expectedPaymentPlan,
      notes: (body.notes ?? '').trim(),
      status: initialStatus,
      createdBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.usdOrders.push(order);
    appendAudit(
      db,
      'USD_ORDER_CREATED',
      'USD Order',
      order.orderCode,
      actor,
      `${customer.name} ordered $${order.orderUsd} @ ৳${order.usdRate} (Src ${order.requiredSar} ${sourceCurrency} · Plan: ${expectedPaymentPlan})`,
    );
    writeDb(db);
    res.status(201).json({ order, state: db });
  });

  app.put('/api/usd-orders/:id', (req, res) => {
    const db = readDb();
    const idx = db.usdOrders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'USD order not found.' });
      return;
    }

    const body = req.body as {
      orderDate?: string;
      customerId?: string;
      orderUsd?: number;
      usdRate?: number;
      sourceCurrency?: CurrencyCode;
      requiredSar?: number;
      sarRate?: number;
      totalCostBdt?: number;
      expectedPaymentPlan?: ExpectedPaymentPlan;
      notes?: string;
    };

    const customer = db.customers.find((c) => c.id === body.customerId);
    if (!customer) {
      res.status(400).json({ error: 'Valid Customer / Buyer is required.' });
      return;
    }

    const orderUsd = Number(body.orderUsd);
    const usdRate = Number(body.usdRate);
    const requiredSar = Number(body.requiredSar);
    const sarRate = Number(body.sarRate);
    const totalCostBdt = Number(body.totalCostBdt);
    const sourceCurrency =
      (body.sourceCurrency ?? db.usdOrders[idx].sourceCurrency ?? 'SAR').trim().toUpperCase() ||
      'SAR';
    const expectedPaymentPlan: ExpectedPaymentPlan =
      body.expectedPaymentPlan === 'Cash' ||
      body.expectedPaymentPlan === 'Bank' ||
      body.expectedPaymentPlan === 'Wallet' ||
      body.expectedPaymentPlan === 'DirectBuyer' ||
      body.expectedPaymentPlan === 'Mixed'
        ? body.expectedPaymentPlan
        : db.usdOrders[idx].expectedPaymentPlan ?? 'Mixed';

    if (!Number.isFinite(orderUsd) || orderUsd <= 0 || !Number.isFinite(usdRate) || usdRate <= 0) {
      res.status(400).json({ error: 'Order USD and USD Rate must be greater than 0.' });
      return;
    }
    if (
      !Number.isFinite(requiredSar) ||
      requiredSar < 0 ||
      !Number.isFinite(sarRate) ||
      sarRate < 0 ||
      !Number.isFinite(totalCostBdt) ||
      totalCostBdt < 0
    ) {
      res.status(400).json({ error: 'Source currency and Cost values cannot be negative.' });
      return;
    }

    db.usdOrders[idx] = {
      ...db.usdOrders[idx],
      orderDate: (body.orderDate || db.usdOrders[idx].orderDate).trim(),
      customerId: customer.id,
      orderUsd,
      usdRate,
      sourceCurrency,
      requiredSar,
      sarRate,
      totalCostBdt: Math.round((totalCostBdt + Number.EPSILON) * 100) / 100,
      expectedPaymentPlan,
      notes: (body.notes ?? '').trim(),
      updatedAt: new Date().toISOString(),
    };

    writeDb(db);
    res.json({ order: db.usdOrders[idx], state: db });
  });

  app.patch('/api/usd-orders/:id/status', (req, res) => {
    const db = readDb();
    const idx = db.usdOrders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'USD order not found.' });
      return;
    }

    const body = req.body as {
      status?: UsdOrderStatus;
      completionDate?: string;
      completedBy?: string;
      cancellationDate?: string;
      cancelledBy?: CancelledBy;
      cancellationReason?: string;
      cancellationRemarks?: string;
    };

    const nextStatus = body.status;
    if (
      nextStatus !== 'Pending' &&
      nextStatus !== 'Processing' &&
      nextStatus !== 'Completed' &&
      nextStatus !== 'Cancelled'
    ) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const existing = db.usdOrders[idx];
    const nowIso = new Date().toISOString();

    if (nextStatus === 'Completed') {
      if (!body.completionDate || !body.completionDate.trim()) {
        res.status(400).json({ error: 'Completion Date is required.' });
        return;
      }
      if (!body.completedBy || !body.completedBy.trim()) {
        res.status(400).json({ error: 'Completed By is required.' });
        return;
      }
      db.usdOrders[idx] = {
        ...existing,
        status: 'Completed',
        completionDate: body.completionDate.trim(),
        completedBy: body.completedBy.trim(),
        completionTime: nowIso,
        cancellationDate: undefined,
        cancelledBy: undefined,
        cancellationReason: undefined,
        cancellationRemarks: undefined,
        updatedAt: nowIso,
      };
    } else if (nextStatus === 'Cancelled') {
      if (!body.cancellationDate || !body.cancellationDate.trim()) {
        res.status(400).json({ error: 'Cancellation Date is required.' });
        return;
      }
      if (body.cancelledBy !== 'Buyer' && body.cancelledBy !== 'Seller') {
        res.status(400).json({ error: 'Cancelled By must be Buyer or Seller.' });
        return;
      }
      if (!body.cancellationReason || !body.cancellationReason.trim()) {
        res.status(400).json({ error: 'Cancellation Reason is required.' });
        return;
      }
      db.usdOrders[idx] = {
        ...existing,
        status: 'Cancelled',
        cancellationDate: body.cancellationDate.trim(),
        cancelledBy: body.cancelledBy,
        cancellationReason: body.cancellationReason.trim(),
        cancellationRemarks: (body.cancellationRemarks ?? '').trim(),
        completionDate: undefined,
        completedBy: undefined,
        completionTime: undefined,
        updatedAt: nowIso,
      };
    } else {
      db.usdOrders[idx] = {
        ...existing,
        status: nextStatus,
        completionDate: undefined,
        completedBy: undefined,
        completionTime: undefined,
        cancellationDate: undefined,
        cancelledBy: undefined,
        cancellationReason: undefined,
        cancellationRemarks: undefined,
        updatedAt: nowIso,
      };
    }

    appendAudit(
      db,
      'USD_ORDER_STATUS',
      'USD Order',
      db.usdOrders[idx].orderCode,
      body.completedBy?.trim() || body.cancelledBy || 'Operator',
      `Status changed to ${nextStatus}${nextStatus === 'Cancelled' && body.cancellationReason ? ` (${body.cancellationReason})` : ''}`,
    );
    writeDb(db);
    res.json({ order: db.usdOrders[idx], state: db });
  });

  app.post('/api/usd-orders/:id/deliveries', (req, res) => {
    const db = readDb();
    const idx = db.usdOrders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'USD order not found.' });
      return;
    }

    const order = db.usdOrders[idx];
    if (order.status === 'Cancelled') {
      res.status(400).json({ error: 'Cannot deliver USD on a cancelled order.' });
      return;
    }

    const body = req.body as {
      deliveryDate?: string;
      deliveredUsd?: number;
      deliveredBy?: string;
      notes?: string;
    };

    const deliveredUsd = Number(body.deliveredUsd);
    if (!Number.isFinite(deliveredUsd) || deliveredUsd <= 0) {
      res.status(400).json({ error: 'Delivered USD must be greater than 0.' });
      return;
    }

    const alreadyDelivered = db.usdDeliveries
      .filter((d) => d.orderId === order.id)
      .reduce((s, d) => s + d.deliveredUsd, 0);
    const remainingUsd = Math.max(
      0,
      Math.round((order.orderUsd - alreadyDelivered) * 100) / 100,
    );

    if (deliveredUsd > remainingUsd + 0.01) {
      res.status(400).json({
        error: `Delivered USD ($${deliveredUsd}) exceeds remaining due ($${remainingUsd}).`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const deliveryDate = (body.deliveryDate || nowIso.slice(0, 10)).trim();
    const deliveredBy = (body.deliveredBy || 'System Operator').trim();

    const delivery: UsdDelivery = {
      id: generateId('del'),
      deliveryCode: nextCode(
        'DEL',
        db.usdDeliveries.map((d) => d.deliveryCode),
      ),
      orderId: order.id,
      deliveryDate,
      deliveredUsd: Math.round((deliveredUsd + Number.EPSILON) * 100) / 100,
      deliveredBy,
      notes: (body.notes ?? '').trim(),
      createdAt: nowIso,
    };

    db.usdDeliveries.push(delivery);

    const newTotalDelivered = alreadyDelivered + delivery.deliveredUsd;
    if (newTotalDelivered >= order.orderUsd - 0.01) {
      db.usdOrders[idx] = {
        ...order,
        status: 'Completed',
        completionDate: deliveryDate,
        completedBy: deliveredBy,
        completionTime: nowIso,
        updatedAt: nowIso,
      };
    } else if (order.status === 'Pending') {
      db.usdOrders[idx] = {
        ...order,
        status: 'Processing',
        updatedAt: nowIso,
      };
    } else {
      db.usdOrders[idx] = {
        ...order,
        updatedAt: nowIso,
      };
    }

    appendAudit(
      db,
      'USD_DELIVERED',
      'USD Delivery',
      delivery.deliveryCode,
      deliveredBy,
      `Delivered $${delivery.deliveredUsd} for ${order.orderCode}`,
    );
    writeDb(db);
    res.status(201).json({ delivery, order: db.usdOrders[idx], state: db });
  });

  app.post('/api/usd-orders/:id/adjust-advance', (req, res) => {
    const db = readDb();
    const order = db.usdOrders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'USD order not found.' });
      return;
    }
    if (order.status === 'Cancelled') {
      res.status(400).json({ error: 'Cannot adjust advance on a cancelled order.' });
      return;
    }

    const body = req.body as {
      amountBdt?: number;
      notes?: string;
    };
    const amountBdt = Number(body.amountBdt);
    if (!Number.isFinite(amountBdt) || amountBdt <= 0) {
      res.status(400).json({ error: 'Adjustment amount must be greater than 0.' });
      return;
    }

    const availableAdv = getCustomerAvailableAdvance(db, order.customerId);
    if (amountBdt > availableAdv + 0.01) {
      res.status(400).json({
        error: `Insufficient advance balance. Available: ৳${availableAdv.toFixed(2)}.`,
      });
      return;
    }

    const remainingReceivable = getUsdOrderRemainingReceivable(db, order.id);

    if (amountBdt > remainingReceivable + 0.01) {
      res.status(400).json({
        error: `Adjustment exceeds remaining order value (৳${remainingReceivable.toFixed(2)}).`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const adjustment: UsdOrderAdvanceAdjustment = {
      id: generateId('adj'),
      adjustmentCode: nextCode(
        'ADJ',
        db.usdOrderAdjustments.map((a) => a.adjustmentCode),
      ),
      orderId: order.id,
      customerId: order.customerId,
      dateTime: nowIso,
      amountBdt: Math.round((amountBdt + Number.EPSILON) * 100) / 100,
      notes: (body.notes ?? '').trim(),
      createdAt: nowIso,
    };

    db.usdOrderAdjustments.push(adjustment);
    appendAudit(
      db,
      'USD_ADVANCE_ADJUSTED',
      'USD Order',
      order.orderCode,
      getActor(req),
      `Adjusted ৳${adjustment.amountBdt} from buyer advance`,
    );
    writeDb(db);
    res.status(201).json({ adjustment, state: db });
  });

  app.post('/api/usd-orders/:id/payments', (req, res) => {
    const db = readDb();
    const actor = getActor(req);
    const order = db.usdOrders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'USD order not found.' });
      return;
    }
    if (order.status === 'Cancelled') {
      res.status(400).json({ error: 'Cannot collect payment on a cancelled order.' });
      return;
    }

    const body = req.body as {
      dateTime?: string;
      accountId?: string;
      amountBdt?: number;
      charge?: number;
      notes?: string;
    };

    const account = db.accounts.find((a) => a.id === body.accountId);
    if (!account) {
      res.status(400).json({ error: 'Valid Cash, Bank, or Wallet account is required.' });
      return;
    }

    const amountBdt = Number(body.amountBdt);
    const charge = Number(body.charge ?? 0);
    if (!Number.isFinite(amountBdt) || amountBdt <= 0) {
      res.status(400).json({ error: 'Collection amount must be greater than 0.' });
      return;
    }
    if (!Number.isFinite(charge) || charge < 0) {
      res.status(400).json({ error: 'Charge cannot be negative.' });
      return;
    }

    const remainingReceivable = getUsdOrderRemainingReceivable(db, order.id);
    if (amountBdt > remainingReceivable + 0.01) {
      res.status(400).json({
        error: `Amount (৳${amountBdt}) exceeds remaining order receivable (৳${remainingReceivable.toFixed(2)}).`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    if (!Array.isArray(db.usdOrderPayments)) db.usdOrderPayments = [];
    const orderPayment: UsdOrderPayment = {
      id: generateId('col'),
      collectionCode: nextCode(
        'COL',
        db.usdOrderPayments.map((c) => c.collectionCode),
      ),
      orderId: order.id,
      customerId: order.customerId,
      dateTime: body.dateTime ? new Date(body.dateTime).toISOString() : nowIso,
      method: account.method,
      accountId: account.id,
      amountBdt: Math.round((amountBdt + Number.EPSILON) * 100) / 100,
      charge: Math.round((charge + Number.EPSILON) * 100) / 100,
      notes: (body.notes ?? '').trim(),
      createdBy: actor,
      createdAt: nowIso,
    };

    db.usdOrderPayments.push(orderPayment);
    const buyer = db.customers.find((c) => c.id === order.customerId);
    appendAudit(
      db,
      'USD_PAYMENT_COLLECTED',
      'USD Collection',
      orderPayment.collectionCode,
      actor,
      `Collected ৳${orderPayment.amountBdt} (${account.method} · ${account.name}) from ${buyer?.name ?? 'Buyer'} for ${order.orderCode}`,
    );
    writeDb(db);
    res.status(201).json({ orderPayment, state: db });
  });

  app.put('/api/settings', (req, res) => {
    const db = readDb();
    const body = req.body as Partial<AppSettings>;
    if (
      body.paymentChargeMode === 'customer' ||
      body.paymentChargeMode === 'company_expense'
    ) {
      db.settings.paymentChargeMode = body.paymentChargeMode;
    }
    if (body.defaultRates && typeof body.defaultRates === 'object') {
      db.settings.defaultRates = {
        ...db.settings.defaultRates,
        ...body.defaultRates,
      };
      for (const cur of db.currencies) {
        if (body.defaultRates[cur.code] !== undefined) {
          cur.defaultRateBdt = Number(body.defaultRates[cur.code]) || cur.defaultRateBdt;
        }
      }
    }
    writeDb(db);
    res.json({ settings: db.settings, state: db });
  });

  app.put('/api/accounts/:id', (req, res) => {
    const db = readDb();
    const acc = db.accounts.find((a) => a.id === req.params.id);
    if (!acc) {
      res.status(404).json({ error: 'Payment account not found.' });
      return;
    }
    const body = req.body as {
      name?: string;
      method?: 'Cash' | 'Bank' | 'Wallet';
      accountNumber?: string;
      openingBalance?: number;
    };
    if (body.name !== undefined) {
      if (!body.name.trim()) {
        res.status(400).json({ error: 'Account name cannot be empty.' });
        return;
      }
      acc.name = body.name.trim();
    }
    if (body.method === 'Cash' || body.method === 'Bank' || body.method === 'Wallet') {
      acc.method = body.method;
    }
    if (body.accountNumber !== undefined) {
      acc.accountNumber = body.accountNumber.trim();
    }
    if (body.openingBalance !== undefined) {
      acc.openingBalance = Math.max(0, Number(body.openingBalance) || 0);
    }
    writeDb(db);
    res.json({ account: acc, state: db });
  });

  app.post('/api/master/staff', (req, res) => {
    const db = readDb();
    const body = req.body as {
      name?: string;
      role?: string;
      deskRole?: DeskRole;
      phone?: string;
    };
    if (!body.name || !body.name.trim()) {
      res.status(400).json({ error: 'Staff / operator name is required.' });
      return;
    }
    const deskRole: DeskRole =
      body.deskRole === 'owner' ||
      body.deskRole === 'currency_desk' ||
      body.deskRole === 'usd_desk' ||
      body.deskRole === 'payment_desk'
        ? body.deskRole
        : 'currency_desk';
    const staff: StaffMember = {
      id: generateId('stf'),
      code: nextCode(
        'STF',
        db.staffMembers.map((s) => s.code),
      ),
      name: body.name.trim(),
      role: (body.role ?? 'Operator').trim() || 'Operator',
      deskRole,
      phone: (body.phone ?? '').trim(),
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.staffMembers.push(staff);
    writeDb(db);
    res.status(201).json({ staff, state: db });
  });

  app.patch('/api/master/staff/:id', (req, res) => {
    const db = readDb();
    const staff = db.staffMembers.find((s) => s.id === req.params.id);
    if (!staff) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    const body = req.body as Partial<
      Pick<StaffMember, 'name' | 'role' | 'deskRole' | 'phone' | 'active'>
    >;
    if (body.name !== undefined && body.name.trim()) staff.name = body.name.trim();
    if (body.role !== undefined && body.role.trim()) staff.role = body.role.trim();
    if (
      body.deskRole === 'owner' ||
      body.deskRole === 'currency_desk' ||
      body.deskRole === 'usd_desk' ||
      body.deskRole === 'payment_desk'
    ) {
      staff.deskRole = body.deskRole;
    }
    if (body.phone !== undefined) staff.phone = body.phone.trim();
    if (typeof body.active === 'boolean') staff.active = body.active;
    writeDb(db);
    res.json({ staff, state: db });
  });

  app.post('/api/master/currencies', (req, res) => {
    const db = readDb();
    const body = req.body as {
      code?: string;
      name?: string;
      defaultRateBdt?: number;
      usdConversionRate?: number;
    };
    const code = (body.code ?? '').trim().toUpperCase();
    if (!code || code.length > 6) {
      res.status(400).json({ error: 'Valid currency code (e.g. BHD, SAR) is required.' });
      return;
    }
    if (db.currencies.some((c) => c.code.toUpperCase() === code)) {
      res.status(409).json({ error: `Currency ${code} already exists.` });
      return;
    }
    const defaultRateBdt = Math.max(0, Number(body.defaultRateBdt) || 0);
    if (defaultRateBdt <= 0) {
      res.status(400).json({ error: 'Default rate (BDT) must be greater than zero.' });
      return;
    }
    const currency: MasterCurrency = {
      code,
      name: (body.name ?? code).trim() || code,
      defaultRateBdt,
      usdConversionRate:
        body.usdConversionRate && Number(body.usdConversionRate) > 0
          ? Number(body.usdConversionRate)
          : undefined,
      active: true,
    };
    db.currencies.push(currency);
    db.settings.defaultRates[code] = defaultRateBdt;
    writeDb(db);
    res.status(201).json({ currency, state: db });
  });

  app.patch('/api/master/currencies/:code', (req, res) => {
    const db = readDb();
    const targetCode = decodeURIComponent(req.params.code).toUpperCase();
    const currency = db.currencies.find((c) => c.code.toUpperCase() === targetCode);
    if (!currency) {
      res.status(404).json({ error: 'Currency not found.' });
      return;
    }
    const body = req.body as Partial<
      Pick<MasterCurrency, 'name' | 'defaultRateBdt' | 'usdConversionRate' | 'active'>
    >;
    if (body.name !== undefined && body.name.trim()) currency.name = body.name.trim();
    if (body.defaultRateBdt !== undefined && Number(body.defaultRateBdt) > 0) {
      currency.defaultRateBdt = Number(body.defaultRateBdt);
      db.settings.defaultRates[currency.code] = currency.defaultRateBdt;
    }
    if (body.usdConversionRate !== undefined) {
      currency.usdConversionRate =
        Number(body.usdConversionRate) > 0 ? Number(body.usdConversionRate) : undefined;
    }
    if (typeof body.active === 'boolean') currency.active = body.active;
    writeDb(db);
    res.json({ currency, state: db });
  });

  app.post('/api/master/cancellation-reasons', (req, res) => {
    const db = readDb();
    const body = req.body as { label?: string };
    if (!body.label || !body.label.trim()) {
      res.status(400).json({ error: 'Cancellation reason label is required.' });
      return;
    }
    const reason: CancellationReasonMaster = {
      id: generateId('cr'),
      label: body.label.trim(),
      active: true,
    };
    db.cancellationReasons.push(reason);
    writeDb(db);
    res.status(201).json({ reason, state: db });
  });

  app.patch('/api/master/cancellation-reasons/:id', (req, res) => {
    const db = readDb();
    const reason = db.cancellationReasons.find((r) => r.id === req.params.id);
    if (!reason) {
      res.status(404).json({ error: 'Cancellation reason not found.' });
      return;
    }
    const body = req.body as Partial<Pick<CancellationReasonMaster, 'label' | 'active'>>;
    if (body.label !== undefined && body.label.trim()) reason.label = body.label.trim();
    if (typeof body.active === 'boolean') reason.active = body.active;
    writeDb(db);
    res.json({ reason, state: db });
  });

  app.post('/api/master/charge-presets', (req, res) => {
    const db = readDb();
    const body = req.body as {
      name?: string;
      category?: ChargePresetCategory;
      defaultAmountBdt?: number;
    };
    if (!body.name || !body.name.trim()) {
      res.status(400).json({ error: 'Charge preset name is required.' });
      return;
    }
    const category: ChargePresetCategory =
      body.category === 'purchase_charge' ||
      body.category === 'payment_charge' ||
      body.category === 'expense'
        ? body.category
        : 'payment_charge';
    const preset: ChargePreset = {
      id: generateId('chg'),
      name: body.name.trim(),
      category,
      defaultAmountBdt: Math.max(0, Number(body.defaultAmountBdt) || 0),
      active: true,
    };
    db.chargePresets.push(preset);
    writeDb(db);
    res.status(201).json({ preset, state: db });
  });

  app.patch('/api/master/charge-presets/:id', (req, res) => {
    const db = readDb();
    const preset = db.chargePresets.find((p) => p.id === req.params.id);
    if (!preset) {
      res.status(404).json({ error: 'Charge preset not found.' });
      return;
    }
    const body = req.body as Partial<
      Pick<ChargePreset, 'name' | 'category' | 'defaultAmountBdt' | 'active'>
    >;
    if (body.name !== undefined && body.name.trim()) preset.name = body.name.trim();
    if (
      body.category === 'purchase_charge' ||
      body.category === 'payment_charge' ||
      body.category === 'expense'
    ) {
      preset.category = body.category;
    }
    if (body.defaultAmountBdt !== undefined) {
      preset.defaultAmountBdt = Math.max(0, Number(body.defaultAmountBdt) || 0);
    }
    if (typeof body.active === 'boolean') preset.active = body.active;
    writeDb(db);
    res.json({ preset, state: db });
  });

  app.post('/api/transfers', (req, res) => {
    const db = readDb();
    const body = req.body as {
      dateTime?: string;
      fromAccountId?: string;
      toAccountId?: string;
      amount?: number;
      fee?: number;
      notes?: string;
    };

    const fromAcc = db.accounts.find((a) => a.id === body.fromAccountId);
    const toAcc = db.accounts.find((a) => a.id === body.toAccountId);
    if (!fromAcc || !toAcc) {
      res.status(400).json({ error: 'Valid source and destination accounts are required.' });
      return;
    }
    if (fromAcc.id === toAcc.id) {
      res.status(400).json({ error: 'Source and destination accounts must be different.' });
      return;
    }
    const amount = Number(body.amount);
    const fee = Number(body.fee ?? 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Transfer amount must be greater than zero.' });
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      res.status(400).json({ error: 'Transfer fee cannot be negative.' });
      return;
    }

    const transfer: AccountTransfer = {
      id: generateId('trf'),
      transferCode: nextCode(
        'TRF',
        db.transfers.map((t) => t.transferCode),
      ),
      dateTime: body.dateTime ? new Date(body.dateTime).toISOString() : new Date().toISOString(),
      fromAccountId: fromAcc.id,
      toAccountId: toAcc.id,
      amount: Math.round((amount + Number.EPSILON) * 100) / 100,
      fee: Math.round((fee + Number.EPSILON) * 100) / 100,
      notes: (body.notes ?? '').trim(),
      createdAt: new Date().toISOString(),
    };

    db.transfers.push(transfer);
    appendAudit(
      db,
      'TRANSFER_CREATED',
      'Transfer',
      transfer.transferCode,
      getActor(req),
      `${fromAcc.name} → ${toAcc.name}: ৳${transfer.amount}${transfer.fee > 0 ? ` (Fee ৳${transfer.fee})` : ''}`,
    );
    writeDb(db);
    res.status(201).json({ transfer, state: db });
  });

  app.post('/api/expenses', (req, res) => {
    const db = readDb();
    const body = req.body as {
      dateTime?: string;
      category?: string;
      accountId?: string;
      amount?: number;
      paidBy?: string;
      notes?: string;
    };

    const account = db.accounts.find((a) => a.id === body.accountId);
    if (!account) {
      res.status(400).json({ error: 'Valid payment account is required.' });
      return;
    }
    const category = (body.category ?? '').trim();
    if (!category) {
      res.status(400).json({ error: 'Expense category is required.' });
      return;
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Expense amount must be greater than zero.' });
      return;
    }

    const paidBy = (body.paidBy ?? '').trim() || 'Admin Desk';
    const expense: OfficeExpense = {
      id: generateId('exp'),
      expenseCode: nextCode(
        'EXP',
        db.expenses.map((e) => e.expenseCode),
      ),
      dateTime: body.dateTime ? new Date(body.dateTime).toISOString() : new Date().toISOString(),
      category,
      accountId: account.id,
      amount: Math.round((amount + Number.EPSILON) * 100) / 100,
      paidBy,
      notes: (body.notes ?? '').trim(),
      createdAt: new Date().toISOString(),
    };

    db.expenses.push(expense);
    appendAudit(
      db,
      'EXPENSE_CREATED',
      'Expense',
      expense.expenseCode,
      paidBy,
      `${category} · ৳${expense.amount} paid from ${account.name}`,
    );
    writeDb(db);
    res.status(201).json({ expense, state: db });
  });

  app.post('/api/day-closes', (req, res) => {
    const db = readDb();
    const body = req.body as {
      closeDate?: string;
      closedBy?: string;
      accountSnapshots?: Array<{ accountId: string; actualBalance: number }>;
      notes?: string;
    };

    const closeDate = (body.closeDate || new Date().toISOString().slice(0, 10)).trim();
    const closedBy = (body.closedBy ?? '').trim();
    if (!closedBy) {
      res.status(400).json({ error: 'Closed By (staff name) is required.' });
      return;
    }

    const incomingMap = new Map<string, number>();
    for (const s of body.accountSnapshots ?? []) {
      incomingMap.set(s.accountId, Number(s.actualBalance));
    }

    const snapshots: DayCloseAccountSnapshot[] = db.accounts.map((acc) => {
      const systemBalance = getAccountLiveBalance(db, acc.id);
      const actualRaw = incomingMap.get(acc.id);
      const actualBalance = Number.isFinite(actualRaw)
        ? Math.round(((actualRaw as number) + Number.EPSILON) * 100) / 100
        : systemBalance;
      const variance =
        Math.round((actualBalance - systemBalance + Number.EPSILON) * 100) / 100;
      return {
        accountId: acc.id,
        accountName: acc.name,
        method: acc.method,
        systemBalance,
        actualBalance,
        variance,
      };
    });

    const systemTotalBalanceBdt =
      Math.round(
        (snapshots.reduce((s, a) => s + a.systemBalance, 0) + Number.EPSILON) * 100,
      ) / 100;
    const actualTotalBalanceBdt =
      Math.round(
        (snapshots.reduce((s, a) => s + a.actualBalance, 0) + Number.EPSILON) * 100,
      ) / 100;
    const totalVarianceBdt =
      Math.round((actualTotalBalanceBdt - systemTotalBalanceBdt + Number.EPSILON) * 100) /
      100;

    const dayClose: DayCloseRecord = {
      id: generateId('cls'),
      closeCode: nextCode(
        'CLS',
        db.dayCloses.map((c) => c.closeCode),
      ),
      closeDate,
      closedBy,
      systemTotalBalanceBdt,
      actualTotalBalanceBdt,
      totalVarianceBdt,
      status: Math.abs(totalVarianceBdt) <= 0.01 ? 'Matched' : 'Variance',
      accountSnapshots: snapshots,
      notes: (body.notes ?? '').trim(),
      createdAt: new Date().toISOString(),
    };

    db.dayCloses.unshift(dayClose);
    appendAudit(
      db,
      'DAY_CLOSED',
      'Day Close',
      dayClose.closeCode,
      closedBy,
      `${closeDate} closed (${dayClose.status}, Variance ৳${totalVarianceBdt})`,
    );
    writeDb(db);
    res.status(201).json({ dayClose, state: db });
  });

  app.post('/api/purchases/:id/allocations', (req, res) => {
    const db = readDb();
    const purchase = db.purchases.find((p) => p.id === req.params.id);
    if (!purchase) {
      res.status(404).json({ error: 'Purchase not found.' });
      return;
    }

    const body = req.body as {
      usdOrderId?: string;
      allocatedForeignAmount?: number;
      notes?: string;
    };

    const order = db.usdOrders.find((o) => o.id === body.usdOrderId);
    if (!order || order.status === 'Cancelled') {
      res.status(400).json({ error: 'Select a valid active USD order.' });
      return;
    }

    const amount = Number(body.allocatedForeignAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Allocated currency amount must be greater than zero.' });
      return;
    }

    const alreadyAllocated = db.purchaseAllocations
      .filter((a) => a.purchaseId === purchase.id)
      .reduce((s, a) => s + a.allocatedForeignAmount, 0);
    const remaining = Math.max(
      0,
      Math.round((purchase.currencyAmount - alreadyAllocated) * 100) / 100,
    );
    if (amount > remaining + 0.01) {
      res.status(400).json({
        error: `Allocated quantity (${amount} ${purchase.currency}) exceeds remaining unallocated quantity (${remaining} ${purchase.currency}).`,
      });
      return;
    }

    const allocatedBdtCost =
      Math.round(
        ((purchase.totalBdt * (amount / purchase.currencyAmount)) + Number.EPSILON) * 100,
      ) / 100;

    const allocation: PurchaseAllocation = {
      id: generateId('alc'),
      allocationCode: nextCode(
        'ALC',
        db.purchaseAllocations.map((a) => a.allocationCode),
      ),
      purchaseId: purchase.id,
      usdOrderId: order.id,
      allocatedForeignAmount: Math.round((amount + Number.EPSILON) * 100) / 100,
      allocatedBdtCost,
      notes: (body.notes ?? '').trim(),
      createdAt: new Date().toISOString(),
    };

    db.purchaseAllocations.push(allocation);
    appendAudit(
      db,
      'SAR_ALLOCATED',
      'Allocation',
      allocation.allocationCode,
      getActor(req),
      `Allocated ${allocation.allocatedForeignAmount} ${purchase.currency} from ${purchase.txCode} → ${order.orderCode}`,
    );
    writeDb(db);
    res.status(201).json({ allocation, state: db });
  });

  app.delete('/api/allocations/:id', (req, res) => {
    const db = readDb();
    const idx = db.purchaseAllocations.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Allocation not found.' });
      return;
    }
    const [removed] = db.purchaseAllocations.splice(idx, 1);
    appendAudit(
      db,
      'ALLOCATION_REMOVED',
      'Allocation',
      removed.allocationCode,
      getActor(req),
      `Removed allocation of ${removed.allocatedForeignAmount} units`,
    );
    writeDb(db);
    res.json({ state: db });
  });

  app.get('/api/backup', (_req, res) => {
    const db = readDb();
    res.json(db);
  });

  app.post('/api/restore', (req, res) => {
    const payload = (req.body as { data?: Partial<DatabaseState> })?.data;
    if (
      !payload ||
      !Array.isArray(payload.customers) ||
      !Array.isArray(payload.accounts) ||
      !Array.isArray(payload.purchases) ||
      !Array.isArray(payload.payments)
    ) {
      res.status(400).json({ error: 'Invalid backup JSON structure.' });
      return;
    }
    const now = new Date();
    const fallback = createSeedState();
    const restored: DatabaseState = {
      customers: payload.customers,
      accounts: payload.accounts,
      purchases: payload.purchases,
      payments: payload.payments,
      advances: Array.isArray(payload.advances) ? payload.advances : [],
      usdOrders: Array.isArray(payload.usdOrders) ? payload.usdOrders : [],
      usdDeliveries: Array.isArray(payload.usdDeliveries) ? payload.usdDeliveries : [],
      usdOrderAdjustments: Array.isArray(payload.usdOrderAdjustments)
        ? payload.usdOrderAdjustments
        : [],
      usdOrderPayments: Array.isArray(payload.usdOrderPayments)
        ? payload.usdOrderPayments
        : [],
      transfers: Array.isArray(payload.transfers) ? payload.transfers : [],
      expenses: Array.isArray(payload.expenses) ? payload.expenses : [],
      dayCloses: Array.isArray(payload.dayCloses) ? payload.dayCloses : [],
      purchaseAllocations: Array.isArray(payload.purchaseAllocations)
        ? payload.purchaseAllocations
        : [],
      auditLogs: Array.isArray(payload.auditLogs) ? payload.auditLogs : [],
      staffMembers: Array.isArray(payload.staffMembers)
        ? payload.staffMembers
        : createSeedStaffMembers(now),
      currencies: Array.isArray(payload.currencies)
        ? payload.currencies
        : createSeedCurrencies(fallback.settings.defaultRates),
      cancellationReasons: Array.isArray(payload.cancellationReasons)
        ? payload.cancellationReasons
        : createSeedCancellationReasons(),
      chargePresets: Array.isArray(payload.chargePresets)
        ? payload.chargePresets
        : createSeedChargePresets(),
      settings: payload.settings ?? fallback.settings,
    };

    appendAudit(
      restored,
      'BACKUP_RESTORED',
      'System',
      'RESTORE',
      'Admin Desk',
      `Database restored (${restored.customers.length} customers, ${restored.purchases.length} purchases, ${restored.usdOrders.length} USD orders)`,
    );
    writeDb(restored);
    res.json({ state: restored });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MudraKhata server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
