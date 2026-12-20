import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  MessageCircle,
  Phone,
  Search,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Activity, Customer, Lead, PaymentStatus, UserProfile } from '../types/crm';
import { PAYMENT_STATUSES } from '../types/crm';
import {
  formatFullDate,
  formatGhs,
  formatTimestamp,
  getInitials,
  toTelUrl,
  toWhatsAppUrl,
} from '../utils/format';

interface CustomersViewProps {
  customers: Customer[];
  leads: Lead[];
  activities: Activity[];
  profile: UserProfile;
  onOpenLeadDetails: (leadId: string) => void;
}

export function CustomersView({
  customers,
  leads,
  activities,
  profile,
  onOpenLeadDetails,
}: CustomersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'All'>('All');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    if (!selectedCustomer) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCustomer(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedCustomer]);

  const query = searchQuery.trim().toLowerCase();
  const filteredCustomers = customers
    .filter((cust) => {
      if (statusFilter !== 'All' && cust.paymentStatus !== statusFilter) return false;
      if (query) {
        const hay = `${cust.name} ${cust.phone} ${cust.company}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => b.firstPurchaseDate.localeCompare(a.firstPurchaseDate));

  const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpentGhs, 0);
  const paidCount = customers.filter((c) => c.paymentStatus === 'Paid').length;
  const openBalanceCount = customers.length - paidCount;

  const selectedLead = selectedCustomer?.leadId
    ? leads.find((l) => l.id === selectedCustomer.leadId)
    : undefined;

  const selectedHistory = selectedCustomer?.leadId
    ? activities
        .filter((a) => a.leadId === selectedCustomer.leadId)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    : [];

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Customers</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Converted leads and paying clients. Click any customer to view history.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, phone, company"
              aria-label="Search customers"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PaymentStatus | 'All')}
            aria-label="Filter by payment status"
            className="min-h-[44px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
          >
            <option value="All">All payment statuses</option>
            {PAYMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Total Customers</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <Users className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {customers.length}
          </p>
        </div>
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Total Spent</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
              <Wallet className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-3xl font-semibold text-[#15803D] tabular-nums">
            {formatGhs(totalRevenue)}
          </p>
        </div>
        <div className="mirror-card mirror-card-interactive rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">Paid in Full</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <BadgeCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {paidCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {openBalanceCount} with deposit or pending balance
          </p>
        </div>
      </section>

      {/* Desktop / Tablet Table */}
      {filteredCustomers.length === 0 ? (
        <div className="mirror-card rounded-2xl border-dashed border-slate-300 px-6 py-12 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Users className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="font-display text-base font-semibold text-slate-900">
            No customers match your filter
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Mark a lead as Won to add it automatically here.
          </p>
        </div>
      ) : (
        <>
          <div className="mirror-card hidden overflow-hidden rounded-2xl md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200/70 bg-white/40 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <UserRound className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Customer
                      </span>
                    </th>
                    <th className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Company
                      </span>
                    </th>
                    <th className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Phone
                      </span>
                    </th>
                    <th className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Payment
                      </span>
                    </th>
                    <th className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        First Purchase
                      </span>
                    </th>
                    <th className="px-5 py-3.5">Owner</th>
                    <th className="px-5 py-3.5 text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      onClick={() => setSelectedCustomer(customer)}
                      className="cursor-pointer transition-colors hover:bg-emerald-50/35"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 font-display text-xs font-bold text-[#15803D]">
                            {getInitials(customer.name)}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {customer.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{customer.company}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                        {customer.phone}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            customer.paymentStatus === 'Paid'
                              ? 'text-[#15803D]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {customer.paymentStatus === 'Paid' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {customer.paymentStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                        {formatFullDate(customer.firstPurchaseDate)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{profile.name}</td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatGhs(customer.totalSpentGhs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredCustomers.map((customer) => (
              <button
                key={customer.id}
                type="button"
                onClick={() => setSelectedCustomer(customer)}
                className="mirror-card mirror-card-interactive w-full cursor-pointer rounded-2xl p-4 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 font-display text-xs font-bold text-[#15803D]">
                      {getInitials(customer.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-semibold text-slate-900">
                        {customer.name}
                      </p>
                      <p className="flex items-center gap-1 truncate text-sm text-slate-600">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="truncate">{customer.company}</span>
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatGhs(customer.totalSpentGhs)}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    {customer.phone}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      customer.paymentStatus === 'Paid' ? 'text-[#15803D]' : 'text-[#D97706]'
                    }`}
                  >
                    {customer.paymentStatus === 'Paid' ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3 w-3" aria-hidden="true" />
                    )}
                    {customer.paymentStatus}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    {formatFullDate(customer.firstPurchaseDate)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Customer History Modal / Drawer */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-history-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCustomer(null);
          }}
        >
          <div className="modal-sheet mirror-modal flex w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3 pr-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 font-display text-sm font-bold text-[#15803D]">
                  {getInitials(selectedCustomer.name)}
                </span>
                <div className="min-w-0">
                  <h2
                    id="customer-history-title"
                    className="font-display truncate text-lg font-bold text-slate-900"
                  >
                    {selectedCustomer.name}
                  </h2>
                  <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="truncate">{selectedCustomer.company} · Customer History</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close modal"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:h-10 sm:w-10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto px-5 py-5">
              <dl className="divide-y divide-slate-100 text-sm">
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-slate-500">
                    <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    Phone
                  </dt>
                  <dd className="font-mono text-slate-900 tabular-nums">
                    {selectedCustomer.phone || profile.phone}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-slate-500">
                    <Wallet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    Total Spent
                  </dt>
                  <dd className="font-mono font-semibold text-[#15803D] tabular-nums">
                    {formatGhs(selectedCustomer.totalSpentGhs)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-slate-500">
                    <CreditCard className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    Payment Status
                  </dt>
                  <dd
                    className={`inline-flex items-center gap-1 font-semibold ${
                      selectedCustomer.paymentStatus === 'Paid'
                        ? 'text-[#15803D]'
                        : 'text-[#D97706]'
                    }`}
                  >
                    {selectedCustomer.paymentStatus === 'Paid' ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    )}
                    {selectedCustomer.paymentStatus}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-slate-500">
                    <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    First Purchase
                  </dt>
                  <dd className="font-mono text-slate-900 tabular-nums">
                    {formatFullDate(selectedCustomer.firstPurchaseDate)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-slate-500">
                    <UserRound className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    Assigned Staff
                  </dt>
                  <dd className="text-slate-900">{profile.name}</dd>
                </div>
              </dl>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={toTelUrl(selectedCustomer.phone, profile.phone)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Phone className="h-4 w-4 text-slate-600" aria-hidden="true" />
                    <span>Call</span>
                  </a>
                  <a
                    href={toWhatsAppUrl(
                      selectedCustomer.phone,
                      selectedCustomer.name,
                      profile.businessName,
                      profile.phone
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] px-4 text-sm font-semibold text-white hover:bg-[#15803D]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                </div>
                {profile.phone && (
                  <p className="text-center text-[11px] text-slate-500">
                    Default reply line: <span className="font-mono font-medium text-slate-700">{profile.phone}</span>
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-slate-900">
                    <History className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    <span>History &amp; Timeline</span>
                  </h3>
                  {selectedLead && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(null);
                        onOpenLeadDetails(selectedLead.id);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline"
                    >
                      <span>Open Lead Details</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {selectedHistory.length === 0 ? (
                  <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-4 text-xs text-slate-600">
                    Converted historical customer record created on{' '}
                    {formatFullDate(selectedCustomer.firstPurchaseDate)}.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100">
                    {selectedHistory.map((item) => (
                      <li key={item.id} className="py-2.5">
                        <div className="flex flex-wrap justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#15803D]">{item.type}</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {formatTimestamp(item.timestamp)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700">{item.summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
