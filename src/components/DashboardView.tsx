import {
  Activity as ActivityIcon,
  ArrowUpRight,
  Clock,
  MessageCircle,
  Phone,
  PieChart,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  Activity,
  Customer,
  InvoiceDoc,
  InvoicePayment,
  Lead,
  LeadSource,
  UserProfile,
} from '../types/crm';
import {
  computeInvoiceTotals,
  formatGhs,
  formatRelativeTime,
  formatShortDate,
  getLocalTodayIso,
  isDueToday,
  isOverdueDate,
  isSameDay,
  isWithinLastDays,
  toTelUrl,
  toWhatsAppUrl,
} from '../utils/format';
import { AdminAvatar } from './AdminAvatar';

interface DashboardViewProps {
  profile: UserProfile;
  sources: LeadSource[];
  leads: Lead[];
  customers: Customer[];
  activities: Activity[];
  invoices: InvoiceDoc[];
  payments: InvoicePayment[];
  onFilterBySource: (source: LeadSource) => void;
  onOpenLeads: () => void;
  onOpenFinances: () => void;
  onOpenLeadDetails: (leadId: string) => void;
  onOpenSettings: () => void;
  onOpenTemplates: (lead: Lead) => void;
}

const SOURCE_BAR_PALETTE = [
  'bg-[#16A34A]',
  'bg-[#15803D]',
  'bg-[#22C55E]',
  'bg-[#0F172A]',
  'bg-[#64748B]',
];

