import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRightCircle,
  Banknote,
  FileText,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  Expense,
  ExpenseCategory,
  InvoiceDoc,
  InvoiceDocType,
  InvoicePayment,
} from '../types/crm';
import { EXPENSE_CATEGORIES } from '../types/crm';
import {
  computeInvoiceTotals,
  formatFullDate,
  formatGhs,
  formatGhsExact,
  getLocalTodayIso,
} from '../utils/format';

interface FinancesViewProps {
  invoices: InvoiceDoc[];
  payments: InvoicePayment[];
  expenses: Expense[];
  onCreateDoc: (docType: InvoiceDocType) => void;
  onViewDoc: (doc: InvoiceDoc, receiptPaymentId?: string | null) => void;
  onRecordPayment: (invoice: InvoiceDoc) => void;
  onConvertQuote: (quoteId: string) => void;
  onDeleteDoc: (invoiceId: string) => void;
  onAddExpense: (input: {
    category: ExpenseCategory;
    description: string;
    amountGhs: number;
    date: string;
  }) => void;
  onDeleteExpense: (expenseId: string) => void;
}

type FinanceTab = 'overview' | 'documents' | 'expenses';
type DocFilter = 'All' | 'Invoice' | 'Quote' | 'Overdue' | 'Paid' | 'Partial';

