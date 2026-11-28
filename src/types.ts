export type AccountMethod = 'Cash' | 'Bank' | 'Wallet';
export type PaymentMethod = AccountMethod | 'Advance' | 'DirectBuyer';
export type DirectSettlementTarget = 'usd_order' | 'advance';
export type PaymentBy = 'Self' | 'Other Customer';
export type PurchaseStatus = 'Paid' | 'Partial' | 'Due';
export type PaymentChargeMode = 'customer' | 'company_expense';
export type PartyType = 'Supplier' | 'UsdBuyer' | 'Both';
export type DeskRole = 'owner' | 'currency_desk' | 'usd_desk' | 'payment_desk';
export type ExpectedPaymentPlan = 'Cash' | 'Bank' | 'Wallet' | 'DirectBuyer' | 'Mixed';

export type CurrencyCode = string;

export interface MasterCurrency {
  code: string;
  name: string;
  defaultRateBdt: number;
  usdConversionRate?: number;
  active: boolean;
}

export interface StaffMember {
  id: string;
  code: string;
  name: string;
  role: string;
  deskRole?: DeskRole;
  phone: string;
  active: boolean;
  createdAt: string;
}

export interface CancellationReasonMaster {
  id: string;
  label: string;
  active: boolean;
}

export type ChargePresetCategory = 'purchase_charge' | 'payment_charge' | 'expense';

