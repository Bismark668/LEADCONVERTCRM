import type {
  InvoiceDoc,
  InvoiceDocType,
  InvoicePayment,
  InvoiceStatus,
} from '../types/crm';

export function formatGhs(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `GHS ${new Intl.NumberFormat('en-GH', {
    maximumFractionDigits: 0,
  }).format(safeAmount)}`;
}

export function formatGhsExact(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safeAmount % 1) > 0.004;
  return `GHS ${new Intl.NumberFormat('en-GH', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(safeAmount)}`;
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('233') && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

function toInternationalGhanaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 10) {
    return `233${digits.slice(1)}`;
  }
  if (digits.length === 9) {
    return `233${digits}`;
  }
  return digits;
}

export function toWhatsAppCustomUrl(
  phone: string,
  text: string,
  fallbackPhone?: string
): string {
  const chosen = phone?.trim() || fallbackPhone?.trim() || '';
  const intl = toInternationalGhanaPhone(chosen);
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function toWhatsAppUrl(
  phone: string,
  leadName: string,
  businessName?: string,
  fallbackPhone?: string
): string {
  const firstName = leadName.split(' ')[0] || 'there';
  const sender = businessName?.trim() || 'our agency';
  const replyLine = fallbackPhone?.trim()
    ? ` You can also call or WhatsApp me directly on ${fallbackPhone.trim()}.`
    : '';
  return toWhatsAppCustomUrl(
    phone,
    `Hello ${firstName}, following up from ${sender} regarding your inquiry.${replyLine}`,
    fallbackPhone
  );
}

export function fillWhatsAppTemplate(
  body: string,
  vars: {
    firstName: string;
    fullName?: string;
    company?: string;
    service?: string;
    amount?: string;
    businessName?: string;
    adminPhone?: string;
    docNumber?: string;
  }
): string {
  return body
    .replace(/\{firstName\}/gi, vars.firstName || 'there')
    .replace(/\{fullName\}/gi, vars.fullName || vars.firstName || 'there')
    .replace(/\{company\}/gi, vars.company || 'your business')
    .replace(/\{service\}/gi, vars.service || 'your project')
    .replace(/\{amount\}/gi, vars.amount || 'GHS 0')
    .replace(/\{businessName\}/gi, vars.businessName || 'our team')
    .replace(/\{adminPhone\}/gi, vars.adminPhone || '')
    .replace(/\{docNumber\}/gi, vars.docNumber || '');
}

export function toTelUrl(phone: string, fallbackPhone?: string): string {
  const chosen = phone?.trim() || fallbackPhone?.trim() || '';
  return `tel:${chosen.replace(/[^\d+]/g, '')}`;
}

export function toMailtoUrl(email: string, leadName: string): string {
  const subject = encodeURIComponent('Following up on your inquiry');
  const body = encodeURIComponent(
    `Hello ${leadName.split(' ')[0]},\n\nFollowing up on your inquiry. Please let me know a convenient time to speak.\n\nBest regards`
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysAgoIsoTimestamp(daysAgo: number, hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export function isOverdueDate(dateIso: string, stage: string): boolean {
  if (!dateIso || stage === 'Won' || stage === 'Lost') return false;
  return dateIso < getLocalTodayIso();
}

export function isDueToday(dateIso: string, stage: string): boolean {
  if (!dateIso || stage === 'Won' || stage === 'Lost') return false;
  return dateIso === getLocalTodayIso();
}

export function formatShortDate(dateIso: string): string {
  if (!dateIso) return 'No date';
  const today = getLocalTodayIso();
  if (dateIso === today) return 'Today';
  if (dateIso === addDaysToIso(today, -1)) return 'Yesterday';
  if (dateIso === addDaysToIso(today, 1)) return 'Tomorrow';
  const [y, m, d] = dateIso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatFullDate(dateIso: string): string {
  if (!dateIso) return 'Not scheduled';
  const [y, m, d] = dateIso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTime(timestampIso: string): string {
  const date = new Date(timestampIso);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function formatTimestamp(timestampIso: string): string {
  const date = new Date(timestampIso);
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isSameDay(timestampIso: string, targetDateIso: string): boolean {
  const d = new Date(timestampIso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` === targetDateIso;
}

export function isWithinLastDays(timestampIso: string, days: number): boolean {
  const date = new Date(timestampIso);
  const diffMs = Date.now() - date.getTime();
  return diffMs >= 0 && diffMs <= days * 24 * 60 * 60 * 1000;
}

export function generateDocNumber(
  docType: InvoiceDocType,
  existingDocs: InvoiceDoc[]
): string {
  const prefix = docType === 'Quote' ? 'QT' : 'INV';
  const year = new Date().getFullYear();
  const sameTypePrefix = `${prefix}-${year}-`;
  let maxNum = 0;
  for (const doc of existingDocs) {
    if (doc.docNumber.startsWith(sameTypePrefix)) {
      const suffix = parseInt(doc.docNumber.slice(sameTypePrefix.length), 10);
      if (Number.isFinite(suffix) && suffix > maxNum) {
        maxNum = suffix;
      }
    }
  }
  return `${sameTypePrefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export interface ComputedInvoiceTotals {
  subtotal: number;
  discount: number;
  taxable: number;
  vatAmount: number;
  total: number;
  paid: number;
  balance: number;
  isOverdue: boolean;
  derivedStatus: InvoiceStatus;
}

export function computeInvoiceTotals(
  invoice: InvoiceDoc,
  payments: InvoicePayment[]
): ComputedInvoiceTotals {
  const subtotal = invoice.lineItems.reduce((sum, item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unitPriceGhs) || 0);
    return sum + qty * price;
  }, 0);
  const discount = Math.min(subtotal, Math.max(0, Number(invoice.discountGhs) || 0));
  const taxable = Math.max(0, subtotal - discount);
  const vatRate = Math.min(50, Math.max(0, Number(invoice.vatRate) || 0));
  const vatAmount = Math.round(taxable * (vatRate / 100) * 100) / 100;
  const total = Math.round((taxable + vatAmount) * 100) / 100;

  const paid =
    Math.round(
      payments
        .filter((p) => p.invoiceId === invoice.id)
        .reduce((sum, p) => sum + Math.max(0, Number(p.amountGhs) || 0), 0) * 100
    ) / 100;

  const balance = Math.max(0, Math.round((total - paid) * 100) / 100);

  let derivedStatus: InvoiceStatus = invoice.status;
  if (invoice.docType === 'Invoice') {
    if (total > 0 && paid >= total - 0.01) {
      derivedStatus = 'Paid';
    } else if (paid > 0) {
      derivedStatus = 'Partial';
    } else if (invoice.status === 'Paid' || invoice.status === 'Partial') {
      derivedStatus = 'Sent';
    }
  }

  const today = getLocalTodayIso();
  const isOverdue =
    invoice.docType === 'Invoice' &&
    balance > 0.01 &&
    Boolean(invoice.dueDate) &&
    invoice.dueDate < today;

  return {
    subtotal,
    discount,
    taxable,
    vatAmount,
    total,
    paid,
    balance,
    isOverdue,
    derivedStatus,
  };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | undefined>>
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
