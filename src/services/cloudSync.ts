import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Activity,
  Customer,
  Expense,
  InvoiceDoc,
  InvoicePayment,
  Lead,
  PublicInquiryInput,
  PublicInquiryRecord,
  UserProfile,
  WhatsAppTemplate,
} from '../types/crm';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

function toIsoString(val: unknown, fallback = new Date().toISOString()): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return fallback;
}

function safeAvatarForCloud(avatarUrl: string): string {
  // Never store base64 uploaded blobs inside Firestore documents.
  if (!avatarUrl || avatarUrl.startsWith('data:')) return '';
  return avatarUrl.slice(0, 300);
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : String(err);
  return code === 'not-found' || msg.toLowerCase().includes('no document to update');
}

function buildWorkspaceFields(
  uid: string,
  profile: UserProfile,
  services: string[],
  sources: string[],
  stages: string[]
) {
  return stripUndefined({
    ownerId: uid,
    name: (profile.name || 'Owner').slice(0, 120),
    role: (profile.role || 'Admin & Sales').slice(0, 80),
    email: (profile.email || '').slice(0, 160),
    phone: (profile.phone || '').slice(0, 40),
    businessName: (profile.businessName || 'LeadConvert Digital Agency').slice(0, 160),
    location: (profile.location || '').slice(0, 160),
    tinNumber: (profile.tinNumber || '').slice(0, 60),
    paymentInstructions: (profile.paymentInstructions || '').slice(0, 500),
    avatarUrl: safeAvatarForCloud(profile.avatarUrl),
    services: services.slice(0, 40),
    sources: sources.slice(0, 25),
    stages: stages.slice(0, 25),
  });
}

function buildLeadFields(uid: string, id: string, lead: Lead) {
  return stripUndefined({
    ownerId: uid,
    id,
    fullName: (lead.fullName || 'Unnamed Lead').trim().slice(0, 120) || 'Unnamed Lead',
    phone: (lead.phone || '0000000').trim().slice(0, 40) || '0000000',
    whatsapp: (lead.whatsapp || '').slice(0, 40),
    email: (lead.email || '').slice(0, 160),
    company: (lead.company || '').slice(0, 160),
    service: (lead.service || '').slice(0, 160),
    source: (lead.source || 'Website').trim().slice(0, 80) || 'Website',
    budgetGhs: Math.min(100000000, Math.max(0, Number(lead.budgetGhs) || 0)),
    location: (lead.location || '').slice(0, 160),
    assignedToId: uid,
    stage: (lead.stage || 'New').trim().slice(0, 80) || 'New',
    score: lead.score === 'Hot' || lead.score === 'Cold' ? lead.score : 'Warm',
    nextFollowUpDate: (lead.nextFollowUpDate || '').slice(0, 20),
    nextAction: (lead.nextAction || '').slice(0, 240),
    notes: (lead.notes || '').slice(0, 2000),
    dealAmountGhs:
      lead.dealAmountGhs !== undefined
        ? Math.min(100000000, Math.max(0, Number(lead.dealAmountGhs) || 0))
        : undefined,
    paymentStatus: lead.paymentStatus,
    lostReason: lead.lostReason ? lead.lostReason.slice(0, 80) : undefined,
    lostNotes: lead.lostNotes ? lead.lostNotes.slice(0, 1000) : undefined,
    isLocked: Boolean(lead.isLocked),
  });
}

function buildCustomerFields(uid: string, id: string, cust: Customer) {
  return stripUndefined({
    ownerId: uid,
    id,
    leadId: cust.leadId ? sanitizeId(cust.leadId) : undefined,
    name: (cust.name || 'Customer').trim().slice(0, 120) || 'Customer',
    phone: (cust.phone || '0000000').trim().slice(0, 40) || '0000000',
    company: (cust.company || '').slice(0, 160),
    totalSpentGhs: Math.min(100000000, Math.max(0, Number(cust.totalSpentGhs) || 0)),
    paymentStatus:
      cust.paymentStatus === 'Paid' || cust.paymentStatus === 'Deposit Paid'
        ? cust.paymentStatus
        : 'Pending',
    firstPurchaseDate: (cust.firstPurchaseDate || '').slice(0, 20),
    assignedToId: uid,
  });
}

