import {
  AlertTriangle,
  ArrowRightLeft,
  Bell,
  BellRing,
  CalendarCheck,
  CalendarClock,
  Check,
  Clock,
  History,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  StickyNote,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Activity, ActivityType, Lead, UserProfile } from '../types/crm';
import { ALL_ACTIVITY_TYPES, LOGGABLE_ACTIVITY_TYPES } from '../types/crm';
import {
  formatShortDate,
  formatTimestamp,
  getLocalTodayIso,
  isDueToday,
  isOverdueDate,
  toTelUrl,
  toWhatsAppUrl,
} from '../utils/format';

type ActivitiesTab = 'reminders' | 'overdue' | 'today' | 'upcoming' | 'history';

const ACTIVITY_ICONS: Record<ActivityType, LucideIcon> = {
  Call: Phone,
  WhatsApp: MessageCircle,
  Email: Mail,
  Meeting: Users,
  'Follow-up': CalendarCheck,
  Note: StickyNote,
  'Stage Change': ArrowRightLeft,
  'New Lead': UserPlus,
};

interface ActivitiesViewProps {
  leads: Lead[];
  activities: Activity[];
  profile: UserProfile;
  onLogActivity: (payload: {
    leadId: string;
    type: ActivityType;
    summary: string;
    nextAction?: string;
    dueDate?: string;
  }) => void;
  onMarkFollowUpDone: (leadId: string) => void;
  onOpenLeadDetails: (leadId: string) => void;
}

