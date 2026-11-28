import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, UserPlus, Wallet } from 'lucide-react';
import type {
  Customer,
  EnrichedCustomerAdvance,
  EnrichedPayment,
  EnrichedPurchase,
  EnrichedUsdOrder,
} from '../types';
import { formatBdt, formatNumber, getCustomerSummary } from '../lib/ledger';

interface CustomersViewProps {
  customers: Customer[];
  purchases: EnrichedPurchase[];
  payments: EnrichedPayment[];
  advances: EnrichedCustomerAdvance[];
  usdOrders: EnrichedUsdOrder[];
  onCreateCustomer: (payload: {
    name: string;
    phone: string;
    address: string;
    notes: string;
  }) => Promise<Customer>;
  onUpdateCustomer: (
    id: string,
    payload: {
      name: string;
      phone: string;
      address: string;
      notes: string;
    },
  ) => Promise<Customer>;
  onOpenLedger: (customerId: string) => void;
  onNewPurchase: (customerId: string) => void;
  onOpenAdvanceModal: (customerId: string) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  purchases,
  payments,
  advances,
  usdOrders,
  onCreateCustomer,
  onUpdateCustomer,
  onOpenLedger,
  onNewPurchase,
  onOpenAdvanceModal,
}) => {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .map((c) => getCustomerSummary(c, purchases, payments, advances, usdOrders))
      .filter(
        (s) =>
          !q ||
          s.customer.name.toLowerCase().includes(q) ||
          s.customer.code.toLowerCase().includes(q) ||
          s.customer.phone.toLowerCase().includes(q) ||
          s.customer.address.toLowerCase().includes(q),
      );
  }, [customers, purchases, payments, advances, usdOrders, search]);

  const startCreate = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setError(null);
    setShowForm(true);
  };

  const startEdit = (c: Customer) => {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setNotes(c.notes);
    setError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Customer name is required.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateCustomer(editingId, { name, phone, address, notes });
      } else {
        await onCreateCustomer({ name, phone, address, notes });
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Customer Management (কাস্টমার তালিকা ও তথ্য)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Create and manage buyer &amp; third-party payer profiles
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customers..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <button
              type="button"
              onClick={showForm ? () => setShowForm(false) : startCreate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {showForm ? 'Close Form' : 'New Customer'}
            </button>
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="p-6 border-b border-slate-200 bg-slate-50/70 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              {editingId ? 'Edit Customer' : 'Add New Customer'}
            </h3>
            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. রহিম (Rahim)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 17..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="City / Commercial area"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional remark"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingId ? 'Update Customer' : 'Save Customer'}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Code</th>
                <th className="py-2.5 px-4 font-semibold">Customer Name</th>
                <th className="py-2.5 px-4 font-semibold">Phone / Address</th>
                <th className="py-2.5 px-4 font-semibold text-right">Purchases</th>
                <th className="py-2.5 px-4 font-semibold text-right">Total BDT</th>
                <th className="py-2.5 px-4 font-semibold text-right">Due Balance</th>
                <th className="py-2.5 px-4 font-semibold text-right">Advance (BDT)</th>
                <th className="py-2.5 px-4 font-semibold text-right">USD Due</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {summaries.map((sum) => (
                <tr key={sum.customer.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono text-slate-600">
                    {sum.customer.code}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {sum.customer.name}
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    {sum.customer.phone || '—'}
                    {sum.customer.address ? ` · ${sum.customer.address}` : ''}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {sum.purchaseCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatBdt(sum.totalPurchaseBdt)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                      sum.totalDueBdt > 0.01 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatBdt(sum.totalDueBdt)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                      sum.availableAdvanceBdt > 0.01 ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {formatBdt(sum.availableAdvanceBdt)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                      sum.totalUsdDue > 0.01 ? 'text-amber-700' : 'text-slate-400'
                    }`}
                  >
                    ${formatNumber(sum.totalUsdDue)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenLedger(sum.customer.id)}
                        className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
                      >
                        Ledger
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => onOpenAdvanceModal(sum.customer.id)}
                        className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
                      >
                        <Wallet className="w-3 h-3" />
                        Advance
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => onNewPurchase(sum.customer.id)}
                        className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        Buy
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => startEdit(sum.customer)}
                        className="inline-flex items-center gap-0.5 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