function buildInvoiceFields(uid: string, id: string, inv: InvoiceDoc) {
  return stripUndefined({
    ownerId: uid,
    id,
    docNumber: (inv.docNumber || id).trim().slice(0, 40) || id.slice(0, 40),
    docType: inv.docType === 'Quote' ? 'Quote' : 'Invoice',
    status:
      inv.status === 'Draft' ||
      inv.status === 'Sent' ||
      inv.status === 'Partial' ||
      inv.status === 'Paid'
        ? inv.status
        : 'Draft',
    clientName: (inv.clientName || 'Client').trim().slice(0, 120) || 'Client',
    clientCompany: (inv.clientCompany || '').slice(0, 160),
    clientPhone: (inv.clientPhone || '').slice(0, 40),
    clientEmail: (inv.clientEmail || '').slice(0, 160),
    leadId: inv.leadId ? sanitizeId(inv.leadId) : undefined,
    customerId: inv.customerId ? sanitizeId(inv.customerId) : undefined,
    issueDate: (inv.issueDate || '').slice(0, 20),
    dueDate: (inv.dueDate || '').slice(0, 20),
    discountGhs: Math.min(100000000, Math.max(0, Number(inv.discountGhs) || 0)),
    vatRate: Math.min(50, Math.max(0, Number(inv.vatRate) || 0)),
    notes: (inv.notes || '').slice(0, 1000),
    lineItems: inv.lineItems.slice(0, 25).map((li) => ({
      id: sanitizeId(li.id),
      description: (li.description || '').slice(0, 200),
      quantity: Math.max(0, Number(li.quantity) || 0),
      unitPriceGhs: Math.max(0, Number(li.unitPriceGhs) || 0),
    })),
  });
}

export interface WorkspaceSnapshot {
  profile: UserProfile;
  services: string[];
  sources: string[];
  stages: string[];
  leads: Lead[];
  customers: Customer[];
  activities: Activity[];
  invoices: InvoiceDoc[];
  payments: InvoicePayment[];
  expenses: Expense[];
  templates: WhatsAppTemplate[];
}

