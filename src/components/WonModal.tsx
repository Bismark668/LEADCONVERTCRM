import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Lead, PaymentStatus } from '../types/crm';
import { PAYMENT_STATUSES } from '../types/crm';

interface WonModalProps {
  lead: Lead | null;
  onCancel: () => void;
  onConfirm: (leadId: string, dealAmountGhs: number, paymentStatus: PaymentStatus) => void;
}

export function WonModal({ lead, onCancel, onConfirm }: WonModalProps) {
  const [dealAmount, setDealAmount] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [error, setError] = useState('');

  useEffect(() => {
    if (lead) {
      setDealAmount(String(lead.dealAmountGhs ?? lead.budgetGhs ?? ''));
      setPaymentStatus(lead.paymentStatus ?? 'Paid');
      setError('');
    }
  }, [lead]);

  useEffect(() => {
    if (!lead) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lead, onCancel]);

  if (!lead) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(dealAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Please enter a valid deal amount in GHS greater than 0.');
      return;
    }
    onConfirm(lead.id, numeric, paymentStatus);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="won-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="modal-sheet mirror-modal flex w-full max-w-md flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 pr-2">
            <h2
              id="won-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Mark Lead as Won
            </h2>
            <p className="truncate text-xs text-slate-500">
              {lead.fullName} · {lead.company}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:h-10 sm:w-10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#DC2626]"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="won-amount"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              Deal Amount (GHS) <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="won-amount"
              type="number"
              min="1"
              step="1"
              required
              autoFocus
              value={dealAmount}
              onChange={(e) => {
                setDealAmount(e.target.value);
                if (error) setError('');
              }}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-base font-semibold text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-800">
              Payment Status
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setPaymentStatus(status)}
                  className={`min-h-[44px] cursor-pointer rounded-lg border px-2 text-xs font-semibold transition-colors ${
                    paymentStatus === status
                      ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            This lead will be copied to your Customers list and locked against accidental
            changes until unlocked by an Admin.
          </p>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] cursor-pointer rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] cursor-pointer rounded-lg bg-[#16A34A] px-5 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              Move to Customers
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
