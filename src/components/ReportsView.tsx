import {
  AlertCircle,
  BarChart3,
  Download,
  PieChart,
  Printer,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import type { Customer, Lead, LeadSource, UserProfile } from '../types/crm';
import { LOST_REASONS } from '../types/crm';
import { downloadCsv, formatGhs } from '../utils/format';
import { AdminAvatar } from './AdminAvatar';

interface ReportsViewProps {
  profile: UserProfile;
  sources: LeadSource[];
  leads: Lead[];
  customers: Customer[];
}

export function ReportsView({ profile, sources, leads, customers }: ReportsViewProps) {
  const totalLeads = leads.length;
  const wonLeads = leads.filter((l) => l.stage === 'Won');
  const lostLeads = leads.filter((l) => l.stage === 'Lost');
  const activeLeads = leads.filter((l) => l.stage !== 'Won' && l.stage !== 'Lost');

  const wonRevenue = wonLeads.reduce(
    (sum, lead) => sum + (lead.dealAmountGhs ?? lead.budgetGhs),
    0
  );
  const activePipeline = activeLeads.reduce((sum, lead) => sum + lead.budgetGhs, 0);
  const avgDealSize = wonLeads.length > 0 ? wonRevenue / wonLeads.length : 0;
  const conversionRate = totalLeads > 0 ? (wonLeads.length / totalLeads) * 100 : 0;

  // Build Conversion Rate by Month (last 4 months up to current month)
  const now = new Date();
  const monthlyStats = Array.from({ length: 4 }, (_, index) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (3 - index), 1);
    const label = d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const leadsInMonth = leads.filter((l) => l.createdAt.slice(0, 7) === monthKey);
    const customersInMonth = customers.filter(
      (c) => c.firstPurchaseDate.slice(0, 7) === monthKey
    );
    const wonInMonth = leadsInMonth.filter((l) => l.stage === 'Won').length;

    const total = Math.max(leadsInMonth.length, customersInMonth.length);
    const won = Math.max(wonInMonth, customersInMonth.length);
    const rate = total > 0 ? (won / total) * 100 : 0;
    return { label, total, won, rate };
  });

  // Leads by Source
  const allSources = Array.from(new Set([...sources, ...leads.map((l) => l.source)]));
  const sourceStats = allSources
    .map((source) => {
      const count = leads.filter((l) => l.source === source).length;
      const share = totalLeads > 0 ? (count / totalLeads) * 100 : 0;
      const won = leads.filter((l) => l.source === source && l.stage === 'Won').length;
      return { source, count, share, won };
    })
    .sort((a, b) => b.count - a.count);
  const maxSource = Math.max(1, ...sourceStats.map((s) => s.count));

  // Lost Reasons
  const lostStats = LOST_REASONS.map((reason) => {
    const count = lostLeads.filter((l) => l.lostReason === reason).length;
    const share = lostLeads.length > 0 ? (count / lostLeads.length) * 100 : 0;
    return { reason, count, share };
  });
  const maxLost = Math.max(1, ...lostStats.map((r) => r.count));

  const handleExportCsv = () => {
    const headers = [
      'Full Name',
      'Company',
      'Phone',
      'Email',
      'Service',
      'Source',
      'Stage',
      'Score',
      'Budget (GHS)',
      'Deal Amount (GHS)',
      'Payment Status',
      'Lost Reason',
      'Next Follow-up',
      'Owner',
    ];
    const rows = leads.map((lead) => [
      lead.fullName,
      lead.company,
      lead.phone,
      lead.email,
      lead.service,
      lead.source,
      lead.stage,
      lead.score,
      lead.budgetGhs,
      lead.dealAmountGhs ?? '',
      lead.paymentStatus ?? '',
      lead.lostReason ?? '',
      lead.nextFollowUpDate,
      profile.name,
    ]);
    downloadCsv('leadconvert-crm-report.csv', headers, rows);
  };

  const handleExportPdf = () => {
    window.print();
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D] print:hidden">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Sales Reports</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Conversion performance, lead sources, revenue summary, and lost-deal analysis.
          </p>
        </div>

        <div className="flex w-full gap-2 sm:w-auto print:hidden">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 sm:min-h-[40px] sm:flex-none"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Export Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] sm:min-h-[40px] sm:flex-none"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Print-only report title */}
      <div className="mb-6 hidden border-b border-slate-200 pb-4 print:block">
        <p className="font-display text-lg font-bold text-slate-900">
          {profile.businessName} — LeadConvert CRM Report
        </p>
        <p className="text-xs text-slate-600">
          Prepared by {profile.name} ({profile.role})
        </p>
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Total Leads</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 print:hidden">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {totalLeads}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {activeLeads.length} currently active
          </p>
        </div>
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Won Revenue</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D] print:hidden">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#15803D] tabular-nums">
            {formatGhs(wonRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            From {wonLeads.length} won {wonLeads.length === 1 ? 'lead' : 'leads'}
          </p>
        </div>
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Average Deal Size</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 print:hidden">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {formatGhs(avgDealSize)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Active pipeline: {formatGhs(activePipeline)}
          </p>
        </div>
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Conversion Rate</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 print:hidden">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {conversionRate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {wonLeads.length} won · {lostLeads.length} lost
          </p>
        </div>
      </section>

      {/* Charts Grid */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Conversion Rate by Month */}
        <div className="mirror-card rounded-2xl p-5 sm:p-6">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
            <TrendingUp className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
            <span>Conversion Rate by Month</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Percentage of monthly leads and converted customer records marked Won.
          </p>

          <div className="mt-6 flex h-52 items-end justify-around gap-3 border-b border-slate-200 pb-2">
            {monthlyStats.map((month) => (
              <div
                key={month.label}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
              >
                <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                  {month.total > 0 ? `${month.rate.toFixed(0)}%` : '0%'}
                </span>
                <div className="flex w-full max-w-[56px] flex-1 items-end rounded-t-md bg-slate-100">
                  <div
                    className="w-full rounded-t-md bg-[#16A34A] transition-all duration-300"
                    style={{
                      height: `${month.total > 0 ? Math.max(month.rate, 8) : 2}%`,
                    }}
                  />
                </div>
                <span className="text-center text-[11px] font-medium text-slate-600">
                  {month.label}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500 tabular-nums">
            Counts: {monthlyStats.map((m) => `${m.label} (${m.won}/${m.total})`).join(' · ')}
          </p>
        </div>

        {/* Leads by Source */}
        <div className="mirror-card rounded-2xl p-5 sm:p-6">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
            <PieChart className="h-4.5 w-4.5 text-[#16A34A]" aria-hidden="true" />
            <span>Leads by Source</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Volume, share of pipeline, and won deals per acquisition channel.
          </p>

          <div className="mt-6 space-y-4">
            {sourceStats.map(({ source, count, share, won }) => (
              <div key={source}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-800">{source}</span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {count} ({share.toFixed(0)}%) · {won} won
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#16A34A]"
                    style={{ width: `${count > 0 ? Math.max((count / maxSource) * 100, 6) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lost Reasons & Single-User Performance */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="mirror-card rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
            <AlertCircle className="h-4.5 w-4.5 text-[#DC2626]" aria-hidden="true" />
            <span>Lost Reasons Breakdown</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Understand why deals were lost to sharpen pricing and follow-up.
          </p>

          <div className="mt-6 space-y-4">
            {lostStats.map(({ reason, count, share }) => (
              <div key={reason}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-800">{reason}</span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {count} ({share.toFixed(0)}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#DC2626]"
                    style={{ width: `${count > 0 ? Math.max((count / maxLost) * 100, 8) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Single Admin & Sales Performance Summary */}
        <div className="mirror-card-accent rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Performance Summary
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Sales activity and conversion summary for the account owner.
          </p>

          <div className="mt-5 flex items-center gap-3.5 border-b border-slate-100 pb-4">
            <AdminAvatar src={profile.avatarUrl} name={profile.name} size="md" />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold text-slate-900">
                {profile.name}
              </p>
              <p className="truncate text-xs text-slate-500">
                {profile.role} · {profile.businessName}
              </p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Metric</th>
                  <th className="py-2.5 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 pr-4 text-slate-700">Total Leads Handled</td>
                  <td className="py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {totalLeads}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-slate-700">Active Pipeline Value</td>
                  <td className="py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatGhs(activePipeline)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-slate-700">Deals Won</td>
                  <td className="py-3 text-right font-mono font-semibold text-[#15803D] tabular-nums">
                    {wonLeads.length}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-slate-700">Deals Lost</td>
                  <td className="py-3 text-right font-mono font-semibold text-[#DC2626] tabular-nums">
                    {lostLeads.length}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-slate-700">Conversion Rate</td>
                  <td className="py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {conversionRate.toFixed(1)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-slate-700">Total Closed Revenue</td>
                  <td className="py-3 text-right font-mono font-semibold text-[#15803D] tabular-nums">
                    {formatGhs(wonRevenue)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