export async function pushWorkspaceSnapshot(
  uid: string,
  snapshot: WorkspaceSnapshot
): Promise<void> {
  const base = `workspaces/${uid}`;
  try {
    // Load existing doc metadata so immutable createdAt values and append-only docs obey security rules.
    const [
      wsSnap,
      leadsSnap,
      invoicesSnap,
      expensesSnap,
      activitiesSnap,
      paymentsSnap,
    ] = await Promise.all([
      getDoc(doc(db, base)),
      getDocs(query(collection(db, `${base}/leads`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/invoices`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/expenses`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/activities`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/payments`), where('ownerId', '==', uid), limit(200))),
    ]);

    const existingLeadCreated = new Map<string, unknown>();
    leadsSnap.forEach((d) => existingLeadCreated.set(d.id, d.data().createdAt));

    const existingInvoiceCreated = new Map<string, unknown>();
    invoicesSnap.forEach((d) => existingInvoiceCreated.set(d.id, d.data().createdAt));

    const existingExpenseCreated = new Map<string, unknown>();
    expensesSnap.forEach((d) => existingExpenseCreated.set(d.id, d.data().createdAt));

    const existingActivityIds = new Set<string>();
    activitiesSnap.forEach((d) => existingActivityIds.add(d.id));

    const existingPaymentIds = new Set<string>();
    paymentsSnap.forEach((d) => existingPaymentIds.add(d.id));

    // Save workspace root document
    const wsPayload = {
      ...buildWorkspaceFields(
        uid,
        snapshot.profile,
        snapshot.services,
        snapshot.sources,
        snapshot.stages
      ),
      createdAt: wsSnap.exists() ? wsSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, base), wsPayload);

    // Queue batched writes under 380 ops per batch
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    for (const lead of snapshot.leads.slice(0, 200)) {
      const id = sanitizeId(lead.id);
      const ref = doc(db, `${base}/leads`, id);
      const payload = {
        ...buildLeadFields(uid, id, lead),
        createdAt: existingLeadCreated.get(id) ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      ops.push((b) => b.set(ref, payload));
    }

    for (const cust of snapshot.customers.slice(0, 200)) {
      const id = sanitizeId(cust.id);
      const ref = doc(db, `${base}/customers`, id);
      const payload = {
        ...buildCustomerFields(uid, id, cust),
        updatedAt: serverTimestamp(),
      };
      ops.push((b) => b.set(ref, payload));
    }

    // Activities are immutable append-only in firestore.rules
    for (const act of snapshot.activities.slice(0, 120)) {
      const id = sanitizeId(act.id);
      if (existingActivityIds.has(id)) continue;
      const ref = doc(db, `${base}/activities`, id);
      const payload = stripUndefined({
        ownerId: uid,
        id,
        leadId: sanitizeId(act.leadId || 'general'),
        leadName: (act.leadName || 'Lead').trim().slice(0, 120) || 'Lead',
        type: (act.type || 'Note').trim().slice(0, 40) || 'Note',
        summary: (act.summary || 'Activity logged').trim().slice(0, 1000) || 'Activity logged',
        nextAction: act.nextAction ? act.nextAction.slice(0, 240) : undefined,
        dueDate: act.dueDate ? act.dueDate.slice(0, 20) : undefined,
        staffName: (act.staffName || snapshot.profile.name).slice(0, 120),
        timestamp: serverTimestamp(),
      });
      ops.push((b) => b.set(ref, payload));
    }

    for (const inv of snapshot.invoices.slice(0, 200)) {
      const id = sanitizeId(inv.id);
      const ref = doc(db, `${base}/invoices`, id);
      const payload = {
        ...buildInvoiceFields(uid, id, inv),
        createdAt: existingInvoiceCreated.get(id) ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      ops.push((b) => b.set(ref, payload));
    }

    // Payments are immutable append-only in firestore.rules
    for (const pay of snapshot.payments.slice(0, 200)) {
      const id = sanitizeId(pay.id);
      if (existingPaymentIds.has(id)) continue;
      if ((Number(pay.amountGhs) || 0) <= 0) continue;
      const ref = doc(db, `${base}/payments`, id);
      const payload = stripUndefined({
        ownerId: uid,
        id,
        invoiceId: sanitizeId(pay.invoiceId),
        amountGhs: Math.min(100000000, Number(pay.amountGhs)),
        method: (pay.method || 'MTN MoMo').trim().slice(0, 40) || 'MTN MoMo',
        paidDate: (pay.paidDate || '').slice(0, 20),
        reference: (pay.reference || '').slice(0, 120),
        createdAt: serverTimestamp(),
      });
      ops.push((b) => b.set(ref, payload));
    }

    for (const exp of snapshot.expenses.slice(0, 200)) {
      const id = sanitizeId(exp.id);
      if ((Number(exp.amountGhs) || 0) <= 0) continue;
      const ref = doc(db, `${base}/expenses`, id);
      const payload = stripUndefined({
        ownerId: uid,
        id,
        category: (exp.category || 'Other').trim().slice(0, 60) || 'Other',
        description: (exp.description || 'Expense').trim().slice(0, 240) || 'Expense',
        amountGhs: Math.min(100000000, Number(exp.amountGhs)),
        date: (exp.date || '').slice(0, 20),
        createdAt: existingExpenseCreated.get(id) ?? serverTimestamp(),
      });
      ops.push((b) => b.set(ref, payload));
    }

    for (const tpl of snapshot.templates.slice(0, 50)) {
      const id = sanitizeId(tpl.id);
      const ref = doc(db, `${base}/templates`, id);
      const payload = stripUndefined({
        ownerId: uid,
        id,
        name: (tpl.name || 'Template').trim().slice(0, 80) || 'Template',
        category: (tpl.category || 'General').trim().slice(0, 40) || 'General',
        body: (tpl.body || 'Hello').trim().slice(0, 1000) || 'Hello',
        updatedAt: serverTimestamp(),
      });
      ops.push((b) => b.set(ref, payload));
    }

    const CHUNK_SIZE = 350;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK_SIZE)) {
        op(batch);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, base);
  }
}

