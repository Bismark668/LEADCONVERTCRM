import { jsPDF } from 'jspdf';
import type { InvoiceDoc, InvoicePayment, UserProfile } from '../types/crm';
import { computeInvoiceTotals, formatFullDate, formatGhsExact } from './format';

const EMERALD: [number, number, number] = [22, 163, 74];
const EMERALD_DARK: [number, number, number] = [21, 128, 61];
const EMERALD_LIGHT: [number, number, number] = [240, 253, 244];
const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_700: [number, number, number] = [51, 65, 85];
const SLATE_500: [number, number, number] = [100, 116, 139];
const SLATE_200: [number, number, number] = [226, 232, 240];
const SLATE_50: [number, number, number] = [248, 250, 252];
const RED_600: [number, number, number] = [220, 38, 38];
const AMBER_700: [number, number, number] = [180, 83, 9];

function setTextColor(doc: jsPDF, rgb: [number, number, number]) {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

function setDrawColor(doc: jsPDF, rgb: [number, number, number]) {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}

function setFillColor(doc: jsPDF, rgb: [number, number, number]) {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'document';
}

function ensurePageSpace(doc: jsPDF, currentY: number, needed: number, margin: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + needed > pageHeight - 20) {
    doc.addPage();
    return margin;
  }
  return currentY;
}

