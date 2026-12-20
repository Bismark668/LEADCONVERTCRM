export type CoreLeadStage =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Proposal Sent'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export type LeadStage = string;

export type LeadSource = string;

export type LeadScore = 'Hot' | 'Warm' | 'Cold';

export type LostReason =
  | 'Too Expensive'
  | 'No Response'
  | 'Chose Competitor'
  | 'Not Ready Yet'
  | 'Invalid Lead';

export type PaymentStatus = 'Paid' | 'Deposit Paid' | 'Pending';

export type ActivityType =
  | 'Call'
  | 'WhatsApp'
  | 'Email'
  | 'Meeting'
  | 'Follow-up'
  | 'Note'
  | 'Stage Change'
  | 'New Lead';

export type InvoiceDocType = 'Quote' | 'Invoice';

export type InvoiceStatus = 'Draft' | 'Sent' | 'Partial' | 'Paid';

export type PaymentMethod =
  | 'MTN MoMo'
  | 'Telecel Cash'
  | 'AT Money'
  | 'Bank Transfer'
  | 'Cash'
  | 'Card';

export type ExpenseCategory =
  | 'Ad Spend'
  | 'Freelancer'
  | 'Software'
  | 'Transport'
  | 'Office'
  | 'Other';

export type TemplateCategory =
  | 'Intro'
  | 'Follow-up'
  | 'Proposal'
  | 'Payment'
  | 'General';

export type SyncState = 'idle' | 'syncing' | 'synced' | 'error';

export interface UserProfile {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  businessName: string;
  location: string;
  avatarUrl: string;
  tinNumber?: string;
  paymentInstructions?: string;
}

export interface Lead {
  id: string;
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  company: string;
  service: string;
  source: LeadSource;
  budgetGhs: number;
  location: string;
  assignedToId: string;
  stage: LeadStage;
  score: LeadScore;
  nextFollowUpDate: string; // YYYY-MM-DD
  nextAction: string;
  notes: string;
  dealAmountGhs?: number;
  paymentStatus?: PaymentStatus;
  lostReason?: LostReason;
  lostNotes?: string;
  isLocked?: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Customer {
  id: string;
  leadId?: string;
  name: string;
  phone: string;
  company: string;
  totalSpentGhs: number;
  paymentStatus: PaymentStatus;
  firstPurchaseDate: string; // YYYY-MM-DD
  assignedToId: string;
}

export interface Activity {
  id: string;
  leadId: string;
  leadName: string;
  type: ActivityType;
  summary: string;
  nextAction?: string;
  dueDate?: string; // YYYY-MM-DD
  staffName: string;
  timestamp: string; // ISO string
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPriceGhs: number;
}

export interface InvoiceDoc {
  id: string;
  docNumber: string;
  docType: InvoiceDocType;
  status: InvoiceStatus;
  clientName: string;
  clientCompany: string;
  clientPhone: string;
  clientEmail: string;
  leadId?: string;
  customerId?: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  discountGhs: number;
  vatRate: number; // e.g., 0 or 15
  notes: string;
  lineItems: InvoiceLineItem[];
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface InvoicePayment {
  id: string;
  invoiceId: string;
  amountGhs: number;
  method: PaymentMethod;
  paidDate: string; // YYYY-MM-DD
  reference: string;
  createdAt: string; // ISO string
}

export interface Expense {
  id: string;
  category: ExpenseCategory;
  description: string;
  amountGhs: number;
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO string
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  body: string;
  updatedAt: string; // ISO string
}

export interface PublicInquiryInput {
  fullName: string;
  phone: string;
  email: string;
  company: string;
  service: string;
  budgetGhs: number;
  location: string;
  notes: string;
}

export interface PublicInquiryRecord extends PublicInquiryInput {
  id: string;
  source: string;
  createdAt: string;
}

export interface NewLeadInput {
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  company: string;
  service: string;
  source: LeadSource;
  budgetGhs: number;
  location: string;
  assignedToId: string;
  score: LeadScore;
  notes: string;
  nextFollowUpDate: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}

export const PROTECTED_STAGES: string[] = ['New', 'Won', 'Lost'];

export const DEFAULT_STAGES: LeadStage[] = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Won',
  'Lost',
];

export const DEFAULT_SOURCES: LeadSource[] = [
  'WhatsApp',
  'Instagram',
  'Referral',
  'Walk-in',
  'Website',
];

export const DEFAULT_SERVICES: string[] = [
  'Website Design & Redesign',
  'Social Media Management',
  'Google & Meta Ads',
  'E-commerce Store Setup',
  'SEO & Local Search',
  'Brand Identity & Content',
];

export const LEAD_SCORES: LeadScore[] = ['Hot', 'Warm', 'Cold'];

export const LOST_REASONS: LostReason[] = [
  'Too Expensive',
  'No Response',
  'Chose Competitor',
  'Not Ready Yet',
  'Invalid Lead',
];

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'Paid',
  'Deposit Paid',
  'Pending',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'MTN MoMo',
  'Telecel Cash',
  'AT Money',
  'Bank Transfer',
  'Cash',
  'Card',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Ad Spend',
  'Freelancer',
  'Software',
  'Transport',
  'Office',
  'Other',
];

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Intro',
  'Follow-up',
  'Proposal',
  'Payment',
  'General',
];

export const LOGGABLE_ACTIVITY_TYPES: ActivityType[] = [
  'Call',
  'WhatsApp',
  'Email',
  'Meeting',
  'Follow-up',
  'Note',
];

export const ALL_ACTIVITY_TYPES: ActivityType[] = [
  'Call',
  'WhatsApp',
  'Email',
  'Meeting',
  'Follow-up',
  'Note',
  'Stage Change',
  'New Lead',
];

export const SCORE_FOLLOW_UP_DAYS: Record<LeadScore, number> = {
  Hot: 1,
  Warm: 3,
  Cold: 7,
};

export const SCORE_FOLLOW_UP_HINT: Record<LeadScore, string> = {
  Hot: 'Follow up in 24h',
  Warm: 'Follow up in 3 days',
  Cold: 'Follow up in 7 days',
};