export async function pullWorkspaceSnapshot(
  uid: string,
  fallbackProfile: UserProfile
): Promise<Partial<WorkspaceSnapshot> | null> {
  const base = `workspaces/${uid}`;
  try {
    const [
      wsSnap,
      leadsSnap,
      customersSnap,
      activitiesSnap,
      invoicesSnap,
      paymentsSnap,
      expensesSnap,
      templatesSnap,
    ] = await Promise.all([
      getDoc(doc(db, base)),
      getDocs(query(collection(db, `${base}/leads`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/customers`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/activities`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/invoices`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/payments`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/expenses`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${base}/templates`), where('ownerId', '==', uid), limit(50))),
    ]);

    if (!wsSnap.exists() && leadsSnap.empty && invoicesSnap.empty) {
      return null;
    }

    const result: Partial<WorkspaceSnapshot> = {};

    if (wsSnap.exists()) {
      const d = wsSnap.data();
      result.profile = {
        id: fallbackProfile.id,
        name: String(d.name || fallbackProfile.name),
        role: String(d.role || fallbackProfile.role),
        email: String(d.email || fallbackProfile.email),
        phone: String(d.phone || fallbackProfile.phone),
        businessName: String(d.businessName || fallbackProfile.businessName),
        location: String(d.location || fallbackProfile.location),
        tinNumber: String(d.tinNumber ?? fallbackProfile.tinNumber ?? ''),
        paymentInstructions: String(
          d.paymentInstructions ?? fallbackProfile.paymentInstructions ?? ''
        ),
        // Preserve local base64 avatar if cloud avatarUrl is empty
        avatarUrl:
          typeof d.avatarUrl === 'string' && d.avatarUrl.length > 0
            ? d.avatarUrl
            : fallbackProfile.avatarUrl,
      };
      if (Array.isArray(d.services) && d.services.length > 0) result.services = d.services;
      if (Array.isArray(d.sources) && d.sources.length > 0) result.sources = d.sources;
      if (Array.isArray(d.stages) && d.stages.length > 0) result.stages = d.stages;
    }

    if (!leadsSnap.empty) {
      result.leads = leadsSnap.docs
        .map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            fullName: String(d.fullName || ''),
            phone: String(d.phone || ''),
            whatsapp: String(d.whatsapp || d.phone || ''),
            email: String(d.email || ''),
            company: String(d.company || 'Independent Business'),
            service: String(d.service || ''),
            source: String(d.source || 'Website'),
            budgetGhs: Number(d.budgetGhs) || 0,
            location: String(d.location || ''),
            assignedToId: fallbackProfile.id,
            stage: String(d.stage || 'New'),
            score: (d.score as Lead['score']) || 'Warm',
            nextFollowUpDate: String(d.nextFollowUpDate || ''),
            nextAction: String(d.nextAction || ''),
            notes: String(d.notes || ''),
            dealAmountGhs: d.dealAmountGhs !== undefined ? Number(d.dealAmountGhs) : undefined,
            paymentStatus: d.paymentStatus as Lead['paymentStatus'],
            lostReason: d.lostReason as Lead['lostReason'],
            lostNotes: d.lostNotes ? String(d.lostNotes) : undefined,
            isLocked: Boolean(d.isLocked),
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          };
        })
        .sort((a, b) => {
          const ta = Date.parse(a.createdAt) || 0;
          const tb = Date.parse(b.createdAt) || 0;
          return ta !== tb ? ta - tb : a.id.localeCompare(b.id);
        });
    }

    if (!customersSnap.empty) {
      result.customers = customersSnap.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          leadId: d.leadId ? String(d.leadId) : undefined,
          name: String(d.name || ''),
          phone: String(d.phone || ''),
          company: String(d.company || ''),
          totalSpentGhs: Number(d.totalSpentGhs) || 0,
          paymentStatus: (d.paymentStatus as Customer['paymentStatus']) || 'Pending',
          firstPurchaseDate: String(d.firstPurchaseDate || ''),
          assignedToId: fallbackProfile.id,
        };
      });
    }

    if (!activitiesSnap.empty) {
      result.activities = activitiesSnap.docs
        .map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            leadId: String(d.leadId || ''),
            leadName: String(d.leadName || ''),
            type: (d.type as Activity['type']) || 'Note',
            summary: String(d.summary || ''),
            nextAction: d.nextAction ? String(d.nextAction) : undefined,
            dueDate: d.dueDate ? String(d.dueDate) : undefined,
            staffName: String(d.staffName || fallbackProfile.name),
            timestamp: toIsoString(d.timestamp),
          };
        })
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    }

    if (!invoicesSnap.empty) {
      result.invoices = invoicesSnap.docs
        .map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            docNumber: String(d.docNumber || ''),
            docType: (d.docType as InvoiceDoc['docType']) || 'Invoice',
            status: (d.status as InvoiceDoc['status']) || 'Draft',
            clientName: String(d.clientName || ''),
            clientCompany: String(d.clientCompany || ''),
            clientPhone: String(d.clientPhone || ''),
            clientEmail: String(d.clientEmail || ''),
            leadId: d.leadId ? String(d.leadId) : undefined,
            customerId: d.customerId ? String(d.customerId) : undefined,
            issueDate: String(d.issueDate || ''),
            dueDate: String(d.dueDate || ''),
            discountGhs: Number(d.discountGhs) || 0,
            vatRate: Number(d.vatRate) || 0,
            notes: String(d.notes || ''),
            lineItems: Array.isArray(d.lineItems) ? d.lineItems : [],
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          };
        })
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
    }

    if (!paymentsSnap.empty) {
      result.payments = paymentsSnap.docs
        .map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            invoiceId: String(d.invoiceId || ''),
            amountGhs: Number(d.amountGhs) || 0,
            method: (d.method as InvoicePayment['method']) || 'MTN MoMo',
            paidDate: String(d.paidDate || ''),
            reference: String(d.reference || ''),
            createdAt: toIsoString(d.createdAt),
          };
        })
        .sort((a, b) => b.paidDate.localeCompare(a.paidDate));
    }

    if (!expensesSnap.empty) {
      result.expenses = expensesSnap.docs
        .map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            category: (d.category as Expense['category']) || 'Other',
            description: String(d.description || ''),
            amountGhs: Number(d.amountGhs) || 0,
            date: String(d.date || ''),
            createdAt: toIsoString(d.createdAt),
          };
        })
        .sort((a, b) => b.date.localeCompare(a.date));
    }

    if (!templatesSnap.empty) {
      result.templates = templatesSnap.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          name: String(d.name || ''),
          category: (d.category as WhatsAppTemplate['category']) || 'General',
          body: String(d.body || ''),
          updatedAt: toIsoString(d.updatedAt),
        };
      });
    }

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, base);
  }
}

