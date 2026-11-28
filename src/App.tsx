import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  CreditCard,
  Database,
  DollarSign,
  History,
  LayoutDashboard,
  ListOrdered,
  Loader,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  TrendingUp,
  UserCheck,
  UserCog,
  Users,
  Vault,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AccountMethod,
  AppSettings,
  CancellationReasonMaster,
  CancelledBy,
  ChargePreset,
  ChargePresetCategory,
  CurrencyCode,
  Customer,
  DatabaseState,
  DeskRole,
  DirectSettlementTarget,
  EnrichedPurchase,
  EnrichedUsdOrder,
  ExpectedPaymentPlan,
  MasterCurrency,
  PartyType,
  PaymentBy,
  PaymentMethod,
  StaffMember,
  UsdOrderStatus,
} from './types';
import {
  adjustUsdOrderAdvance,
  collectUsdOrderPayment,
  createAccount,
  createCancellationReason,
  createChargePreset,
  createCustomer,
  createCustomerAdvance,
  createDayClose,
  createExpense,
  createMasterCurrency,
  createPayment,
  createPurchase,
  createPurchaseAllocation,
  createStaffMember,
  createTransfer,
  createUsdDelivery,
  createUsdOrder,
  deletePurchaseAllocation,
  fetchBackupData,
  fetchState,
  resetDemoData,
  restoreBackupData,
  setActiveStaffActor,
  updateAccount,
  updateCancellationReason,
  updateChargePreset,
  updateCustomer,
  updateMasterCurrency,
  updateSettings,
  updateStaffMember,
  updateUsdOrder,
  updateUsdOrderStatus,
  type PurchasePaymentDraft,
} from './lib/api';
import { enrichDatabaseState, getCustomerSummary } from './lib/ledger';
import { CurrencyPurchaseView } from './components/CurrencyPurchaseView';
import { PaymentManagementView } from './components/PaymentManagementView';
import { CustomerLedgerView } from './components/CustomerLedgerView';
import { CustomersView } from './components/CustomersView';
import { ReportsView, type ReportSection } from './components/ReportsView';
import { SettingsWorkflowView } from './components/SettingsWorkflowView';
import { MasterDataView } from './components/MasterDataView';
import {
  TreasuryOperationsView,
  type TreasurySection,
} from './components/TreasuryOperationsView';
import { ReceiptModal, type ReceiptTarget } from './components/ReceiptModal';
import { PurchaseDetailDrawer } from './components/PurchaseDetailDrawer';
import { AddPaymentModal } from './components/AddPaymentModal';
import { UsdOrdersView, type UsdOrderListMode } from './components/UsdOrdersView';
import { UsdOrderForm } from './components/UsdOrderForm';
import { UsdOrderDetailDrawer } from './components/UsdOrderDetailDrawer';
import { UsdOrderStatusModal } from './components/UsdOrderStatusModal';
import { UsdOrderDeliveryModal } from './components/UsdOrderDeliveryModal';
import { UsdOrderPaymentModal } from './components/UsdOrderPaymentModal';
import { AdvanceDepositModal } from './components/AdvanceDepositModal';

type ModuleTab =
  | 'purchases'
  | 'payments'
  | 'ledger'
  | 'customers'
  | 'treasury-vault'
  | 'treasury-expenses'
  | 'treasury-dayclose'
  | 'reports-period'
  | 'reports-party'
  | 'reports-profit'
  | 'reports-balances'
  | 'reports-operations'
  | 'master-data'
  | 'master-audit'
  | 'settings'
  | 'usd-dashboard'
  | 'usd-entry'
  | 'usd-all'
  | 'usd-pending'
  | 'usd-processing'
  | 'usd-completed'
  | 'usd-cancelled';

interface NavItem {
  id: ModuleTab;
  group: 'purchase' | 'usd' | 'treasury' | 'reports' | 'master';
  label: string;
  sublabel: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'purchases',
    group: 'purchase',
    label: 'Currency Purchase',
    sublabel: 'মুদ্রা ক্রয় এন্ট্রি',
    icon: ArrowLeftRight,
  },
  {
    id: 'payments',
    group: 'purchase',
    label: 'Payment Management',
    sublabel: 'Cash · Bank · Wallet',
    icon: CreditCard,
  },
  {
    id: 'ledger',
    group: 'purchase',
    label: 'Customer Ledger',
    sublabel: 'কাস্টমার হিসাব ও বকেয়া',
    icon: BookOpen,
  },
  {
    id: 'usd-dashboard',
    group: 'usd',
    label: 'Dashboard',
    sublabel: 'USD বিক্রি ওভারভিউ',
    icon: LayoutDashboard,
  },
  {
    id: 'usd-entry',
    group: 'usd',
    label: 'USD Order Entry',
    sublabel: 'নতুন ডলার অর্ডার',
    icon: DollarSign,
  },
  {
    id: 'usd-all',
    group: 'usd',
    label: 'All USD Orders',
    sublabel: 'সকল অর্ডার তালিকা',
    icon: ListOrdered,
  },
  {
    id: 'usd-pending',
    group: 'usd',
    label: 'Pending Orders',
    sublabel: 'কাজ শুরু হয়নি',
    icon: Clock,
  },
  {
    id: 'usd-processing',
    group: 'usd',
    label: 'Processing Orders',
    sublabel: 'সংগ্রহ চলছে',
    icon: Loader,
  },
  {
    id: 'usd-completed',
    group: 'usd',
    label: 'Completed Orders',
    sublabel: 'সরবরাহ সম্পন্ন',
    icon: CheckCircle2,
  },
  {
    id: 'usd-cancelled',
    group: 'usd',
    label: 'Cancelled Orders',
    sublabel: 'বাতিলকৃত অর্ডার',
    icon: XCircle,
  },
  {
    id: 'treasury-vault',
    group: 'treasury',
    label: 'Currency Stock & Split',
    sublabel: 'ভল্ট মজুদ ও বরাদ্দ',
    icon: Vault,
  },
  {
    id: 'treasury-expenses',
    group: 'treasury',
    label: 'Transfers & Expenses',
    sublabel: 'ট্রান্সফার ও অফিস খরচ',
    icon: ArrowRightLeft,
  },
  {
    id: 'treasury-dayclose',
    group: 'treasury',
    label: 'Daily Day-Close',
    sublabel: 'দৈনিক ক্যাশ ক্লোজিং',
    icon: ClipboardCheck,
  },
  {
    id: 'reports-period',
    group: 'reports',
    label: 'Daily · Monthly · Yearly',
    sublabel: 'দৈনিক, মাসিক ও বাৎসরিক',
    icon: CalendarDays,
  },
  {
    id: 'reports-party',
    group: 'reports',
    label: 'Party / Customer Report',
    sublabel: 'ডেইলি পার্টি ও কাস্টমার রিপোর্ট',
    icon: UserCheck,
  },
  {
    id: 'reports-profit',
    group: 'reports',
    label: 'Profit & USD Reports',
    sublabel: 'লাভ-ক্ষতি ও ডেলিভারি',
    icon: TrendingUp,
  },
  {
    id: 'reports-balances',
    group: 'reports',
    label: 'Due & Advance Sheet',
    sublabel: 'বকেয়া ও এডভান্স হিসাব',
    icon: BarChart3,
  },
  {
    id: 'reports-operations',
    group: 'reports',
    label: 'Accounts, Charges & Staff',
    sublabel: 'ক্যাশফ্লো · চার্জ · স্টাফ',
    icon: Wallet,
  },
  {
    id: 'master-data',
    group: 'master',
    label: 'Master Data Hub',
    sublabel: 'আয়োজন ও সেটআপ',
    icon: Database,
  },
  {
    id: 'master-audit',
    group: 'master',
    label: 'Activity Audit Log',
    sublabel: 'অ্যাক্টিভিটি ও অডিট লগ',
    icon: History,
  },
  {
    id: 'customers',
    group: 'master',
    label: 'Customers',
    sublabel: 'কাস্টমার তালিকা',
    icon: Users,
  },
  {
    id: 'settings',
    group: 'master',
    label: 'Workflow & Rules',
    sublabel: 'চার্জ নিয়ম ও ব্যাকআপ',
    icon: Settings,
  },
];

