import {
  ArrowLeft,
  Banknote,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Lock,
  Mail,
  MessageCircle,
  MessageSquarePlus,
  Pencil,
  Phone,
  Sparkles,
  Unlock,
  UserRound,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  Activity,
  ActivityType,
  Customer,
  InvoiceDoc,
  InvoiceDocType,
  InvoicePayment,
  Lead,
  LeadStage,
  UserProfile,
} from '../types/crm';
import { LOGGABLE_ACTIVITY_TYPES } from '../types/crm';
import {
  computeInvoiceTotals,
  formatFullDate,
  formatGhs,
  formatGhsExact,
  formatShortDate,
  formatTimestamp,
  isOverdueDate,
  toMailtoUrl,
  toTelUrl,
  toWhatsAppUrl,
} from '../utils/format';

interface LeadDetailsViewProps {
  lead: Lead;
  stages: LeadStage[];
  profile: UserProfile;
  activities: Activity[];
  invoices: InvoiceDoc[];
  payments: InvoicePayment[];
  linkedCustomer?: Customer;
  backLabel: string;
  onBack: () => void;
  onEditLead: (lead: Lead) => void;
  onRequestStageMove: (lead: Lead, nextStage: LeadStage) => void;
  onToggleLock: (leadId: string) => void;
  onConvertToCustomer: (leadId: string) => void;
  onOpenCustomers: () => void;
  onCreateDocForLead: (lead: Lead, docType: InvoiceDocType) => void;
  onViewDoc: (doc: InvoiceDoc) => void;
  onRecordPayment: (doc: InvoiceDoc) => void;
  onOpenTemplates: (lead: Lead) => void;
  onLogActivity: (payload: {
    leadId: string;
    type: ActivityType;
    summary: string;
    nextAction?: string;
    dueDate?: string;
  }) => void;
  onUpdateFollowUp: (leadId: string, nextFollowUpDate: string, nextAction: string) => void;
}

const SCORE_TEXT_CLASS: Record<Lead['score'], string> = {
  Hot: 'text-[#DC2626] font-semibold',
  Warm: 'text-[#D97706] font-semibold',
  Cold: 'text-slate-600 font-medium',
};