function mapPublicInquiry(id: string, data: Record<string, unknown>): PublicInquiryRecord {
  return {
    id,
    fullName: String(data.fullName || ''),
    phone: String(data.phone || ''),
    email: String(data.email || ''),
    company: String(data.company || ''),
    service: String(data.service || ''),
    budgetGhs: Number(data.budgetGhs) || 0,
    location: String(data.location || ''),
    notes: String(data.notes || ''),
    source: String(data.source || 'Website'),
    createdAt: toIsoString(data.createdAt),
  };
}

export async function submitPublicInquiry(input: PublicInquiryInput): Promise<string> {
  const id = `inq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `publicInquiries/${id}`;
  try {
    await setDoc(doc(db, 'publicInquiries', id), {
      fullName: input.fullName.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 40),
      email: input.email.trim().slice(0, 160),
      company: input.company.trim().slice(0, 160),
      service: (input.service.trim() || 'General Inquiry').slice(0, 160),
      budgetGhs: Math.min(100000000, Math.max(0, Number(input.budgetGhs) || 0)),
      location: input.location.trim().slice(0, 160),
      notes: input.notes.trim().slice(0, 1500),
      source: 'Website',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchPublicInquiries(): Promise<PublicInquiryRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'publicInquiries'), limit(50)));
    return snap.docs
      .map((d) => mapPublicInquiry(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'publicInquiries');
  }
}

export function subscribePublicInquiries(
  onUpdate: (items: PublicInquiryRecord[]) => void,
  onError: (error: unknown) => void
): () => void {
  const q = query(collection(db, 'publicInquiries'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapPublicInquiry(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'publicInquiries');
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function deletePublicInquiry(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'publicInquiries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `publicInquiries/${safeId}`);
  }
}

export async function syncWorkspaceSettings(
  uid: string,
  profile: UserProfile,
  services: string[],
  sources: string[],
  stages: string[]
): Promise<void> {
  const path = `workspaces/${uid}`;
  const ref = doc(db, path);
  const fields = buildWorkspaceFields(uid, profile, services, sources, stages);
  try {
    const updateFields = { ...fields };
    delete (updateFields as Record<string, unknown>).ownerId;
    await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
  } catch (error) {
    if (isNotFoundError(error)) {
      try {
        await setDoc(ref, {
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncLead(uid: string, lead: Lead, isNew = false): Promise<void> {
  const id = sanitizeId(lead.id);
  const path = `workspaces/${uid}/leads/${id}`;
  const ref = doc(db, `workspaces/${uid}/leads`, id);
  const fields = buildLeadFields(uid, id, lead);
  if (isNew) {
    try {
      await setDoc(ref, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
  try {
    const updateFields = { ...fields };
    delete (updateFields as Record<string, unknown>).ownerId;
    await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
  } catch (error) {
    if (isNotFoundError(error)) {
      try {
        await setDoc(ref, {
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncCustomer(uid: string, customer: Customer): Promise<void> {
  const id = sanitizeId(customer.id);
  const path = `workspaces/${uid}/customers/${id}`;
  const ref = doc(db, `workspaces/${uid}/customers`, id);
  const fields = buildCustomerFields(uid, id, customer);
  try {
    await setDoc(ref, { ...fields, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncActivity(
  uid: string,
  activity: Activity,
  staffNameFallback: string
): Promise<void> {
  const id = sanitizeId(activity.id);
  const path = `workspaces/${uid}/activities/${id}`;
  const ref = doc(db, `workspaces/${uid}/activities`, id);
  const payload = stripUndefined({
    ownerId: uid,
    id,
    leadId: sanitizeId(activity.leadId || 'general'),
    leadName: (activity.leadName || 'Lead').slice(0, 120),
    type: (activity.type || 'Note').slice(0, 40),
    summary: (activity.summary || 'Activity logged').slice(0, 1000),
    nextAction: activity.nextAction ? activity.nextAction.slice(0, 240) : undefined,
    dueDate: activity.dueDate ? activity.dueDate.slice(0, 20) : undefined,
    staffName: (activity.staffName || staffNameFallback).slice(0, 120),
    timestamp: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncInvoice(
  uid: string,
  invoice: InvoiceDoc,
  isNew = false
): Promise<void> {
  const id = sanitizeId(invoice.id);
  const path = `workspaces/${uid}/invoices/${id}`;
  const ref = doc(db, `workspaces/${uid}/invoices`, id);
  const fields = buildInvoiceFields(uid, id, invoice);
  if (isNew) {
    try {
      await setDoc(ref, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
  try {
    const updateFields = { ...fields };
    delete (updateFields as Record<string, unknown>).ownerId;
    await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
  } catch (error) {
    if (isNotFoundError(error)) {
      try {
        await setDoc(ref, {
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncPayment(uid: string, payment: InvoicePayment): Promise<void> {
  if ((Number(payment.amountGhs) || 0) <= 0) return;
  const id = sanitizeId(payment.id);
  const path = `workspaces/${uid}/payments/${id}`;
  const ref = doc(db, `workspaces/${uid}/payments`, id);
  const payload = stripUndefined({
    ownerId: uid,
    id,
    invoiceId: sanitizeId(payment.invoiceId),
    amountGhs: Math.min(100000000, Number(payment.amountGhs)),
    method: payment.method.slice(0, 40),
    paidDate: (payment.paidDate || '').slice(0, 20),
    reference: (payment.reference || '').slice(0, 120),
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncExpense(uid: string, expense: Expense): Promise<void> {
  if ((Number(expense.amountGhs) || 0) <= 0) return;
  const id = sanitizeId(expense.id);
  const path = `workspaces/${uid}/expenses/${id}`;
  const ref = doc(db, `workspaces/${uid}/expenses`, id);
  const payload = stripUndefined({
    ownerId: uid,
    id,
    category: expense.category.slice(0, 60),
    description: expense.description.slice(0, 240),
    amountGhs: Math.min(100000000, Number(expense.amountGhs)),
    date: (expense.date || '').slice(0, 20),
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncTemplate(
  uid: string,
  template: WhatsAppTemplate
): Promise<void> {
  const id = sanitizeId(template.id);
  const path = `workspaces/${uid}/templates/${id}`;
  const ref = doc(db, `workspaces/${uid}/templates`, id);
  const payload = stripUndefined({
    ownerId: uid,
    id,
    name: template.name.slice(0, 80),
    category: template.category.slice(0, 40),
    body: template.body.slice(0, 1000),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncDeleteDoc(
  uid: string,
  subcollection: 'leads' | 'customers' | 'activities' | 'invoices' | 'payments' | 'expenses' | 'templates',
  rawId: string
): Promise<void> {
  const safeId = sanitizeId(rawId);
  const path = `workspaces/${uid}/${subcollection}/${safeId}`;
  try {
    await deleteDoc(doc(db, `workspaces/${uid}/${subcollection}`, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
