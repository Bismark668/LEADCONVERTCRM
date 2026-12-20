import { useEffect, useState, type FormEvent } from 'react';
import { Banknote, X } from 'lucide-react';
import type { InvoiceDoc, InvoicePayment, PaymentMethod } from '../types/crm';
import { PAYMENT_METHODS } from '../types/crm';
import {
  computeInvoiceTotals,
  formatGhsExact,
  getLocalTodayIso,
} from '../utils/format';
import type { RecordPaymentInput } from '../hooks/useCrmStore';

interface RecordPaymentModalProps {
  invoice: InvoiceDoc | null;
  payments: InvoicePayment[];
  onClose: () => void;
  onRecord: (input: RecordPaymentInput, openReceipt: boolean) => void;
}

export function RecordPaymentModal({
  invoice,
  payments,
  onClose,
  onRecord,
}: RecordPaymentModalProps) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('MTN MoMo');
  const [paidDate, setPaidDate] = useState(getLocalTodayIso());
  const [reference, setReference] = useState('');
  const [openReceipt, setOpenReceipt] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!invoice) return;
    const totals = computeInvoiceTotals(invoice, payments);
    setAmount(String(totals.balance > 0 ? totals.balance : totals.total));
    setMethod('MTN MoMo');
    setPaidDate(getLocalTodayIso());
    setReference('');
    setOpenReceipt(true);
    setError('');
  }, [invoice, payments]);

  if (!invoice) return null;

  const totals = computeInvoiceTotals(invoice, payments);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid amount greater than GHS 0.');
      return;
    }
    onRecord(
      {
        invoiceId: invoice.id,
        amountGhs: num,
        method,
        paidDate,
        reference: reference.trim(),
      },
      openReceipt
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-0 sm:p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-payment-title"
    >
      <div className="mirror-modal modal-sheet w-full max-w-md overflow-hidden rounded-t-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="record-payment-title"
                className="font-display text-base font-bold text-slate-900"
              >
                Record Payment
              </h2>
              <p className="font-mono text-xs text-slate-500">
                {invoice.docNumber} · {invoice.clientName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-xs">
            <div>
              <p className="text-slate-500">Invoice Total</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                {formatGhsExact(totals.total)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Balance Remaining</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-emerald-700 tabular-nums">
                {formatGhsExact(totals.balance)}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="pay-amount"
                className="text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Amount Received (GHS) *
              </label>
              {totals.balance > 0 && (
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setAmount(String(Math.round(totals.balance * 50) / 100))
                    }
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount(String(totals.balance))}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Full
                  </button>
                </div>
              )}
            </div>
            <input
              id="pay-amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pay-method"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Method
              </label>
              <select
                id="pay-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="pay-date"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Date
              </label>
              <input
                id="pay-date"
                type="date"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="pay-ref"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Reference / MoMo Transaction ID
            </label>
            <input
              id="pay-ref"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. MOMO-492018374"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={openReceipt}
              onChange={(e) => setOpenReceipt(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Open printable payment receipt right after saving
          </label>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Save Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
