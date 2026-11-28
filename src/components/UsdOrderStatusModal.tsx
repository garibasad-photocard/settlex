import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type {
  CancellationReasonMaster,
  CancelledBy,
  EnrichedUsdOrder,
  StaffMember,
  UsdOrderStatus,
} from '../types';
import { formatBdt, formatNumber } from '../lib/ledger';

interface UsdOrderStatusModalProps {
  order: EnrichedUsdOrder;
  staffMembers?: StaffMember[];
  cancellationReasons?: CancellationReasonMaster[];
  onClose: () => void;
  onSubmitStatus: (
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
  ) => Promise<void>;
}

function todayDateInput(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const STATUS_DESCRIPTIONS: Record<UsdOrderStatus, string> = {
  Pending: 'অর্ডার গ্রহণ করা হয়েছে, কিন্তু কাজ শুরু হয়নি।',
  Processing: 'অর্ডারের ডলার সংগ্রহ বা তৈরির কাজ চলছে।',
  Completed: 'অর্ডারের ডলার সংগ্রহ ও সরবরাহ সম্পন্ন হয়েছে।',
  Cancelled: 'অর্ডার বাতিল করা হয়েছে।',
};

export const UsdOrderStatusModal: React.FC<UsdOrderStatusModalProps> = ({
  order,
  staffMembers,
  cancellationReasons,
  onClose,
  onSubmitStatus,
}) => {
  const activeStaff = useMemo(
    () => (staffMembers ?? []).filter((s) => s.active),
    [staffMembers],
  );
  const activeReasons = useMemo(
    () => (cancellationReasons ?? []).filter((r) => r.active),
    [cancellationReasons],
  );

  const [status, setStatus] = useState<UsdOrderStatus>(
    order.status === 'Pending' ? 'Processing' : order.status,
  );

  const [completionDate, setCompletionDate] = useState<string>(
    order.completionDate || todayDateInput(),
  );
  const initialStaffChoice = order.completedBy
    ? activeStaff.some((s) => s.name === order.completedBy)
      ? order.completedBy
      : '__custom__'
    : activeStaff[0]?.name ?? '__custom__';
  const [selectedStaff, setSelectedStaff] = useState<string>(initialStaffChoice);
  const [completedBy, setCompletedBy] = useState<string>(
    order.completedBy || activeStaff[0]?.name || '',
  );

  const [cancellationDate, setCancellationDate] = useState<string>(
    order.cancellationDate || todayDateInput(),
  );
  const [cancelledBy, setCancelledBy] = useState<CancelledBy>(
    order.cancelledBy || 'Buyer',
  );
  const initialReasonChoice = order.cancellationReason
    ? activeReasons.some((r) => r.label === order.cancellationReason)
      ? order.cancellationReason
      : '__custom__'
    : activeReasons[0]?.label ?? '__custom__';
  const [selectedReason, setSelectedReason] = useState<string>(initialReasonChoice);
  const [cancellationReason, setCancellationReason] = useState<string>(
    order.cancellationReason || activeReasons[0]?.label || '',
  );
  const [cancellationRemarks, setCancellationRemarks] = useState<string>(
    order.cancellationRemarks || '',
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (status === 'Completed') {
      if (!completionDate) {
        setError('Completion Date is required.');
        return;
      }
      if (!completedBy.trim()) {
        setError('Completed By (যিনি অর্ডার সম্পন্ন করেছেন) is required.');
        return;
      }
    }

    if (status === 'Cancelled') {
      if (!cancellationDate) {
        setError('Cancellation Date is required.');
        return;
      }
      if (!cancellationReason.trim()) {
        setError('Cancellation Reason (বাতিলের কারণ) is required.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSubmitStatus(order.id, {
        status,
        completionDate: status === 'Completed' ? completionDate : undefined,
        completedBy: status === 'Completed' ? completedBy.trim() : undefined,
        cancellationDate: status === 'Cancelled' ? cancellationDate : undefined,
        cancelledBy: status === 'Cancelled' ? cancelledBy : undefined,
        cancellationReason:
          status === 'Cancelled' ? cancellationReason.trim() : undefined,
        cancellationRemarks:
          status === 'Cancelled' ? cancellationRemarks.trim() : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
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
              Update Order Status — {order.orderCode}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {order.customerName} · {formatNumber(order.orderUsd)} USD · Cost{' '}
              {formatBdt(order.totalCostBdt)}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Status Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Select Order Status
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(['Pending', 'Processing', 'Completed', 'Cancelled'] as UsdOrderStatus[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      status === st
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ),
              )}
            </div>
            <p className="text-xs text-slate-500">{STATUS_DESCRIPTIONS[status]}</p>
          </div>

          {/* Completion Information */}
          {status === 'Completed' && (
            <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-lg space-y-3">
              <div className="text-xs font-semibold text-emerald-900">
                Completion Information (অর্ডার সম্পন্ন তথ্য)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Completion Date *
                  </label>
                  <input
                    type="date"
                    value={completionDate}
                    onChange={(e) => setCompletionDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Completed By *
                  </label>
                  {activeStaff.length > 0 && (
                    <select
                      value={selectedStaff}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedStaff(val);
                        if (val !== '__custom__') {
                          setCompletedBy(val);
                        } else {
                          setCompletedBy('');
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
                      value={completedBy}
                      onChange={(e) => setCompletedBy(e.target.value)}
                      placeholder="Operator / Staff name"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  )}
                </div>
              </div>
              <div className="text-xs text-slate-600">
                Completion Time: <span className="font-medium text-slate-800">Auto-captured by system upon save</span>
              </div>
            </div>
          )}

          {/* Cancellation Information */}
          {status === 'Cancelled' && (
            <div className="p-4 bg-red-50/50 border border-red-200 rounded-lg space-y-3">
              <div className="text-xs font-semibold text-red-900">
                Cancellation Information (অর্ডার বাতিল তথ্য)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cancellation Date *
                  </label>
                  <input
                    type="date"
                    value={cancellationDate}
                    onChange={(e) => setCancellationDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cancelled By *
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-slate-300 rounded-lg">
                    {(['Buyer', 'Seller'] as CancelledBy[]).map((who) => (
                      <button
                        key={who}
                        type="button"
                        onClick={() => setCancelledBy(who)}
                        className={`py-1.5 text-xs font-semibold rounded transition-colors ${
                          cancelledBy === who
                            ? 'bg-red-700 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {who}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Cancellation Reason *
                </label>
                {activeReasons.length > 0 && (
                  <select
                    value={selectedReason}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedReason(val);
                      if (val !== '__custom__') {
                        setCancellationReason(val);
                      } else {
                        setCancellationReason('');
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {activeReasons.map((r) => (
                      <option key={r.id} value={r.label}>
                        {r.label}
                      </option>
                    ))}
                    <option value="__custom__">Other / Custom Reason...</option>
                  </select>
                )}
                {(activeReasons.length === 0 || selectedReason === '__custom__') && (
                  <input
                    type="text"
                    value={cancellationReason}
                    onChange={(e) => setCancellationReason(e.target.value)}
                    placeholder="e.g. Rate changed / Buyer unavailable / Sourcing delay"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Remarks (অতিরিক্ত মন্তব্য)
                </label>
                <textarea
                  rows={2}
                  value={cancellationRemarks}
                  onChange={(e) => setCancellationRemarks(e.target.value)}
                  placeholder="Optional additional remarks..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          )}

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
              {submitting ? 'Updating...' : 'Save Status Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