export function downloadInvoiceOrQuotePdf(
  invoice: InvoiceDoc,
  payments: InvoicePayment[],
  profile: UserProfile
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  const totals = computeInvoiceTotals(invoice, payments);
  const docPayments = payments
    .filter((p) => p.invoiceId === invoice.id)
    .sort((a, b) => b.paidDate.localeCompare(a.paidDate));

  const statusText =
    invoice.docType === 'Quote'
      ? totals.derivedStatus.toUpperCase()
      : totals.isOverdue
        ? 'OVERDUE'
        : totals.derivedStatus.toUpperCase();

  // Top emerald accent bar
  setFillColor(doc, EMERALD);
  doc.rect(0, 0, pageWidth, 5, 'F');

  let y = 18;

  // Header left: Agency branding
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  setTextColor(doc, EMERALD_DARK);
  doc.text(
    invoice.docType === 'Quote' ? 'QUOTATION / ESTIMATE' : 'TAX INVOICE',
    margin,
    y
  );

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  setTextColor(doc, SLATE_900);
  doc.text(profile.businessName || 'LeadConvert Digital Agency', margin, y);

  let leftY = y + 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  setTextColor(doc, SLATE_700);
  if (profile.location) {
    doc.text(profile.location, margin, leftY);
    leftY += 4.8;
  }
  const contactLine = [profile.phone, profile.email].filter(Boolean).join('  |  ');
  if (contactLine) {
    doc.text(contactLine, margin, leftY);
    leftY += 4.8;
  }
  if (profile.tinNumber) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    setTextColor(doc, SLATE_500);
    doc.text(`TIN: ${profile.tinNumber}`, margin, leftY);
    leftY += 4.8;
  }

  // Header right: Document number, status, dates
  const rightX = pageWidth - margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  setTextColor(doc, SLATE_900);
  doc.text(invoice.docNumber, rightX, 24, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  setTextColor(
    doc,
    statusText === 'PAID'
      ? EMERALD_DARK
      : statusText === 'OVERDUE'
        ? RED_600
        : statusText === 'PARTIAL'
          ? AMBER_700
          : SLATE_500
  );
  doc.text(statusText, rightX, 30.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  setTextColor(doc, SLATE_700);
  doc.text(`Issued: ${formatFullDate(invoice.issueDate)}`, rightX, 37, { align: 'right' });
  doc.text(
    `${invoice.docType === 'Quote' ? 'Valid Until' : 'Due Date'}: ${formatFullDate(invoice.dueDate)}`,
    rightX,
    42,
    { align: 'right' }
  );

  y = Math.max(leftY, 47) + 4;
  setDrawColor(doc, SLATE_200);
  doc.setLineWidth(0.4);
  doc.line(margin, y, rightX, y);
  y += 9;

  // Bill To block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  setTextColor(doc, SLATE_500);
  doc.text('BILL TO', margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  setTextColor(doc, SLATE_900);
  doc.text(invoice.clientName, margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  setTextColor(doc, SLATE_700);
  if (invoice.clientCompany) {
    doc.text(invoice.clientCompany, margin, y);
    y += 4.8;
  }
  const clientContact = [invoice.clientPhone, invoice.clientEmail].filter(Boolean).join('  |  ');
  if (clientContact) {
    setTextColor(doc, SLATE_500);
    doc.setFontSize(9);
    doc.text(clientContact, margin, y);
    y += 4.8;
  }

  y += 7;

  // Table header
  const colDescX = margin + 3;
  const colQtyX = pageWidth - margin - 68;
  const colUnitX = pageWidth - margin - 34;
  const colAmtX = rightX - 3;

  setFillColor(doc, SLATE_900);
  doc.rect(margin, y, contentWidth, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  setTextColor(doc, [255, 255, 255]);
  doc.text('DESCRIPTION', colDescX, y + 6);
  doc.text('QTY', colQtyX, y + 6, { align: 'right' });
  doc.text('UNIT PRICE', colUnitX, y + 6, { align: 'right' });
  doc.text('AMOUNT', colAmtX, y + 6, { align: 'right' });

  y += 9;

  // Line items rows
  doc.setFontSize(9.5);
  invoice.lineItems.forEach((item, idx) => {
    const descLines = doc.splitTextToSize(item.description || 'Service Item', 98);
    const rowHeight = Math.max(9.5, descLines.length * 4.8 + 4.5);
    y = ensurePageSpace(doc, y, rowHeight + 10, margin);

    if (idx % 2 === 1) {
      setFillColor(doc, SLATE_50);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }

    doc.setFont('helvetica', 'normal');
    setTextColor(doc, SLATE_900);
    doc.text(descLines, colDescX, y + 6);

    setTextColor(doc, SLATE_700);
    doc.text(String(item.quantity), colQtyX, y + 6, { align: 'right' });
    doc.text(formatGhsExact(item.unitPriceGhs), colUnitX, y + 6, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    setTextColor(doc, SLATE_900);
    doc.text(formatGhsExact(item.quantity * item.unitPriceGhs), colAmtX, y + 6, {
      align: 'right',
    });

    y += rowHeight;
    setDrawColor(doc, SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(margin, y, rightX, y);
  });

  // Totals block
  y = ensurePageSpace(doc, y + 8, 48, margin);
  const totalsLabelX = pageWidth - margin - 72;
  const totalsValX = rightX - 2;

  const drawTotalRow = (
    label: string,
    value: string,
    color: [number, number, number] = SLATE_700,
    bold = false,
    size = 9.5
  ) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    setTextColor(doc, color);
    doc.text(label, totalsLabelX, y);
    doc.text(value, totalsValX, y, { align: 'right' });
    y += bold ? 6.5 : 5.5;
  };

  drawTotalRow('Subtotal', formatGhsExact(totals.subtotal));
  if (totals.discount > 0) {
    drawTotalRow('Discount', `-${formatGhsExact(totals.discount)}`, RED_600);
  }
  if (invoice.vatRate > 0) {
    drawTotalRow(`VAT (${invoice.vatRate}%)`, formatGhsExact(totals.vatAmount));
  }

  setDrawColor(doc, SLATE_900);
  doc.setLineWidth(0.5);
  doc.line(totalsLabelX, y - 2, rightX, y - 2);
  y += 3;

  drawTotalRow('Total', formatGhsExact(totals.total), SLATE_900, true, 11.5);

  if (invoice.docType === 'Invoice') {
    drawTotalRow('Amount Paid', formatGhsExact(totals.paid), EMERALD_DARK, true, 9.5);
    setFillColor(doc, totals.isOverdue ? [254, 242, 242] : EMERALD_LIGHT);
    doc.roundedRect(totalsLabelX - 3, y - 3.8, 77, 9.5, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    setTextColor(
      doc,
      totals.isOverdue ? RED_600 : totals.balance > 0 ? SLATE_900 : EMERALD_DARK
    );
    doc.text('Balance Due', totalsLabelX, y + 2.4);
    doc.text(formatGhsExact(totals.balance), totalsValX, y + 2.4, { align: 'right' });
    y += 12;
  }

  // Recorded Payments section
  if (invoice.docType === 'Invoice' && docPayments.length > 0) {
    y = ensurePageSpace(doc, y + 4, 24 + docPayments.length * 7, margin);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    setTextColor(doc, SLATE_500);
    doc.text('PAYMENTS RECORDED', margin, y);
    y += 4;

    setFillColor(doc, SLATE_50);
    setDrawColor(doc, SLATE_200);
    const boxHeight = docPayments.length * 7.5 + 3;
    doc.roundedRect(margin, y, contentWidth, boxHeight, 2, 2, 'FD');
    y += 6.2;

    docPayments.forEach((pay) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      setTextColor(doc, SLATE_900);
      const refText = pay.reference ? `  (${pay.reference})` : '';
      doc.text(`${pay.method}  -  ${formatFullDate(pay.paidDate)}${refText}`, margin + 4, y);
      setTextColor(doc, EMERALD_DARK);
      doc.text(formatGhsExact(pay.amountGhs), rightX - 4, y, { align: 'right' });
      y += 7.2;
    });
    y += 6;
  }

  // Payment details & Notes
  if (profile.paymentInstructions || invoice.notes) {
    y = ensurePageSpace(doc, y + 4, 34, margin);
    setDrawColor(doc, SLATE_200);
    doc.setLineWidth(0.3);
    doc.line(margin, y, rightX, y);
    y += 7;

    const colWidth = contentWidth / 2 - 4;
    let maxColEnd = y;

    if (profile.paymentInstructions) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      setTextColor(doc, SLATE_500);
      doc.text('PAYMENT DETAILS', margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      setTextColor(doc, SLATE_700);
      const lines = doc.splitTextToSize(profile.paymentInstructions, colWidth);
      doc.text(lines, margin, y + 5.2);
      maxColEnd = Math.max(maxColEnd, y + 5.2 + lines.length * 4.4);
    }

    if (invoice.notes) {
      const notesX = profile.paymentInstructions ? margin + colWidth + 8 : margin;
      const notesWidth = profile.paymentInstructions ? colWidth : contentWidth;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      setTextColor(doc, SLATE_500);
      doc.text('NOTES & TERMS', notesX, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      setTextColor(doc, SLATE_700);
      const lines = doc.splitTextToSize(invoice.notes, notesWidth);
      doc.text(lines, notesX, y + 5.2);
      maxColEnd = Math.max(maxColEnd, y + 5.2 + lines.length * 4.4);
    }

    y = maxColEnd + 6;
  }

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTextColor(doc, SLATE_500);
  const footerLine = `Thank you for your business with ${profile.businessName}.${profile.phone ? `  |  Call / WhatsApp: ${profile.phone}` : ''}`;
  doc.text(footerLine, pageWidth / 2, pageHeight - 10, { align: 'center' });

  const filename = `${sanitizeFilename(invoice.docNumber)}.pdf`;
  doc.save(filename);
  return filename;
}

export function downloadReceiptPdf(
  invoice: InvoiceDoc,
  receipt: InvoicePayment,
  payments: InvoicePayment[],
  profile: UserProfile
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const rightX = pageWidth - margin;

  const totals = computeInvoiceTotals(invoice, payments);

  setFillColor(doc, EMERALD);
  doc.rect(0, 0, pageWidth, 5, 'F');

  let y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  setTextColor(doc, EMERALD_DARK);
  doc.text('OFFICIAL PAYMENT RECEIPT', margin, y);

  y += 8;
  doc.setFontSize(19);
  setTextColor(doc, SLATE_900);
  doc.text(profile.businessName || 'LeadConvert Digital Agency', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  setTextColor(doc, SLATE_700);
  doc.text(
    [profile.location, profile.phone].filter(Boolean).join('  |  '),
    margin,
    y + 6
  );
  if (profile.tinNumber) {
    doc.setFontSize(8.5);
    setTextColor(doc, SLATE_500);
    doc.text(`TIN: ${profile.tinNumber}`, margin, y + 11);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  setTextColor(doc, EMERALD_DARK);
  doc.text('PAYMENT RECEIVED', rightX, 24, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  setTextColor(doc, SLATE_900);
  doc.text(`Ref: ${receipt.reference || receipt.id.toUpperCase()}`, rightX, 30.5, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  setTextColor(doc, SLATE_500);
  doc.text(`Paid ${formatFullDate(receipt.paidDate)}`, rightX, 36.5, { align: 'right' });

  y = 48;
  setDrawColor(doc, SLATE_200);
  doc.line(margin, y, rightX, y);
  y += 9;

  // Highlight Box
  setFillColor(doc, EMERALD_LIGHT);
  setDrawColor(doc, [187, 247, 208]);
  doc.roundedRect(margin, y, contentWidth, 34, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  setTextColor(doc, SLATE_500);
  doc.text('RECEIVED FROM', margin + 6, y + 8);
  doc.text('AMOUNT RECEIVED', rightX - 6, y + 8, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  setTextColor(doc, SLATE_900);
  doc.text(invoice.clientName, margin + 6, y + 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  setTextColor(doc, SLATE_700);
  if (invoice.clientCompany) {
    doc.text(invoice.clientCompany, margin + 6, y + 21.5);
  }
  if (invoice.clientPhone) {
    doc.setFontSize(8.5);
    setTextColor(doc, SLATE_500);
    doc.text(invoice.clientPhone, margin + 6, y + 27);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  setTextColor(doc, EMERALD_DARK);
  doc.text(formatGhsExact(receipt.amountGhs), rightX - 6, y + 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  setTextColor(doc, SLATE_700);
  doc.text(`via ${receipt.method}`, rightX - 6, y + 25.5, { align: 'right' });

  y += 44;

  // Summary box
  setDrawColor(doc, SLATE_200);
  doc.roundedRect(margin, y, contentWidth, 36, 2.5, 2.5, 'D');

  const rows: Array<[string, string, [number, number, number], boolean]> = [
    ['Applied to Invoice', invoice.docNumber, SLATE_900, true],
    ['Invoice Total', formatGhsExact(totals.total), SLATE_900, false],
    ['Total Paid to Date', formatGhsExact(totals.paid), EMERALD_DARK, true],
    ['Remaining Balance', formatGhsExact(totals.balance), SLATE_900, true],
  ];

  rows.forEach(([label, value, color, bold], idx) => {
    const ry = y + 8 + idx * 8;
    if (idx === 3) {
      setDrawColor(doc, SLATE_200);
      doc.line(margin + 5, ry - 4.5, rightX - 5, ry - 4.5);
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    setTextColor(doc, idx === 3 ? SLATE_900 : SLATE_700);
    doc.text(label, margin + 6, ry);
    setTextColor(doc, color);
    doc.text(value, rightX - 6, ry, { align: 'right' });
  });

  y += 50;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  setTextColor(doc, SLATE_500);
  doc.text(
    `Thank you for doing business with ${profile.businessName}. This receipt confirms your payment as of ${formatFullDate(receipt.paidDate)}.`,
    pageWidth / 2,
    y,
    { align: 'center', maxWidth: contentWidth }
  );

  if (profile.phone) {
    doc.text(
      `Questions? Call or WhatsApp us on ${profile.phone}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
  }

  const filename = `RCPT-${sanitizeFilename(invoice.docNumber)}.pdf`;
  doc.save(filename);
  return filename;
}