export function ActivitiesView({
  leads,
  activities,
  profile,
  onLogActivity,
  onMarkFollowUpDone,
  onOpenLeadDetails,
}: ActivitiesViewProps) {
  const [activeTab, setActiveTab] = useState<ActivitiesTab>('reminders');
  const [typeFilter, setTypeFilter] = useState<ActivityType | 'All'>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [leadId, setLeadId] = useState(leads[0]?.id ?? '');
  const [type, setType] = useState<ActivityType>('Call');
  const [summary, setSummary] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [dueDate, setDueDate] = useState(getLocalTodayIso());

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isModalOpen]);

  const openLeads = leads.filter((l) => l.stage !== 'Won' && l.stage !== 'Lost');
  const overdueLeads = openLeads
    .filter((l) => isOverdueDate(l.nextFollowUpDate, l.stage))
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));
  const todayLeads = openLeads.filter((l) => isDueToday(l.nextFollowUpDate, l.stage));
  const upcomingLeads = openLeads
    .filter(
      (l) =>
        l.nextFollowUpDate &&
        !isOverdueDate(l.nextFollowUpDate, l.stage) &&
        !isDueToday(l.nextFollowUpDate, l.stage)
    )
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  const visibleReminders =
    activeTab === 'overdue'
      ? overdueLeads
      : activeTab === 'today'
      ? todayLeads
      : activeTab === 'upcoming'
      ? upcomingLeads
      : [...overdueLeads, ...todayLeads, ...upcomingLeads];

  const filteredActivities = activities
    .filter((item) => (typeFilter === 'All' ? true : item.type === typeFilter))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const handleOpenModal = () => {
    setLeadId(leads[0]?.id ?? '');
    setType('Call');
    setSummary('');
    setNextAction('');
    setDueDate(getLocalTodayIso());
    setIsModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!leadId || !summary.trim()) return;
    onLogActivity({
      leadId,
      type,
      summary: summary.trim(),
      nextAction: nextAction.trim() || undefined,
      dueDate: dueDate || undefined,
    });
    setIsModalOpen(false);
  };

  const tabs: Array<{ id: ActivitiesTab; label: string; count: number; icon: LucideIcon }> = [
    { id: 'reminders', label: 'All Reminders', count: openLeads.length, icon: Bell },
    { id: 'overdue', label: 'Overdue', count: overdueLeads.length, icon: AlertTriangle },
    { id: 'today', label: 'Due Today', count: todayLeads.length, icon: Clock },
    { id: 'upcoming', label: 'Upcoming', count: upcomingLeads.length, icon: CalendarClock },
    { id: 'history', label: 'Activity Log', count: activities.length, icon: History },
  ];

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Activities &amp; Reminders</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track calls, WhatsApp chats, emails, meetings, and upcoming follow-ups in one place.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] sm:min-h-[40px] sm:w-auto"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Log Activity</span>
        </button>
      </div>

      {/* Default Admin Calling & WhatsApp Line */}
      {profile.phone && (
        <section
          aria-label="Default calling and WhatsApp number"
          className="mirror-card mb-5 flex flex-col gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div className="flex items-center gap-3 text-sm">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
              <Phone className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">
                Default Calling &amp; WhatsApp Number ({profile.name})
              </p>
              <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {profile.phone}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={toTelUrl(profile.phone)}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:flex-none"
            >
              <Phone className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              <span>Call Default</span>
            </a>
            <a
              href={toWhatsAppUrl(profile.phone, profile.name, profile.businessName, profile.phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white hover:bg-[#15803D] sm:flex-none"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp Default</span>
            </a>
          </div>
        </section>
      )}

      {/* Filter Tabs */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="kanban-scroll flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TabIcon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    tab.id === 'overdue' && tab.count > 0
                      ? 'text-[#DC2626]'
                      : active
                      ? 'text-[#16A34A]'
                      : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums ${
                    tab.id === 'overdue' && tab.count > 0
                      ? 'text-[#DC2626]'
                      : 'text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'history' && (
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as ActivityType | 'All')}
            aria-label="Filter activities by type"
            className="min-h-[44px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 sm:min-h-[40px]"
          >
            <option value="All">All activity types</option>
            {ALL_ACTIVITY_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Reminders List */}
      {activeTab !== 'history' ? (
        visibleReminders.length === 0 ? (
          <div className="mirror-card rounded-2xl border-dashed border-slate-300 px-6 py-12 text-center">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#16A34A]">
              <Check className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="font-display text-base font-semibold text-slate-900">
              No reminders in this view
            </p>
            <p className="mt-1 text-sm text-slate-600">
              You are completely caught up on these follow-ups.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleReminders.map((lead) => {
              const overdue = isOverdueDate(lead.nextFollowUpDate, lead.stage);
              const dueToday = isDueToday(lead.nextFollowUpDate, lead.stage);
              const dialPhone = lead.phone || profile.phone;
              const waPhone = lead.whatsapp || lead.phone || profile.phone;

              return (
                <article
                  key={lead.id}
                  className={`flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
                    overdue
                      ? 'mirror-card-overdue'
                      : 'mirror-card mirror-card-interactive'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenLeadDetails(lead.id)}
                        className="cursor-pointer font-display text-base font-semibold text-slate-900 hover:text-[#15803D] hover:underline"
                      >
                        {lead.fullName}
                      </button>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-600 tabular-nums">
                        <Phone className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        {dialPhone}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          overdue
                            ? 'text-[#DC2626]'
                            : dueToday
                            ? 'text-[#15803D]'
                            : 'text-slate-600'
                        }`}
                      >
                        {overdue ? (
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Clock className="h-3 w-3" aria-hidden="true" />
                        )}
                        {overdue
                          ? `Overdue (${formatShortDate(lead.nextFollowUpDate)})`
                          : dueToday
                          ? 'Due Today'
                          : formatShortDate(lead.nextFollowUpDate)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{lead.nextAction}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {lead.company} · {lead.stage} · {lead.source}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
                    <a
                      href={toTelUrl(lead.phone, profile.phone)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:min-h-[38px]"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Call</span>
                    </a>
                    <a
                      href={toWhatsAppUrl(waPhone, lead.fullName, profile.businessName, profile.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white hover:bg-[#15803D] sm:min-h-[38px]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onMarkFollowUpDone(lead.id)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:min-h-[38px]"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" aria-hidden="true" />
                      <span>Done</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Activity Log */
        <section className="mirror-card rounded-2xl p-5 sm:p-6">
          {filteredActivities.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No activities found for this filter.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredActivities.map((item) => {
                const EntryIcon = ACTIVITY_ICONS[item.type] ?? StickyNote;
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#15803D]">
                        <EntryIcon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                          <span className="text-xs font-semibold text-[#15803D]">
                            {item.type}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <button
                            type="button"
                            onClick={() => onOpenLeadDetails(item.leadId)}
                            className="cursor-pointer font-semibold text-slate-900 hover:text-[#15803D] hover:underline"
                          >
                            {item.leadName}
                          </button>
                        </div>
                        <p className="mt-1 text-sm text-slate-700">{item.summary}</p>
                        {item.nextAction && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            Next action: {item.nextAction}
                            {item.dueDate ? ` (${formatShortDate(item.dueDate)})` : ''}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 whitespace-nowrap pl-11 font-mono text-xs text-slate-500 tabular-nums sm:pl-0">
                      {profile.name} · {formatTimestamp(item.timestamp)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Log Activity Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-activity-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="modal-sheet mirror-modal flex w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2
                id="log-activity-title"
                className="flex items-center gap-2 font-display text-lg font-bold text-slate-900"
              >
                <CalendarCheck className="h-5 w-5 text-[#16A34A]" aria-hidden="true" />
                <span>Log Activity</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:h-10 sm:w-10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-5">
              <div>
                <label
                  htmlFor="act-lead"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Lead
                </label>
                <select
                  id="act-lead"
                  required
                  value={leadId}
                  onChange={(e) => setLeadId(e.target.value)}
                  className="min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  {leads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.fullName} — {lead.company}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-800">
                  Activity Type
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {LOGGABLE_ACTIVITY_TYPES.map((item) => {
                    const TypeIcon = ACTIVITY_ICONS[item] ?? StickyNote;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setType(item)}
                        className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                          type === item
                            ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="act-notes"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Notes <span className="text-[#DC2626]">*</span>
                </label>
                <textarea
                  id="act-notes"
                  rows={3}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Summary of the call, message, meeting, or follow-up..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="act-date"
                    className="mb-1.5 block text-sm font-medium text-slate-800"
                  >
                    Next Follow-up Date
                  </label>
                  <input
                    id="act-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="act-next"
                    className="mb-1.5 block text-sm font-medium text-slate-800"
                  >
                    Next Action
                  </label>
                  <input
                    id="act-next"
                    type="text"
                    value={nextAction}
                    onChange={(e) => setNextAction(e.target.value)}
                    placeholder="e.g. Send revised quote"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] cursor-pointer rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] cursor-pointer rounded-lg bg-[#16A34A] px-5 text-sm font-semibold text-white hover:bg-[#15803D]"
                >
                  Save Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
