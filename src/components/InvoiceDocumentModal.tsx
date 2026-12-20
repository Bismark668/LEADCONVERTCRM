import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRightCircle,
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Printer,
  Receipt,
  Send,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import type { InvoiceDoc, InvoicePayment, UserProfile } from '../types/crm';
import {
  computeInvoiceTotals,
  formatFullDate,
  formatGhsExact,
  toWhatsAppCustomUrl,
} from '../utils/format';
import { downloadInvoiceOrQuotePdf, downloadReceiptPdf } from '../utils/pdf';

interface InvoiceDocumentModalProps {
  invoice: InvoiceDoc | null;
  payments: InvoicePayment[];
  profile: UserProfile;
  initialReceiptPaymentId?: string | null;
  onClose: () => void;
  onEdit: (invoice: InvoiceDoc) => void;
  onMarkSent: (invoiceId: string) => void;
  onConvertToInvoice: (quoteId: string) => void;
  onRecordPayment: (invoice: InvoiceDoc) => void;
  onDeletePayment: (paymentId: string) => void;
  onPdfDownloaded?: (filename: string) => void;
}

export function InvoiceDocumentModal({
  invoice,
  payments,
  profile,
  initialReceiptPaymentId,
  onClose,
  onEdit,
  onMarkSent,
  onConvertToInvoice,
  onRecordPayment,
  onDeletePayment,
  onPdfDownloaded,
}: InvoiceDocumentModalProps) {
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(
    initialReceiptPaymentId ?? null
  );

  useEffect(() => {
    setSelectedReceiptId(initialReceiptPaymentId ?? null);
  }, [initialReceiptPaymentId, invoice?.id]);

  useEffect(() => {
    if (!invoice) return;
    document.body.classList.add('printing-document');
    return () => {
      document.body.classList.remove('printing-document');
    };
  }, [invoice]);

  if (!invoice) return null;

  const docPayments = payments
    .filter((p) => p.invoiceId === invoice.id)
    .sort((a, b) => b.paidDate.localeCompare(a.paidDate));
  const totals = computeInvoiceTotals(invoice, payments);
  const activeReceipt = selectedReceiptId
    ? docPayments.find((p) => p.id === selectedReceiptId) ?? null
    : null;

  const adminReplyLine = profile.phone
    ? `\n\nCall or WhatsApp: ${profile.phone}`
    : '';

  const shareText = activeReceipt
    ? `Hello ${invoice.clientName.split(' ')[0]},\n\nThank you! Here is your payment receipt from ${profile.businessName}:\n• Invoice: ${invoice.docNumber}\n• Amount Paid: ${formatGhsExact(activeReceipt.amountGhs)}\n• Method: ${activeReceipt.method}${activeReceipt.reference ? `\n• Ref: ${activeReceipt.reference}` : ''}\n• Date: ${formatFullDate(activeReceipt.paidDate)}\n• Remaining Balance: ${formatGhsExact(totals.balance)}\n\nWe appreciate your business!${adminReplyLine}`
    : `Hello ${invoice.clientName.split(' ')[0]},\n\nPlease find your ${invoice.docType.toLowerCase()} from ${profile.businessName}:\n• ${invoice.docType} #: ${invoice.docNumber}\n• Total: ${formatGhsExact(totals.total)}${totals.paid > 0 ? `\n• Paid: ${formatGhsExact(totals.paid)}\n• Balance Due: ${formatGhsExact(totals.balance)}` : ''}\n• ${invoice.docType === 'Quote' ? 'Valid Until' : 'Due Date'}: ${formatFullDate(invoice.dueDate)}\n\nItems:\n${invoice.lineItems.map((li) => `- ${li.description} (${li.quantity} × ${formatGhsExact(li.unitPriceGhs)})`).join('\n')}${invoice.docType === 'Invoice' && profile.paymentInstructions ? `\n\nPayment Details:\n${profile.paymentInstructions}` : ''}\n\nLet me know if you have any questions!${adminReplyLine}`;

  const handleDownloadPdf = () => {
    const filename = activeReceipt
      ? downloadReceiptPdf(invoice, activeReceipt, payments, profile)
      : downloadInvoiceOrQuotePdf(invoice, payments, profile);
    onPdfDownloaded?.(filename);
  };

  const statusText =
    invoice.docType === 'Quote'
      ? totals.derivedStatus
      : totals.isOverdue
        ? 'Overdue'
        : totals.derivedStatus;

  const statusColor =
    statusText === 'Paid'
      ? 'text-emerald-700'
      : statusText === 'Overdue'
        ? 'text-red-600'
        : statusText === 'Partial'
          ? 'text-amber-700'
          : 'text-slate-600';

  return createPortal(
    <div
      className="printable-doc-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="printable-doc-sheet mirror-modal modal-sheet flex max-h-[95dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
        {/* Toolbar (hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 bg-white/80 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedReceiptId(null)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                !activeReceipt
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{invoice.docType}</span>
            </button>
            {docPayments.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedReceiptId(docPayments[0].id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeReceipt
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Receipt ({docPayments.length})</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {(invoice.clientPhone || profile.phone) && (
              <a
                href={toWhatsAppCustomUrl(invoice.clientPhone, shareText, profile.phone)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              aria-label="Close document"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="printable-doc-body flex-1 overflow-y-auto bg-white p-6 sm:p-10">
          {/* Top Emerald Bar */}
          <div className="mb-6 h-1.5 w-full rounded-full bg-emerald-600 print:rounded-none" />
          {activeReceipt ? (
            /* PAYMENT RECEIPT VIEW */
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                    Official Payment Receipt
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
                    {profile.businessName}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {profile.location} · {profile.phone}
                  </p>
                  {profile.tinNumber && (
                    <p className="text-xs font-mono text-slate-500">
                      TIN: {profile.tinNumber}
                    </p>
                  )}
                </div>
                <div className="text-left sm:text-right">
                  <div className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    PAYMENT RECEIVED
                  </div>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                    Ref: {activeReceipt.reference || activeReceipt.id.toUpperCase()}
                  </p>
                  <p className="text-xs text-slate-500">
                    Paid {formatFullDate(activeReceipt.paidDate)}
                  </p>
                </div>
              </div>

              {docPayments.length > 1 && (
                <div className="no-print flex flex-wrap gap-2">
                  {docPayments.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedReceiptId(p.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        p.id === activeReceipt.id
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Payment #{docPayments.length - idx} · {formatGhsExact(p.amountGhs)}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Received From
                  </p>
                  <p className="mt-1 font-display text-lg font-bold text-slate-900">
                    {invoice.clientName}
                  </p>
                  <p className="text-sm text-slate-600">{invoice.clientCompany}</p>
                  <p className="font-mono text-xs text-slate-500">{invoice.clientPhone}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Amount Received
                  </p>
                  <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-emerald-700">
                    {formatGhsExact(activeReceipt.amountGhs)}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    via {activeReceipt.method}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600">Applied to Invoice</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {invoice.docNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Invoice Total</span>
                  <span className="tabular-nums font-medium text-slate-900">
                    {formatGhsExact(totals.total)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Total Paid to Date</span>
                  <span className="tabular-nums font-medium text-emerald-700">
                    {formatGhsExact(totals.paid)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
                  <span className="text-slate-900">Remaining Balance</span>
                  <span className="tabular-nums text-slate-900">
                    {formatGhsExact(totals.balance)}
                  </span>
                </div>
              </div>

              <p className="pt-4 text-center text-xs text-slate-500">
                Thank you for doing business with {profile.businessName}. This receipt confirms
                your payment as of {formatFullDate(activeReceipt.paidDate)}.
              </p>
            </div>
          ) : (
            /* INVOICE / QUOTE VIEW */
            <div className="space-y-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-700">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{invoice.docType === 'Quote' ? 'Quotation / Estimate' : 'Tax Invoice'}</span>
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
                    {profile.businessName}
                  </h1>
                  <div className="mt-1.5 space-y-0.5 text-sm text-slate-600">
                    {profile.location && (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>{profile.location}</span>
                      </p>
                    )}
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      {profile.phone && (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          {profile.phone}
                        </span>
                      )}
                      {profile.email && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          {profile.email}
                        </span>
                      )}
                    </p>
                  </div>
                  {profile.tinNumber && (
                    <p className="mt-1 font-mono text-xs text-slate-500">
                      TIN: {profile.tinNumber}
                    </p>
                  )}
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-xl font-bold text-slate-900">
                    {invoice.docNumber}
                  </p>
                  <p className={`mt-1 text-xs font-bold uppercase tracking-wider ${statusColor}`}>
                    {statusText}
                  </p>
                  <div className="mt-3 space-y-1 text-xs text-slate-600">
                    <p className="inline-flex items-center gap-1.5 sm:justify-end">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>
                        Issued: <span className="font-medium text-slate-900">{formatFullDate(invoice.issueDate)}</span>
                      </span>
                    </p>
                    <p>
                      {invoice.docType === 'Quote' ? 'Valid Until' : 'Due'}:{' '}
                      <span
                        className={`font-semibold ${
                          totals.isOverdue ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {formatFullDate(invoice.dueDate)}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bill To</span>
                </p>
                <p className="mt-1 font-display text-base font-bold text-slate-900">
                  {invoice.clientName}
                </p>
                {invoice.clientCompany && (
                  <p className="flex items-center gap-1.5 text-sm text-slate-700">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>{invoice.clientCompany}</span>
                  </p>
                )}
                <p className="mt-0.5 text-xs text-slate-500">
                  {[invoice.clientPhone, invoice.clientEmail].filter(Boolean).join(' · ')}
                </p>
              </div>

              {/* Line Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-slate-900 text-xs uppercase tracking-wide text-slate-600">
                      <th className="py-2.5 pr-4 font-semibold">Description</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Qty</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Unit Price</th>
                      <th className="py-2.5 pl-3 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invoice.lineItems.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {item.description}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                          {item.quantity}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                          {formatGhsExact(item.unitPriceGhs)}
                        </td>
                        <td className="py-3 pl-3 text-right tabular-nums font-semibold text-slate-900">
                          {formatGhsExact(item.quantity * item.unitPriceGhs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="flex justify-end">
                <div className="w-full max-w-xs space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-medium">
                      {formatGhsExact(totals.subtotal)}
                    </span>
                  </div>
                  {totals.discount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Discount</span>
                      <span className="tabular-nums text-red-600">
                        -{formatGhsExact(totals.discount)}
                      </span>
                    </div>
                  )}
                  {invoice.vatRate > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>VAT ({invoice.vatRate}%)</span>
                      <span className="tabular-nums">
                        {formatGhsExact(totals.vatAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-base font-bold text-slate-900">
                    <span>Total</span>
                    <span className="tabular-nums">{formatGhsExact(totals.total)}</span>
                  </div>
                  {invoice.docType === 'Invoice' && (
                    <>
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>Amount Paid</span>
                        <span className="tabular-nums">{formatGhsExact(totals.paid)}</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold">
                        <span className={totals.isOverdue ? 'text-red-600' : 'text-slate-900'}>
                          Balance Due
                        </span>
                        <span
                          className={`tabular-nums ${
                            totals.isOverdue
                              ? 'text-red-600'
                              : totals.balance > 0
                                ? 'text-slate-900'
                                : 'text-emerald-700'
                          }`}
                        >
                          {formatGhsExact(totals.balance)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Payment History Log */}
              {invoice.docType === 'Invoice' && docPayments.length > 0 && (
                <div className="border-t border-slate-200 pt-5">
                  <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Payments Recorded
                  </p>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50">
                    {docPayments.map((pay) => (
                      <div
                        key={pay.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {pay.method}
                          </span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-slate-600">
                            {formatFullDate(pay.paidDate)}
                          </span>
                          {pay.reference && (
                            <span className="ml-2 font-mono text-xs text-slate-500">
                              {pay.reference}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="tabular-nums font-bold text-emerald-700">
                            {formatGhsExact(pay.amountGhs)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedReceiptId(pay.id)}
                            className="no-print text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePayment(pay.id)}
                            className="no-print text-slate-400 hover:text-red-600"
                            aria-label="Remove payment entry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Payment Instructions & Notes */}
              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
                {profile.paymentInstructions && (
                  <div>
                    <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                      <CreditCard className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Payment Details</span>
                    </p>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
                      {profile.paymentInstructions}
                    </p>
                  </div>
                )}
                {invoice.notes && (
                  <div>
                    <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                      Notes &amp; Terms
                    </p>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">
                      {invoice.notes}
                    </p>
                  </div>
                )}
              </div>

              <p className="border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
                Thank you for doing business with {profile.businessName}.
                {profile.phone ? ` Call or WhatsApp: ${profile.phone}` : ''}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Action Bar (hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 bg-slate-50/90 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(invoice)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            {invoice.status === 'Draft' && (
              <button
                type="button"
                onClick={() => onMarkSent(invoice.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <Send className="h-3.5 w-3.5" />
                Mark Sent
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {invoice.docType === 'Quote' && (
              <button
                type="button"
                onClick={() => onConvertToInvoice(invoice.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <ArrowRightCircle className="h-4 w-4" />
                Convert to Invoice
              </button>
            )}
            {invoice.docType === 'Invoice' && totals.balance > 0.01 && (
              <button
                type="button"
                onClick={() => onRecordPayment(invoice)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Banknote className="h-4 w-4" />
                Record Payment
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
