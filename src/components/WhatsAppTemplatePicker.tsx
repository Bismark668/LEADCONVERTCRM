import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, X } from 'lucide-react';
import type { Lead, UserProfile, WhatsAppTemplate } from '../types/crm';
import {
  fillWhatsAppTemplate,
  formatGhs,
  toWhatsAppCustomUrl,
} from '../utils/format';

interface WhatsAppTemplatePickerProps {
  lead: Lead | null;
  templates: WhatsAppTemplate[];
  profile: UserProfile;
  docNumber?: string;
  customAmountGhs?: number;
  onClose: () => void;
  onSent: (leadId: string, templateName: string, messageText: string) => void;
}

export function WhatsAppTemplatePicker({
  lead,
  templates,
  profile,
  docNumber,
  customAmountGhs,
  onClose,
  onSent,
}: WhatsAppTemplatePickerProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) ?? templates[0] ?? null,
    [selectedId, templates]
  );

  useEffect(() => {
    if (!lead || templates.length === 0) return;
    const first = templates[0];
    setSelectedId(first.id);
    setMessageText(
      fillWhatsAppTemplate(first.body, {
        firstName: lead.fullName.split(' ')[0] || lead.fullName,
        fullName: lead.fullName,
        company: lead.company,
        service: lead.service,
        amount: formatGhs(customAmountGhs ?? lead.dealAmountGhs ?? lead.budgetGhs),
        businessName: profile.businessName,
        adminPhone: profile.phone,
        docNumber,
      })
    );
    setCopied(false);
  }, [customAmountGhs, docNumber, lead, profile.businessName, profile.phone, templates]);

  if (!lead) return null;

  const handleSelectTemplate = (tpl: WhatsAppTemplate) => {
    setSelectedId(tpl.id);
    setMessageText(
      fillWhatsAppTemplate(tpl.body, {
        firstName: lead.fullName.split(' ')[0] || lead.fullName,
        fullName: lead.fullName,
        company: lead.company,
        service: lead.service,
        amount: formatGhs(customAmountGhs ?? lead.dealAmountGhs ?? lead.budgetGhs),
        businessName: profile.businessName,
        adminPhone: profile.phone,
        docNumber,
      })
    );
    setCopied(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const waHref = toWhatsAppCustomUrl(
    lead.whatsapp || lead.phone,
    messageText,
    profile.phone
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-0 sm:p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-template-title"
    >
      <div className="mirror-modal modal-sheet flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="wa-template-title"
                className="font-display text-base font-bold text-slate-900"
              >
                WhatsApp Quick-Reply
              </h2>
              <p className="text-xs text-slate-500">
                To {lead.fullName} · {lead.whatsapp || lead.phone || profile.phone}
                {profile.phone ? ` · From ${profile.phone}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close templates"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Choose Template
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    activeTemplate?.id === tpl.id
                      ? 'border-emerald-500 bg-emerald-50/80'
                      : 'border-slate-200 bg-white/80 hover:border-emerald-300'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">{tpl.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{tpl.category}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="wa-message-preview"
                className="text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Message Preview (Editable)
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <textarea
              id="wa-message-preview"
              rows={5}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200/70 bg-slate-50/80 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              onSent(lead.id, activeTemplate?.name || 'Quick Reply', messageText);
              onClose();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Open in WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
