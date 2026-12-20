import {
  Banknote,
  Briefcase,
  CalendarClock,
  Flame,
  Lock,
  Phone,
  Snowflake,
  Sun,
  Unlock,
  UserRound,
} from 'lucide-react';
import type { DragEvent } from 'react';
import type { Lead, LeadStage } from '../types/crm';
import { formatGhs, formatShortDate, isOverdueDate } from '../utils/format';

interface LeadCardProps {
  lead: Lead;
  stages: LeadStage[];
  ownerName: string;
  isDragging: boolean;
  onDragStart: (event: DragEvent<HTMLElement>, leadId: string) => void;
  onDragEnd: () => void;
  onStageSelect: (lead: Lead, nextStage: LeadStage) => void;
  onToggleLock: (leadId: string) => void;
  onOpenDetails: (leadId: string) => void;
}

const SCORE_TEXT_CLASS: Record<Lead['score'], string> = {
  Hot: 'text-[#DC2626] font-semibold',
  Warm: 'text-[#D97706] font-semibold',
  Cold: 'text-slate-500 font-medium',
};

export function LeadCard({
  lead,
  stages,
  ownerName,
  isDragging,
  onDragStart,
  onDragEnd,
  onStageSelect,
  onToggleLock,
  onOpenDetails,
}: LeadCardProps) {
  const overdue = isOverdueDate(lead.nextFollowUpDate, lead.stage);
  const locked = lead.stage === 'Won' && Boolean(lead.isLocked);

  return (
    <article
      draggable={!locked}
      onDragStart={(e) => {
        if (locked) {
          e.preventDefault();
          return;
        }
        onDragStart(e, lead.id);
      }}
      onDragEnd={onDragEnd}
      className={`rounded-2xl p-4 ${
        locked
          ? 'mirror-card-locked cursor-default'
          : 'mirror-card mirror-card-interactive cursor-grab active:cursor-grabbing'
      } ${isDragging ? 'scale-[0.98] opacity-55 shadow-lg' : ''}`}
    >
      {/* Quiet unboxed metadata line */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-1.5 truncate">
          <span className={`inline-flex items-center gap-1 ${SCORE_TEXT_CLASS[lead.score]}`}>
            {lead.score === 'Hot' ? (
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            ) : lead.score === 'Warm' ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {lead.score}
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="truncate text-slate-500">{lead.source}</span>
        </div>

        {lead.stage === 'Won' && (
          <button
            type="button"
            onClick={() => onToggleLock(lead.id)}
            title={locked ? 'Unlock to edit or move this Won lead' : 'Lock this Won lead'}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            {locked ? (
              <>
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unlock</span>
              </>
            ) : (
              <>
                <Unlock className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                <span>Lock</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Primary Identity (clickable to open Lead Details) */}
      <button
        type="button"
        onClick={() => onOpenDetails(lead.id)}
        className="mt-2 block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <h3 className="font-display text-[15px] font-semibold leading-snug text-slate-900 hover:text-[#15803D] hover:underline">
          {lead.fullName}
        </h3>
        <p className="truncate text-sm text-slate-600">{lead.company}</p>
      </button>

      {/* Core Details */}
      <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="inline-flex shrink-0 items-center gap-1 text-slate-500">
            <Phone className="h-3 w-3 text-slate-400" aria-hidden="true" />
            Phone
          </dt>
          <dd className="min-w-0 truncate font-mono text-slate-800 tabular-nums">{lead.phone}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="inline-flex shrink-0 items-center gap-1 text-slate-500">
            <Briefcase className="h-3 w-3 text-slate-400" aria-hidden="true" />
            Service
          </dt>
          <dd className="min-w-0 truncate text-right font-medium text-slate-800" title={lead.service}>
            {lead.service}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="inline-flex shrink-0 items-center gap-1 text-slate-500">
            <Banknote className="h-3 w-3 text-slate-400" aria-hidden="true" />
            {lead.stage === 'Won' ? 'Deal' : 'Budget'}
          </dt>
          <dd className="min-w-0 font-mono font-semibold text-slate-900 tabular-nums">
            {formatGhs(lead.stage === 'Won' ? lead.dealAmountGhs ?? lead.budgetGhs : lead.budgetGhs)}
          </dd>
        </div>
        {lead.stage === 'Won' && lead.paymentStatus && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="shrink-0 text-slate-500">Payment</dt>
            <dd className="min-w-0 truncate font-semibold text-[#15803D]">{lead.paymentStatus}</dd>
          </div>
        )}
        {lead.stage === 'Lost' && lead.lostReason && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="shrink-0 text-slate-500">Reason</dt>
            <dd className="min-w-0 truncate text-right font-semibold text-[#DC2626]">{lead.lostReason}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <dt className="inline-flex shrink-0 items-center gap-1 text-slate-500">
            <UserRound className="h-3 w-3 text-slate-400" aria-hidden="true" />
            Owner
          </dt>
          <dd className="min-w-0 truncate text-right text-slate-800">{ownerName}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="inline-flex shrink-0 items-center gap-1 text-slate-500">
            <CalendarClock
              className={`h-3 w-3 ${overdue ? 'text-[#DC2626]' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            Follow-up
          </dt>
          <dd
            className={`min-w-0 truncate font-mono tabular-nums ${
              overdue ? 'font-semibold text-[#DC2626]' : 'text-slate-800'
            }`}
          >
            {overdue
              ? `Overdue · ${formatShortDate(lead.nextFollowUpDate)}`
              : formatShortDate(lead.nextFollowUpDate)}
          </dd>
        </div>
      </dl>

      {/* Mobile & keyboard accessible inline stage selector + Details link */}
      <div className="mt-3 space-y-2 pt-2">
        <label htmlFor={`stage-${lead.id}`} className="sr-only">
          Stage for {lead.fullName}
        </label>
        <select
          id={`stage-${lead.id}`}
          value={lead.stage}
          disabled={locked}
          onChange={(e) => onStageSelect(lead, e.target.value)}
          className="min-h-[44px] w-full cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-[#16A34A] focus:bg-white disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[38px]"
        >
          {stages.map((stage) => (
            <option key={stage} value={stage}>
              Stage: {stage}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => onOpenDetails(lead.id)}
          className="w-full cursor-pointer py-1 text-center text-xs font-semibold text-[#15803D] transition-colors hover:underline"
        >
          View Details
        </button>
      </div>
    </article>
  );
}
