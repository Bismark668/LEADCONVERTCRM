import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  Lead,
  LeadScore,
  LeadSource,
  NewLeadInput,
  UserProfile,
} from '../types/crm';
import {
  LEAD_SCORES,
  SCORE_FOLLOW_UP_DAYS,
  SCORE_FOLLOW_UP_HINT,
} from '../types/crm';
import { addDaysToIso, getLocalTodayIso } from '../utils/format';

interface AddLeadModalProps {
  isOpen: boolean;
  editingLead?: Lead | null;
  profile: UserProfile;
  services: string[];
  sources: LeadSource[];
  findDuplicateByPhone: (phone: string, excludeLeadId?: string) => Lead | undefined;
  onClose: () => void;
  onSubmit: (input: NewLeadInput, editingLeadId?: string) => void;
}

export function AddLeadModal({
  isOpen,
  editingLead,
  profile,
  services,
  sources,
  findDuplicateByPhone,
  onClose,
  onSubmit,
}: AddLeadModalProps) {
  const isEditing = Boolean(editingLead);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [service, setService] = useState(services[0] ?? '');
  const [source, setSource] = useState<LeadSource>(sources[0] ?? 'WhatsApp');
  const [budgetGhs, setBudgetGhs] = useState('');
  const [location, setLocation] = useState('');
  const [score, setScore] = useState<LeadScore>('Hot');
  const [nextFollowUpDate, setNextFollowUpDate] = useState(() =>
    addDaysToIso(getLocalTodayIso(), SCORE_FOLLOW_UP_DAYS.Hot)
  );
  const [dateTouched, setDateTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    if (editingLead) {
      setFullName(editingLead.fullName);
      setPhone(editingLead.phone);
      setWhatsapp(editingLead.whatsapp);
      setEmail(editingLead.email);
      setCompany(editingLead.company);
      setService(editingLead.service);
      setSource(editingLead.source);
      setBudgetGhs(String(editingLead.budgetGhs || ''));
      setLocation(editingLead.location);
      setScore(editingLead.score);
      setNextFollowUpDate(editingLead.nextFollowUpDate || getLocalTodayIso());
      setDateTouched(true);
      setNotes(editingLead.notes);
      setAllowDuplicate(false);
      setError('');
    } else {
      setFullName('');
      setPhone('');
      setWhatsapp('');
      setEmail('');
      setCompany('');
      setService(services[0] ?? '');
      setSource(sources[0] ?? 'WhatsApp');
      setBudgetGhs('');
      setLocation('');
      setScore('Hot');
      setNextFollowUpDate(addDaysToIso(getLocalTodayIso(), SCORE_FOLLOW_UP_DAYS.Hot));
      setDateTouched(false);
      setNotes('');
      setAllowDuplicate(false);
      setError('');
    }
  }, [isOpen, editingLead, services, sources]);

  if (!isOpen) return null;

  const duplicateLead = phone.trim()
    ? findDuplicateByPhone(phone, editingLead?.id)
    : undefined;

  const serviceOptions = Array.from(
    new Set(editingLead?.service ? [editingLead.service, ...services] : services)
  );
  const sourceOptions = Array.from(
    new Set(editingLead?.source ? [editingLead.source, ...sources] : sources)
  );

  const handleScoreSelect = (nextScore: LeadScore) => {
    setScore(nextScore);
    if (!dateTouched) {
      setNextFollowUpDate(
        addDaysToIso(getLocalTodayIso(), SCORE_FOLLOW_UP_DAYS[nextScore])
      );
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full Name is required.');
      return;
    }
    if (!phone.trim()) {
      setError('Phone number is required.');
      return;
    }
    if (duplicateLead && !allowDuplicate) {
      setError(
        `This phone number already belongs to ${duplicateLead.fullName}. Check the box below only if you want to save separately.`
      );
      return;
    }

    onSubmit(
      {
        fullName,
        phone,
        whatsapp,
        email,
        company,
        service,
        source,
        budgetGhs: Number(budgetGhs) || 0,
        location,
        assignedToId: profile.id,
        score,
        notes,
        nextFollowUpDate,
      },
      editingLead?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lead-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet mirror-modal flex w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
        {/* Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="add-lead-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              {isEditing ? 'Edit Lead' : 'Add New Lead'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEditing
                ? `Updating ${editingLead?.fullName} · Assigned to ${profile.name}`
                : `New leads enter the New stage · Assigned to ${profile.name}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:h-10 sm:w-10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-x-hidden overflow-y-auto px-5 py-5 sm:px-6">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
            >
              {error}
            </div>
          )}

          {duplicateLead && (
            <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-semibold">Duplicate phone number detected</p>
                  <p className="mt-0.5 text-xs text-amber-900">
                    Already saved for <strong>{duplicateLead.fullName}</strong> (
                    {duplicateLead.company}) in the <strong>{duplicateLead.stage}</strong> stage.
                  </p>
                  <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-amber-950">
                    <input
                      type="checkbox"
                      checked={allowDuplicate}
                      onChange={(e) => {
                        setAllowDuplicate(e.target.checked);
                        if (e.target.checked) setError('');
                      }}
                      className="h-4 w-4 rounded accent-[#16A34A]"
                    />
                    <span>Save anyway</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-fullName"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Full Name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="lead-fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Kwabena Boateng"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-phone"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Phone <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="lead-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setAllowDuplicate(false);
                }}
                placeholder="e.g. 0244 123 456"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-whatsapp"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                WhatsApp Number
              </label>
              <input
                id="lead-whatsapp"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="Same as phone if blank"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-email"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Email
              </label>
              <input
                id="lead-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.gh"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Company
              </label>
              <input
                id="lead-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Accra Fresh Foods"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-location"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Location
              </label>
              <input
                id="lead-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. East Legon, Accra"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-service"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Service Interested In
              </label>
              <select
                id="lead-service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              >
                {serviceOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lead-source"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Lead Source
              </label>
              <select
                id="lead-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              >
                {sourceOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lead-budget"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Budget (GHS)
              </label>
              <input
                id="lead-budget"
                type="number"
                min="0"
                step="100"
                value={budgetGhs}
                onChange={(e) => setBudgetGhs(e.target.value)}
                placeholder="e.g. 12000"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-800">
                Assigned To
              </span>
              <div className="flex min-h-[44px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                {profile.name} ({profile.role})
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-800">
                Lead Score
              </span>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
                {LEAD_SCORES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleScoreSelect(item)}
                    className={`min-h-[36px] cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                      score === item
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {SCORE_FOLLOW_UP_HINT[score]}
              </p>
            </div>

            <div>
              <label
                htmlFor="lead-followup"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Next Follow-up Date
              </label>
              <input
                id="lead-followup"
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => {
                  setNextFollowUpDate(e.target.value);
                  setDateTouched(true);
                }}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="lead-notes"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Notes
              </label>
              <textarea
                id="lead-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key inquiry details, preferred launch timeline, or next action..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] cursor-pointer rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] cursor-pointer rounded-lg bg-[#16A34A] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#15803D]"
            >
              {isEditing ? 'Save Changes' : 'Save Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