export function LeadDetailsView({
  lead,
  stages,
  profile,
  activities,
  invoices,
  payments,
  linkedCustomer,
  backLabel,
  onBack,
  onEditLead,
  onRequestStageMove,
  onToggleLock,
  onConvertToCustomer,
  onOpenCustomers,
  onCreateDocForLead,
  onViewDoc,
  onRecordPayment,
  onOpenTemplates,
  onLogActivity,
  onUpdateFollowUp,
}: LeadDetailsViewProps) {
  const [noteType, setNoteType] = useState<ActivityType>('Note');
  const [noteText, setNoteText] = useState('');
  const [followUpDate, setFollowUpDate] = useState(lead.nextFollowUpDate);
  const [followUpAction, setFollowUpAction] = useState(lead.nextAction);

  useEffect(() => {
    setFollowUpDate(lead.nextFollowUpDate);
    setFollowUpAction(lead.nextAction);
  }, [lead.id, lead.nextFollowUpDate, lead.nextAction]);

  const locked = lead.stage === 'Won' && Boolean(lead.isLocked);
  const overdue = isOverdueDate(lead.nextFollowUpDate, lead.stage);

  const timeline = activities
    .filter((item) => item.leadId === lead.id)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const leadDocs = invoices
    .filter((inv) => inv.leadId === lead.id || (linkedCustomer && inv.customerId === linkedCustomer.id))
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate));

  const handleNoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onLogActivity({
      leadId: lead.id,
      type: noteType,
      summary: noteText.trim(),
    });
    setNoteText('');
  };

  const handleFollowUpSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!followUpDate) return;
    onUpdateFollowUp(lead.id, followUpDate, followUpAction);
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Back bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to {backLabel}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {lead.stage === 'Won' && (
            <button
              type="button"
              onClick={() => onToggleLock(lead.id)}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              {locked ? (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Unlock Lead</span>
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                  <span>Lock Lead</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            disabled={locked}
            onClick={() => onEditLead(lead)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Edit Lead</span>
          </button>
        </div>
      </div>

      {/* Lead Header Card */}
      <section className="mirror-card-accent rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className={SCORE_TEXT_CLASS[lead.score]}>{lead.score} Lead</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-slate-600">{lead.source}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span
                className={`font-semibold ${
                  lead.stage === 'Won'
                    ? 'text-[#15803D]'
                    : lead.stage === 'Lost'
                    ? 'text-[#DC2626]'
                    : 'text-slate-800'
                }`}
              >
                {lead.stage}
              </span>
              {locked && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-500">Locked</span>
                </>
              )}
            </div>

            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {lead.fullName}
            </h1>
            <p className="mt-0.5 text-base text-slate-600">
              {lead.company}
              {lead.location ? ` · ${lead.location}` : ''}
            </p>
          </div>

          {/* Primary Outreach Actions */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:shrink-0">
            <a
              href={toTelUrl(lead.phone, profile.phone)}
              onClick={() =>
                onLogActivity({
                  leadId: lead.id,
                  type: 'Call',
                  summary: `Started phone call to ${lead.phone || profile.phone}`,
                })
              }
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Call Now</span>
            </a>

            <button
              type="button"
              onClick={() => onOpenTemplates(lead)}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-sm font-semibold text-[#15803D] transition-colors hover:bg-emerald-100"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Templates</span>
            </button>

            <a
              href={toWhatsAppUrl(
                lead.whatsapp || lead.phone,
                lead.fullName,
                profile.businessName,
                profile.phone
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                onLogActivity({
                  leadId: lead.id,
                  type: 'WhatsApp',
                  summary: `Opened WhatsApp chat with ${lead.whatsapp || lead.phone || profile.phone}`,
                })
              }
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#15803D]"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>WhatsApp Now</span>
            </a>

            {lead.email ? (
              <a
                href={toMailtoUrl(lead.email, lead.fullName)}
                onClick={() =>
                  onLogActivity({
                    leadId: lead.id,
                    type: 'Email',
                    summary: `Opened email draft to ${lead.email}`,
                  })
                }
                className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 sm:col-span-1"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Send Email</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="Add an email address via Edit Lead first"
                className="col-span-2 inline-flex min-h-[44px] cursor-not-allowed items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-400 sm:col-span-1"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>No Email</span>
              </button>
            )}
          </div>
        </div>

        {/* Stage & Conversion Control Bar */}
        <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <label htmlFor="detail-stage" className="text-sm font-medium text-slate-700">
              Pipeline Stage
            </label>
            <select
              id="detail-stage"
              value={lead.stage}
              disabled={locked}
              onChange={(e) => onRequestStageMove(lead, e.target.value)}
              className="min-h-[44px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[40px]"
            >
              {stages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateDocForLead(lead, 'Quote')}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create Quote</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateDocForLead(lead, 'Invoice')}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-3.5 text-xs font-semibold text-white hover:bg-[#15803D]"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create Invoice</span>
            </button>
            {lead.stage === 'Won' &&
              (linkedCustomer ? (
                <button
                  type="button"
                  onClick={onOpenCustomers}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>In Customers</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onConvertToCustomer(lead.id)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
                >
                  <span>Convert to Customer</span>
                </button>
              ))}
          </div>
        </div>
      </section>

      {/* Main 12-Col Layout */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Lead Info + Follow-up Reminder */}
        <div className="space-y-6 lg:col-span-5">
          <section className="mirror-card rounded-2xl p-5 sm:p-6">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
              <UserRound className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
              <span>Lead Information</span>
            </h2>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="inline-flex shrink-0 items-center gap-1.5 text-slate-500">
                  <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  Phone
                </dt>
                <dd className="truncate font-mono text-slate-900 tabular-nums">
                  {lead.phone || profile.phone}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="inline-flex shrink-0 items-center gap-1.5 text-slate-500">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  WhatsApp
                </dt>
                <dd className="truncate font-mono text-slate-900 tabular-nums">
                  {lead.whatsapp || lead.phone || profile.phone}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="inline-flex shrink-0 items-center gap-1.5 text-slate-500">
                  <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  Email
                </dt>
                <dd className="truncate text-slate-900">{lead.email || '—'}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="inline-flex shrink-0 items-center gap-1.5 text-slate-500">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  Service
                </dt>
                <dd className="text-right font-medium text-slate-900">{lead.service}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="inline-flex shrink-0 items-center gap-1.5 text-slate-500">
                  <Banknote className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  Budget
                </dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatGhs(lead.budgetGhs)}
                </dd>
              </div>
              {lead.stage === 'Won' && (
                <>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="shrink-0 text-slate-500">Deal Amount</dt>
                    <dd className="font-mono font-semibold text-[#15803D] tabular-nums">
                      {formatGhs(lead.dealAmountGhs ?? lead.budgetGhs)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="shrink-0 text-slate-500">Payment Status</dt>
                    <dd className="font-semibold text-[#15803D]">
                      {lead.paymentStatus ?? 'Pending'}
                    </dd>
                  </div>
                </>
              )}
              {lead.stage === 'Lost' && (
                <>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="shrink-0 text-slate-500">Lost Reason</dt>
                    <dd className="font-semibold text-[#DC2626]">{lead.lostReason}</dd>
                  </div>
                  {lead.lostNotes && (
                    <div className="py-2.5">
                      <dt className="text-slate-500">Loss Notes</dt>
                      <dd className="mt-1 text-slate-800">{lead.lostNotes}</dd>
                    </div>
                  )}
                </>
              )}
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-slate-500">Assigned To</dt>
                <dd className="text-slate-900">{profile.name}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-slate-500">Created</dt>
                <dd className="font-mono text-xs text-slate-700 tabular-nums">
                  {formatTimestamp(lead.createdAt)}
                </dd>
              </div>
            </dl>

            {lead.notes && (
              <div className="mt-4 rounded-lg bg-slate-50 p-3.5">
                <p className="text-xs font-semibold text-slate-600">Summary Notes</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-800">{lead.notes}</p>
              </div>
            )}
          </section>

          {/* Set Next Follow-up Date + Reminder */}
          <section className="mirror-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
                <Clock className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
                <span>Next Follow-up Reminder</span>
              </h2>
              <span
                className={`text-xs font-semibold ${
                  overdue ? 'text-[#DC2626]' : 'text-slate-500'
                }`}
              >
                {overdue
                  ? `Overdue (${formatShortDate(lead.nextFollowUpDate)})`
                  : formatFullDate(lead.nextFollowUpDate)}
              </span>
            </div>

            <form onSubmit={handleFollowUpSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="reminder-date"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Follow-up Date
                </label>
                <div className="relative">
                  <Calendar
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="reminder-date"
                    type="date"
                    required
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 pl-9 pr-3 font-mono text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reminder-action"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Next Action Reminder
                </label>
                <input
                  id="reminder-action"
                  type="text"
                  value={followUpAction}
                  onChange={(e) => setFollowUpAction(e.target.value)}
                  placeholder="e.g. Call to confirm proposal feedback"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                />
              </div>

              <button
                type="submit"
                className="min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50"
              >
                Save Reminder
              </button>
            </form>
          </section>
          {/* Linked Quotes & Invoices */}
          <section className="mirror-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
                <FileText className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
                <span>Quotes &amp; Invoices</span>
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {leadDocs.length}
              </span>
            </div>
            {leadDocs.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No quotes or invoices yet. Use Create Quote or Create Invoice above.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {leadDocs.map((doc) => {
                  const totals = computeInvoiceTotals(doc, payments);
                  const statusLabel = totals.isOverdue ? 'Overdue' : totals.derivedStatus;
                  return (
                    <div
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onViewDoc(doc)}
                          className="font-mono font-bold text-slate-900 hover:text-[#15803D] hover:underline"
                        >
                          {doc.docNumber}
                        </button>
                        <p className="text-xs text-slate-500">
                          {doc.docType} ·{' '}
                          <span
                            className={`font-semibold ${
                              statusLabel === 'Paid'
                                ? 'text-[#15803D]'
                                : statusLabel === 'Overdue'
                                  ? 'text-[#DC2626]'
                                  : 'text-amber-700'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold tabular-nums text-slate-900">
                          {formatGhsExact(totals.total)}
                        </span>
                        {doc.docType === 'Invoice' && totals.balance > 0.01 && (
                          <button
                            type="button"
                            onClick={() => onRecordPayment(doc)}
                            className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#15803D]"
                          >
                            Pay
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Add Note / Log Activity + Timeline */}
        <div className="space-y-6 lg:col-span-7">
          <section className="mirror-card rounded-2xl p-5 sm:p-6">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
              <MessageSquarePlus className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
              <span>Add Note or Log Activity</span>
            </h2>
            <form onSubmit={handleNoteSubmit} className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {LOGGABLE_ACTIVITY_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setNoteType(type)}
                    className={`min-h-[38px] cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      noteType === type
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                required
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={`Write details for this ${noteType.toLowerCase()}...`}
                aria-label="Activity or note details"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="min-h-[44px] w-full cursor-pointer rounded-lg bg-[#16A34A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] sm:min-h-[40px] sm:w-auto"
                >
                  Save {noteType}
                </button>
              </div>
            </form>
          </section>

          <section className="mirror-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
                <History className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
                <span>Activity Timeline</span>
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {timeline.length} {timeline.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {timeline.length === 0 ? (
              <p className="mt-6 rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                No activity recorded yet. Add your first note or call above.
              </p>
            ) : (
              <ol className="mt-4 divide-y divide-slate-100">
                {timeline.map((entry) => (
                  <li key={entry.id} className="py-4 first:pt-2 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="text-xs font-semibold text-[#15803D]">
                        {entry.type}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {profile.name} · {formatTimestamp(entry.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800">{entry.summary}</p>
                    {entry.nextAction && (
                      <p className="mt-1 text-xs text-slate-500">
                        Next action: {entry.nextAction}
                        {entry.dueDate ? ` (${formatShortDate(entry.dueDate)})` : ''}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