export interface ChargePreset {
  id: string;
  name: string;
  category: ChargePresetCategory;
  defaultAmountBdt: number;
  active: boolean;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  partyType?: PartyType;
  phone: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface PaymentAccount {
  id: string;
  name: string;
  method: AccountMethod;
  accountNumber: string;
  openingBalance: number;
  createdAt: string;
}

export interface Purchase {
  id: string;
  txCode: string;
  dateTime: string;
  customerId: string;
  currency: CurrencyCode;
  exchangeRate: number;
  currencyAmount: number;
  currencyValueBdt: number;
  purchaseCharge: number;
  totalBdt: number;
  linkedUsdOrderId?: string;
  notes: string;
  createdBy?: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  paymentCode: string;
  purchaseId: string;
  dateTime: string;
  paymentBy: PaymentBy;
  payerCustomerId: string;
  method: PaymentMethod;
  accountId: string;
  directSettlementTarget?: DirectSettlementTarget;
  linkedUsdOrderId?: string;
  directChannel?: AccountMethod;
  directReference?: string;
  amount: number;
  charge: number;
  chargeMode: PaymentChargeMode;
  totalPayment: number;
  notes: string;
  createdBy?: string;
  createdAt: string;
}

export interface CustomerAdvance {
  id: string;
  advanceCode: string;
  customerId: string;
  dateTime: string;
  method: AccountMethod;
  accountId: string;
  amount: number;
  notes: string;
  createdBy?: string;
  createdAt: string;
}

export interface AppSettings {
  paymentChargeMode: PaymentChargeMode;
  defaultRates: Record<CurrencyCode, number>;
}

export type UsdOrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled';
export type CancelledBy = 'Buyer' | 'Seller';

export interface UsdOrder {
  id: string;
  orderCode: string;
  orderDate: string;
  customerId: string;
  orderUsd: number;
  usdRate: number;
  sourceCurrency?: CurrencyCode;
  requiredSar: number;
  sarRate: number;
  totalCostBdt: number;
  expectedPaymentPlan?: ExpectedPaymentPlan;
  notes: string;
  status: UsdOrderStatus;
  completionDate?: string;
  completedBy?: string;
  completionTime?: string;
  cancellationDate?: string;
  cancelledBy?: CancelledBy;
  cancellationReason?: string;
  cancellationRemarks?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UsdDelivery {
  id: string;
  deliveryCode: string;
  orderId: string;
  deliveryDate: string;
  deliveredUsd: number;
  deliveredBy: string;
  notes: string;
  createdAt: string;
}

export interface UsdOrderAdvanceAdjustment {
  id: string;
  adjustmentCode: string;
  orderId: string;
  customerId: string;
  dateTime: string;
  amountBdt: number;
  notes: string;
  createdAt: string;
}

export interface UsdOrderPayment {
  id: string;
  collectionCode: string;
  orderId: string;
  customerId: string;
  dateTime: string;
  method: AccountMethod;
  accountId: string;
  amountBdt: number;
  charge: number;
  notes: string;
  createdBy?: string;
  createdAt: string;
}

export interface EnrichedUsdOrderPayment extends UsdOrderPayment {
  orderCode: string;
  customerName: string;
  accountName: string;
}

export interface EnrichedUsdOrder extends UsdOrder {
  customerName: string;
  customerCode: string;
  effectiveSourceCurrency: CurrencyCode;
  orderValueBdt: number;
  estimatedProfitBdt: number;
  deliveries: UsdDelivery[];
  deliveredUsd: number;
  remainingUsd: number;
  advanceAdjustments: UsdOrderAdvanceAdjustment[];
  advanceAdjustedBdt: number;
  directSettlements: EnrichedPayment[];
  directSettledBdt: number;
  orderPayments: EnrichedUsdOrderPayment[];
  directCollectedBdt: number;
  netOrderReceivableBdt: number;
  linkedPurchases: Array<{
    id: string;
    txCode: string;
    customerName: string;
    currency: CurrencyCode;
    currencyAmount: number;
    totalBdt: number;
  }>;
  actualSourcedSar: number;
  actualSourcedSourceAmount: number;
  actualSourcedCostBdt: number;
}

export interface AccountTransfer {
  id: string;
  transferCode: string;
  dateTime: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  fee: number;
  notes: string;
  createdAt: string;
}

export interface OfficeExpense {
  id: string;
  expenseCode: string;
  dateTime: string;
  category: string;
  accountId: string;
  amount: number;
  paidBy: string;
  notes: string;
  createdAt: string;
}

export interface DayCloseAccountSnapshot {
  accountId: string;
  accountName: string;
  method: AccountMethod;
  systemBalance: number;
  actualBalance: number;
  variance: number;
}

export interface DayCloseRecord {
  id: string;
  closeCode: string;
  closeDate: string;
  closedBy: string;
  systemTotalBalanceBdt: number;
  actualTotalBalanceBdt: number;
  totalVarianceBdt: number;
  status: 'Matched' | 'Variance';
  accountSnapshots: DayCloseAccountSnapshot[];
  notes: string;
  createdAt: string;
}

export interface PurchaseAllocation {
  id: string;
  allocationCode: string;
  purchaseId: string;
  usdOrderId: string;
  allocatedForeignAmount: number;
  allocatedBdtCost: number;
  notes: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  entityType: string;
  entityCode: string;
  actor: string;
  summary: string;
}

export interface CurrencyStockRow {
  currency: CurrencyCode;
  name: string;
  purchasedQty: number;
  purchasedCostBdt: number;
  avgBuyRateBdt: number;
  allocatedOrDeliveredQty: number;
  availableQty: number;
  estimatedStockValueBdt: number;
}

export interface DatabaseState {
  customers: Customer[];
  accounts: PaymentAccount[];
  purchases: Purchase[];
  payments: Payment[];
  advances: CustomerAdvance[];
  usdOrders: UsdOrder[];
  usdDeliveries: UsdDelivery[];
  usdOrderAdjustments: UsdOrderAdvanceAdjustment[];
  usdOrderPayments: UsdOrderPayment[];
  transfers: AccountTransfer[];
  expenses: OfficeExpense[];
  dayCloses: DayCloseRecord[];
  purchaseAllocations: PurchaseAllocation[];
  auditLogs: AuditLogEntry[];
  staffMembers: StaffMember[];
  currencies: MasterCurrency[];
  cancellationReasons: CancellationReasonMaster[];
  chargePresets: ChargePreset[];
  settings: AppSettings;
}

export interface EnrichedPurchase extends Purchase {
  customerName: string;
  customerCode: string;
  linkedUsdOrderCode?: string;
  linkedUsdOrderCustomerName?: string;
  allocations: Array<
    PurchaseAllocation & {
      usdOrderCode: string;
      usdOrderCustomerName: string;
    }
  >;
  allocatedForeignAmount: number;
  unallocatedForeignAmount: number;
  payments: EnrichedPayment[];
  paidPrincipalBdt: number;
  totalPaymentChargeBdt: number;
  customerChargeBdt: number;
  companyExpenseChargeBdt: number;
  dueBdt: number;
  status: PurchaseStatus;
}

export interface EnrichedPayment extends Payment {
  purchaseTxCode: string;
  buyerCustomerId: string;
  buyerCustomerName: string;
  payerCustomerName: string;
  accountName: string;
  linkedUsdOrderCode?: string;
  currency: CurrencyCode;
  currencyAmount: number;
}

export interface EnrichedCustomerAdvance extends CustomerAdvance {
  customerName: string;
  customerCode: string;
  accountName: string;
}

export interface EnrichedAccount extends PaymentAccount {
  totalInflowPrincipal: number;
  totalUsdOrderCollections: number;
  totalPurchaseOutflow: number;
  totalAdvanceDeposits: number;
  totalCustomerChargeCollected: number;
  totalCompanyExpenseCharge: number;
  totalTransfersIn: number;
  totalTransfersOut: number;
  totalExpensesOut: number;
  currentBalance: number;
  transactionCount: number;
}

