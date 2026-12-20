import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Lead, LostReason } from '../types/crm';
import { LOST_REASONS } from '../types/crm';

interface LostModalProps {
  lead: Lead | null;
  onCancel: () => void;
  onConfirm: (leadId: string, reason: LostReason, notes: string) => void;
}

export function LostModal({ lead, onCancel, onConfirm }: LostModalProps) {
  const [reason, setReason] = useState<LostReason>('Too Expensive');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (lead) {
      setReason(lead.lostReason ?? 'Too Expensive');
      setNotes(lead.lostNotes ?? '');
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
    if (!reason) {
      setError('Please select a lost reason.');
      return;
    }
    if (!notes.trim()) {
      setError('Notes are required when marking a lead as Lost.');
      return;
    }
    onConfirm(lead.id, reason, notes.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lost-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="modal-sheet mirror-modal flex w-full max-w-md flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 pr-2">
            <h2
              id="lost-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Mark Lead as Lost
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

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-800">
              Lost Reason <span className="text-[#DC2626]">*</span>
            </legend>
            <div className="space-y-2">
              {LOST_REASONS.map((option) => (
                <label
                  key={option}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                    reason === option
                      ? 'border-[#DC2626] bg-red-50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="lostReason"
                    value={option}
                    checked={reason === option}
                    onChange={() => setReason(option)}
                    className="h-4 w-4 accent-[#DC2626]"
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="lost-notes"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              Notes <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="lost-notes"
              rows={3}
              required
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (error) setError('');
              }}
              placeholder="Briefly explain why this deal did not close..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#DC2626] focus:outline-none focus:ring-2 focus:ring-red-200"
            />
          </div>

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
              className="min-h-[44px] cursor-pointer rounded-lg bg-[#DC2626] px-5 text-sm font-semibold text-white hover:bg-red-700"
            >
              Confirm Lost
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
