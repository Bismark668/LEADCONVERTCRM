import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  Send,
} from 'lucide-react';
import type { PublicInquiryInput, UserProfile } from '../types/crm';
import { normalizePhone, toWhatsAppCustomUrl } from '../utils/format';

interface PublicLeadCaptureViewProps {
  profile: UserProfile;
  services: string[];
  isPreview?: boolean;
  onExitPreview?: () => void;
  onSubmitInquiry: (input: PublicInquiryInput) => Promise<void> | void;
}

export function PublicLeadCaptureView({
  profile,
  services,
  isPreview = false,
  onExitPreview,
  onSubmitInquiry,
}: PublicLeadCaptureViewProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [service, setService] = useState(services[0] || 'Website Design & Redesign');
  const [budget, setBudget] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedName, setSubmittedName] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (normalizePhone(phone).length < 9) {
      setError('Please enter a valid Ghana phone or WhatsApp number.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await onSubmitInquiry({
        fullName: fullName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        email: email.trim().slice(0, 160),
        company: company.trim().slice(0, 160),
        service: service.slice(0, 160),
        budgetGhs: Math.min(100000000, Math.max(0, Number(budget) || 0)),
        location: location.trim().slice(0, 160),
        notes: notes.trim().slice(0, 1500),
      });
      setSubmittedName(fullName.trim());
    } catch {
      setError(
        'Could not send your inquiry right now. Please try again or reach us on WhatsApp.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFullName('');
    setPhone('');
    setEmail('');
    setCompany('');
    setBudget('');
    setLocation('');
    setNotes('');
    setSubmittedName(null);
  };

  return (
    <div className="min-h-screen px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        {isPreview && onExitPreview && (
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to CRM
            </button>
            <span className="text-xs font-semibold text-emerald-700">
              Preview Mode · Every submission goes straight into your New leads column
            </span>
          </div>
        )}

        <div className="mirror-card overflow-hidden rounded-3xl">
          <div className="border-b border-emerald-200/60 bg-gradient-to-br from-emerald-600 to-emerald-700 px-6 py-7 text-white sm:px-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-100">
              Project Inquiry Form
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">
              {profile.businessName}
            </h1>
            <p className="mt-1.5 text-sm text-emerald-50/90">
              Tell us about your project and we will follow up on WhatsApp or phone within 24 hours.
            </p>
          </div>

          {submittedName ? (
            <div className="p-8 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Thank you, {submittedName.split(' ')[0]}!
              </h2>
              <p className="mx-auto max-w-sm text-sm leading-relaxed text-slate-600">
                Your inquiry has been received by {profile.businessName}. We will reach out
                shortly to discuss next steps.
              </p>
              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
                {profile.phone && (
                  <a
                    href={toWhatsAppCustomUrl(
                      profile.phone,
                      `Hello ${profile.businessName}, I just submitted the project inquiry form (${submittedName}).`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Chat on WhatsApp Now
                  </a>
                )}
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Submit Another
                </button>
              </div>
              {isPreview && onExitPreview && (
                <button
                  type="button"
                  onClick={onExitPreview}
                  className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  View lead in CRM pipeline
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="intake-name"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Full Name *
                  </label>
                  <input
                    id="intake-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Kwame Boateng"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="intake-phone"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Phone / WhatsApp *
                  </label>
                  <input
                    id="intake-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0244 000 000"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="intake-company"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Business / Company
                  </label>
                  <input
                    id="intake-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Your business name"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="intake-email"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Email (Optional)
                  </label>
                  <input
                    id="intake-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@business.gh"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="intake-service"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Service Needed
                  </label>
                  <select
                    id="intake-service"
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {services.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="intake-budget"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Estimated Budget (GHS)
                  </label>
                  <input
                    id="intake-budget"
                    type="number"
                    min="0"
                    step="100"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="e.g. 10000"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="intake-location"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Location / City
                </label>
                <input
                  id="intake-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. East Legon, Accra"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="intake-notes"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Project Details
                </label>
                <textarea
                  id="intake-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tell us about your goals, timeline, or current website..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Send className="h-4 w-4" />
                {isSubmitting ? 'Sending Inquiry...' : 'Send Project Inquiry'}
              </button>

              <p className="text-center text-xs text-slate-500">
                {profile.location} · {profile.phone}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