export function DashboardView({
  profile,
  sources,
  leads,
  customers,
  activities,
  invoices,
  payments,
  onFilterBySource,
  onOpenLeads,
  onOpenFinances,
  onOpenLeadDetails,
  onOpenSettings,
  onOpenTemplates,
}: DashboardViewProps) {
  const todayIso = getLocalTodayIso();

  const totalLeads = leads.length;
  const leadsToday = leads.filter((l) => isSameDay(l.createdAt, todayIso)).length;
  const leadsThisWeek = leads.filter((l) => isWithinLastDays(l.createdAt, 7)).length;
  const leadsThisMonth = leads.filter((l) => isWithinLastDays(l.createdAt, 30)).length;

  const wonLeadsList = leads.filter((l) => l.stage === 'Won');
  const wonCount = wonLeadsList.length;
  const wonRevenue = wonLeadsList.reduce(
    (sum, lead) => sum + (lead.dealAmountGhs ?? lead.budgetGhs),
    0
  );

  const lostCount = leads.filter((l) => l.stage === 'Lost').length;
  const conversionRate = totalLeads > 0 ? (wonCount / totalLeads) * 100 : 0;

  const allSources = Array.from(new Set([...sources, ...leads.map((l) => l.source)]));
  const sourceStats = allSources
    .map((source) => {
      const count = leads.filter((l) => l.source === source).length;
      const share = totalLeads > 0 ? (count / totalLeads) * 100 : 0;
      return { source, count, share };
    })
    .sort((a, b) => b.count - a.count);

  const maxSourceCount = Math.max(1, ...sourceStats.map((s) => s.count));

  const followUps = leads
    .filter(
      (lead) =>
        isOverdueDate(lead.nextFollowUpDate, lead.stage) ||
        isDueToday(lead.nextFollowUpDate, lead.stage)
    )
    .sort((a, b) => a.nextFollowUpDate.localeCompare(b.nextFollowUpDate));

  const overdueCount = followUps.filter((l) =>
    isOverdueDate(l.nextFollowUpDate, l.stage)
  ).length;

  const invoiceOnly = invoices.filter((doc) => doc.docType === 'Invoice');
  const cashCollected = invoiceOnly.reduce(
    (sum, doc) => sum + computeInvoiceTotals(doc, payments).paid,
    0
  );
  const outstandingBalance = invoiceOnly.reduce(
    (sum, doc) => sum + computeInvoiceTotals(doc, payments).balance,
    0
  );
  const overdueInvoicesCount = invoiceOnly.filter(
    (doc) => computeInvoiceTotals(doc, payments).isOverdue
  ).length;

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Admin & Sales Profile Banner */}
      <section
        aria-label="Admin and sales profile"
        className="mirror-card-accent mb-6 flex flex-col gap-4 rounded-2xl p-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <AdminAvatar src={profile.avatarUrl} name={profile.name} size="lg" />
          <div className="min-w-0">
            <h1 className="font-display truncate text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {profile.name}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-slate-600">
              <span className="font-medium text-[#15803D]">{profile.role}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="truncate">{profile.businessName}</span>
              <span aria-hidden="true" className="hidden text-slate-300 sm:inline">·</span>
              <span className="hidden text-slate-500 sm:inline">{profile.location}</span>
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
              <span>{profile.email}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono">{profile.phone}</span>
            </p>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 sm:min-h-[40px] sm:w-auto"
          >
            Edit Profile
          </button>
          <button
            type="button"
            onClick={onOpenLeads}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] sm:min-h-[40px] sm:w-auto"
          >
            <span>Open Leads Board</span>
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section aria-label="Pipeline metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Total Leads</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalLeads}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 tabular-nums">
            <span>{leadsToday} today</span>
            <span aria-hidden="true">·</span>
            <span>{leadsThisWeek} this week</span>
            <span aria-hidden="true">·</span>
            <span>{leadsThisMonth} this month</span>
          </p>
        </div>

        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Won Leads</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[#15803D] tabular-nums">
            {wonCount}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 tabular-nums">
            <span>{formatGhs(wonRevenue)} closed</span>
            <span aria-hidden="true">·</span>
            <span>{customers.length} customers</span>
          </p>
        </div>

        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Lost Leads</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#DC2626]">
              <XCircle className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[#DC2626] tabular-nums">
            {lostCount}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {totalLeads > 0 ? ((lostCount / totalLeads) * 100).toFixed(1) : '0.0'}% of total leads
          </p>
        </div>

        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Conversion Rate</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {conversionRate.toFixed(1)}%
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {wonCount} won out of {totalLeads} total leads
          </p>
        </div>
      </section>

      {/* Financial Snapshot Link Strip */}
      <section
        aria-label="Financial snapshot"
        className={`mirror-card mt-4 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
          overdueInvoicesCount > 0 ? 'mirror-card-overdue' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-1.5 font-display font-semibold text-slate-900">
            <Wallet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Cash Collected: <span className="font-mono tabular-nums text-[#15803D]">{formatGhs(cashCollected)}</span>
          </span>
          <span aria-hidden="true" className="hidden text-slate-300 sm:inline">·</span>
          <span className="text-slate-600">
            Outstanding: <span className="font-mono font-semibold tabular-nums text-slate-900">{formatGhs(outstandingBalance)}</span>
          </span>
          {overdueInvoicesCount > 0 && (
            <>
              <span aria-hidden="true" className="hidden text-slate-300 sm:inline">·</span>
              <span className="font-semibold text-[#DC2626]">
                {overdueInvoicesCount} overdue invoice{overdueInvoicesCount === 1 ? '' : 's'}
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenFinances}
          className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white/90 px-3.5 text-xs font-semibold text-slate-800 hover:bg-white sm:w-auto"
        >
          <span>Open Finances</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* Main Content Split: Chart + Today's Follow-ups */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Leads by Source Chart */}
        <div className="mirror-card flex flex-col rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
              <PieChart className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
              <span>Leads by Source</span>
            </h2>
            <span className="text-xs text-slate-500">Click a bar to filter</span>
          </div>

          <div className="mt-6 flex flex-1 flex-col justify-center gap-4">
            {sourceStats.map(({ source, count, share }, idx) => {
              const widthPct = maxSourceCount > 0 ? (count / maxSourceCount) * 100 : 0;
              return (
                <button
                  key={source}
                  type="button"
                  onClick={() => onFilterBySource(source)}
                  className="group cursor-pointer rounded-lg p-1.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-slate-800 group-hover:text-[#15803D]">
                      {source}
                    </span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {count} {count === 1 ? 'lead' : 'leads'} ({share.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        SOURCE_BAR_PALETTE[idx % SOURCE_BAR_PALETTE.length]
                      }`}
                      style={{
                        width: `${count > 0 ? Math.max(widthPct, 6) : 0}%`,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Today's Follow-ups */}
        <div className="mirror-card rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
              <Clock className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
              <span>Today&apos;s Follow-ups</span>
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {followUps.length} scheduled
              {overdueCount > 0 && (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="font-semibold text-[#DC2626]">
                    {overdueCount} overdue
                  </span>
                </>
              )}
            </p>
          </div>

          {followUps.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-slate-200 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                All caught up for today.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No overdue or due-today follow-ups are waiting right now.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {followUps.map((lead) => {
                const overdue = isOverdueDate(lead.nextFollowUpDate, lead.stage);
                return (
                  <li
                    key={lead.id}
                    className={`flex flex-col gap-3 py-4 first:pt-2 last:pb-1 sm:flex-row sm:items-center sm:justify-between ${
                      overdue ? 'my-1.5 rounded-xl bg-red-50/75 px-3.5 ring-1 ring-red-200/70 first:pt-3 last:pb-3' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <button
                          type="button"
                          onClick={() => onOpenLeadDetails(lead.id)}
                          className="cursor-pointer text-left font-semibold text-slate-900 hover:text-[#15803D] hover:underline"
                        >
                          {lead.fullName}
                        </button>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {lead.phone}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            overdue ? 'text-[#DC2626]' : 'text-[#15803D]'
                          }`}
                        >
                          {overdue
                            ? `Overdue (${formatShortDate(lead.nextFollowUpDate)})`
                            : 'Due today'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{lead.nextAction}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {lead.company}
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>{lead.stage}</span>
                      </p>
                    </div>

                    <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
                      <a
                        href={toTelUrl(lead.phone, profile.phone)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 sm:min-h-[38px] sm:flex-none"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Call</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenTemplates(lead)}
                        title="Send WhatsApp Quick-Reply Template"
                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#15803D] transition-colors hover:bg-emerald-100 sm:min-h-[38px]"
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">Reply</span>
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
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#15803D] sm:min-h-[38px] sm:flex-none"
                      >
                        <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Recent Activity Feed */}
      <section className="mirror-card mt-6 rounded-2xl p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
            <ActivityIcon className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
            <span>Recent Activity</span>
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Latest {Math.min(activities.length, 8)} updates
          </span>
        </div>

        <ul className="mt-4 divide-y divide-slate-100">
          {activities.slice(0, 8).map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-1 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="min-w-0 text-sm">
                <button
                  type="button"
                  onClick={() => onOpenLeadDetails(item.leadId)}
                  className="cursor-pointer font-semibold text-slate-900 hover:text-[#15803D] hover:underline"
                >
                  {item.leadName}
                </button>
                <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                <span className="text-slate-700">{item.summary}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 tabular-nums sm:shrink-0 sm:whitespace-nowrap">
                <span>{item.type}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.name}</span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeTime(item.timestamp)}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
