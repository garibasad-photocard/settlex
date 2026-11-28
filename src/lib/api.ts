import type {
  AccountMethod,
  AccountTransfer,
  AppSettings,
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
  PaymentBy,
  PaymentMethod,
  Purchase,
  PurchaseAllocation,
  StaffMember,
  UsdDelivery,
  UsdOrder,
  UsdOrderAdvanceAdjustment,
  UsdOrderPayment,
  UsdOrderStatus,
} from '../types';

let activeStaffActor = 'Admin Desk (Owner)';

export function setActiveStaffActor(name: string): void {
  activeStaffActor = name.trim() || 'Admin Desk (Owner)';
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-staff-actor': activeStaffActor,
      ...(options?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export function fetchState(): Promise<DatabaseState> {
  return request<DatabaseState>('/api/state');
}

export function resetDemoData(): Promise<DatabaseState> {
  return request<DatabaseState>('/api/reset-demo', { method: 'POST' });
}

export function createCustomer(payload: {
  name: string;
  partyType?: PartyType;
  phone: string;
  address: string;
  notes: string;
}): Promise<{ customer: Customer; state: DatabaseState }> {
  return request('/api/customers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCustomer(
  id: string,
  payload: {
    name: string;
    partyType?: PartyType;
    phone: string;
    address: string;
    notes: string;
  },
): Promise<{ customer: Customer; state: DatabaseState }> {
  return request(`/api/customers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function createAccount(payload: {
  name: string;
  method: AccountMethod;
  accountNumber: string;
  openingBalance: number;
}): Promise<{ account: PaymentAccount; state: DatabaseState }> {
  return request('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface PurchasePaymentDraft {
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
}

export function createPurchase(payload: {
  customerId: string;
  dateTime?: string;
  currency: CurrencyCode;
  exchangeRate: number;
  currencyAmount: number;
  purchaseCharge: number;
  linkedUsdOrderId?: string;
  notes?: string;
  payments: PurchasePaymentDraft[];
}): Promise<{ purchase: Purchase; payments: Payment[]; state: DatabaseState }> {
  return request('/api/purchases', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createPayment(payload: {
  purchaseId: string;
  dateTime?: string;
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
}): Promise<{ payment: Payment; state: DatabaseState }> {
  return request('/api/payments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createCustomerAdvance(payload: {
  customerId: string;
  dateTime?: string;
  accountId: string;
  amount: number;
  notes?: string;
}): Promise<{ advance: CustomerAdvance; state: DatabaseState }> {
  return request('/api/advances', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createUsdOrder(payload: {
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
}): Promise<{ order: UsdOrder; state: DatabaseState }> {
  return request('/api/usd-orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUsdOrder(
  id: string,
  payload: {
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
  },
): Promise<{ order: UsdOrder; state: DatabaseState }> {
  return request(`/api/usd-orders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function updateUsdOrderStatus(
  id: string,
  payload: {
    status: UsdOrderStatus;
    completionDate?: string;
    completedBy?: string;
    cancellationDate?: string;
    cancelledBy?: CancelledBy;
    cancellationReason?: string;
    cancellationRemarks?: string;
  },
): Promise<{ order: UsdOrder; state: DatabaseState }> {
  return request(`/api/usd-orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createUsdDelivery(
  orderId: string,
  payload: {
    deliveryDate: string;
    deliveredUsd: number;
    deliveredBy: string;
    notes?: string;
  },
): Promise<{ delivery: UsdDelivery; order: UsdOrder; state: DatabaseState }> {
  return request(`/api/usd-orders/${orderId}/deliveries`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function adjustUsdOrderAdvance(
  orderId: string,
  payload: {
    amountBdt: number;
    notes?: string;
  },
): Promise<{ adjustment: UsdOrderAdvanceAdjustment; state: DatabaseState }> {
  return request(`/api/usd-orders/${orderId}/adjust-advance`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function collectUsdOrderPayment(
  orderId: string,
  payload: {
    dateTime?: string;
    accountId: string;
    amountBdt: number;
    charge?: number;
    notes?: string;
  },
): Promise<{ orderPayment: UsdOrderPayment; state: DatabaseState }> {
  return request(`/api/usd-orders/${orderId}/payments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateSettings(
  payload: Partial<AppSettings>,
): Promise<{ settings: AppSettings; state: DatabaseState }> {
  return request('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function updateAccount(
  id: string,
  payload: {
    name?: string;
    method?: AccountMethod;
    accountNumber?: string;
    openingBalance?: number;
  },
): Promise<{ account: PaymentAccount; state: DatabaseState }> {
  return request(`/api/accounts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function createStaffMember(payload: {
  name: string;
  role: string;
  deskRole?: DeskRole;
  phone?: string;
}): Promise<{ staff: StaffMember; state: DatabaseState }> {
  return request('/api/master/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateStaffMember(
  id: string,
  payload: Partial<Pick<StaffMember, 'name' | 'role' | 'deskRole' | 'phone' | 'active'>>,
): Promise<{ staff: StaffMember; state: DatabaseState }> {
  return request(`/api/master/staff/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createMasterCurrency(payload: {
  code: string;
  name: string;
  defaultRateBdt: number;
  usdConversionRate?: number;
}): Promise<{ currency: MasterCurrency; state: DatabaseState }> {
  return request('/api/master/currencies', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateMasterCurrency(
  code: string,
  payload: Partial<Pick<MasterCurrency, 'name' | 'defaultRateBdt' | 'usdConversionRate' | 'active'>>,
): Promise<{ currency: MasterCurrency; state: DatabaseState }> {
  return request(`/api/master/currencies/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createCancellationReason(payload: {
  label: string;
}): Promise<{ reason: CancellationReasonMaster; state: DatabaseState }> {
  return request('/api/master/cancellation-reasons', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCancellationReason(
  id: string,
  payload: Partial<Pick<CancellationReasonMaster, 'label' | 'active'>>,
): Promise<{ reason: CancellationReasonMaster; state: DatabaseState }> {
  return request(`/api/master/cancellation-reasons/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createChargePreset(payload: {
  name: string;
  category: ChargePresetCategory;
  defaultAmountBdt: number;
}): Promise<{ preset: ChargePreset; state: DatabaseState }> {
  return request('/api/master/charge-presets', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateChargePreset(
  id: string,
  payload: Partial<Pick<ChargePreset, 'name' | 'category' | 'defaultAmountBdt' | 'active'>>,
): Promise<{ preset: ChargePreset; state: DatabaseState }> {
  return request(`/api/master/charge-presets/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createTransfer(payload: {
  dateTime?: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  fee?: number;
  notes?: string;
}): Promise<{ transfer: AccountTransfer; state: DatabaseState }> {
  return request('/api/transfers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createExpense(payload: {
  dateTime?: string;
  category: string;
  accountId: string;
  amount: number;
  paidBy?: string;
  notes?: string;
}): Promise<{ expense: OfficeExpense; state: DatabaseState }> {
  return request('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createDayClose(payload: {
  closeDate: string;
  closedBy: string;
  accountSnapshots: Array<{
    accountId: string;
    actualBalance: number;
  }>;
  notes?: string;
}): Promise<{ dayClose: DayCloseRecord; state: DatabaseState }> {
  return request('/api/day-closes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createPurchaseAllocation(
  purchaseId: string,
  payload: {
    usdOrderId: string;
    allocatedForeignAmount: number;
    notes?: string;
  },
): Promise<{ allocation: PurchaseAllocation; state: DatabaseState }> {
  return request(`/api/purchases/${purchaseId}/allocations`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deletePurchaseAllocation(
  allocationId: string,
): Promise<{ state: DatabaseState }> {
  return request(`/api/allocations/${allocationId}`, {
    method: 'DELETE',
  });
}

export function fetchBackupData(): Promise<DatabaseState> {
  return request<DatabaseState>('/api/backup');
}

export function restoreBackupData(
  backupState: unknown,
): Promise<{ state: DatabaseState }> {
  return request('/api/restore', {
    method: 'POST',
    body: JSON.stringify({ data: backupState }),
  });
}

export type { DayCloseAccountSnapshot };
