import { useCallback, useEffect, useRef, useState } from 'react';
import {
  syncActivity,
  syncCustomer,
  syncDeleteDoc,
  syncExpense,
  syncInvoice,
  syncLead,
  syncPayment,
  syncTemplate,
  syncWorkspaceSettings,
  type WorkspaceSnapshot,
} from '../services/cloudSync';
import {
  createSeedActivities,
  createSeedCustomers,
  createSeedExpenses,
  createSeedInvoices,
  createSeedLeads,
  createSeedPayments,
  createSeedTemplates,
  SEED_ADMIN_PROFILE,
} from '../data/seed';
import type {
  Activity,
  ActivityType,
  Customer,
  Expense,
  ExpenseCategory,
  InvoiceDoc,
  InvoiceDocType,
  InvoiceLineItem,
  InvoicePayment,
  Lead,
  LeadSource,
  LeadStage,
  LostReason,
  NewLeadInput,
  PaymentMethod,
  PaymentStatus,
  PublicInquiryInput,
  TemplateCategory,
  ToastMessage,
  UserProfile,
  WhatsAppTemplate,
} from '../types/crm';
import {
  DEFAULT_SERVICES,
  DEFAULT_SOURCES,
  DEFAULT_STAGES,
  PROTECTED_STAGES,
} from '../types/crm';
import {
  addDaysToIso,
  computeInvoiceTotals,
  formatGhsExact,
  generateDocNumber,
  getLocalTodayIso,
  normalizePhone,
} from '../utils/format';

const STORAGE_KEYS = {
  profile: 'leadconvert_v2_profile',
  leads: 'leadconvert_v2_leads',
  customers: 'leadconvert_v2_customers',
  activities: 'leadconvert_v2_activities',
  services: 'leadconvert_v2_services',
  sources: 'leadconvert_v2_sources',
  stages: 'leadconvert_v2_stages',
  invoices: 'leadconvert_v2_invoices',
  payments: 'leadconvert_v2_payments',
  expenses: 'leadconvert_v2_expenses',
  templates: 'leadconvert_v2_templates',
};

const V1_KEYS = {
  leads: 'leadconvert_v1_leads',
  customers: 'leadconvert_v1_customers',
  activities: 'leadconvert_v1_activities',
};

function loadFromStorage<T>(key: string, fallback: () => T, legacyKey?: string): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
    if (legacyKey) {
      const legacyRaw = window.localStorage.getItem(legacyKey);
      if (legacyRaw) return JSON.parse(legacyRaw) as T;
    }
    return fallback();
  } catch {
    return fallback();
  }
}

function normalizeSingleOwnerLeads(items: Lead[]): Lead[] {
  return items.map((lead) => ({ ...lead, assignedToId: SEED_ADMIN_PROFILE.id }));
}

function normalizeSingleOwnerCustomers(items: Customer[]): Customer[] {
  return items.map((customer) => ({ ...customer, assignedToId: SEED_ADMIN_PROFILE.id }));
}

export interface SaveInvoiceInput {
  id?: string;
  docNumber?: string;
  docType: InvoiceDocType;
  status?: InvoiceDoc['status'];
  clientName: string;
  clientCompany: string;
  clientPhone: string;
  clientEmail: string;
  leadId?: string;
  customerId?: string;
  issueDate: string;
  dueDate: string;
  discountGhs: number;
  vatRate: number;
  notes: string;
  lineItems: InvoiceLineItem[];
}

export interface RecordPaymentInput {
  invoiceId: string;
  amountGhs: number;
  method: PaymentMethod;
  paidDate: string;
  reference: string;
}

export interface CloudSyncOptions {
  uid: string | null;
  enabled: boolean;
  onSynced?: () => void;
  onError?: (error: unknown) => void;
}

