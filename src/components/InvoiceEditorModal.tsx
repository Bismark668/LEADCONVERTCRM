import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  Customer,
  InvoiceDoc,
  InvoiceDocType,
  InvoiceLineItem,
  Lead,
} from '../types/crm';
import {
  addDaysToIso,
  formatGhsExact,
  generateDocNumber,
  getLocalTodayIso,
} from '../utils/format';
import type { SaveInvoiceInput } from '../hooks/useCrmStore';

interface InvoiceEditorModalProps {
  isOpen: boolean;
  initialDoc?: InvoiceDoc | null;
  defaultType?: InvoiceDocType;
  prefillLead?: Lead | null;
  prefillCustomer?: Customer | null;
  existingDocs: InvoiceDoc[];
  leads: Lead[];
  customers: Customer[];
  services: string[];
  onClose: () => void;
  onSave: (input: SaveInvoiceInput) => void;
}

function makeEmptyLine(description = '', unitPriceGhs = 0): InvoiceLineItem {
  return {
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description,
    quantity: 1,
    unitPriceGhs,
  };
}

export function InvoiceEditorModal({
  isOpen,
  initialDoc,
  defaultType = 'Invoice',
  prefillLead,
  prefillCustomer,
  existingDocs,
  leads,
  customers,
  services,
  onClose,
  onSave,
}: InvoiceEditorModalProps) {
  const [docType, setDocType] = useState<InvoiceDocType>(defaultType);
  const [docNumber, setDocNumber] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [leadId, setLeadId] = useState<string | undefined>();
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [issueDate, setIssueDate] = useState(getLocalTodayIso());
  const [dueDate, setDueDate] = useState(addDaysToIso(getLocalTodayIso(), 14));
  const [discountGhs, setDiscountGhs] = useState('0');
  const [vatRate, setVatRate] = useState('0');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([makeEmptyLine()]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    const today = getLocalTodayIso();

    if (initialDoc) {
      setDocType(initialDoc.docType);
      setDocNumber(initialDoc.docNumber);
      setClientName(initialDoc.clientName);
      setClientCompany(initialDoc.clientCompany);
      setClientPhone(initialDoc.clientPhone);
      setClientEmail(initialDoc.clientEmail);
      setLeadId(initialDoc.leadId);
      setCustomerId(initialDoc.customerId);
      setIssueDate(initialDoc.issueDate);
      setDueDate(initialDoc.dueDate);
      setDiscountGhs(String(initialDoc.discountGhs || 0));
      setVatRate(String(initialDoc.vatRate || 0));
      setNotes(initialDoc.notes);
      setLineItems(
        initialDoc.lineItems.length > 0
          ? initialDoc.lineItems.map((li) => ({ ...li }))
          : [makeEmptyLine()]
      );
      return;
    }

    setDocType(defaultType);
    setDocNumber(generateDocNumber(defaultType, existingDocs));
    setIssueDate(today);
    setDueDate(addDaysToIso(today, 14));
    setDiscountGhs('0');
    setVatRate('0');
    setNotes(
      defaultType === 'Quote'
        ? 'Quote valid for 14 days. 50% deposit confirms project kickoff.'
        : 'Thank you for your business. Please quote the invoice number with payment.'
    );

    if (prefillLead) {
      setClientName(prefillLead.fullName);
      setClientCompany(prefillLead.company);
      setClientPhone(prefillLead.phone);
      setClientEmail(prefillLead.email);
      setLeadId(prefillLead.id);
      const linkedCust = customers.find((c) => c.leadId === prefillLead.id);
      setCustomerId(linkedCust?.id);
      setLineItems([
        makeEmptyLine(
          prefillLead.service || services[0] || 'Digital Marketing Service',
          prefillLead.dealAmountGhs ?? prefillLead.budgetGhs ?? 0
        ),
      ]);
      return;
    }

    if (prefillCustomer) {
      setClientName(prefillCustomer.name);
      setClientCompany(prefillCustomer.company);
      setClientPhone(prefillCustomer.phone);
      setClientEmail('');
      setCustomerId(prefillCustomer.id);
      setLeadId(prefillCustomer.leadId);
      setLineItems([makeEmptyLine(services[0] || 'Agency Retainer', prefillCustomer.totalSpentGhs)]);
      return;
    }

    setClientName('');
    setClientCompany('');
    setClientPhone('');
    setClientEmail('');
    setLeadId(undefined);
    setCustomerId(undefined);
    setLineItems([makeEmptyLine(services[0] || '', 0)]);
  }, [
    customers,
    defaultType,
    existingDocs,
    initialDoc,
    isOpen,
    prefillCustomer,
    prefillLead,
    services,
  ]);

  const totals = useMemo(() => {
    const subtotal = lineItems.reduce(
      (sum, li) => sum + Math.max(0, li.quantity) * Math.max(0, li.unitPriceGhs),
      0
    );
    const discount = Math.min(subtotal, Math.max(0, Number(discountGhs) || 0));
    const taxable = Math.max(0, subtotal - discount);
    const vat = Math.min(50, Math.max(0, Number(vatRate) || 0));
    const vatAmount = Math.round(taxable * (vat / 100) * 100) / 100;
    const total = Math.round((taxable + vatAmount) * 100) / 100;
    return { subtotal, discount, vatAmount, total };
  }, [discountGhs, lineItems, vatRate]);

  if (!isOpen) return null;

  const handleSelectClient = (value: string) => {
    if (!value) {
      setLeadId(undefined);
      setCustomerId(undefined);
      return;
    }
    if (value.startsWith('lead:')) {
      const id = value.slice(5);
      const found = leads.find((l) => l.id === id);
      if (found) {
        setLeadId(found.id);
        setCustomerId(customers.find((c) => c.leadId === found.id)?.id);
        setClientName(found.fullName);
        setClientCompany(found.company);
        setClientPhone(found.phone);
        setClientEmail(found.email);
        if (lineItems.length === 1 && !lineItems[0].unitPriceGhs) {
          setLineItems([
            makeEmptyLine(found.service, found.dealAmountGhs ?? found.budgetGhs),
          ]);
        }
      }
      return;
    }
    if (value.startsWith('cust:')) {
      const id = value.slice(5);
      const found = customers.find((c) => c.id === id);
      if (found) {
        setCustomerId(found.id);
        setLeadId(found.leadId);
        setClientName(found.name);
        setClientCompany(found.company);
        setClientPhone(found.phone);
        setClientEmail('');
      }
    }
  };

  const handleSwitchType = (nextType: InvoiceDocType) => {
    setDocType(nextType);
    if (!initialDoc) {
      setDocNumber(generateDocNumber(nextType, existingDocs));
    }
  };

  const updateLine = (
    id: string,
    patch: Partial<Pick<InvoiceLineItem, 'description' | 'quantity' | 'unitPriceGhs'>>
  ) => {
    setLineItems((prev) =>
      prev.map((li) => (li.id === id ? { ...li, ...patch } : li))
    );
  };

  const addLine = () => {
    if (lineItems.length >= 25) return;
    setLineItems((prev) => [...prev, makeEmptyLine('', 0)]);
  };

  const removeLine = (id: string) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((li) => li.id !== id));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!clientName.trim()) {
      setError('Please enter the client name.');
      return;
    }
    const cleanItems = lineItems.filter((li) => li.description.trim());
    if (cleanItems.length === 0) {
      setError('Add at least one line item with a description.');
      return;
    }

    onSave({
      id: initialDoc?.id,
      docNumber: docNumber.trim() || generateDocNumber(docType, existingDocs),
      docType,
      status: initialDoc?.status ?? 'Draft',
      clientName: clientName.trim(),
      clientCompany: clientCompany.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: clientEmail.trim(),
      leadId,
      customerId,
      issueDate,
      dueDate,
      discountGhs: Math.max(0, Number(discountGhs) || 0),
      vatRate: Math.min(50, Math.max(0, Number(vatRate) || 0)),
      notes: notes.trim(),
      lineItems: cleanItems.map((li) => ({
        ...li,
        description: li.description.trim(),
        quantity: Math.max(0, Number(li.quantity) || 0),
        unitPriceGhs: Math.max(0, Number(li.unitPriceGhs) || 0),
      })),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-0 sm:p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-editor-title"
    >
      <div className="mirror-modal modal-sheet flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="invoice-editor-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              {initialDoc ? `Edit ${initialDoc.docType}` : `New ${docType}`}
            </h2>
            <p className="text-xs text-slate-500">
              Itemized {docType.toLowerCase()} in Ghana Cedis (GHS)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Type switcher & doc number */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Document Type
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100/80 p-1">
                {(['Quote', 'Invoice'] as InvoiceDocType[]).map((typeOption) => (
                  <button
                    key={typeOption}
                    type="button"
                    disabled={Boolean(initialDoc)}
                    onClick={() => handleSwitchType(typeOption)}
                    className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                      docType === typeOption
                        ? 'bg-white text-emerald-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    } ${initialDoc ? 'opacity-70 cursor-default' : ''}`}
                  >
                    {typeOption}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label
                htmlFor="doc-number"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Number
              </label>
              <input
                id="doc-number"
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 font-mono text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="quick-client"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Auto-fill Client
              </label>
              <select
                id="quick-client"
                defaultValue=""
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="">Choose Lead or Customer...</option>
                <optgroup label="Leads">
                  {leads.map((lead) => (
                    <option key={lead.id} value={`lead:${lead.id}`}>
                      {lead.fullName} — {lead.company}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Customers">
                  {customers.map((cust) => (
                    <option key={cust.id} value={`cust:${cust.id}`}>
                      {cust.name} — {cust.company}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* Client details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-client-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Client Name *
              </label>
              <input
                id="inv-client-name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Akosua Darko"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="inv-client-company"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Company
              </label>
              <input
                id="inv-client-company"
                type="text"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="e.g. Kintampo Travels Ltd"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="inv-client-phone"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Phone / WhatsApp
              </label>
              <input
                id="inv-client-phone"
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="0244 812 309"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="inv-client-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Email
              </label>
              <input
                id="inv-client-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@company.gh"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-issue-date"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Issue Date
              </label>
              <input
                id="inv-issue-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="inv-due-date"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                {docType === 'Quote' ? 'Valid Until' : 'Due Date'}
              </label>
              <input
                id="inv-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {/* Line items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Line Items ({lineItems.length}/25)
              </label>
              <button
                type="button"
                onClick={addLine}
                disabled={lineItems.length >= 25}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-2">
              {lineItems.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2 rounded-xl border border-slate-200/80 bg-white/75 p-2.5"
                >
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      updateLine(item.id, { description: e.target.value })
                    }
                    placeholder="Service or deliverable description"
                    list="crm-service-suggestions"
                    className="col-span-12 sm:col-span-6 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={item.quantity}
                    onChange={(e) =>
                      updateLine(item.id, { quantity: Number(e.target.value) })
                    }
                    aria-label="Quantity"
                    placeholder="Qty"
                    className="col-span-4 sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPriceGhs}
                    onChange={(e) =>
                      updateLine(item.id, { unitPriceGhs: Number(e.target.value) })
                    }
                    aria-label="Unit price in GHS"
                    placeholder="Price (GHS)"
                    className="col-span-6 sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeLine(item.id)}
                    disabled={lineItems.length <= 1}
                    aria-label="Remove line item"
                    className="col-span-2 sm:col-span-1 flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <datalist id="crm-service-suggestions">
                {services.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Discount / VAT & Live Totals */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="inv-discount"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Discount (GHS)
                  </label>
                  <input
                    id="inv-discount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountGhs}
                    onChange={(e) => setDiscountGhs(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inv-vat"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    VAT / Tax (%)
                  </label>
                  <input
                    id="inv-vat"
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={vatRate}
                    onChange={(e) => setVatRate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="inv-notes"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Notes / Terms
                </label>
                <textarea
                  id="inv-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4 space-y-2 text-sm">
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
              {Number(vatRate) > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>VAT ({vatRate}%)</span>
                  <span className="tabular-nums">
                    {formatGhsExact(totals.vatAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-emerald-200/80 pt-2 text-base font-bold text-slate-900">
                <span>Total Due</span>
                <span className="tabular-nums text-emerald-700">
                  {formatGhsExact(totals.total)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200/70 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              {initialDoc ? 'Save Changes' : `Save ${docType}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
