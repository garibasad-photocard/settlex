import React, { useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import type {
  AccountMethod,
  CancellationReasonMaster,
  ChargePreset,
  ChargePresetCategory,
  DeskRole,
  EnrichedAccount,
  MasterCurrency,
  StaffMember,
} from '../types';
import { formatBdt, formatNumber } from '../lib/ledger';

type MasterTab =
  | 'currencies'
  | 'staff'
  | 'accounts'
  | 'reasons'
  | 'charges';

interface MasterDataViewProps {
  currencies: MasterCurrency[];
  staffMembers: StaffMember[];
  accounts: EnrichedAccount[];
  cancellationReasons: CancellationReasonMaster[];
  chargePresets: ChargePreset[];
  onCreateCurrency: (payload: {
    code: string;
    name: string;
    defaultRateBdt: number;
    usdConversionRate?: number;
  }) => Promise<void>;
  onUpdateCurrency: (
    code: string,
    payload: Partial<
      Pick<MasterCurrency, 'name' | 'defaultRateBdt' | 'usdConversionRate' | 'active'>
    >,
  ) => Promise<void>;
  onCreateStaff: (payload: {
    name: string;
    role: string;
    deskRole?: DeskRole;
    phone?: string;
  }) => Promise<void>;
  onUpdateStaff: (
    id: string,
    payload: Partial<Pick<StaffMember, 'name' | 'role' | 'deskRole' | 'phone' | 'active'>>,
  ) => Promise<void>;
  onCreateAccount: (payload: {
    name: string;
    method: AccountMethod;
    accountNumber: string;
    openingBalance: number;
  }) => Promise<void>;
  onUpdateAccount: (
    id: string,
    payload: {
      name?: string;
      method?: AccountMethod;
      accountNumber?: string;
      openingBalance?: number;
    },
  ) => Promise<void>;
  onCreateReason: (payload: { label: string }) => Promise<void>;
  onUpdateReason: (
    id: string,
    payload: Partial<Pick<CancellationReasonMaster, 'label' | 'active'>>,
  ) => Promise<void>;
  onCreateChargePreset: (payload: {
    name: string;
    category: ChargePresetCategory;
    defaultAmountBdt: number;
  }) => Promise<void>;
  onUpdateChargePreset: (
    id: string,
    payload: Partial<Pick<ChargePreset, 'name' | 'category' | 'defaultAmountBdt' | 'active'>>,
  ) => Promise<void>;
}

const CATEGORY_LABELS: Record<ChargePresetCategory, string> = {
  purchase_charge: 'Purchase Charge',
  payment_charge: 'Payment Charge',
  expense: 'Company Expense',
};

const DESK_ROLE_LABELS: Record<DeskRole, string> = {
  owner: 'Owner / All Access',
  currency_desk: 'Currency Buy Desk (SAR/AED)',
  usd_desk: 'USD Sales Desk',
  payment_desk: 'Payment & Cash Desk',
};

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  currencies,
  staffMembers,
  accounts,
  cancellationReasons,
  chargePresets,
  onCreateCurrency,
  onUpdateCurrency,
  onCreateStaff,
  onUpdateStaff,
  onCreateAccount,
  onUpdateAccount,
  onCreateReason,
  onUpdateReason,
  onCreateChargePreset,
  onUpdateChargePreset,
}) => {
  const [tab, setTab] = useState<MasterTab>('currencies');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Currency form state
  const [curCode, setCurCode] = useState('');
  const [curName, setCurName] = useState('');
  const [curRate, setCurRate] = useState('');
  const [curUsdRatio, setCurUsdRatio] = useState('');
  const [editingCurrencyCode, setEditingCurrencyCode] = useState<string | null>(null);
  const [editCurRate, setEditCurRate] = useState('');
  const [editCurUsdRatio, setEditCurUsdRatio] = useState('');

  // Staff form state
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('Operator');
  const [staffDeskRole, setStaffDeskRole] = useState<DeskRole>('currency_desk');
  const [staffPhone, setStaffPhone] = useState('');

  // Account form state
  const [accName, setAccName] = useState('');
  const [accMethod, setAccMethod] = useState<AccountMethod>('Bank');
  const [accNumber, setAccNumber] = useState('');
  const [accOpening, setAccOpening] = useState('0');
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccNumber, setEditAccNumber] = useState('');

  // Cancellation reason form state
  const [reasonLabel, setReasonLabel] = useState('');

  // Charge preset form state
  const [presetName, setPresetName] = useState('');
  const [presetCategory, setPresetCategory] =
    useState<ChargePresetCategory>('payment_charge');
  const [presetAmount, setPresetAmount] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editPresetAmount, setEditPresetAmount] = useState('');

  const handleAddCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const rate = Number(curRate);
    if (!curCode.trim() || !Number.isFinite(rate) || rate <= 0) {
      setError('Valid currency code and BDT rate are required.');
      return;
    }
    setBusyId('add-currency');
    try {
      await onCreateCurrency({
        code: curCode.trim().toUpperCase(),
        name: curName.trim() || curCode.trim().toUpperCase(),
        defaultRateBdt: rate,
        usdConversionRate: Number(curUsdRatio) > 0 ? Number(curUsdRatio) : undefined,
      });
      setCurCode('');
      setCurName('');
      setCurRate('');
      setCurUsdRatio('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add currency.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCurrencyEdit = async (code: string) => {
    setError(null);
    const rate = Number(editCurRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError('Rate must be greater than zero.');
      return;
    }
    setBusyId(`cur-${code}`);
    try {
      await onUpdateCurrency(code, {
        defaultRateBdt: rate,
        usdConversionRate:
          Number(editCurUsdRatio) > 0 ? Number(editCurUsdRatio) : undefined,
      });
      setEditingCurrencyCode(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update currency.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!staffName.trim()) {
      setError('Staff / operator name is required.');
      return;
    }
    setBusyId('add-staff');
    try {
      await onCreateStaff({
        name: staffName.trim(),
        role: staffRole.trim() || 'Operator',
        deskRole: staffDeskRole,
        phone: staffPhone.trim(),
      });
      setStaffName('');
      setStaffPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add staff.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!accName.trim()) {
      setError('Account name is required.');
      return;
    }
    setBusyId('add-acc');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAccountEdit = async (id: string) => {
    setError(null);
    if (!editAccName.trim()) {
      setError('Account name cannot be empty.');
      return;
    }
    setBusyId(`acc-${id}`);
    try {
      await onUpdateAccount(id, {
        name: editAccName.trim(),
        accountNumber: editAccNumber.trim(),
      });
      setEditingAccId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddReason = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!reasonLabel.trim()) {
      setError('Cancellation reason label is required.');
      return;
    }
    setBusyId('add-reason');
    try {
      await onCreateReason({ label: reasonLabel.trim() });
      setReasonLabel('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add reason.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!presetName.trim()) {
      setError('Charge preset name is required.');
      return;
    }
    setBusyId('add-preset');
    try {
      await onCreateChargePreset({
        name: presetName.trim(),
        category: presetCategory,
        defaultAmountBdt: Math.max(0, Number(presetAmount) || 0),
      });
      setPresetName('');
      setPresetAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add charge preset.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePresetEdit = async (id: string) => {
    setError(null);
    setBusyId(`chg-${id}`);
    try {
      await onUpdateChargePreset(id, {
        defaultAmountBdt: Math.max(0, Number(editPresetAmount) || 0),
      });
      setEditingPresetId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update charge preset.');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{ id: MasterTab; label: string; count: number }> = [
    { id: 'currencies', label: 'Currencies & Rates', count: currencies.length },
    { id: 'staff', label: 'Staff / Operators', count: staffMembers.length },
    { id: 'accounts', label: 'Payment Accounts', count: accounts.length },
    { id: 'reasons', label: 'Cancellation Reasons', count: cancellationReasons.length },
    { id: 'charges', label: 'Charge & Expense Presets', count: chargePresets.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Sub-tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Master Data Hub (মাস্টার ডাটা ব্যবস্থাপনা)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              কারেন্সি ও রেট, স্টাফ/অপারেটর, পেমেন্ট অ্যাকাউন্ট, অর্ডার বাতিলের কারণ এবং চার্জ ও খরচের খাত এক জায়গায় সেটআপ করুন
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}{' '}
              <span className="font-mono text-[11px] text-slate-400">({t.count})</span>
            </button>
          ))}
        </div>

        {error && (
          <div className="px-4 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {error}
          </div>
        )}
      </div>

      {/* Tab 1: Currencies & Rates */}
      {tab === 'currencies' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <form
            onSubmit={handleAddCurrency}
            className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900">
              Add New Currency (নতুন কারেন্সি যোগ করুন)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={curCode}
                  onChange={(e) => setCurCode(e.target.value.toUpperCase())}
                  placeholder="e.g. BHD"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono uppercase focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency Name
                </label>
                <input
                  type="text"
                  value={curName}
                  onChange={(e) => setCurName(e.target.value)}
                  placeholder="e.g. Bahraini Dinar"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Rate (BDT) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={curRate}
                  onChange={(e) => setCurRate(e.target.value)}
                  placeholder="320"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  1 USD = ? (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={curUsdRatio}
                    onChange={(e) => setCurUsdRatio(e.target.value)}
                    placeholder="3.75"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={busyId === 'add-currency'}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Code</th>
                  <th className="py-2.5 px-4 font-semibold">Currency Name</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Default Rate (BDT)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">1 USD Ratio</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {currencies.map((cur) => {
                  const isEditing = editingCurrencyCode === cur.code;
                  return (
                    <tr key={cur.code} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {cur.code}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{cur.name}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editCurRate}
                            onChange={(e) => setEditCurRate(e.target.value)}
                            className="w-24 px-2 py-1 text-right border border-slate-300 rounded font-mono"
                          />
                        ) : (
                          formatBdt(cur.defaultRateBdt)
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editCurUsdRatio}
                            onChange={(e) => setEditCurUsdRatio(e.target.value)}
                            placeholder="—"
                            className="w-20 px-2 py-1 text-right border border-slate-300 rounded font-mono"
                          />
                        ) : cur.usdConversionRate ? (
                          formatNumber(cur.usdConversionRate)
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={
                            cur.active
                              ? 'font-semibold text-emerald-700'
                              : 'font-medium text-slate-400'
                          }
                        >
                          {cur.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={busyId === `cur-${cur.code}`}
                                onClick={() => void handleSaveCurrencyEdit(cur.code)}
                                className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCurrencyCode(null)}
                                className="text-slate-500 hover:text-slate-800"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCurrencyCode(cur.code);
                                  setEditCurRate(String(cur.defaultRateBdt));
                                  setEditCurUsdRatio(
                                    cur.usdConversionRate ? String(cur.usdConversionRate) : '',
                                  );
                                }}
                                className="text-teal-700 font-medium hover:underline inline-flex items-center gap-1"
                              >
                                <Pencil className="w-3 h-3" />
                                Edit Rate
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `cur-${cur.code}`}
                                onClick={() => {
                                  setBusyId(`cur-${cur.code}`);
                                  void onUpdateCurrency(cur.code, { active: !cur.active }).finally(
                                    () => setBusyId(null),
                                  );
                                }}
                                className="text-slate-600 hover:text-slate-900 font-medium"
                              >
                                {cur.active ? 'Disable' : 'Enable'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Staff / Operators */}
      {tab === 'staff' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <form
            onSubmit={handleAddStaff}
            className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900">
              Add Staff / Operator (ডেলিভারি ও অর্ডার সম্পন্নকারী যোগ করুন)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Staff / Operator Name *
                </label>
                <input
                  type="text"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. রাশেদ (Rashed)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="Operator">Operator</option>
                  <option value="Cashier">Cashier</option>
                  <option value="Manager">Manager</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Desk Role (দায়িত্ব)
                </label>
                <select
                  value={staffDeskRole}
                  onChange={(e) => setStaffDeskRole(e.target.value as DeskRole)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {(Object.keys(DESK_ROLE_LABELS) as DeskRole[]).map((dr) => (
                    <option key={dr} value={dr}>
                      {DESK_ROLE_LABELS[dr]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={staffPhone}
                    onChange={(e) => setStaffPhone(e.target.value)}
                    placeholder="+880 17..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={busyId === 'add-staff'}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Code</th>
                  <th className="py-2.5 px-4 font-semibold">Name</th>
                  <th className="py-2.5 px-4 font-semibold">Title</th>
                  <th className="py-2.5 px-4 font-semibold">Desk Access Role</th>
                  <th className="py-2.5 px-4 font-semibold">Phone</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {staffMembers.map((stf) => (
                  <tr key={stf.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                      {stf.code}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{stf.name}</td>
                    <td className="py-3 px-4 text-slate-700">{stf.role}</td>
                    <td className="py-3 px-4">
                      <select
                        value={stf.deskRole ?? 'owner'}
                        disabled={busyId === `stf-role-${stf.id}`}
                        onChange={(e) => {
                          const nextRole = e.target.value as DeskRole;
                          setBusyId(`stf-role-${stf.id}`);
                          void onUpdateStaff(stf.id, { deskRole: nextRole }).finally(
                            () => setBusyId(null),
                          );
                        }}
                        className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-teal-600"
                      >
                        {(Object.keys(DESK_ROLE_LABELS) as DeskRole[]).map((dr) => (
                          <option key={dr} value={dr}>
                            {DESK_ROLE_LABELS[dr]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {stf.phone || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          stf.active
                            ? 'font-semibold text-emerald-700'
                            : 'font-medium text-slate-400'
                        }
                      >
                        {stf.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={busyId === `stf-${stf.id}`}
                        onClick={() => {
                          setBusyId(`stf-${stf.id}`);
                          void onUpdateStaff(stf.id, { active: !stf.active }).finally(() =>
                            setBusyId(null),
                          );
                        }}
                        className="text-slate-600 hover:text-slate-900 font-medium"
                      >
                        {stf.active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: Payment Accounts */}
      {tab === 'accounts' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <form
            onSubmit={handleAddAccount}
            className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900">
              Add Payment Account (নিজস্ব Cash / Bank / Wallet অ্যাকাউন্ট)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account Name *
                </label>
                <input
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="e.g. City Bank Corporate"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account Type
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
                  placeholder="Account or phone"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opening Balance (BDT)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={accOpening}
                    onChange={(e) => setAccOpening(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={busyId === 'add-acc'}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Account Name</th>
                  <th className="py-2.5 px-4 font-semibold">Type</th>
                  <th className="py-2.5 px-4 font-semibold">Account No.</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Opening</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Current Balance</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {accounts.map((acc) => {
                  const isEditing = editingAccId === acc.id;
                  return (
                    <tr key={acc.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editAccName}
                            onChange={(e) => setEditAccName(e.target.value)}
                            className="w-full px-2 py-1 border border-slate-300 rounded"
                          />
                        ) : (
                          acc.name
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{acc.method}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editAccNumber}
                            onChange={(e) => setEditAccNumber(e.target.value)}
                            className="w-full px-2 py-1 border border-slate-300 rounded font-mono"
                          />
                        ) : (
                          acc.accountNumber || '—'
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatBdt(acc.openingBalance)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatBdt(acc.currentBalance)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === `acc-${acc.id}`}
                              onClick={() => void handleSaveAccountEdit(acc.id)}
                              className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAccId(null)}
                              className="text-slate-500 hover:text-slate-800"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAccId(acc.id);
                              setEditAccName(acc.name);
                              setEditAccNumber(acc.accountNumber);
                            }}
                            className="text-teal-700 font-medium hover:underline inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 4: Cancellation Reasons */}
      {tab === 'reasons' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <form
            onSubmit={handleAddReason}
            className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900">
              Add Cancellation Reason (অর্ডার বাতিলের স্ট্যান্ডার্ড কারণ)
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={reasonLabel}
                onChange={(e) => setReasonLabel(e.target.value)}
                placeholder="e.g. Bank limit reached / Buyer requested refund"
                className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="submit"
                disabled={busyId === 'add-reason'}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Reason
              </button>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Cancellation Reason</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cancellationReasons.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">{r.label}</td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          r.active
                            ? 'font-semibold text-emerald-700'
                            : 'font-medium text-slate-400'
                        }
                      >
                        {r.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={busyId === `cr-${r.id}`}
                        onClick={() => {
                          setBusyId(`cr-${r.id}`);
                          void onUpdateReason(r.id, { active: !r.active }).finally(() =>
                            setBusyId(null),
                          );
                        }}
                        className="text-slate-600 hover:text-slate-900 font-medium"
                      >
                        {r.active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 5: Charge & Expense Presets */}
      {tab === 'charges' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <form
            onSubmit={handleAddPreset}
            className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900">
              Add Charge or Expense Preset (চার্জ ও খরচের খাত)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preset Name *
                </label>
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="e.g. RTGS Wire Fee / Broker Commission"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={presetCategory}
                  onChange={(e) =>
                    setPresetCategory(e.target.value as ChargePresetCategory)
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="purchase_charge">Purchase Charge</option>
                  <option value="payment_charge">Payment Charge</option>
                  <option value="expense">Company Expense</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Amount (BDT)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={presetAmount}
                    onChange={(e) => setPresetAmount(e.target.value)}
                    placeholder="100"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={busyId === 'add-preset'}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Preset Name</th>
                  <th className="py-2.5 px-4 font-semibold">Category</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Default Amount</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {chargePresets.map((p) => {
                  const isEditing = editingPresetId === p.id;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">{p.name}</td>
                      <td className="py-3 px-4 text-slate-700">
                        {CATEGORY_LABELS[p.category]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editPresetAmount}
                            onChange={(e) => setEditPresetAmount(e.target.value)}
                            className="w-24 px-2 py-1 text-right border border-slate-300 rounded font-mono"
                          />
                        ) : (
                          formatBdt(p.defaultAmountBdt)
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={
                            p.active
                              ? 'font-semibold text-emerald-700'
                              : 'font-medium text-slate-400'
                          }
                        >
                          {p.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={busyId === `chg-${p.id}`}
                                onClick={() => void handleSavePresetEdit(p.id)}
                                className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPresetId(null)}
                                className="text-slate-500 hover:text-slate-800"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPresetId(p.id);
                                  setEditPresetAmount(String(p.defaultAmountBdt));
                                }}
                                className="text-teal-700 font-medium hover:underline inline-flex items-center gap-1"
                              >
                                <Pencil className="w-3 h-3" />
                                Edit Amount
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `chg-${p.id}`}
                                onClick={() => {
                                  setBusyId(`chg-${p.id}`);
                                  void onUpdateChargePreset(p.id, { active: !p.active }).finally(
                                    () => setBusyId(null),
                                  );
                                }}
                                className="text-slate-600 hover:text-slate-900 font-medium"
                              >
                                {p.active ? 'Disable' : 'Enable'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