export function useCrmStore(cloud?: CloudSyncOptions) {
  const cloudRef = useRef<CloudSyncOptions | undefined>(cloud);
  cloudRef.current = cloud;

  const runCloud = useCallback((task: (uid: string) => Promise<void>) => {
    const opts = cloudRef.current;
    if (!opts?.uid || !opts.enabled) return;
    task(opts.uid)
      .then(() => {
        opts.onSynced?.();
      })
      .catch((error) => {
        opts.onError?.(error);
      });
  }, []);

  const [profile, setProfile] = useState<UserProfile>(() => {
    const loaded = loadFromStorage(STORAGE_KEYS.profile, () => SEED_ADMIN_PROFILE);
    return {
      ...SEED_ADMIN_PROFILE,
      ...loaded,
      tinNumber: loaded.tinNumber ?? SEED_ADMIN_PROFILE.tinNumber,
      paymentInstructions:
        loaded.paymentInstructions ?? SEED_ADMIN_PROFILE.paymentInstructions,
    };
  });
  const [services, setServices] = useState<string[]>(() =>
    loadFromStorage(STORAGE_KEYS.services, () => DEFAULT_SERVICES)
  );
  const [sources, setSources] = useState<LeadSource[]>(() =>
    loadFromStorage(STORAGE_KEYS.sources, () => DEFAULT_SOURCES)
  );
  const [stages, setStages] = useState<LeadStage[]>(() =>
    loadFromStorage(STORAGE_KEYS.stages, () => DEFAULT_STAGES)
  );
  const [leads, setLeads] = useState<Lead[]>(() =>
    normalizeSingleOwnerLeads(
      loadFromStorage(STORAGE_KEYS.leads, createSeedLeads, V1_KEYS.leads)
    )
  );
  const [customers, setCustomers] = useState<Customer[]>(() =>
    normalizeSingleOwnerCustomers(
      loadFromStorage(STORAGE_KEYS.customers, createSeedCustomers, V1_KEYS.customers)
    )
  );
  const [activities, setActivities] = useState<Activity[]>(() =>
    loadFromStorage(STORAGE_KEYS.activities, createSeedActivities, V1_KEYS.activities).map(
      (a) => ({ ...a, staffName: a.staffName || SEED_ADMIN_PROFILE.name })
    )
  );
  const [invoices, setInvoices] = useState<InvoiceDoc[]>(() =>
    loadFromStorage(STORAGE_KEYS.invoices, createSeedInvoices)
  );
  const [payments, setPayments] = useState<InvoicePayment[]>(() =>
    loadFromStorage(STORAGE_KEYS.payments, createSeedPayments)
  );
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    loadFromStorage(STORAGE_KEYS.expenses, createSeedExpenses)
  );
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>(() =>
    loadFromStorage(STORAGE_KEYS.templates, createSeedTemplates)
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      window.localStorage.setItem(STORAGE_KEYS.services, JSON.stringify(services));
      window.localStorage.setItem(STORAGE_KEYS.sources, JSON.stringify(sources));
      window.localStorage.setItem(STORAGE_KEYS.stages, JSON.stringify(stages));
      window.localStorage.setItem(STORAGE_KEYS.leads, JSON.stringify(leads));
      window.localStorage.setItem(STORAGE_KEYS.customers, JSON.stringify(customers));
      window.localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(activities));
      window.localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(invoices));
      window.localStorage.setItem(STORAGE_KEYS.payments, JSON.stringify(payments));
      window.localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
      window.localStorage.setItem(STORAGE_KEYS.templates, JSON.stringify(templates));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    profile,
    services,
    sources,
    stages,
    leads,
    customers,
    activities,
    invoices,
    payments,
    expenses,
    templates,
  ]);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const getStaffName = useCallback((_staffId?: string) => profile.name, [profile.name]);

  const findDuplicateByPhone = useCallback(
    (phone: string, excludeLeadId?: string): Lead | undefined => {
      const normalized = normalizePhone(phone);
      if (normalized.length < 7) return undefined;
      return leads.find(
        (lead) => lead.id !== excludeLeadId && normalizePhone(lead.phone) === normalized
      );
    },
    [leads]
  );

  const getSnapshot = useCallback(
    (): WorkspaceSnapshot => ({
      profile,
      services,
      sources,
      stages,
      leads,
      customers,
      activities,
      invoices,
      payments,
      expenses,
      templates,
    }),
    [
      activities,
      customers,
      expenses,
      invoices,
      leads,
      payments,
      profile,
      services,
      sources,
      stages,
      templates,
    ]
  );

  const applyCloudSnapshot = useCallback((snapshot: Partial<WorkspaceSnapshot>) => {
    if (snapshot.profile) setProfile(snapshot.profile);
    if (snapshot.services) setServices(snapshot.services);
    if (snapshot.sources) setSources(snapshot.sources);
    if (snapshot.stages) setStages(snapshot.stages);
    if (snapshot.leads) setLeads(snapshot.leads);
    if (snapshot.customers) setCustomers(snapshot.customers);
    if (snapshot.activities) setActivities(snapshot.activities);
    if (snapshot.invoices) setInvoices(snapshot.invoices);
    if (snapshot.payments) setPayments(snapshot.payments);
    if (snapshot.expenses) setExpenses(snapshot.expenses);
    if (snapshot.templates) setTemplates(snapshot.templates);
  }, []);

  const appendActivity = useCallback(
    (entry: Omit<Activity, 'id' | 'timestamp' | 'staffName'>) => {
      const activity: Activity = {
        ...entry,
        staffName: profile.name,
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      };
      setActivities((prev) => [activity, ...prev]);
      runCloud((uid) => syncActivity(uid, activity, profile.name));
    },
    [profile.name, runCloud]
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      const nextProfile = { ...profile, ...patch };
      setProfile(nextProfile);
      runCloud((uid) =>
        syncWorkspaceSettings(uid, nextProfile, services, sources, stages)
      );
      showToast('Profile saved.');
    },
    [profile, runCloud, services, showToast, sources, stages]
  );

  const addLead = useCallback(
    (
      input: NewLeadInput,
      options?: { customId?: string; skipCloudSync?: boolean; createdAt?: string }
    ) => {
      const nowIso = new Date().toISOString();
      const createdAtIso = options?.createdAt || nowIso;
      const followUp = input.nextFollowUpDate || getLocalTodayIso();
      const nextAction = input.notes.trim()
        ? input.notes.trim().slice(0, 72)
        : `Initial ${input.source} follow-up`;
      const leadId = options?.customId || `lead-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

      const existing = leads.find((l) => l.id === leadId);
      if (existing) return existing;

      const newLead: Lead = {
        id: leadId,
        fullName: input.fullName.trim(),
        phone: input.phone.trim(),
        whatsapp: (input.whatsapp || input.phone).trim(),
        email: input.email.trim(),
        company: input.company.trim() || 'Independent Business',
        service: input.service,
        source: input.source,
        budgetGhs: Math.max(0, Number(input.budgetGhs) || 0),
        location: input.location.trim(),
        assignedToId: profile.id,
        stage: 'New',
        score: input.score,
        nextFollowUpDate: followUp,
        nextAction,
        notes: input.notes.trim(),
        createdAt: createdAtIso,
        updatedAt: nowIso,
      };

      setLeads((prev) => (prev.some((l) => l.id === leadId) ? prev : [newLead, ...prev]));
      if (!options?.skipCloudSync) {
        runCloud((uid) => syncLead(uid, newLead, true));
      }
      appendActivity({
        leadId: newLead.id,
        leadName: newLead.fullName,
        type: 'New Lead',
        summary: `Added ${newLead.source} lead for ${newLead.service}`,
        nextAction,
        dueDate: followUp,
      });
      showToast(`${newLead.fullName} added to New stage.`);
      return newLead;
    },
    [appendActivity, leads, profile.id, runCloud, showToast]
  );

  const updateLead = useCallback(
    (leadId: string, input: Partial<NewLeadInput>) => {
      const existing = leads.find((l) => l.id === leadId);
      if (!existing) return;
      if (existing.stage === 'Won' && existing.isLocked) {
        showToast('Unlock this Won lead before editing.', 'error');
        return;
      }

      const updatedLead: Lead = {
        ...existing,
        fullName: input.fullName !== undefined ? input.fullName.trim() : existing.fullName,
        phone: input.phone !== undefined ? input.phone.trim() : existing.phone,
        whatsapp:
          input.whatsapp !== undefined
            ? (input.whatsapp || input.phone || existing.phone).trim()
            : existing.whatsapp,
        email: input.email !== undefined ? input.email.trim() : existing.email,
        company:
          input.company !== undefined
            ? input.company.trim() || 'Independent Business'
            : existing.company,
        service: input.service ?? existing.service,
        source: input.source ?? existing.source,
        budgetGhs:
          input.budgetGhs !== undefined
            ? Math.max(0, Number(input.budgetGhs) || 0)
            : existing.budgetGhs,
        location: input.location !== undefined ? input.location.trim() : existing.location,
        score: input.score ?? existing.score,
        nextFollowUpDate: input.nextFollowUpDate ?? existing.nextFollowUpDate,
        notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
        updatedAt: new Date().toISOString(),
      };

      setLeads((prev) =>
        prev.map((lead) => (lead.id === leadId ? updatedLead : lead))
      );
      runCloud((uid) => syncLead(uid, updatedLead, false));

      appendActivity({
        leadId: existing.id,
        leadName: updatedLead.fullName,
        type: 'Note',
        summary: 'Updated lead profile details',
      });
      showToast('Lead details updated.');
    },
    [appendActivity, leads, runCloud, showToast]
  );

  const moveLeadStage = useCallback(
    (leadId: string, targetStage: LeadStage) => {
      const existing = leads.find((l) => l.id === leadId);
      if (!existing || existing.stage === targetStage) return;
      if (existing.stage === 'Won' && existing.isLocked) {
        showToast('Unlock this Won lead before moving it.', 'error');
        return;
      }

      const previousStage = existing.stage;
      const updatedLead: Lead = {
        ...existing,
        stage: targetStage,
        isLocked: false,
        updatedAt: new Date().toISOString(),
      };
      setLeads((prev) =>
        prev.map((lead) => (lead.id === leadId ? updatedLead : lead))
      );
      runCloud((uid) => syncLead(uid, updatedLead, false));

      appendActivity({
        leadId: existing.id,
        leadName: existing.fullName,
        type: 'Stage Change',
        summary: `Moved from ${previousStage} to ${targetStage}`,
      });
      showToast(`Moved ${existing.fullName} to ${targetStage}.`, 'info');
    },
    [appendActivity, leads, runCloud, showToast]
  );

  const markLeadWon = useCallback(
    (leadId: string, dealAmountGhs: number, paymentStatus: PaymentStatus) => {
      const existing = leads.find((l) => l.id === leadId);
      if (!existing) return;

      const todayIso = getLocalTodayIso();
      const wonLead: Lead = {
        ...existing,
        stage: 'Won',
        dealAmountGhs,
        paymentStatus,
        isLocked: true,
        updatedAt: new Date().toISOString(),
      };
      setLeads((prev) =>
        prev.map((lead) => (lead.id === leadId ? wonLead : lead))
      );
      runCloud((uid) => syncLead(uid, wonLead, false));

      const existingCustomer = customers.find((c) => c.leadId === leadId);
      const savedCustomer: Customer = existingCustomer
        ? { ...existingCustomer, totalSpentGhs: dealAmountGhs, paymentStatus }
        : {
            id: `cust-${Date.now()}`,
            leadId,
            name: existing.fullName,
            phone: existing.phone,
            company: existing.company,
            totalSpentGhs: dealAmountGhs,
            paymentStatus,
            firstPurchaseDate: todayIso,
            assignedToId: profile.id,
          };

      setCustomers((prev) =>
        existingCustomer
          ? prev.map((c) => (c.leadId === leadId ? savedCustomer : c))
          : [savedCustomer, ...prev]
      );
      runCloud((uid) => syncCustomer(uid, savedCustomer));

      appendActivity({
        leadId: existing.id,
        leadName: existing.fullName,
        type: 'Stage Change',
        summary: `Marked Won (${paymentStatus}) and moved to Customers`,
      });
      showToast(`${existing.fullName} marked Won and saved to Customers.`);
    },
    [appendActivity, customers, leads, profile.id, runCloud, showToast]
  );

  const convertLeadToCustomer = useCallback(
    (leadId: string) => {
      const existing = leads.find((l) => l.id === leadId);
      if (!existing) return;
      const alreadyExists = customers.some((c) => c.leadId === leadId);
      if (alreadyExists) {
        showToast(`${existing.fullName} is already in Customers.`, 'info');
        return;
      }
      const customer: Customer = {
        id: `cust-${Date.now()}`,
        leadId,
        name: existing.fullName,
        phone: existing.phone,
        company: existing.company,
        totalSpentGhs: existing.dealAmountGhs ?? existing.budgetGhs,
        paymentStatus: existing.paymentStatus ?? 'Pending',
        firstPurchaseDate: getLocalTodayIso(),
        assignedToId: profile.id,
      };
      setCustomers((prev) => [customer, ...prev]);
      runCloud((uid) => syncCustomer(uid, customer));
      appendActivity({
        leadId,
        leadName: existing.fullName,
        type: 'Note',
        summary: 'Converted Won lead to Customers list',
      });
      showToast(`${existing.fullName} added to Customers.`);
    },
    [appendActivity, customers, leads, profile.id, runCloud, showToast]
  );

  const markLeadLost = useCallback(
    (leadId: string, reason: LostReason, lostNotes: string) => {
      const existing = leads.find((l) => l.id === leadId);
      if (!existing) return;

      const lostLead: Lead = {
        ...existing,
        stage: 'Lost',
        lostReason: reason,
        lostNotes: lostNotes.trim(),
        isLocked: false,
        updatedAt: new Date().toISOString(),
      };
      setLeads((prev) =>
        prev.map((lead) => (lead.id === leadId ? lostLead : lead))
      );
      runCloud((uid) => syncLead(uid, lostLead, false));

      appendActivity({
        leadId: existing.id,
        leadName: existing.fullName,
        type: 'Stage Change',
        summary: `Marked Lost · ${reason} — ${lostNotes.trim()}`,
      });
      showToast(`${existing.fullName} moved to Lost (${reason}).`, 'info');
    },
    [appendActivity, leads, runCloud, showToast]
  );

  const toggleLeadLock = useCallback(
    (leadId: string) => {
      const existing = leads.find((l) => l.id === leadId);
      if (!existing) return;
      const nextLocked = !existing.isLocked;
      const updatedLead: Lead = {
        ...existing,
        isLocked: nextLocked,
        updatedAt: new Date().toISOString(),
      };
      setLeads((prev) =>
        prev.map((lead) => (lead.id === leadId ? updatedLead : lead))
      );
      runCloud((uid) => syncLead(uid, updatedLead, false));
      showToast(
        nextLocked
          ? `${existing.fullName} locked.`
          : `${existing.fullName} unlocked for editing.`,
        'info'
      );
    },
    [leads, runCloud, showToast]
  );

  const logActivity = useCallback(
    (payload: {
      leadId: string;
      type: ActivityType;
      summary: string;
      nextAction?: string;
      dueDate?: string;
    }) => {
      const lead = leads.find((l) => l.id === payload.leadId);
      if (!lead) return;

      appendActivity({
        leadId: lead.id,
        leadName: lead.fullName,
        type: payload.type,
        summary: payload.summary.trim(),
        nextAction: payload.nextAction?.trim() || undefined,
        dueDate: payload.dueDate || undefined,
      });

      if (payload.dueDate || payload.nextAction?.trim()) {
        const updatedLead: Lead = {
          ...lead,
          nextFollowUpDate: payload.dueDate || lead.nextFollowUpDate,
          nextAction: payload.nextAction?.trim() || lead.nextAction,
          updatedAt: new Date().toISOString(),
        };
        setLeads((prev) =>
          prev.map((item) => (item.id === lead.id ? updatedLead : item))
        );
        runCloud((uid) => syncLead(uid, updatedLead, false));
      }

      showToast(`${payload.type} logged for ${lead.fullName}.`);
    },
    [appendActivity, leads, runCloud, showToast]
  );

  const updateFollowUp = useCallback(
    (leadId: string, nextFollowUpDate: string, nextAction: string) => {
      const lead = leads.find((l) => l.id === leadId);
      if (!lead) return;
      const updatedLead: Lead = {
        ...lead,
        nextFollowUpDate,
        nextAction: nextAction.trim() || lead.nextAction,
        updatedAt: new Date().toISOString(),
      };
      setLeads((prev) =>
        prev.map((item) => (item.id === leadId ? updatedLead : item))
      );
      runCloud((uid) => syncLead(uid, updatedLead, false));
      appendActivity({
        leadId,
        leadName: lead.fullName,
        type: 'Follow-up',
        summary: `Scheduled follow-up for ${nextFollowUpDate}: ${nextAction.trim() || lead.nextAction}`,
        nextAction: nextAction.trim() || lead.nextAction,
        dueDate: nextFollowUpDate,
      });
      showToast(`Follow-up updated for ${lead.fullName}.`);
    },
    [appendActivity, leads, runCloud, showToast]
  );

  const markFollowUpDone = useCallback(
    (leadId: string) => {
      const lead = leads.find((l) => l.id === leadId);
      if (!lead) return;
      const nextDate = addDaysToIso(getLocalTodayIso(), 3);
      const updatedLead: Lead = {
        ...lead,
        nextFollowUpDate: nextDate,
        updatedAt: new Date().toISOString(),
      };
      setLeads((prev) =>
        prev.map((item) => (item.id === leadId ? updatedLead : item))
      );
      runCloud((uid) => syncLead(uid, updatedLead, false));
      appendActivity({
        leadId,
        leadName: lead.fullName,
        type: 'Follow-up',
        summary: `Completed follow-up: ${lead.nextAction}`,
        nextAction: lead.nextAction,
        dueDate: nextDate,
      });
      showToast(`Follow-up completed. Next check-in set to 3 days.`);
    },
    [appendActivity, leads, runCloud, showToast]
  );

  // ============================
  // Tier 1: Invoices & Payments
  // ============================
  const saveInvoice = useCallback(
    (input: SaveInvoiceInput): InvoiceDoc => {
      const nowIso = new Date().toISOString();
      if (input.id) {
        const existing = invoices.find((inv) => inv.id === input.id);
        const updated: InvoiceDoc = {
          id: input.id,
          docNumber:
            input.docNumber?.trim() ||
            existing?.docNumber ||
            generateDocNumber(input.docType, invoices),
          docType: input.docType,
          status: input.status ?? existing?.status ?? 'Draft',
          clientName: input.clientName.trim(),
          clientCompany: input.clientCompany.trim(),
          clientPhone: input.clientPhone.trim(),
          clientEmail: input.clientEmail.trim(),
          leadId: input.leadId,
          customerId: input.customerId,
          issueDate: input.issueDate,
          dueDate: input.dueDate,
          discountGhs: Math.max(0, Number(input.discountGhs) || 0),
          vatRate: Math.min(50, Math.max(0, Number(input.vatRate) || 0)),
          notes: input.notes.trim(),
          lineItems: input.lineItems.slice(0, 25),
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        setInvoices((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
        runCloud((uid) => syncInvoice(uid, updated, !existing));
        showToast(`${updated.docType} ${updated.docNumber} updated.`);
        return updated;
      }

      const created: InvoiceDoc = {
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        docNumber: input.docNumber?.trim() || generateDocNumber(input.docType, invoices),
        docType: input.docType,
        status: input.status ?? 'Draft',
        clientName: input.clientName.trim(),
        clientCompany: input.clientCompany.trim(),
        clientPhone: input.clientPhone.trim(),
        clientEmail: input.clientEmail.trim(),
        leadId: input.leadId,
        customerId: input.customerId,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        discountGhs: Math.max(0, Number(input.discountGhs) || 0),
        vatRate: Math.min(50, Math.max(0, Number(input.vatRate) || 0)),
        notes: input.notes.trim(),
        lineItems: input.lineItems.slice(0, 25),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setInvoices((prev) => [created, ...prev]);
      runCloud((uid) => syncInvoice(uid, created, true));

      if (created.leadId) {
        appendActivity({
          leadId: created.leadId,
          leadName: created.clientName,
          type: 'Note',
          summary: `Created ${created.docType} ${created.docNumber}`,
        });
      }
      showToast(`${created.docType} ${created.docNumber} created.`);
      return created;
    },
    [appendActivity, invoices, runCloud, showToast]
  );

  const deleteInvoice = useCallback(
    (invoiceId: string) => {
      const target = invoices.find((inv) => inv.id === invoiceId);
      const relatedPayments = payments.filter((pay) => pay.invoiceId === invoiceId);
      setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId));
      setPayments((prev) => prev.filter((pay) => pay.invoiceId !== invoiceId));
      runCloud(async (uid) => {
        await syncDeleteDoc(uid, 'invoices', invoiceId);
        await Promise.all(
          relatedPayments.map((pay) => syncDeleteDoc(uid, 'payments', pay.id))
        );
      });
      showToast(
        target ? `Deleted ${target.docNumber}.` : 'Document deleted.',
        'info'
      );
    },
    [invoices, payments, runCloud, showToast]
  );

  const markInvoiceSent = useCallback(
    (invoiceId: string) => {
      const existing = invoices.find((inv) => inv.id === invoiceId);
      if (!existing || existing.status !== 'Draft') return;
      const updated: InvoiceDoc = {
        ...existing,
        status: 'Sent',
        updatedAt: new Date().toISOString(),
      };
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? updated : inv))
      );
      runCloud((uid) => syncInvoice(uid, updated, false));
      showToast('Marked as Sent.');
    },
    [invoices, runCloud, showToast]
  );

  const convertQuoteToInvoice = useCallback(
    (quoteId: string): InvoiceDoc | null => {
      const quote = invoices.find((inv) => inv.id === quoteId);
      if (!quote || quote.docType !== 'Quote') return null;

      const today = getLocalTodayIso();
      const newNumber = generateDocNumber('Invoice', invoices);
      const nowIso = new Date().toISOString();
      const converted: InvoiceDoc = {
        ...quote,
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        docNumber: newNumber,
        docType: 'Invoice',
        status: 'Sent',
        issueDate: today,
        dueDate: addDaysToIso(today, 14),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setInvoices((prev) => [converted, ...prev]);
      runCloud((uid) => syncInvoice(uid, converted, true));

      if (quote.leadId) {
        appendActivity({
          leadId: quote.leadId,
          leadName: quote.clientName,
          type: 'Note',
          summary: `Converted Quote ${quote.docNumber} to Invoice ${newNumber}`,
        });
      }
      showToast(`Converted to Invoice ${newNumber}.`);
      return converted;
    },
    [appendActivity, invoices, runCloud, showToast]
  );

  const syncLinkedCustomerAndLeadPayment = useCallback(
    (invoice: InvoiceDoc, nextPayments: InvoicePayment[]) => {
      const totals = computeInvoiceTotals(invoice, nextPayments);
      const nextStatus: PaymentStatus =
        totals.derivedStatus === 'Paid'
          ? 'Paid'
          : totals.paid > 0
            ? 'Deposit Paid'
            : 'Pending';

      const targetCustomer = invoice.customerId
        ? customers.find((c) => c.id === invoice.customerId)
        : invoice.leadId
          ? customers.find((c) => c.leadId === invoice.leadId)
          : undefined;

      if (targetCustomer) {
        const updatedCustomer: Customer = {
          ...targetCustomer,
          paymentStatus: nextStatus,
        };
        setCustomers((prev) =>
          prev.map((c) => (c.id === targetCustomer.id ? updatedCustomer : c))
        );
        runCloud((uid) => syncCustomer(uid, updatedCustomer));
      }

      if (invoice.leadId) {
        const targetLead = leads.find(
          (l) => l.id === invoice.leadId && l.stage === 'Won'
        );
        if (targetLead) {
          const updatedLead: Lead = {
            ...targetLead,
            paymentStatus: nextStatus,
            updatedAt: new Date().toISOString(),
          };
          setLeads((prev) =>
            prev.map((l) => (l.id === targetLead.id ? updatedLead : l))
          );
          runCloud((uid) => syncLead(uid, updatedLead, false));
        }
      }
    },
    [customers, leads, runCloud]
  );

  const recordInvoicePayment = useCallback(
    (input: RecordPaymentInput): InvoicePayment | null => {
      const invoice = invoices.find((inv) => inv.id === input.invoiceId);
      if (!invoice) return null;
      const amount = Math.round(Math.max(0, Number(input.amountGhs) || 0) * 100) / 100;
      if (amount <= 0) {
        showToast('Enter a valid payment amount greater than 0.', 'error');
        return null;
      }

      const payment: InvoicePayment = {
        id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        invoiceId: invoice.id,
        amountGhs: amount,
        method: input.method,
        paidDate: input.paidDate || getLocalTodayIso(),
        reference: input.reference.trim(),
        createdAt: new Date().toISOString(),
      };

      const nextPayments = [payment, ...payments];
      setPayments(nextPayments);
      runCloud((uid) => syncPayment(uid, payment));

      const totals = computeInvoiceTotals(invoice, nextPayments);
      const updatedInvoice: InvoiceDoc = {
        ...invoice,
        status: totals.derivedStatus,
        updatedAt: new Date().toISOString(),
      };
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoice.id ? updatedInvoice : inv))
      );
      runCloud((uid) => syncInvoice(uid, updatedInvoice, false));

      syncLinkedCustomerAndLeadPayment(invoice, nextPayments);

      if (invoice.leadId) {
        appendActivity({
          leadId: invoice.leadId,
          leadName: invoice.clientName,
          type: 'Note',
          summary: `Recorded ${formatGhsExact(amount)} payment via ${payment.method} for ${invoice.docNumber}`,
        });
      }
      showToast(
        `Payment of ${formatGhsExact(amount)} recorded (${totals.derivedStatus}).`
      );
      return payment;
    },
    [appendActivity, invoices, payments, runCloud, showToast, syncLinkedCustomerAndLeadPayment]
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      const target = payments.find((p) => p.id === paymentId);
      if (!target) return;
      const nextPayments = payments.filter((p) => p.id !== paymentId);
      setPayments(nextPayments);
      runCloud((uid) => syncDeleteDoc(uid, 'payments', paymentId));
      const invoice = invoices.find((inv) => inv.id === target.invoiceId);
      if (invoice) {
        const totals = computeInvoiceTotals(invoice, nextPayments);
        const updatedInvoice: InvoiceDoc = {
          ...invoice,
          status: totals.derivedStatus,
          updatedAt: new Date().toISOString(),
        };
        setInvoices((prev) =>
          prev.map((inv) => (inv.id === invoice.id ? updatedInvoice : inv))
        );
        runCloud((uid) => syncInvoice(uid, updatedInvoice, false));
        syncLinkedCustomerAndLeadPayment(invoice, nextPayments);
      }
      showToast('Payment entry removed.', 'info');
    },
    [invoices, payments, runCloud, showToast, syncLinkedCustomerAndLeadPayment]
  );

  // ============================
  // Tier 1: Expenses
  // ============================
  const addExpense = useCallback(
    (input: {
      category: ExpenseCategory;
      description: string;
      amountGhs: number;
      date: string;
    }) => {
      const amount = Math.round(Math.max(0, Number(input.amountGhs) || 0) * 100) / 100;
      if (!input.description.trim() || amount <= 0) return;
      const expense: Expense = {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        category: input.category,
        description: input.description.trim(),
        amountGhs: amount,
        date: input.date || getLocalTodayIso(),
        createdAt: new Date().toISOString(),
      };
      setExpenses((prev) => [expense, ...prev]);
      runCloud((uid) => syncExpense(uid, expense));
      showToast(`Expense logged (${formatGhsExact(amount)}).`);
    },
    [runCloud, showToast]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      runCloud((uid) => syncDeleteDoc(uid, 'expenses', expenseId));
      showToast('Expense removed.', 'info');
    },
    [runCloud, showToast]
  );

  // ============================
  // Tier 2: WhatsApp Templates
  // ============================
  const addTemplate = useCallback(
    (input: { name: string; category: TemplateCategory; body: string }) => {
      if (!input.name.trim() || !input.body.trim()) return;
      const tpl: WhatsAppTemplate = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: input.name.trim(),
        category: input.category,
        body: input.body.trim(),
        updatedAt: new Date().toISOString(),
      };
      setTemplates((prev) => [tpl, ...prev]);
      runCloud((uid) => syncTemplate(uid, tpl));
      showToast(`Template "${tpl.name}" saved.`);
    },
    [runCloud, showToast]
  );

  const updateTemplate = useCallback(
    (id: string, input: { name: string; category: TemplateCategory; body: string }) => {
      if (!input.name.trim() || !input.body.trim()) return;
      const updatedTpl: WhatsAppTemplate = {
        id,
        name: input.name.trim(),
        category: input.category,
        body: input.body.trim(),
        updatedAt: new Date().toISOString(),
      };
      setTemplates((prev) =>
        prev.map((t) => (t.id === id ? updatedTpl : t))
      );
      runCloud((uid) => syncTemplate(uid, updatedTpl));
      showToast('Template updated.');
    },
    [runCloud, showToast]
  );

  const deleteTemplate = useCallback(
    (id: string) => {
      if (templates.length <= 1) {
        showToast('Keep at least one WhatsApp template.', 'error');
        return;
      }
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      runCloud((uid) => syncDeleteDoc(uid, 'templates', id));
      showToast('Template deleted.', 'info');
    },
    [runCloud, showToast, templates.length]
  );

  // Public Lead Capture Form submission (goes straight into New leads column)
  const submitIntakeLead = useCallback(
    (
      input: PublicInquiryInput,
      options?: { customId?: string; skipCloudSync?: boolean; createdAt?: string }
    ) => {
      return addLead(
        {
          fullName: input.fullName,
          phone: input.phone,
          whatsapp: input.phone,
          email: input.email,
          company: input.company || 'Website Inquiry',
          service: input.service || services[0] || 'Website Design & Redesign',
          source: 'Website',
          budgetGhs: input.budgetGhs || 0,
          location: input.location,
          assignedToId: profile.id,
          score: input.budgetGhs >= 10000 ? 'Hot' : 'Warm',
          notes: input.notes || 'Submitted through public Lead Form.',
          nextFollowUpDate: getLocalTodayIso(),
        },
        options
      );
    },
    [addLead, profile.id, services]
  );

  // Settings list managers
  const addService = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed || services.some((s) => s.toLowerCase() === trimmed.toLowerCase())) return;
      const next = [...services, trimmed];
      setServices(next);
      runCloud((uid) => syncWorkspaceSettings(uid, profile, next, sources, stages));
      showToast(`Added service "${trimmed}".`);
    },
    [profile, runCloud, services, showToast, sources, stages]
  );

  const updateService = useCallback(
    (oldName: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed || oldName === trimmed) return;
      const next = services.map((s) => (s === oldName ? trimmed : s));
      setServices(next);
      const affected = leads.filter((l) => l.service === oldName);
      setLeads((prev) =>
        prev.map((l) => (l.service === oldName ? { ...l, service: trimmed } : l))
      );
      runCloud(async (uid) => {
        await syncWorkspaceSettings(uid, profile, next, sources, stages);
        await Promise.all(
          affected.map((l) =>
            syncLead(uid, { ...l, service: trimmed, updatedAt: new Date().toISOString() }, false)
          )
        );
      });
      showToast(`Renamed service to "${trimmed}".`);
    },
    [leads, profile, runCloud, services, showToast, sources, stages]
  );

  const deleteService = useCallback(
    (name: string) => {
      if (services.length <= 1) {
        showToast('Keep at least one service in the list.', 'error');
        return;
      }
      const next = services.filter((s) => s !== name);
      setServices(next);
      runCloud((uid) => syncWorkspaceSettings(uid, profile, next, sources, stages));
      showToast(`Removed service "${name}".`, 'info');
    },
    [profile, runCloud, services, showToast, sources, stages]
  );

  const addSource = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed || sources.some((s) => s.toLowerCase() === trimmed.toLowerCase())) return;
      const next = [...sources, trimmed];
      setSources(next);
      runCloud((uid) => syncWorkspaceSettings(uid, profile, services, next, stages));
      showToast(`Added lead source "${trimmed}".`);
    },
    [profile, runCloud, services, showToast, sources, stages]
  );

  const updateSource = useCallback(
    (oldName: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed || oldName === trimmed) return;
      const next = sources.map((s) => (s === oldName ? trimmed : s));
      setSources(next);
      const affected = leads.filter((l) => l.source === oldName);
      setLeads((prev) =>
        prev.map((l) => (l.source === oldName ? { ...l, source: trimmed } : l))
      );
      runCloud(async (uid) => {
        await syncWorkspaceSettings(uid, profile, services, next, stages);
        await Promise.all(
          affected.map((l) =>
            syncLead(uid, { ...l, source: trimmed, updatedAt: new Date().toISOString() }, false)
          )
        );
      });
      showToast(`Renamed source to "${trimmed}".`);
    },
    [leads, profile, runCloud, services, showToast, sources, stages]
  );

  const deleteSource = useCallback(
    (name: string) => {
      if (sources.length <= 1) {
        showToast('Keep at least one lead source.', 'error');
        return;
      }
      const next = sources.filter((s) => s !== name);
      setSources(next);
      runCloud((uid) => syncWorkspaceSettings(uid, profile, services, next, stages));
      showToast(`Removed source "${name}".`, 'info');
    },
    [profile, runCloud, services, showToast, sources, stages]
  );

  const addStage = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed || stages.some((s) => s.toLowerCase() === trimmed.toLowerCase())) return;
      const wonIndex = stages.indexOf('Won');
      const next =
        wonIndex === -1
          ? [...stages, trimmed]
          : [...stages.slice(0, wonIndex), trimmed, ...stages.slice(wonIndex)];
      setStages(next);
      runCloud((uid) => syncWorkspaceSettings(uid, profile, services, sources, next));
      showToast(`Added stage "${trimmed}" before Won.`);
    },
    [profile, runCloud, services, showToast, sources, stages]
  );

  const renameStage = useCallback(
    (oldName: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed || oldName === trimmed) return;
      if (PROTECTED_STAGES.includes(oldName)) {
        showToast(`${oldName} is a core stage and cannot be renamed.`, 'error');
        return;
      }
      const next = stages.map((s) => (s === oldName ? trimmed : s));
      setStages(next);
      const affected = leads.filter((l) => l.stage === oldName);
      setLeads((prev) =>
        prev.map((l) => (l.stage === oldName ? { ...l, stage: trimmed } : l))
      );
      runCloud(async (uid) => {
        await syncWorkspaceSettings(uid, profile, services, sources, next);
        await Promise.all(
          affected.map((l) =>
            syncLead(uid, { ...l, stage: trimmed, updatedAt: new Date().toISOString() }, false)
          )
        );
      });
      showToast(`Renamed stage to "${trimmed}".`);
    },
    [leads, profile, runCloud, services, showToast, sources, stages]
  );

  const moveStageOrder = useCallback(
    (stageName: string, direction: 'up' | 'down') => {
      const idx = stages.indexOf(stageName);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= stages.length) return;
      const next = [...stages];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      setStages(next);
      runCloud((uid) => syncWorkspaceSettings(uid, profile, services, sources, next));
    },
    [profile, runCloud, services, sources, stages]
  );

  const deleteStage = useCallback(
    (name: string) => {
      if (PROTECTED_STAGES.includes(name)) {
        showToast(`${name} is a core stage and cannot be deleted.`, 'error');
        return;
      }
      const next = stages.filter((s) => s !== name);
      setStages(next);
      const affected = leads.filter((l) => l.stage === name);
      setLeads((prev) =>
        prev.map((l) => (l.stage === name ? { ...l, stage: 'New' } : l))
      );
      runCloud(async (uid) => {
        await syncWorkspaceSettings(uid, profile, services, sources, next);
        await Promise.all(
          affected.map((l) =>
            syncLead(uid, { ...l, stage: 'New', updatedAt: new Date().toISOString() }, false)
          )
        );
      });
      showToast(`Removed stage "${name}". Any leads in it moved to New.`, 'info');
    },
    [leads, profile, runCloud, services, showToast, sources, stages]
  );

  const resetSampleData = useCallback(() => {
    setProfile(SEED_ADMIN_PROFILE);
    setServices(DEFAULT_SERVICES);
    setSources(DEFAULT_SOURCES);
    setStages(DEFAULT_STAGES);
    setLeads(createSeedLeads());
    setCustomers(createSeedCustomers());
    setActivities(createSeedActivities());
    setInvoices(createSeedInvoices());
    setPayments(createSeedPayments());
    setExpenses(createSeedExpenses());
    setTemplates(createSeedTemplates());
    showToast('Sample data restored.', 'info');
  }, [showToast]);

  return {
    profile,
    services,
    sources,
    stages,
    leads,
    customers,
    activities,
    invoices,
    payments,
    expenses,
    templates,
    toasts,
    getSnapshot,
    applyCloudSnapshot,
    showToast,
    dismissToast,
    getStaffName,
    findDuplicateByPhone,
    updateProfile,
    addLead,
    updateLead,
    moveLeadStage,
    markLeadWon,
    convertLeadToCustomer,
    markLeadLost,
    toggleLeadLock,
    logActivity,
    updateFollowUp,
    markFollowUpDone,
    saveInvoice,
    deleteInvoice,
    markInvoiceSent,
    convertQuoteToInvoice,
    recordInvoicePayment,
    deletePayment,
    addExpense,
    deleteExpense,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    submitIntakeLead,
    addService,
    updateService,
    deleteService,
    addSource,
    updateSource,
    deleteSource,
    addStage,
    renameStage,
    moveStageOrder,
    deleteStage,
    resetSampleData,
  };
}
