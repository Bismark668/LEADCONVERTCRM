/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivitiesView } from './components/ActivitiesView';
import { AddLeadModal } from './components/AddLeadModal';
import { AuthGateModal } from './components/AuthGateModal';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FinancesView } from './components/FinancesView';
import { Header, type ActiveScreen } from './components/Header';
import { InvoiceDocumentModal } from './components/InvoiceDocumentModal';
import { InvoiceEditorModal } from './components/InvoiceEditorModal';
import { LeadDetailsView } from './components/LeadDetailsView';
import { LeadsKanbanView, type DateFilterOption } from './components/LeadsKanbanView';
import { LostModal } from './components/LostModal';
import { PublicLeadCaptureView } from './components/PublicLeadCaptureView';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { ToastStack } from './components/Toast';
import { WhatsAppTemplatePicker } from './components/WhatsAppTemplatePicker';
import { WonModal } from './components/WonModal';
import { extractErrorMessage, useCloudAuth } from './hooks/useCloudAuth';
import { useCrmStore } from './hooks/useCrmStore';
import {
  deletePublicInquiry,
  pullWorkspaceSnapshot,
  pushWorkspaceSnapshot,
  submitPublicInquiry,
  subscribePublicInquiries,
  syncLead,
} from './services/cloudSync';
import type {
  InvoiceDoc,
  InvoiceDocType,
  Lead,
  LeadSource,
  LeadStage,
  PublicInquiryRecord,
} from './types/crm';

const SCREEN_LABEL: Record<Exclude<ActiveScreen, 'lead-details'>, string> = {
  dashboard: 'Dashboard',
  leads: 'Leads',
  customers: 'Customers',
  finances: 'Finances',
  activities: 'Activities',
  reports: 'Reports',
  settings: 'Settings',
};

function isIntakeUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('intake') === '1' || window.location.hash === '#intake';
}