const DESK_ROLE_LABELS: Record<DeskRole, string> = {
  owner: 'Owner (All)',
  currency_desk: 'Currency Desk',
  usd_desk: 'USD Desk',
  payment_desk: 'Payment Desk',
};

const ROLE_ALLOWED_TABS: Record<DeskRole, ModuleTab[]> = {
  owner: [],
  currency_desk: ['purchases', 'treasury-vault', 'ledger', 'customers'],
  usd_desk: [
    'usd-dashboard',
    'usd-entry',
    'usd-all',
    'usd-pending',
    'usd-processing',
    'usd-completed',
    'usd-cancelled',
    'treasury-vault',
    'customers',
  ],
  payment_desk: [
    'payments',
    'ledger',
    'treasury-dayclose',
    'treasury-expenses',
    'reports-balances',
    'reports-operations',
  ],
};

function isTabAllowedForRole(tab: ModuleTab, role: DeskRole): boolean {
  if (role === 'owner') return true;
  return ROLE_ALLOWED_TABS[role].includes(tab);
}

function getDefaultTabForRole(role: DeskRole): ModuleTab {
  if (role === 'usd_desk') return 'usd-dashboard';
  if (role === 'payment_desk') return 'payments';
  return 'purchases';
}

function getNextOrderCode(orders: EnrichedUsdOrder[]): string {
  let maxNum = 0;
  for (const ord of orders) {
    const match = ord.orderCode.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `ORD-${String(maxNum + 1).padStart(3, '0')}`;
}

export default function App() {
  const [db, setDb] = useState<DatabaseState | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ModuleTab>('purchases');
  const [selectedCurrencyFilter, setSelectedCurrencyFilter] = useState<'ALL' | CurrencyCode>('ALL');
  const [activeStaffId, setActiveStaffId] = useState<string>(() => {
    try {
      return window.localStorage.getItem('mudrakhata_active_staff_id') || '';
    } catch {
      return '';
    }
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mudrakhata_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [purchaseGroupOpen, setPurchaseGroupOpen] = useState(true);
  const [usdGroupOpen, setUsdGroupOpen] = useState(true);
  const [treasuryGroupOpen, setTreasuryGroupOpen] = useState(true);
  const [reportsGroupOpen, setReportsGroupOpen] = useState(true);
  const [masterGroupOpen, setMasterGroupOpen] = useState(true);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('mudrakhata_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const [showNewPurchaseForm, setShowNewPurchaseForm] = useState(false);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<string | undefined>(
    undefined,
  );
  const [ledgerCustomerId, setLedgerCustomerId] = useState<string>('');
  const [detailPurchaseId, setDetailPurchaseId] = useState<string | null>(null);
  const [paymentModalPurchaseId, setPaymentModalPurchaseId] = useState<string | null>(null);

  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [statusModalOrderId, setStatusModalOrderId] = useState<string | null>(null);
  const [deliveryModalOrderId, setDeliveryModalOrderId] = useState<string | null>(null);
  const [collectModalOrderId, setCollectModalOrderId] = useState<string | null>(null);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [advanceModalCustomerId, setAdvanceModalCustomerId] = useState<string | undefined>(
    undefined,
  );
  const [receiptTarget, setReceiptTarget] = useState<ReceiptTarget | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchState();
      setDb(data);
      setLedgerCustomerId((prev) => prev || data.customers[0]?.id || '');
      setLastSyncedAt(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSilent = useCallback(async () => {
    setSyncing(true);
    try {
      const data = await fetchState();
      setDb(data);
      setLastSyncedAt(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    } catch {
      // ignore transient polling failure
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  useEffect(() => {
    if (!db || error) return;
    const interval = window.setInterval(() => {
      void refreshSilent();
    }, 15000);
    return () => window.clearInterval(interval);
  }, [db, error, refreshSilent]);

  const activeStaffMembers = useMemo(
    () => (db?.staffMembers ?? []).filter((s) => s.active),
    [db],
  );

  const activeStaff = useMemo(() => {
    if (activeStaffMembers.length === 0) return null;
    return (
      activeStaffMembers.find((s) => s.id === activeStaffId) ??
      activeStaffMembers.find((s) => s.deskRole === 'owner') ??
      activeStaffMembers[0]
    );
  }, [activeStaffMembers, activeStaffId]);

  const activeDeskRole: DeskRole = activeStaff?.deskRole ?? 'owner';

  useEffect(() => {
    if (!activeStaff) return;
    setActiveStaffActor(activeStaff.name);
    try {
      window.localStorage.setItem('mudrakhata_active_staff_id', activeStaff.id);
    } catch {
      // ignore storage errors
    }
  }, [activeStaff]);

  useEffect(() => {
    if (!isTabAllowedForRole(activeTab, activeDeskRole)) {
      setActiveTab(getDefaultTabForRole(activeDeskRole));
    }
  }, [activeTab, activeDeskRole]);

  const enriched = useMemo(() => {
    if (!db) return null;
    return enrichDatabaseState(db);
  }, [db]);

  const customerAdvanceBalances = useMemo(() => {
    const map: Record<string, number> = {};
    if (!db || !enriched) return map;
    for (const c of db.customers) {
      map[c.id] = getCustomerSummary(
        c,
        enriched.purchases,
        enriched.payments,
        enriched.advances,
        enriched.usdOrders,
      ).availableAdvanceBdt;
    }
    return map;
  }, [db, enriched]);

  const detailPurchase = useMemo(() => {
    if (!enriched || !detailPurchaseId) return null;
    return enriched.purchases.find((p) => p.id === detailPurchaseId) ?? null;
  }, [enriched, detailPurchaseId]);

  const paymentModalPurchase = useMemo(() => {
    if (!enriched || !paymentModalPurchaseId) return null;
    return enriched.purchases.find((p) => p.id === paymentModalPurchaseId) ?? null;
  }, [enriched, paymentModalPurchaseId]);

  const detailOrder = useMemo(() => {
    if (!enriched || !detailOrderId) return null;
    return enriched.usdOrders.find((o) => o.id === detailOrderId) ?? null;
  }, [enriched, detailOrderId]);

  const editingOrder = useMemo(() => {
    if (!enriched || !editingOrderId) return null;
    return enriched.usdOrders.find((o) => o.id === editingOrderId) ?? null;
  }, [enriched, editingOrderId]);

  const statusModalOrder = useMemo(() => {
    if (!enriched || !statusModalOrderId) return null;
    return enriched.usdOrders.find((o) => o.id === statusModalOrderId) ?? null;
  }, [enriched, statusModalOrderId]);

  const deliveryModalOrder = useMemo(() => {
    if (!enriched || !deliveryModalOrderId) return null;
    return enriched.usdOrders.find((o) => o.id === deliveryModalOrderId) ?? null;
  }, [enriched, deliveryModalOrderId]);

  const collectModalOrder = useMemo(() => {
    if (!enriched || !collectModalOrderId) return null;
    return enriched.usdOrders.find((o) => o.id === collectModalOrderId) ?? null;
  }, [enriched, collectModalOrderId]);

  const handleCreateCustomer = async (payload: {
    name: string;
    partyType?: PartyType;
    phone: string;
    address: string;
    notes: string;
  }): Promise<Customer> => {
    const res = await createCustomer(payload);
    setDb(res.state);
    return res.customer;
  };

  const handleUpdateCustomer = async (
    id: string,
    payload: {
      name: string;
      partyType?: PartyType;
      phone: string;
      address: string;
      notes: string;
    },
  ): Promise<Customer> => {
    const res = await updateCustomer(id, payload);
    setDb(res.state);
    return res.customer;
  };

  const handleCreateAccount = async (payload: {
    name: string;
    method: AccountMethod;
    accountNumber: string;
    openingBalance: number;
  }) => {
    const res = await createAccount(payload);
    setDb(res.state);
  };

  const handleUpdateAccount = async (
    id: string,
    payload: {
      name?: string;
      method?: AccountMethod;
      accountNumber?: string;
      openingBalance?: number;
    },
  ) => {
    const res = await updateAccount(id, payload);
    setDb(res.state);
  };

  const handleCreateMasterCurrency = async (payload: {
    code: string;
    name: string;
    defaultRateBdt: number;
    usdConversionRate?: number;
  }) => {
    const res = await createMasterCurrency(payload);
    setDb(res.state);
  };

  const handleUpdateMasterCurrency = async (
    code: string,
    payload: Partial<
      Pick<MasterCurrency, 'name' | 'defaultRateBdt' | 'usdConversionRate' | 'active'>
    >,
  ) => {
    const res = await updateMasterCurrency(code, payload);
    setDb(res.state);
  };

  const handleCreateStaffMember = async (payload: {
    name: string;
    role: string;
    deskRole?: DeskRole;
    phone?: string;
  }) => {
    const res = await createStaffMember(payload);
    setDb(res.state);
  };

  const handleUpdateStaffMember = async (
    id: string,
    payload: Partial<Pick<StaffMember, 'name' | 'role' | 'deskRole' | 'phone' | 'active'>>,
  ) => {
    const res = await updateStaffMember(id, payload);
    setDb(res.state);
  };

  const handleCreateCancellationReason = async (payload: { label: string }) => {
    const res = await createCancellationReason(payload);
    setDb(res.state);
  };

  const handleUpdateCancellationReason = async (
    id: string,
    payload: Partial<Pick<CancellationReasonMaster, 'label' | 'active'>>,
  ) => {
    const res = await updateCancellationReason(id, payload);
    setDb(res.state);
  };

  const handleCreateChargePreset = async (payload: {
    name: string;
    category: ChargePresetCategory;
    defaultAmountBdt: number;
  }) => {
    const res = await createChargePreset(payload);
    setDb(res.state);
  };

  const handleUpdateChargePreset = async (
    id: string,
    payload: Partial<Pick<ChargePreset, 'name' | 'category' | 'defaultAmountBdt' | 'active'>>,
  ) => {
    const res = await updateChargePreset(id, payload);
    setDb(res.state);
  };

  const handleSubmitPurchase = async (payload: {
    customerId: string;
    dateTime?: string;
    currency: CurrencyCode;
    exchangeRate: number;
    currencyAmount: number;
    purchaseCharge: number;
    linkedUsdOrderId?: string;
    notes?: string;
    payments: PurchasePaymentDraft[];
  }) => {
    const res = await createPurchase(payload);
    setDb(res.state);
    setShowNewPurchaseForm(false);
    setPreselectedCustomerId(undefined);
    setDetailPurchaseId(res.purchase.id);
  };

  const handleSubmitPayment = async (payload: {
    purchaseId: string;
    paymentBy: PaymentBy;
    payerCustomerId?: string;
    method: PaymentMethod;
    accountId: string;
    directSettlementTarget?: DirectSettlementTarget;
    linkedUsdOrderId?: string;
    directChannel?: AccountMethod;
    directReference?: string;
    amount: number;
    charge: number;
    notes?: string;
  }) => {
    const res = await createPayment(payload);
    setDb(res.state);
  };

  const handleUpdateSettings = async (payload: Partial<AppSettings>) => {
    const res = await updateSettings(payload);
    setDb(res.state);
  };

  const handleResetDemo = async () => {
    const nextState = await resetDemoData();
    setDb(nextState);
    setLedgerCustomerId(nextState.customers[0]?.id || '');
    setDetailPurchaseId(null);
    setPaymentModalPurchaseId(null);
    setDetailOrderId(null);
    setEditingOrderId(null);
    setStatusModalOrderId(null);
    setDeliveryModalOrderId(null);
    setCollectModalOrderId(null);
    setAdvanceModalOpen(false);
    setAdvanceModalCustomerId(undefined);
  };

  const handleCreateUsdOrder = async (payload: {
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
  }) => {
    const res = await createUsdOrder(payload);
    setDb(res.state);
    setActiveTab('usd-all');
    setDetailOrderId(res.order.id);
  };

  const handleEditUsdOrder = async (payload: {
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
  }) => {
    if (!editingOrderId) return;
    const res = await updateUsdOrder(editingOrderId, payload);
    setDb(res.state);
    setEditingOrderId(null);
  };

  const handleUpdateUsdOrderStatus = async (
    orderId: string,
    payload: {
      status: UsdOrderStatus;
      completionDate?: string;
      completedBy?: string;
      cancellationDate?: string;
      cancelledBy?: CancelledBy;
      cancellationReason?: string;
      cancellationRemarks?: string;
    },
  ) => {
    const res = await updateUsdOrderStatus(orderId, payload);
    setDb(res.state);
  };

  const handleSubmitUsdDelivery = async (
    orderId: string,
    payload: {
      deliveryDate: string;
      deliveredUsd: number;
      deliveredBy: string;
      notes?: string;
    },
  ) => {
    const res = await createUsdDelivery(orderId, payload);
    setDb(res.state);
  };

  const handleAdjustUsdOrderAdvance = async (
    orderId: string,
    payload: {
      amountBdt: number;
      notes?: string;
    },
  ) => {
    const res = await adjustUsdOrderAdvance(orderId, payload);
    setDb(res.state);
  };

  const handleCollectUsdPayment = async (
    orderId: string,
    payload: {
      dateTime?: string;
      accountId: string;
      amountBdt: number;
      charge?: number;
      notes?: string;
    },
  ) => {
    const res = await collectUsdOrderPayment(orderId, payload);
    setDb(res.state);
  };

  const handleSubmitAdvanceDeposit = async (payload: {
    customerId: string;
    accountId: string;
    amount: number;
    notes?: string;
  }) => {
    const res = await createCustomerAdvance(payload);
    setDb(res.state);
  };

  const handleCreateTransfer = async (payload: {
    dateTime?: string;
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    fee?: number;
    notes?: string;
  }) => {
    const res = await createTransfer(payload);
    setDb(res.state);
  };

  const handleCreateExpense = async (payload: {
    dateTime?: string;
    category: string;
    accountId: string;
    amount: number;
    paidBy?: string;
    notes?: string;
  }) => {
    const res = await createExpense(payload);
    setDb(res.state);
  };

  const handleCreateDayClose = async (payload: {
    closeDate: string;
    closedBy: string;
    accountSnapshots: Array<{ accountId: string; actualBalance: number }>;
    notes?: string;
  }) => {
    const res = await createDayClose(payload);
    setDb(res.state);
  };

  const handleCreateAllocation = async (
    purchaseId: string,
    payload: {
      usdOrderId: string;
      allocatedForeignAmount: number;
      notes?: string;
    },
  ) => {
    const res = await createPurchaseAllocation(purchaseId, payload);
    setDb(res.state);
  };

  const handleDeleteAllocation = async (allocationId: string) => {
    const res = await deletePurchaseAllocation(allocationId);
    setDb(res.state);
  };

  const handleRestoreBackup = async (data: unknown) => {
    const res = await restoreBackupData(data);
    setDb(res.state);
    setLedgerCustomerId(res.state.customers[0]?.id || '');
  };

  const openAdvanceModal = (customerId?: string) => {
    setAdvanceModalCustomerId(customerId);
    setAdvanceModalOpen(true);
  };

  const openCustomerLedger = (customerId: string) => {
    setLedgerCustomerId(customerId);
    setActiveTab('ledger');
    setMobileNavOpen(false);
  };

  const startNewPurchase = (customerId?: string) => {
    setPreselectedCustomerId(customerId);
    setShowNewPurchaseForm(true);
    setActiveTab('purchases');
    setMobileNavOpen(false);
  };

  const setUsdListMode = (mode: UsdOrderListMode) => {
    const map: Record<UsdOrderListMode, ModuleTab> = {
      dashboard: 'usd-dashboard',
      all: 'usd-all',
      Pending: 'usd-pending',
      Processing: 'usd-processing',
      Completed: 'usd-completed',
      Cancelled: 'usd-cancelled',
    };
    setActiveTab(map[mode]);
    setMobileNavOpen(false);
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab)!;
  const purchaseNavItems = NAV_ITEMS.filter(
    (i) => i.group === 'purchase' && isTabAllowedForRole(i.id, activeDeskRole),
  );
  const usdNavItems = NAV_ITEMS.filter(
    (i) => i.group === 'usd' && isTabAllowedForRole(i.id, activeDeskRole),
  );
  const treasuryNavItems = NAV_ITEMS.filter(
    (i) => i.group === 'treasury' && isTabAllowedForRole(i.id, activeDeskRole),
  );
  const reportsNavItems = NAV_ITEMS.filter(
    (i) => i.group === 'reports' && isTabAllowedForRole(i.id, activeDeskRole),
  );
  const masterNavItems = NAV_ITEMS.filter(
    (i) => i.group === 'master' && isTabAllowedForRole(i.id, activeDeskRole),
  );
  const activePurchaseCurrencies = useMemo(
    () => (db?.currencies ?? []).filter((c) => c.active && c.code !== 'USD'),
    [db],
  );
  const isUsdTab = activeNav.group === 'usd';
  const groupBreadcrumbLabel =
    activeNav.group === 'usd'
      ? 'USD Order Management'
      : activeNav.group === 'treasury'
        ? 'Treasury & Vault'
        : activeNav.group === 'reports'
          ? 'Reports'
          : activeNav.group === 'master'
            ? 'Master Data'
            : 'Currency Purchase';

  const activeTreasurySection: TreasurySection | null =
    activeTab === 'treasury-vault'
      ? 'vault'
      : activeTab === 'treasury-expenses'
        ? 'transfers_expenses'
        : activeTab === 'treasury-dayclose'
          ? 'day_close'
          : activeTab === 'master-audit'
            ? 'audit'
            : null;

  const setTreasurySection = (section: TreasurySection) => {
    const map: Record<TreasurySection, ModuleTab> = {
      vault: 'treasury-vault',
      transfers_expenses: 'treasury-expenses',
      day_close: 'treasury-dayclose',
      audit: 'master-audit',
    };
    setActiveTab(map[section]);
  };

  const activeReportSection: ReportSection | null =
    activeTab === 'reports-period'
      ? 'period'
      : activeTab === 'reports-party'
        ? 'party'
        : activeTab === 'reports-profit'
          ? 'profit'
          : activeTab === 'reports-balances'
            ? 'balances'
            : activeTab === 'reports-operations'
              ? 'operations'
              : null;

  const setReportSection = (section: ReportSection) => {
    const map: Record<ReportSection, ModuleTab> = {
      period: 'reports-period',
      party: 'reports-party',
      profit: 'reports-profit',
      balances: 'reports-balances',
      operations: 'reports-operations',
    };
    setActiveTab(map[section]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-[260px]'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-slate-200 ${
            sidebarCollapsed ? 'px-3 justify-center' : 'px-5 justify-between gap-2'
          }`}
        >
          {!sidebarCollapsed && (
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              MudraKhata
            </span>
          )}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'মেনু বড় করুন (Maximize)' : 'মেনু ছোট করুন (Minimize)'}
            aria-label={sidebarCollapsed ? 'Maximize sidebar' : 'Minimize sidebar'}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className={`flex-1 overflow-y-auto ${sidebarCollapsed ? 'p-2.5 space-y-3' : 'p-4 space-y-5'}`}>
          {purchaseNavItems.length > 0 && (
            <div className="space-y-1">
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setPurchaseGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition-colors"
                >
                  <span>Currency Purchase (ক্রয়)</span>
                  {purchaseGroupOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {(sidebarCollapsed || purchaseGroupOpen) &&
                purchaseNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <div key={item.id} className="space-y-1">
                      <button
                        type="button"
                        title={sidebarCollapsed ? `${item.label} (${item.sublabel})` : undefined}
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center rounded-lg transition-colors ${
                          sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2 text-left'
                        } ${
                          isActive
                            ? 'bg-teal-50 text-teal-800'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-teal-700' : 'text-slate-400'
                          }`}
                        />
                        {!sidebarCollapsed && (
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{item.label}</div>
                            <div className="text-[11px] text-slate-500 truncate">{item.sublabel}</div>
                          </div>
                        )}
                      </button>
                      {!sidebarCollapsed &&
                        item.id === 'purchases' &&
                        activePurchaseCurrencies.length > 0 && (
                          <div className="pl-7 pr-2 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCurrencyFilter('ALL');
                                setActiveTab('purchases');
                              }}
                              className={`w-full text-left px-2.5 py-1 rounded text-xs transition-colors ${
                                activeTab === 'purchases' && selectedCurrencyFilter === 'ALL'
                                  ? 'bg-teal-100/70 text-teal-900 font-semibold'
                                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                              }`}
                            >
                              All Currencies (সব মুদ্রা)
                            </button>
                            {activePurchaseCurrencies.map((cur) => (
                              <button
                                key={cur.code}
                                type="button"
                                onClick={() => {
                                  setSelectedCurrencyFilter(cur.code);
                                  setActiveTab('purchases');
                                }}
                                className={`w-full flex items-center justify-between px-2.5 py-1 rounded text-xs transition-colors ${
                                  activeTab === 'purchases' && selectedCurrencyFilter === cur.code
                                    ? 'bg-teal-100/70 text-teal-900 font-semibold'
                                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                                }`}
                              >
                                <span className="truncate">{cur.code} Purchase</span>
                                <span className="text-[10px] text-slate-400 truncate ml-1">
                                  {cur.name.split(' ')[0]}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}
            </div>
          )}

          {usdNavItems.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-200">
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setUsdGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition-colors"
                >
                  <span>USD Order Management (বিক্রি)</span>
                  {usdGroupOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {(sidebarCollapsed || usdGroupOpen) &&
                usdNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? `${item.label} (${item.sublabel})` : undefined}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center rounded-lg transition-colors ${
                        sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2 text-left'
                      } ${
                        isActive
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{item.label}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.sublabel}</div>
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>
          )}

          {treasuryNavItems.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-200">
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setTreasuryGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition-colors"
                >
                  <span>Treasury &amp; Vault (ভল্ট ও খরচ)</span>
                  {treasuryGroupOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {(sidebarCollapsed || treasuryGroupOpen) &&
                treasuryNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? `${item.label} (${item.sublabel})` : undefined}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center rounded-lg transition-colors ${
                        sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2 text-left'
                      } ${
                        isActive
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{item.label}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.sublabel}</div>
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>
          )}

          {reportsNavItems.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-200">
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setReportsGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition-colors"
                >
                  <span>Reports (রিপোর্ট)</span>
                  {reportsGroupOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {(sidebarCollapsed || reportsGroupOpen) &&
                reportsNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? `${item.label} (${item.sublabel})` : undefined}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center rounded-lg transition-colors ${
                        sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2 text-left'
                      } ${
                        isActive
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{item.label}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.sublabel}</div>
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>
          )}

          {masterNavItems.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-200">
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setMasterGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition-colors"
                >
                  <span>Master Data (মাস্টার ডাটা)</span>
                  {masterGroupOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {(sidebarCollapsed || masterGroupOpen) &&
                masterNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? `${item.label} (${item.sublabel})` : undefined}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center rounded-lg transition-colors ${
                        sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2 text-left'
                      } ${
                        isActive
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{item.label}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.sublabel}</div>
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>
          )}
        </nav>

        {!sidebarCollapsed && (
          <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
            <div className="font-medium text-slate-700">Payment Charge Rule</div>
            <div>
              {db?.settings.paymentChargeMode === 'company_expense'
                ? 'Company Expense'
                : 'Added to Customer'}
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-xs bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-lg font-bold text-slate-900">
                MudraKhata
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
              {purchaseNavItems.length > 0 && (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setPurchaseGroupOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                  >
                    <span>Currency Purchase</span>
                    {purchaseGroupOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {purchaseGroupOpen &&
                    purchaseNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <div key={item.id} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab(item.id);
                              setMobileNavOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left ${
                              isActive
                                ? 'bg-teal-50 text-teal-800'
                                : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <div>
                              <div className="text-sm font-semibold">{item.label}</div>
                              <div className="text-[11px] text-slate-500">{item.sublabel}</div>
                            </div>
                          </button>
                          {item.id === 'purchases' && activePurchaseCurrencies.length > 0 && (
                            <div className="pl-7 pr-2 space-y-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCurrencyFilter('ALL');
                                  setActiveTab('purchases');
                                  setMobileNavOpen(false);
                                }}
                                className={`w-full text-left px-2.5 py-1 rounded text-xs ${
                                  activeTab === 'purchases' && selectedCurrencyFilter === 'ALL'
                                    ? 'bg-teal-100/70 text-teal-900 font-semibold'
                                    : 'text-slate-500 hover:bg-slate-50'
                                }`}
                              >
                                All Currencies
                              </button>
                              {activePurchaseCurrencies.map((cur) => (
                                <button
                                  key={cur.code}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCurrencyFilter(cur.code);
                                    setActiveTab('purchases');
                                    setMobileNavOpen(false);
                                  }}
                                  className={`w-full text-left px-2.5 py-1 rounded text-xs ${
                                    activeTab === 'purchases' && selectedCurrencyFilter === cur.code
                                      ? 'bg-teal-100/70 text-teal-900 font-semibold'
                                      : 'text-slate-500 hover:bg-slate-50'
                                  }`}
                                >
                                  {cur.code} Purchase
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}

              {usdNavItems.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setUsdGroupOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                  >
                    <span>USD Order Management</span>
                    {usdGroupOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {usdGroupOpen &&
                    usdNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left ${
                            isActive
                              ? 'bg-teal-50 text-teal-800'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <div>
                            <div className="text-sm font-semibold">{item.label}</div>
                            <div className="text-[11px] text-slate-500">{item.sublabel}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}

              {treasuryNavItems.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setTreasuryGroupOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                  >
                    <span>Treasury &amp; Vault</span>
                    {treasuryGroupOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {treasuryGroupOpen &&
                    treasuryNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left ${
                            isActive
                              ? 'bg-teal-50 text-teal-800'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <div>
                            <div className="text-sm font-semibold">{item.label}</div>
                            <div className="text-[11px] text-slate-500">{item.sublabel}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}

              {reportsNavItems.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setReportsGroupOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                  >
                    <span>Reports (রিপোর্ট)</span>
                    {reportsGroupOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {reportsGroupOpen &&
                    reportsNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left ${
                            isActive
                              ? 'bg-teal-50 text-teal-800'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <div>
                            <div className="text-sm font-semibold">{item.label}</div>
                            <div className="text-[11px] text-slate-500">{item.sublabel}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}

              {masterNavItems.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setMasterGroupOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-3 pb-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700"
                  >
                    <span>Master Data</span>
                    {masterGroupOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {masterGroupOpen &&
                    masterNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left ${
                            isActive
                              ? 'bg-teal-50 text-teal-800'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <div>
                            <div className="text-sm font-semibold">{item.label}</div>
                            <div className="text-[11px] text-slate-500">{item.sublabel}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[260px]'
        }`}
      >
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={sidebarCollapsed ? 'মেনু বড় করুন (Maximize)' : 'মেনু ছোট করুন (Minimize)'}
              aria-label={sidebarCollapsed ? 'Maximize menu' : 'Minimize menu'}
              className="hidden lg:inline-flex p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                {groupBreadcrumbLabel}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {activeStaffMembers.length > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                <UserCog className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <select
                  aria-label="Active team desk role"
                  value={activeStaff?.id ?? ''}
                  onChange={(e) => setActiveStaffId(e.target.value)}
                  className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none max-w-[175px]"
                >
                  {activeStaffMembers.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.name} · {DESK_ROLE_LABELS[staff.deskRole ?? 'owner']}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => void refreshSilent()}
              title={lastSyncedAt ? `Last synced at ${lastSyncedAt}` : 'Sync latest team entries'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-teal-700' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>

            <span className="hidden xl:inline text-xs text-slate-500 whitespace-nowrap">
              {db?.settings.paymentChargeMode === 'company_expense'
                ? 'Charge Rule: Company Expense'
                : 'Charge Rule: Customer Pays'}
            </span>
            {isUsdTab && isTabAllowedForRole('usd-entry', activeDeskRole) ? (
              <button
                type="button"
                onClick={() => setActiveTab('usd-entry')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                New USD Order
              </button>
            ) : isTabAllowedForRole('purchases', activeDeskRole) ? (
              <button
                type="button"
                onClick={() => startNewPurchase()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                New Purchase
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAdvanceModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Deposit Advance
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : error || !db || !enriched ? (
            <div className="bg-white border border-red-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm font-medium text-red-700">
                {error || 'Unable to load ledger data.'}
              </p>
              <button
                type="button"
                onClick={() => void loadState()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'purchases' && (
                <CurrencyPurchaseView
                  customers={db.customers}
                  accounts={db.accounts}
                  purchases={enriched.purchases}
                  usdOrders={enriched.usdOrders}
                  settings={db.settings}
                  currencies={db.currencies}
                  chargePresets={db.chargePresets}
                  customerAdvanceBalances={customerAdvanceBalances}
                  selectedCurrencyFilter={selectedCurrencyFilter}
                  onSelectCurrencyFilter={setSelectedCurrencyFilter}
                  showNewForm={showNewPurchaseForm}
                  preselectedCustomerId={preselectedCustomerId}
                  onOpenNewForm={() => setShowNewPurchaseForm(true)}
                  onCloseNewForm={() => {
                    setShowNewPurchaseForm(false);
                    setPreselectedCustomerId(undefined);
                  }}
                  onCreateCustomer={handleCreateCustomer}
                  onSubmitPurchase={handleSubmitPurchase}
                  onViewPurchase={(pur: EnrichedPurchase) => setDetailPurchaseId(pur.id)}
                  onAddPayment={(pur: EnrichedPurchase) => setPaymentModalPurchaseId(pur.id)}
                  onOpenCustomerLedger={openCustomerLedger}
                />
              )}

              {activeTab === 'payments' && (
                <PaymentManagementView
                  accounts={enriched.accounts}
                  purchases={enriched.purchases}
                  payments={enriched.payments}
                  advances={enriched.advances}
                  usdOrders={enriched.usdOrders}
                  usdOrderPayments={enriched.usdOrderPayments}
                  onAddPayment={(pur) => setPaymentModalPurchaseId(pur.id)}
                  onViewPurchase={(pur) => setDetailPurchaseId(pur.id)}
                  onCollectUsdPayment={(ord) => setCollectModalOrderId(ord.id)}
                  onOpenAdvanceModal={() => openAdvanceModal()}
                  onCreateAccount={handleCreateAccount}
                />
              )}

              {activeTab === 'ledger' && (
                <CustomerLedgerView
                  customers={db.customers}
                  purchases={enriched.purchases}
                  payments={enriched.payments}
                  advances={enriched.advances}
                  usdOrders={enriched.usdOrders}
                  selectedCustomerId={ledgerCustomerId}
                  onSelectCustomer={setLedgerCustomerId}
                  onAddPayment={(pur) => setPaymentModalPurchaseId(pur.id)}
                  onViewPurchase={(pur) => setDetailPurchaseId(pur.id)}
                  onStartNewPurchaseForCustomer={(cid) => startNewPurchase(cid)}
                  onOpenAdvanceModal={(cid) => openAdvanceModal(cid)}
                  onDeliverUsd={(ord) => setDeliveryModalOrderId(ord.id)}
                  onCollectUsdPayment={(ord) => setCollectModalOrderId(ord.id)}
                  onViewUsdOrder={(ord) => setDetailOrderId(ord.id)}
                  onOpenDueReceipt={(customer, summary) =>
                    setReceiptTarget({ type: 'customer_due', customer, summary })
                  }
                />
              )}

              {activeTab === 'customers' && (
                <CustomersView
                  customers={db.customers}
                  purchases={enriched.purchases}
                  payments={enriched.payments}
                  advances={enriched.advances}
                  usdOrders={enriched.usdOrders}
                  onCreateCustomer={handleCreateCustomer}
                  onUpdateCustomer={handleUpdateCustomer}
                  onOpenLedger={openCustomerLedger}
                  onNewPurchase={(cid) => startNewPurchase(cid)}
                  onOpenAdvanceModal={(cid) => openAdvanceModal(cid)}
                />
              )}

              {activeTreasurySection && (
                <TreasuryOperationsView
                  activeSection={activeTreasurySection}
                  onChangeSection={setTreasurySection}
                  db={db}
                  purchases={enriched.purchases}
                  usdOrders={enriched.usdOrders}
                  accounts={enriched.accounts}
                  onCreateTransfer={handleCreateTransfer}
                  onCreateExpense={handleCreateExpense}
                  onCreateDayClose={handleCreateDayClose}
                  onCreateAllocation={handleCreateAllocation}
                  onDeleteAllocation={handleDeleteAllocation}
                  onViewPurchase={(pur) => setDetailPurchaseId(pur.id)}
                  onViewUsdOrder={(ord) => setDetailOrderId(ord.id)}
                />
              )}

              {activeReportSection && (
                <ReportsView
                  purchases={enriched.purchases}
                  payments={enriched.payments}
                  usdOrders={enriched.usdOrders}
                  usdOrderPayments={enriched.usdOrderPayments}
                  accounts={enriched.accounts}
                  advances={enriched.advances}
                  customers={db.customers}
                  staffMembers={db.staffMembers}
                  expenses={db.expenses}
                  transfers={db.transfers}
                  activeSection={activeReportSection}
                  onChangeSection={setReportSection}
                  onViewPurchase={(pur) => setDetailPurchaseId(pur.id)}
                  onViewUsdOrder={(ord) => setDetailOrderId(ord.id)}
                  onOpenCustomerLedger={openCustomerLedger}
                />
              )}

              {activeTab === 'master-data' && (
                <MasterDataView
                  currencies={db.currencies}
                  staffMembers={db.staffMembers}
                  accounts={enriched.accounts}
                  cancellationReasons={db.cancellationReasons}
                  chargePresets={db.chargePresets}
                  onCreateCurrency={handleCreateMasterCurrency}
                  onUpdateCurrency={handleUpdateMasterCurrency}
                  onCreateStaff={handleCreateStaffMember}
                  onUpdateStaff={handleUpdateStaffMember}
                  onCreateAccount={handleCreateAccount}
                  onUpdateAccount={handleUpdateAccount}
                  onCreateReason={handleCreateCancellationReason}
                  onUpdateReason={handleUpdateCancellationReason}
                  onCreateChargePreset={handleCreateChargePreset}
                  onUpdateChargePreset={handleUpdateChargePreset}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsWorkflowView
                  settings={db.settings}
                  currencies={db.currencies}
                  onUpdateSettings={handleUpdateSettings}
                  onResetDemo={handleResetDemo}
                  onDownloadBackup={fetchBackupData}
                  onRestoreBackup={handleRestoreBackup}
                />
              )}

              {activeTab === 'usd-entry' && (
                <UsdOrderForm
                  customers={db.customers}
                  settings={db.settings}
                  currencies={db.currencies}
                  nextOrderCode={getNextOrderCode(enriched.usdOrders)}
                  onCreateCustomer={handleCreateCustomer}
                  onSubmitOrder={handleCreateUsdOrder}
                  onCancel={() => setActiveTab('usd-all')}
                />
              )}

              {(activeTab === 'usd-dashboard' ||
                activeTab === 'usd-all' ||
                activeTab === 'usd-pending' ||
                activeTab === 'usd-processing' ||
                activeTab === 'usd-completed' ||
                activeTab === 'usd-cancelled') && (
                <UsdOrdersView
                  orders={enriched.usdOrders}
                  mode={
                    activeTab === 'usd-dashboard'
                      ? 'dashboard'
                      : activeTab === 'usd-all'
                        ? 'all'
                        : activeTab === 'usd-pending'
                          ? 'Pending'
                          : activeTab === 'usd-processing'
                            ? 'Processing'
                            : activeTab === 'usd-completed'
                              ? 'Completed'
                              : 'Cancelled'
                  }
                  onChangeMode={setUsdListMode}
                  onNewOrder={() => setActiveTab('usd-entry')}
                  onViewOrder={(ord) => setDetailOrderId(ord.id)}
                  onEditOrder={(ord) => setEditingOrderId(ord.id)}
                  onChangeStatus={(ord) => setStatusModalOrderId(ord.id)}
                  onDeliverUsd={(ord) => setDeliveryModalOrderId(ord.id)}
                  onCollectPayment={(ord) => setCollectModalOrderId(ord.id)}
                  onOpenCustomerLedger={openCustomerLedger}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Purchase Detail Drawer */}
      {detailPurchase && enriched && (
        <PurchaseDetailDrawer
          purchase={detailPurchase}
          usdOrders={enriched.usdOrders}
          onClose={() => setDetailPurchaseId(null)}
          onAddPayment={(pur) => setPaymentModalPurchaseId(pur.id)}
          onOpenCustomerLedger={openCustomerLedger}
          onOpenReceipt={(pur) => setReceiptTarget({ type: 'purchase', purchase: pur })}
          onCreateAllocation={handleCreateAllocation}
          onDeleteAllocation={handleDeleteAllocation}
        />
      )}

      {/* Add Payment Modal */}
      {paymentModalPurchase && db && enriched && (
        <AddPaymentModal
          purchase={paymentModalPurchase}
          customers={db.customers}
          accounts={db.accounts}
          usdOrders={enriched.usdOrders}
          settings={db.settings}
          chargePresets={db.chargePresets}
          customerAdvanceBalances={customerAdvanceBalances}
          onClose={() => setPaymentModalPurchaseId(null)}
          onSubmitPayment={handleSubmitPayment}
        />
      )}

      {/* USD Order Detail Drawer */}
      {detailOrder && (
        <UsdOrderDetailDrawer
          order={detailOrder}
          buyerAvailableAdvanceBdt={customerAdvanceBalances[detailOrder.customerId] ?? 0}
          onClose={() => setDetailOrderId(null)}
          onEdit={(ord) => {
            setDetailOrderId(null);
            setEditingOrderId(ord.id);
          }}
          onChangeStatus={(ord) => setStatusModalOrderId(ord.id)}
          onDeliverUsd={(ord) => setDeliveryModalOrderId(ord.id)}
          onCollectPayment={(ord) => setCollectModalOrderId(ord.id)}
          onAdjustAdvance={handleAdjustUsdOrderAdvance}
          onOpenCustomerLedger={openCustomerLedger}
          onOpenReceipt={(ord) => setReceiptTarget({ type: 'usd_order', order: ord })}
        />
      )}

      {/* Edit USD Order Modal */}
      {editingOrder && db && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-4xl my-8">
            <UsdOrderForm
              customers={db.customers}
              settings={db.settings}
              currencies={db.currencies}
              nextOrderCode={editingOrder.orderCode}
              editingOrder={editingOrder}
              onCreateCustomer={handleCreateCustomer}
              onSubmitOrder={handleEditUsdOrder}
              onCancel={() => setEditingOrderId(null)}
            />
          </div>
        </div>
      )}

      {/* Change USD Order Status Modal */}
      {statusModalOrder && db && (
        <UsdOrderStatusModal
          order={statusModalOrder}
          staffMembers={db.staffMembers}
          cancellationReasons={db.cancellationReasons}
          onClose={() => setStatusModalOrderId(null)}
          onSubmitStatus={handleUpdateUsdOrderStatus}
        />
      )}

      {/* Partial / Full USD Delivery Modal */}
      {deliveryModalOrder && db && (
        <UsdOrderDeliveryModal
          order={deliveryModalOrder}
          staffMembers={db.staffMembers}
          onClose={() => setDeliveryModalOrderId(null)}
          onSubmitDelivery={handleSubmitUsdDelivery}
        />
      )}

      {/* USD Order Payment Collection Modal */}
      {collectModalOrder && enriched && (
        <UsdOrderPaymentModal
          order={collectModalOrder}
          accounts={enriched.accounts}
          onClose={() => setCollectModalOrderId(null)}
          onCollectPayment={handleCollectUsdPayment}
        />
      )}

      {/* Customer Advance Deposit Modal */}
      {advanceModalOpen && db && (
        <AdvanceDepositModal
          customers={db.customers}
          accounts={db.accounts}
          preselectedCustomerId={advanceModalCustomerId}
          onClose={() => {
            setAdvanceModalOpen(false);
            setAdvanceModalCustomerId(undefined);
          }}
          onSubmitAdvance={handleSubmitAdvanceDeposit}
        />
      )}

      {/* Printable Receipt & WhatsApp Summary Modal */}
      {receiptTarget && (
        <ReceiptModal target={receiptTarget} onClose={() => setReceiptTarget(null)} />
      )}
    </div>
  );
}
