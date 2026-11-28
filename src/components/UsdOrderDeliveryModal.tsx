import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { EnrichedUsdOrder, StaffMember } from '../types';
import { formatNumber } from '../lib/ledger';

interface UsdOrderDeliveryModalProps {
  order: EnrichedUsdOrder;
  staffMembers?: StaffMember[];
  onClose: () => void;
  onSubmitDelivery: (
    orderId: string,
    payload: {
      deliveryDate: string;
      deliveredUsd: number;
      deliveredBy: string;
      notes?: string;
    },
  ) => Promise<void>;
}

function todayDateInput(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const UsdOrderDeliveryModal: React.FC<UsdOrderDeliveryModalProps> = ({
  order,
  staffMembers,
  onClose,
  onSubmitDelivery,
}) => {
  const activeStaff = useMemo(
    () => (staffMembers ?? []).filter((s) => s.active),
    [staffMembers],
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(todayDateInput());
  const [deliveredUsdStr, setDeliveredUsdStr] = useState<string>(
    String(order.remainingUsd),
  );
  const [selectedStaff, setSelectedStaff] = useState<string>(
    activeStaff[0]?.name ?? '__custom__',
  );
  const [deliveredBy, setDeliveredBy] = useState<string>(
    activeStaff[0]?.name ?? 'Tariqul Islam',
  );
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deliveredUsd = Math.max(0, Number(deliveredUsdStr) || 0);
  const remainingAfter = Math.max(
    0,
    Math.round((order.remainingUsd - deliveredUsd) * 100) / 100,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!deliveryDate) {
      setError('Delivery date is required.');
      return;
    }
    if (deliveredUsd <= 0) {
      setError('Delivered USD must be greater than zero.');
      return;
    }
    if (deliveredUsd > order.remainingUsd + 0.01) {
      setError(
        `Delivered USD ($${formatNumber(deliveredUsd)}) exceeds remaining due ($${formatNumber(
          order.remainingUsd,
        )}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitDelivery(order.id, {
        deliveryDate,
        deliveredUsd,
        deliveredBy: deliveredBy.trim() || 'System Operator',
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record USD delivery.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Record USD Delivery — {order.orderCode}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Buyer: {order.customerName} · Partial or full delivery
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div>
              <div className="text-slate-500">Order USD</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-0.5">
                ${formatNumber(order.orderUsd)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Already Delivered</div>
              <div className="font-mono tabular-nums font-semibold text-emerald-700 text-sm mt-0.5">
                ${formatNumber(order.deliveredUsd)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Remaining Due (পাওনা)</div>
              <div className="font-mono tabular-nums font-semibold text-amber-700 text-sm mt-0.5">
                ${formatNumber(order.remainingUsd)}
              </div>
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Delivery Date *
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">
                  Delivered USD ($) *
                </label>
                <button
                  type="button"
                  onClick={() => setDeliveredUsdStr(String(order.remainingUsd))}
                  className="text-[11px] font-medium text-teal-700 hover:underline"
                >
                  Fill Remaining
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={deliveredUsdStr}
                onChange={(e) => setDeliveredUsdStr(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                Delivered By *
              </label>
              {activeStaff.length > 0 && (
                <select
                  value={selectedStaff}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedStaff(val);
                    if (val !== '__custom__') {
                      setDeliveredBy(val);
                    } else {
                      setDeliveredBy('');
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {activeStaff.map((stf) => (
                    <option key={stf.id} value={stf.name}>
                      {stf.code} · {stf.name} ({stf.role})
                    </option>
                  ))}
                  <option value="__custom__">Other / Custom Name...</option>
                </select>
              )}
              {(activeStaff.length === 0 || selectedStaff === '__custom__') && (
                <input
                  type="text"
                  value={deliveredBy}
                  onChange={(e) => setDeliveredBy(e.target.value)}
                  placeholder="Staff / Operator name"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Delivery Note (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Partial tranche 1 delivered"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Status after delivery:{' '}
              <span className="font-semibold text-slate-900">
                {remainingAfter <= 0.01 ? 'Completed (Auto)' : 'Processing (Partial)'}
              </span>
            </span>
            <div className="text-right">
              <span className="text-slate-500">Remaining Due After: </span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  remainingAfter <= 0.01 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                ${formatNumber(remainingAfter)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Confirm USD Delivery'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