export default function App() {
  const cloudAuth = useCloudAuth();
  const [cloudWorkspaceReady, setCloudWorkspaceReady] = useState(false);
  const [inquiriesError, setInquiriesError] = useState<string | null>(null);
  const autoPulledUidRef = useRef<string | null>(null);
  const processingInquiryIdsRef = useRef<Set<string>>(new Set());

  const {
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
  } = useCrmStore({
    uid: cloudAuth.isVerifiedUser ? cloudAuth.user?.uid ?? null : null,
    enabled: cloudWorkspaceReady,
    onSynced: cloudAuth.markSynced,
    onError: cloudAuth.markSyncError,
  });

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const getSnapshotRef = useRef(getSnapshot);
  getSnapshotRef.current = getSnapshot;

  const submitIntakeLeadRef = useRef(submitIntakeLead);
  submitIntakeLeadRef.current = submitIntakeLead;

  const handlePushToCloud = useCallback(async () => {
    const uid = cloudAuth.user?.uid;
    if (!uid || !cloudAuth.isVerifiedUser) return;
    cloudAuth.markSyncing();
    try {
      await pushWorkspaceSnapshot(uid, getSnapshotRef.current());
      setCloudWorkspaceReady(true);
      cloudAuth.markSynced();
      showToast('All CRM data synced to Cloud.');
    } catch (error) {
      cloudAuth.markSyncError(error);
      showToast('Cloud sync failed. Check Settings for details.', 'error');
    }
  }, [cloudAuth, showToast]);

  const handlePullFromCloud = useCallback(async () => {
    const uid = cloudAuth.user?.uid;
    if (!uid || !cloudAuth.isVerifiedUser) return;
    cloudAuth.markSyncing();
    try {
      const remote = await pullWorkspaceSnapshot(uid, profileRef.current);
      if (remote) {
        applyCloudSnapshot(remote);
        setCloudWorkspaceReady(true);
        cloudAuth.markSynced();
        showToast('Loaded latest CRM data from Cloud.');
      } else {
        await pushWorkspaceSnapshot(uid, getSnapshotRef.current());
        setCloudWorkspaceReady(true);
        cloudAuth.markSynced();
        showToast('Cloud workspace initialized and synced automatically.');
      }
    } catch (error) {
      cloudAuth.markSyncError(error);
      showToast('Could not sync cloud data.', 'error');
    }
  }, [applyCloudSnapshot, cloudAuth, showToast]);

  // Automatic sync on sign-in: pull existing cloud workspace, or auto-push local data on first sign-in.
  useEffect(() => {
    const uid = cloudAuth.user?.uid ?? null;
    if (!cloudAuth.authReady || !uid || !cloudAuth.isVerifiedUser) {
      setCloudWorkspaceReady(false);
      autoPulledUidRef.current = null;
      setInquiriesError(null);
      processingInquiryIdsRef.current = new Set();
      return;
    }
    if (autoPulledUidRef.current === uid) return;
    autoPulledUidRef.current = uid;

    cloudAuth.markSyncing();
    pullWorkspaceSnapshot(uid, profileRef.current)
      .then(async (remote) => {
        if (remote) {
          applyCloudSnapshot(remote);
          setCloudWorkspaceReady(true);
          cloudAuth.markSynced();
        } else {
          await pushWorkspaceSnapshot(uid, getSnapshotRef.current());
          setCloudWorkspaceReady(true);
          cloudAuth.markSynced();
        }
      })
      .catch((error) => {
        cloudAuth.markSyncError(error);
      });
  }, [
    applyCloudSnapshot,
    cloudAuth.authReady,
    cloudAuth.isVerifiedUser,
    cloudAuth.markSynced,
    cloudAuth.markSyncError,
    cloudAuth.markSyncing,
    cloudAuth.user?.uid,
  ]);

  // Automatically route every shared form submission straight into the New leads column and sync to Firestore.
  useEffect(() => {
    const uid = cloudAuth.user?.uid ?? null;
    if (!cloudAuth.authReady || !cloudAuth.isVerifiedAdmin || !uid || !cloudWorkspaceReady) {
      return;
    }
    setInquiriesError(null);
    const unsubscribe = subscribePublicInquiries(
      (items) => {
        if (items.length === 0) return;
        const ordered = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        for (const inq of ordered) {
          if (processingInquiryIdsRef.current.has(inq.id)) continue;
          processingInquiryIdsRef.current.add(inq.id);

          const safeSuffix = inq.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 110);
          const customId = `lead-${safeSuffix || Date.now()}`;
          const createdLead = submitIntakeLeadRef.current(inq, {
            customId,
            skipCloudSync: true,
            createdAt: inq.createdAt,
          });

          void syncLead(uid, createdLead, true)
            .then(() => deletePublicInquiry(inq.id))
            .then(() => {
              setInquiriesError(null);
            })
            .catch((error) => {
              processingInquiryIdsRef.current.delete(inq.id);
              setInquiriesError(
                `Could not finish saving web lead "${inq.fullName}" to cloud: ${extractErrorMessage(error)}`
              );
            });
        }
      },
      (error) => {
        setInquiriesError(extractErrorMessage(error));
      }
    );
    return unsubscribe;
  }, [cloudAuth.authReady, cloudAuth.isVerifiedAdmin, cloudAuth.user?.uid, cloudWorkspaceReady]);

  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('dashboard');
  const [previousScreen, setPreviousScreen] =
    useState<Exclude<ActiveScreen, 'lead-details'>>('leads');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<DateFilterOption>('All');

  const [pendingWonLead, setPendingWonLead] = useState<Lead | null>(null);
  const [pendingLostLead, setPendingLostLead] = useState<Lead | null>(null);

  // Tier 1: Quote / Invoice & Payment Modals
  const [isInvoiceEditorOpen, setIsInvoiceEditorOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceDoc | null>(null);
  const [defaultDocType, setDefaultDocType] = useState<InvoiceDocType>('Invoice');
  const [prefillDocLead, setPrefillDocLead] = useState<Lead | null>(null);
  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null);
  const [viewingReceiptPaymentId, setViewingReceiptPaymentId] = useState<string | null>(null);
  const [paymentModalInvoiceId, setPaymentModalInvoiceId] = useState<string | null>(null);

  // Tier 2: WhatsApp Template Picker & Public Lead Form
  const [templateLead, setTemplateLead] = useState<Lead | null>(null);
  const [showPublicForm, setShowPublicForm] = useState<boolean>(() => isIntakeUrl());
  const [isPreviewingForm, setIsPreviewingForm] = useState(false);

  const selectedLead = selectedLeadId
    ? leads.find((l) => l.id === selectedLeadId) ?? null
    : null;
  const viewingInvoice = viewingInvoiceId
    ? invoices.find((inv) => inv.id === viewingInvoiceId) ?? null
    : null;
  const paymentModalInvoice = paymentModalInvoiceId
    ? invoices.find((inv) => inv.id === paymentModalInvoiceId) ?? null
    : null;

  const handleNavigate = (screen: ActiveScreen) => {
    setActiveScreen(screen);
    if (screen !== 'lead-details') {
      setSelectedLeadId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLeadDetails = (leadId: string) => {
    if (activeScreen !== 'lead-details') {
      setPreviousScreen(activeScreen);
    }
    setSelectedLeadId(leadId);
    setActiveScreen('lead-details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestStageMove = (lead: Lead, targetStage: LeadStage) => {
    if (lead.stage === targetStage) return;
    if (lead.stage === 'Won' && lead.isLocked) return;
    if (targetStage === 'Won') {
      setPendingWonLead(lead);
      return;
    }
    if (targetStage === 'Lost') {
      setPendingLostLead(lead);
      return;
    }
    moveLeadStage(lead.id, targetStage);
  };

  const handleFilterBySourceFromDashboard = (source: LeadSource) => {
    setSearchQuery('');
    setStageFilter('All');
    setDateFilter('All');
    setSourceFilter(source);
    handleNavigate('leads');
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSourceFilter('All');
    setStageFilter('All');
    setDateFilter('All');
  };

  const handleOpenAddLead = () => {
    setEditingLead(null);
    setIsAddLeadOpen(true);
  };

  const handleOpenEditLead = (lead: Lead) => {
    setEditingLead(lead);
    setIsAddLeadOpen(true);
  };

  const handleOpenCreateDoc = (docType: InvoiceDocType, lead?: Lead) => {
    setEditingInvoice(null);
    setDefaultDocType(docType);
    setPrefillDocLead(lead ?? null);
    setIsInvoiceEditorOpen(true);
  };

  const handleOpenEditDoc = (doc: InvoiceDoc) => {
    setViewingInvoiceId(null);
    setEditingInvoice(doc);
    setDefaultDocType(doc.docType);
    setPrefillDocLead(null);
    setIsInvoiceEditorOpen(true);
  };

  const handleViewDoc = (doc: InvoiceDoc, receiptPaymentId?: string | null) => {
    setViewingInvoiceId(doc.id);
    setViewingReceiptPaymentId(receiptPaymentId ?? null);
  };

  const handleCopyLeadFormLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?intake=1`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Lead capture form link copied to clipboard.');
    } catch {
      showToast(url, 'info');
    }
  };

  if (showPublicForm) {
    return (
      <ErrorBoundary>
        <PublicLeadCaptureView
          profile={profile}
          services={services}
          isPreview={isPreviewingForm}
          onExitPreview={() => {
            setShowPublicForm(false);
            setIsPreviewingForm(false);
          }}
          onSubmitInquiry={async (input) => {
            if (isPreviewingForm) {
              submitIntakeLead(input);
              return;
            }
            await submitPublicInquiry(input);
          }}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </ErrorBoundary>
    );
  }

  if (!cloudAuth.user) {
    return (
      <ErrorBoundary>
        <AuthGateModal
          isSigningIn={cloudAuth.isSigningIn}
          authError={cloudAuth.authError}
          onSignInGoogle={cloudAuth.signIn}
          onSignInEmail={cloudAuth.signInEmail}
          onSignUpEmail={cloudAuth.signUpEmail}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div id="app-shell" className="min-h-screen overflow-x-clip bg-transparent text-slate-900">
        <Header
          activeScreen={activeScreen}
          profile={profile}
          onNavigate={handleNavigate}
          onAddLead={handleOpenAddLead}
          onSignOut={cloudAuth.signOut}
        />

        {activeScreen === 'dashboard' && (
          <DashboardView
            profile={profile}
            sources={sources}
            leads={leads}
            customers={customers}
            activities={activities}
            invoices={invoices}
            payments={payments}
            onFilterBySource={handleFilterBySourceFromDashboard}
            onOpenLeads={() => handleNavigate('leads')}
            onOpenFinances={() => handleNavigate('finances')}
            onOpenLeadDetails={handleOpenLeadDetails}
            onOpenSettings={() => handleNavigate('settings')}
            onOpenTemplates={(lead) => setTemplateLead(lead)}
          />
        )}

        {activeScreen === 'leads' && (
          <LeadsKanbanView
            leads={leads}
            stages={stages}
            sources={sources}
            ownerName={profile.name}
            searchQuery={searchQuery}
            sourceFilter={sourceFilter}
            stageFilter={stageFilter}
            dateFilter={dateFilter}
            onSearchChange={setSearchQuery}
            onSourceFilterChange={setSourceFilter}
            onStageFilterChange={setStageFilter}
            onDateFilterChange={setDateFilter}
            onClearFilters={handleClearFilters}
            onRequestStageMove={handleRequestStageMove}
            onToggleLock={toggleLeadLock}
            onOpenDetails={handleOpenLeadDetails}
            onOpenAddLead={handleOpenAddLead}
            onOpenLeadForm={() => {
              setIsPreviewingForm(true);
              setShowPublicForm(true);
            }}
            onCopyLeadFormLink={handleCopyLeadFormLink}
            inquiriesError={inquiriesError}
          />
        )}

        {activeScreen === 'lead-details' && selectedLead && (
          <LeadDetailsView
            lead={selectedLead}
            stages={stages}
            profile={profile}
            activities={activities}
            invoices={invoices}
            payments={payments}
            linkedCustomer={customers.find((c) => c.leadId === selectedLead.id)}
            backLabel={SCREEN_LABEL[previousScreen]}
            onBack={() => handleNavigate(previousScreen)}
            onEditLead={handleOpenEditLead}
            onRequestStageMove={handleRequestStageMove}
            onToggleLock={toggleLeadLock}
            onConvertToCustomer={convertLeadToCustomer}
            onOpenCustomers={() => handleNavigate('customers')}
            onCreateDocForLead={(lead, docType) => handleOpenCreateDoc(docType, lead)}
            onViewDoc={handleViewDoc}
            onRecordPayment={(doc) => setPaymentModalInvoiceId(doc.id)}
            onOpenTemplates={(lead) => setTemplateLead(lead)}
            onLogActivity={logActivity}
            onUpdateFollowUp={updateFollowUp}
          />
        )}

        {activeScreen === 'customers' && (
          <CustomersView
            customers={customers}
            leads={leads}
            activities={activities}
            profile={profile}
            onOpenLeadDetails={handleOpenLeadDetails}
          />
        )}

        {activeScreen === 'finances' && (
          <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <FinancesView
              invoices={invoices}
              payments={payments}
              expenses={expenses}
              onCreateDoc={(docType) => handleOpenCreateDoc(docType)}
              onViewDoc={handleViewDoc}
              onRecordPayment={(doc) => setPaymentModalInvoiceId(doc.id)}
              onConvertQuote={(quoteId) => {
                const created = convertQuoteToInvoice(quoteId);
                if (created) handleViewDoc(created);
              }}
              onDeleteDoc={deleteInvoice}
              onAddExpense={addExpense}
              onDeleteExpense={deleteExpense}
            />
          </main>
        )}

        {activeScreen === 'activities' && (
          <ActivitiesView
            leads={leads}
            activities={activities}
            profile={profile}
            onLogActivity={logActivity}
            onMarkFollowUpDone={markFollowUpDone}
            onOpenLeadDetails={handleOpenLeadDetails}
          />
        )}

        {activeScreen === 'reports' && (
          <ReportsView
            profile={profile}
            sources={sources}
            leads={leads}
            customers={customers}
          />
        )}

        {activeScreen === 'settings' && (
          <SettingsView
            profile={profile}
            services={services}
            sources={sources}
            stages={stages}
            templates={templates}
            onUpdateProfile={updateProfile}
            onAddService={addService}
            onUpdateService={updateService}
            onDeleteService={deleteService}
            onAddSource={addSource}
            onUpdateSource={updateSource}
            onDeleteSource={deleteSource}
            onAddStage={addStage}
            onRenameStage={renameStage}
            onMoveStageOrder={moveStageOrder}
            onDeleteStage={deleteStage}
            onAddTemplate={addTemplate}
            onUpdateTemplate={updateTemplate}
            onDeleteTemplate={deleteTemplate}
            onOpenLeadForm={() => {
              setIsPreviewingForm(true);
              setShowPublicForm(true);
            }}
            onCopyLeadFormLink={handleCopyLeadFormLink}
            onResetSampleData={resetSampleData}
            cloudSync={{
              authReady: cloudAuth.authReady,
              user: cloudAuth.user,
              isVerifiedUser: cloudAuth.isVerifiedUser,
              isVerifiedAdmin: cloudAuth.isVerifiedAdmin,
              isSigningIn: cloudAuth.isSigningIn,
              authError: cloudAuth.authError,
              syncStatus: cloudAuth.syncStatus,
              syncError: cloudAuth.syncError,
              lastSyncedAt: cloudAuth.lastSyncedAt,
              quotaExceeded: cloudAuth.quotaExceeded,
              inquiriesError,
              onSignIn: cloudAuth.signIn,
              onSignOut: cloudAuth.signOut,
              onPushToCloud: handlePushToCloud,
              onPullFromCloud: handlePullFromCloud,
            }}
          />
        )}

        <AddLeadModal
          isOpen={isAddLeadOpen}
          editingLead={editingLead}
          profile={profile}
          services={services}
          sources={sources}
          findDuplicateByPhone={findDuplicateByPhone}
          onClose={() => {
            setIsAddLeadOpen(false);
            setEditingLead(null);
          }}
          onSubmit={(input, editingLeadId) => {
            if (editingLeadId) {
              updateLead(editingLeadId, input);
            } else {
              addLead(input);
            }
          }}
        />

        <WonModal
          lead={pendingWonLead}
          onCancel={() => setPendingWonLead(null)}
          onConfirm={(leadId, dealAmountGhs, paymentStatus) => {
            markLeadWon(leadId, dealAmountGhs, paymentStatus);
            setPendingWonLead(null);
          }}
        />

        <LostModal
          lead={pendingLostLead}
          onCancel={() => setPendingLostLead(null)}
          onConfirm={(leadId, reason, notes) => {
            markLeadLost(leadId, reason, notes);
            setPendingLostLead(null);
          }}
        />

        <InvoiceEditorModal
          isOpen={isInvoiceEditorOpen}
          initialDoc={editingInvoice}
          defaultType={defaultDocType}
          prefillLead={prefillDocLead}
          existingDocs={invoices}
          leads={leads}
          customers={customers}
          services={services}
          onClose={() => {
            setIsInvoiceEditorOpen(false);
            setEditingInvoice(null);
            setPrefillDocLead(null);
          }}
          onSave={(input) => {
            const saved = saveInvoice(input);
            handleViewDoc(saved);
          }}
        />

        <InvoiceDocumentModal
          invoice={viewingInvoice}
          payments={payments}
          profile={profile}
          initialReceiptPaymentId={viewingReceiptPaymentId}
          onClose={() => {
            setViewingInvoiceId(null);
            setViewingReceiptPaymentId(null);
          }}
          onEdit={handleOpenEditDoc}
          onMarkSent={markInvoiceSent}
          onConvertToInvoice={(quoteId) => {
            const created = convertQuoteToInvoice(quoteId);
            if (created) handleViewDoc(created);
          }}
          onRecordPayment={(doc) => setPaymentModalInvoiceId(doc.id)}
          onDeletePayment={deletePayment}
          onPdfDownloaded={(filename) => showToast(`Downloaded ${filename}`)}
        />

        <RecordPaymentModal
          invoice={paymentModalInvoice}
          payments={payments}
          onClose={() => setPaymentModalInvoiceId(null)}
          onRecord={(input, openReceipt) => {
            const createdPayment = recordInvoicePayment(input);
            if (createdPayment && openReceipt) {
              setViewingInvoiceId(input.invoiceId);
              setViewingReceiptPaymentId(createdPayment.id);
            }
          }}
        />

        <WhatsAppTemplatePicker
          lead={templateLead}
          templates={templates}
          profile={profile}
          onClose={() => setTemplateLead(null)}
          onSent={(leadId, templateName) => {
            logActivity({
              leadId,
              type: 'WhatsApp',
              summary: `Sent WhatsApp quick-reply template: ${templateName}`,
            });
          }}
        />

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </ErrorBoundary>
  );
}
