import { AlertCircle, Link2, Search, X } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import type { Lead, LeadSource, LeadStage } from '../types/crm';
import {
  formatGhs,
  getLocalTodayIso,
  isOverdueDate,
  isWithinLastDays,
} from '../utils/format';
import { LeadCard } from './LeadCard';

export type DateFilterOption = 'All' | 'Today' | 'Overdue' | 'This Week' | 'This Month';

interface LeadsKanbanViewProps {
  leads: Lead[];
  stages: LeadStage[];
  sources: LeadSource[];
  ownerName: string;
  searchQuery: string;
  sourceFilter: string;
  stageFilter: string;
  dateFilter: DateFilterOption;
  onSearchChange: (value: string) => void;
  onSourceFilterChange: (value: string) => void;
  onStageFilterChange: (value: string) => void;
  onDateFilterChange: (value: DateFilterOption) => void;
  onClearFilters: () => void;
  onRequestStageMove: (lead: Lead, targetStage: LeadStage) => void;
  onToggleLock: (leadId: string) => void;
  onOpenDetails: (leadId: string) => void;
  onOpenAddLead: () => void;
  onOpenLeadForm: () => void;
  onCopyLeadFormLink: () => void;
  inquiriesError?: string | null;
}

export function LeadsKanbanView({
  leads,
  stages,
  sources,
  ownerName,
  searchQuery,
  sourceFilter,
  stageFilter,
  dateFilter,
  onSearchChange,
  onSourceFilterChange,
  onStageFilterChange,
  onDateFilterChange,
  onClearFilters,
  onRequestStageMove,
  onToggleLock,
  onOpenDetails,
  onOpenAddLead,
  onOpenLeadForm,
  onCopyLeadFormLink,
  inquiriesError = null,
}: LeadsKanbanViewProps) {
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);
  const [dropTargetStage, setDropTargetStage] = useState<LeadStage | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const todayIso = getLocalTodayIso();
  const hasFilters =
    normalizedQuery.length > 0 ||
    sourceFilter !== 'All' ||
    stageFilter !== 'All' ||
    dateFilter !== 'All';

  const allSources = Array.from(new Set([...sources, ...leads.map((l) => l.source)]));

  const filteredLeads = leads.filter((lead) => {
    if (sourceFilter !== 'All' && lead.source !== sourceFilter) return false;
    if (stageFilter !== 'All' && lead.stage !== stageFilter) return false;
    if (dateFilter === 'Today' && lead.nextFollowUpDate !== todayIso) return false;
    if (dateFilter === 'Overdue' && !isOverdueDate(lead.nextFollowUpDate, lead.stage)) {
      return false;
    }
    if (dateFilter === 'This Week' && !isWithinLastDays(lead.createdAt, 7)) return false;
    if (dateFilter === 'This Month' && !isWithinLastDays(lead.createdAt, 30)) return false;

    if (normalizedQuery) {
      const hay = `${lead.fullName} ${lead.phone} ${lead.company}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const handleDragStart = (event: DragEvent<HTMLElement>, leadId: string) => {
    setDraggingLeadId(leadId);
    event.dataTransfer.setData('text/plain', leadId);
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggingLeadId(null);
    setDropTargetStage(null);
  };

  const handleDragOverColumn = (event: DragEvent<HTMLElement>, stage: LeadStage) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dropTargetStage !== stage) {
      setDropTargetStage(stage);
    }
  };

  const handleDropOnColumn = (event: DragEvent<HTMLElement>, targetStage: LeadStage) => {
    event.preventDefault();
    const leadId = event.dataTransfer.getData('text/plain') || draggingLeadId;
    setDraggingLeadId(null);
    setDropTargetStage(null);
    if (!leadId) return;
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.stage === targetStage) return;
    onRequestStageMove(lead, targetStage);
  };

  const visibleStages = stageFilter === 'All' ? stages : stages.filter((s) => s === stageFilter);

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Header & Filter Bar */}
      <div className="mb-5 flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Leads Pipeline
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-slate-600 tabular-nums">
              <span>
                Showing {filteredLeads.length} of {leads.length} leads
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">
                Click any lead to open details, drag cards to move stages
              </span>
              <span className="sm:hidden">Swipe columns or tap a lead for details</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCopyLeadFormLink}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Form Link</span>
            </button>
            <button
              type="button"
              onClick={onOpenLeadForm}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
            >
              <span>Lead Form</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12">
          {/* Search input */}
          <div className="relative col-span-2 sm:col-span-6 lg:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, phone, company"
              aria-label="Search leads by name, phone, or company"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
            />
          </div>

          {/* Source Filter */}
          <select
            value={sourceFilter}
            onChange={(e) => onSourceFilterChange(e.target.value)}
            aria-label="Filter by lead source"
            className="col-span-1 min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:col-span-2 sm:min-h-[40px] lg:col-span-2"
          >
            <option value="All">All sources</option>
            {allSources.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>

          {/* Stage Filter */}
          <select
            value={stageFilter}
            onChange={(e) => onStageFilterChange(e.target.value)}
            aria-label="Filter by stage"
            className="col-span-1 min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:col-span-2 sm:min-h-[40px] lg:col-span-2"
          >
            <option value="All">All stages</option>
            {stages.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>

          {/* Date Filter */}
          <select
            value={dateFilter}
            onChange={(e) => onDateFilterChange(e.target.value as DateFilterOption)}
            aria-label="Filter by date"
            className={`col-span-2 min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px] ${
              hasFilters ? 'sm:col-span-1 lg:col-span-2' : 'sm:col-span-2 lg:col-span-4'
            }`}
          >
            <option value="All">All dates</option>
            <option value="Today">Follow-up today</option>
            <option value="Overdue">Overdue follow-ups</option>
            <option value="This Week">Added this week</option>
            <option value="This Month">Added this month</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              aria-label="Clear filters"
              title="Clear filters"
              className="col-span-2 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 sm:col-span-1 sm:min-h-[40px] lg:col-span-2 lg:px-3.5"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden lg:inline">Clear</span>
            </button>
          )}
        </div>
      </div>

      {inquiriesError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
          <span>{inquiriesError}</span>
        </div>
      )}

      {/* Empty Search Result Banner */}
      {filteredLeads.length === 0 && hasFilters ? (
        <div className="mb-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No leads match your current filters
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your search or switching Source, Stage, or Date filters.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onClearFilters}
              className="min-h-[44px] cursor-pointer rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:min-h-[40px]"
            >
              Clear filters
            </button>
            <button
              type="button"
              onClick={onOpenAddLead}
              className="min-h-[44px] cursor-pointer rounded-lg bg-[#16A34A] px-5 text-sm font-semibold text-white hover:bg-[#15803D] sm:min-h-[40px]"
            >
              Add Lead
            </button>
          </div>
        </div>
      ) : null}

      {/* Kanban Board (Horizontal scroll for All stages, multi-column grid when filtered by a stage) */}
      <div
        className={
          stageFilter !== 'All'
            ? 'pb-6'
            : 'kanban-scroll -mx-4 flex gap-4 overflow-x-auto px-4 pb-6 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8'
        }
        aria-label="Leads Kanban board"
      >
        {visibleStages.map((stage) => {
          const isSingleStageView = stageFilter !== 'All';
          const stageLeads = filteredLeads.filter((l) => l.stage === stage);
          const columnLeads =
            stage === 'New'
              ? [...stageLeads].sort((a, b) => {
                  const ta = Date.parse(a.createdAt) || 0;
                  const tb = Date.parse(b.createdAt) || 0;
                  return ta !== tb ? ta - tb : a.id.localeCompare(b.id);
                })
              : stageLeads;
          const totalInStage = leads.filter((l) => l.stage === stage).length;
          const stageValue = columnLeads.reduce(
            (sum, lead) =>
              sum + (stage === 'Won' ? lead.dealAmountGhs ?? lead.budgetGhs : lead.budgetGhs),
            0
          );
          const isDropActive = dropTargetStage === stage && draggingLeadId !== null;

          const headerAccent =
            stage === 'Won'
              ? 'text-[#15803D]'
              : stage === 'Lost'
              ? 'text-[#DC2626]'
              : 'text-slate-900';

          return (
            <section
              key={stage}
              aria-label={`${stage} stage column`}
              onDragOver={(e) => handleDragOverColumn(e, stage)}
              onDragLeave={() => {
                if (dropTargetStage === stage) setDropTargetStage(null);
              }}
              onDrop={(e) => handleDropOnColumn(e, stage)}
              className={`flex flex-col rounded-2xl transition-all duration-150 ${
                isSingleStageView
                  ? 'w-full p-4 sm:p-5'
                  : 'kanban-column shrink-0 p-3'
              } ${isDropActive ? 'mirror-lane-drop' : 'mirror-lane'}`}
            >
              <div className="mb-1 flex items-baseline justify-between gap-2 px-1">
                <h2 className={`font-display font-bold ${isSingleStageView ? 'text-base' : 'text-sm'} ${headerAccent}`}>
                  {stage}
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {hasFilters && columnLeads.length !== totalInStage
                    ? `${columnLeads.length}/${totalInStage}`
                    : columnLeads.length}
                </span>
              </div>
              <p className="mb-3 px-1 font-mono text-[11px] text-slate-500 tabular-nums">
                {formatGhs(stageValue)}
              </p>

              <div
                className={
                  isSingleStageView
                    ? 'grid min-h-[220px] grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                    : 'flex min-h-[220px] flex-1 flex-col gap-3'
                }
              >
                {columnLeads.length === 0 ? (
                  <div
                    className={`flex items-center justify-center rounded-lg border border-dashed border-slate-200 px-3 py-8 text-center ${
                      isSingleStageView ? 'col-span-full min-h-[180px]' : 'flex-1'
                    }`}
                  >
                    <p className="text-xs text-slate-400">
                      {isDropActive ? `Drop to move to ${stage}` : 'No leads here'}
                    </p>
                  </div>
                ) : (
                  columnLeads.map((lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      stages={stages}
                      ownerName={ownerName}
                      isDragging={draggingLeadId === lead.id}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onStageSelect={onRequestStageMove}
                      onToggleLock={onToggleLock}
                      onOpenDetails={onOpenDetails}
                    />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