export function FinancesView({
  invoices,
  payments,
  expenses,
  onCreateDoc,
  onViewDoc,
  onRecordPayment,
  onConvertQuote,
  onDeleteDoc,
  onAddExpense,
  onDeleteExpense,
}: FinancesViewProps) {
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [search, setSearch] = useState('');
  const [docFilter, setDocFilter] = useState<DocFilter>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Expense form state
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Ad Spend');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(getLocalTodayIso());

  const summary = useMemo(() => {
    const invoiceOnly = invoices.filter((doc) => doc.docType === 'Invoice');
    let totalInvoiced = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;
    const overdueDocs: Array<{ doc: InvoiceDoc; balance: number }> = [];

    for (const doc of invoiceOnly) {
      const t = computeInvoiceTotals(doc, payments);
      totalInvoiced += t.total;
      totalCollected += t.paid;
      totalOutstanding += t.balance;
      if (t.isOverdue) {
        overdueDocs.push({ doc, balance: t.balance });
      }
    }

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amountGhs, 0);
    const netProfit = totalCollected - totalExpenses;
    const openQuotesValue = invoices
      .filter((doc) => doc.docType === 'Quote')
      .reduce((sum, doc) => sum + computeInvoiceTotals(doc, payments).total, 0);

    return {
      totalInvoiced,
      totalCollected,
      totalOutstanding,
      totalExpenses,
      netProfit,
      openQuotesValue,
      overdueDocs: overdueDocs.sort((a, b) =>
        a.doc.dueDate.localeCompare(b.doc.dueDate)
      ),
    };
  }, [expenses, invoices, payments]);

  // Last 4 months cashflow chart (Real payments vs expenses)
  const monthlyChart = useMemo(() => {
    const now = new Date();
    const buckets: Array<{ key: string; label: string; revenue: number; expense: number }> = [];
    for (let i = 3; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-GB', { month: 'short' });
      buckets.push({ key, label, revenue: 0, expense: 0 });
    }
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const pay of payments) {
      const key = pay.paidDate.slice(0, 7);
      const bucket = map.get(key);
      if (bucket) bucket.revenue += pay.amountGhs;
    }
    for (const exp of expenses) {
      const key = exp.date.slice(0, 7);
      const bucket = map.get(key);
      if (bucket) bucket.expense += exp.amountGhs;
    }
    const maxVal = Math.max(
      1,
      ...buckets.flatMap((b) => [b.revenue, b.expense])
    );
    return { buckets, maxVal };
  }, [expenses, payments]);

  const expenseByCategory = useMemo(() => {
    const totals = new Map<ExpenseCategory, number>();
    for (const e of expenses) {
      totals.set(e.category, (totals.get(e.category) ?? 0) + e.amountGhs);
    }
    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .map((doc) => ({ doc, totals: computeInvoiceTotals(doc, payments) }))
      .filter(({ doc, totals }) => {
        if (docFilter === 'Invoice' && doc.docType !== 'Invoice') return false;
        if (docFilter === 'Quote' && doc.docType !== 'Quote') return false;
        if (docFilter === 'Overdue' && !totals.isOverdue) return false;
        if (docFilter === 'Paid' && totals.derivedStatus !== 'Paid') return false;
        if (docFilter === 'Partial' && totals.derivedStatus !== 'Partial') return false;
        if (!q) return true;
        return (
          doc.docNumber.toLowerCase().includes(q) ||
          doc.clientName.toLowerCase().includes(q) ||
          doc.clientCompany.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.doc.issueDate.localeCompare(a.doc.issueDate));
  }, [docFilter, invoices, payments, search]);

  const handleExpenseSubmit = (event: FormEvent) => {
    event.preventDefault();
    const num = Number(expAmount);
    if (!expDesc.trim() || !Number.isFinite(num) || num <= 0) return;
    onAddExpense({
      category: expCategory,
      description: expDesc.trim(),
      amountGhs: num,
      date: expDate || getLocalTodayIso(),
    });
    setExpDesc('');
    setExpAmount('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Finances
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Quotes, invoices, partial payments, and monthly cashflow in GHS
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onCreateDoc('Quote')}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white/90 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
          >
            <FileText className="h-4 w-4" />
            New Quote
          </button>
          <button
            type="button"
            onClick={() => onCreateDoc('Invoice')}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200/80 pb-px">
        {[
          { id: 'overview' as FinanceTab, label: 'Overview' },
          {
            id: 'documents' as FinanceTab,
            label: `Quotes & Invoices (${invoices.length})`,
          },
          {
            id: 'expenses' as FinanceTab,
            label: `Expenses (${expenses.length})`,
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              tab === item.id
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {/* 4 KPI Mirror Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="mirror-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total Invoiced
                </p>
                <FileText className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900">
                {formatGhs(summary.totalInvoiced)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {formatGhs(summary.openQuotesValue)} in open quotes
              </p>
            </div>

            <div className="mirror-card mirror-card-accent rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Cash Collected
                </p>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-emerald-700">
                {formatGhs(summary.totalCollected)}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {payments.length} payment{payments.length === 1 ? '' : 's'} logged
              </p>
            </div>

            <div
              className={`mirror-card rounded-2xl p-5 ${
                summary.overdueDocs.length > 0 ? 'mirror-card-overdue' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <p
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    summary.overdueDocs.length > 0 ? 'text-red-700' : 'text-slate-500'
                  }`}
                >
                  Outstanding
                </p>
                <AlertCircle
                  className={`h-4 w-4 ${
                    summary.overdueDocs.length > 0 ? 'text-red-600' : 'text-amber-500'
                  }`}
                />
              </div>
              <p
                className={`mt-2 font-display text-2xl font-bold tabular-nums ${
                  summary.overdueDocs.length > 0 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {formatGhs(summary.totalOutstanding)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {summary.overdueDocs.length > 0
                  ? `${summary.overdueDocs.length} overdue invoice${summary.overdueDocs.length === 1 ? '' : 's'}`
                  : 'All invoices on schedule'}
              </p>
            </div>

            <div className="mirror-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Net Profit
                </p>
                <Wallet className="h-4 w-4 text-emerald-600" />
              </div>
              <p
                className={`mt-2 font-display text-2xl font-bold tabular-nums ${
                  summary.netProfit >= 0 ? 'text-slate-900' : 'text-red-600'
                }`}
              >
                {formatGhs(summary.netProfit)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                After {formatGhs(summary.totalExpenses)} expenses
              </p>
            </div>
          </div>

          {/* Overdue alert list */}
          {summary.overdueDocs.length > 0 && (
            <section className="mirror-card mirror-card-overdue rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-red-800">
                    Overdue Invoices
                  </h2>
                  <p className="text-xs text-red-700/80">
                    Follow up or log incoming mobile money / bank transfers
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDocFilter('Overdue');
                    setTab('documents');
                  }}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="divide-y divide-red-200/70">
                {summary.overdueDocs.map(({ doc, balance }) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {doc.clientName}{' '}
                        <span className="font-normal text-slate-500">
                          · {doc.clientCompany}
                        </span>
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-red-700">
                        {doc.docNumber} · Due {formatFullDate(doc.dueDate)} · OVERDUE
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="mr-1 font-mono text-sm font-bold tabular-nums text-red-700">
                        {formatGhsExact(balance)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewDoc(doc)}
                        className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-red-50"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onRecordPayment(doc)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Record Pay
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Monthly Cashflow Chart + Recent Payments */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="mirror-card rounded-2xl p-5 lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Monthly Revenue vs. Expenses
                  </h2>
                  <p className="text-xs text-slate-500">Last 4 months cashflow (GHS)</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Collected
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
                    Expenses
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 pt-4">
                {monthlyChart.buckets.map((bucket) => (
                  <div key={bucket.key} className="flex flex-col items-center gap-2">
                    <div className="flex h-44 w-full items-end justify-center gap-2 rounded-xl bg-slate-50/70 px-2 pb-2 pt-4">
                      <div className="flex h-full w-6 sm:w-8 flex-col justify-end">
                        <div
                          className="w-full rounded-t-md bg-emerald-500 transition-all duration-300"
                          style={{
                            height: `${Math.max(
                              bucket.revenue > 0 ? 6 : 0,
                              Math.round((bucket.revenue / monthlyChart.maxVal) * 100)
                            )}%`,
                          }}
                          title={`Collected: ${formatGhs(bucket.revenue)}`}
                        />
                      </div>
                      <div className="flex h-full w-6 sm:w-8 flex-col justify-end">
                        <div
                          className="w-full rounded-t-md bg-slate-300 transition-all duration-300"
                          style={{
                            height: `${Math.max(
                              bucket.expense > 0 ? 6 : 0,
                              Math.round((bucket.expense / monthlyChart.maxVal) * 100)
                            )}%`,
                          }}
                          title={`Expenses: ${formatGhs(bucket.expense)}`}
                        />
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-semibold text-slate-800">{bucket.label}</p>
                      <p className="font-mono text-[11px] tabular-nums text-emerald-700">
                        {formatGhs(bucket.revenue)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mirror-card rounded-2xl p-5 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Recent Payments
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  Tap to open receipt
                </span>
              </div>
              {payments.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/70">
                  {[...payments]
                    .sort((a, b) => b.paidDate.localeCompare(a.paidDate))
                    .slice(0, 5)
                    .map((pay) => {
                      const doc = invoices.find((inv) => inv.id === pay.invoiceId);
                      return (
                        <button
                          key={pay.id}
                          type="button"
                          onClick={() => doc && onViewDoc(doc, pay.id)}
                          className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-emerald-50/40 rounded-lg px-1"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {doc?.clientName || 'Client Payment'}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {pay.method} · {formatFullDate(pay.paidDate)}
                              {doc ? ` · ${doc.docNumber}` : ''}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-emerald-700">
                            +{formatGhsExact(pay.amountGhs)}
                          </span>
                        </button>
                      );
                    })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'documents' && (
        <div className="space-y-4">
          <div className="mirror-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search client, company, or INV/QT number..."
                className="w-full rounded-xl border border-slate-200 bg-white/90 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Invoice', 'Quote', 'Overdue', 'Partial', 'Paid'] as DocFilter[]).map(
                (f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDocFilter(f)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      docFilter === f
                        ? f === 'Overdue'
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-600 text-white'
                        : 'bg-white/80 text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="mirror-card rounded-2xl p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No quotes or invoices match this filter.
              </p>
              <button
                type="button"
                onClick={() => onCreateDoc('Invoice')}
                className="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Create Invoice
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="mirror-card hidden overflow-x-auto rounded-2xl md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-5 py-3.5 font-semibold">Document</th>
                      <th className="px-4 py-3.5 font-semibold">Client</th>
                      <th className="px-4 py-3.5 font-semibold">Due / Valid</th>
                      <th className="px-4 py-3.5 font-semibold">Status</th>
                      <th className="px-4 py-3.5 text-right font-semibold">Total</th>
                      <th className="px-4 py-3.5 text-right font-semibold">Balance</th>
                      <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60">
                    {filteredDocs.map(({ doc, totals }) => {
                      const label = totals.isOverdue ? 'Overdue' : totals.derivedStatus;
                      const labelClass =
                        label === 'Paid'
                          ? 'text-emerald-700'
                          : label === 'Overdue'
                            ? 'text-red-600'
                            : label === 'Partial'
                              ? 'text-amber-700'
                              : 'text-slate-600';

                      return (
                        <tr key={doc.id} className="hover:bg-emerald-50/30">
                          <td className="px-5 py-3.5">
                            <button
                              type="button"
                              onClick={() => onViewDoc(doc)}
                              className="text-left"
                            >
                              <p className="font-mono text-sm font-bold text-slate-900 hover:text-emerald-700">
                                {doc.docNumber}
                              </p>
                              <p className="text-xs text-slate-500">{doc.docType}</p>
                            </button>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-slate-900">{doc.clientName}</p>
                            <p className="text-xs text-slate-500">{doc.clientCompany}</p>
                          </td>
                          <td
                            className={`px-4 py-3.5 text-xs ${
                              totals.isOverdue ? 'font-semibold text-red-600' : 'text-slate-600'
                            }`}
                          >
                            {formatFullDate(doc.dueDate)}
                          </td>
                          <td className={`px-4 py-3.5 text-xs font-bold uppercase ${labelClass}`}>
                            {label}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900">
                            {formatGhsExact(totals.total)}
                          </td>
                          <td
                            className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                              totals.isOverdue
                                ? 'text-red-600'
                                : totals.balance > 0
                                  ? 'text-slate-900'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {doc.docType === 'Quote' ? '—' : formatGhsExact(totals.balance)}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onViewDoc(doc)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                View
                              </button>
                              {doc.docType === 'Quote' ? (
                                <button
                                  type="button"
                                  onClick={() => onConvertQuote(doc.id)}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                                  title="Convert Quote to Invoice"
                                >
                                  <ArrowRightCircle className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                totals.balance > 0.01 && (
                                  <button
                                    type="button"
                                    onClick={() => onRecordPayment(doc)}
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                                    title="Record Payment"
                                  >
                                    <Banknote className="h-3.5 w-3.5" />
                                  </button>
                                )
                              )}
                              {confirmDeleteId === doc.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteDoc(doc.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-lg bg-red-600 px-2 py-1.5 text-xs font-semibold text-white"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(doc.id)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  aria-label={`Delete ${doc.docNumber}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Mirror Cards */}
              <div className="space-y-3 md:hidden">
                {filteredDocs.map(({ doc, totals }) => {
                  const label = totals.isOverdue ? 'Overdue' : totals.derivedStatus;
                  return (
                    <div
                      key={doc.id}
                      className={`mirror-card rounded-2xl p-4 space-y-3 ${
                        totals.isOverdue ? 'mirror-card-overdue' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-bold text-slate-900">
                            {doc.docNumber} · {doc.docType}
                          </p>
                          <p className="text-sm font-semibold text-slate-800">
                            {doc.clientName}
                          </p>
                          <p className="text-xs text-slate-500">{doc.clientCompany}</p>
                        </div>
                        <span
                          className={`text-xs font-bold uppercase ${
                            label === 'Paid'
                              ? 'text-emerald-700'
                              : label === 'Overdue'
                                ? 'text-red-600'
                                : label === 'Partial'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                          }`}
                        >
                          {label}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>Due {formatFullDate(doc.dueDate)}</span>
                        <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                          {formatGhsExact(totals.total)}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onViewDoc(doc)}
                          className="flex-1 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700"
                        >
                          Open PDF
                        </button>
                        {doc.docType === 'Quote' ? (
                          <button
                            type="button"
                            onClick={() => onConvertQuote(doc.id)}
                            className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white"
                          >
                            To Invoice
                          </button>
                        ) : (
                          totals.balance > 0.01 && (
                            <button
                              type="button"
                              onClick={() => onRecordPayment(doc)}
                              className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white"
                            >
                              Record Pay
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'expenses' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Log Expense Form + Breakdown */}
          <div className="space-y-5 lg:col-span-5">
            <form
              onSubmit={handleExpenseSubmit}
              className="mirror-card rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-slate-500" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Log Business Expense
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="exp-cat"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Category
                  </label>
                  <select
                    id="exp-cat"
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="exp-date"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Date
                  </label>
                  <input
                    id="exp-date"
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="exp-desc"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Description *
                </label>
                <input
                  id="exp-desc"
                  type="text"
                  required
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="e.g. Meta Ads spend, freelancer edit..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="exp-amount"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Amount (GHS) *
                </label>
                <input
                  id="exp-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="500"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Add Expense
              </button>
            </form>

            <section className="mirror-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Spending by Category
              </h3>
              {expenseByCategory.length === 0 ? (
                <p className="text-xs text-slate-500">No expenses logged yet.</p>
              ) : (
                expenseByCategory.map(([cat, total]) => {
                  const pct =
                    summary.totalExpenses > 0
                      ? Math.round((total / summary.totalExpenses) * 100)
                      : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-700">{cat}</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {formatGhs(total)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </div>

          {/* Expense Ledger */}
          <section className="mirror-card rounded-2xl p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Expense Ledger
              </h2>
              <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
                {formatGhsExact(summary.totalExpenses)}
              </p>
            </div>
            {expenses.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                Log your first business expense to calculate Net Profit automatically.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70">
                {[...expenses]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((exp) => (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {exp.description}
                        </p>
                        <p className="text-xs text-slate-500">
                          {exp.category} · {formatFullDate(exp.date)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                          {formatGhsExact(exp.amountGhs)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(exp.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${exp.description}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
