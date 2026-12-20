import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { PRESET_AVATARS } from '../data/seed';
import type {
  LeadSource,
  LeadStage,
  TemplateCategory,
  UserProfile,
  WhatsAppTemplate,
} from '../types/crm';
import { PROTECTED_STAGES, TEMPLATE_CATEGORIES } from '../types/crm';
import { AdminAvatar } from './AdminAvatar';
import { CloudSyncCard, type CloudSyncCardProps } from './CloudSyncCard';

interface SettingsViewProps {
  profile: UserProfile;
  services: string[];
  sources: LeadSource[];
  stages: LeadStage[];
  templates: WhatsAppTemplate[];
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onAddService: (name: string) => void;
  onUpdateService: (oldName: string, newName: string) => void;
  onDeleteService: (name: string) => void;
  onAddSource: (name: string) => void;
  onUpdateSource: (oldName: string, newName: string) => void;
  onDeleteSource: (name: string) => void;
  onAddStage: (name: string) => void;
  onRenameStage: (oldName: string, newName: string) => void;
  onMoveStageOrder: (stageName: string, direction: 'up' | 'down') => void;
  onDeleteStage: (name: string) => void;
  onAddTemplate: (input: { name: string; category: TemplateCategory; body: string }) => void;
  onUpdateTemplate: (
    id: string,
    input: { name: string; category: TemplateCategory; body: string }
  ) => void;
  onDeleteTemplate: (id: string) => void;
  onOpenLeadForm: () => void;
  onCopyLeadFormLink: () => void;
  onResetSampleData: () => void;
  cloudSync: CloudSyncCardProps;
}

function resizeImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file could not be loaded as an image.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression is unavailable in this browser.'));
          return;
        }
        // Center-crop to square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface EditableListCardProps {
  title: string;
  description: string;
  items: string[];
  placeholder: string;
  protectedItems?: string[];
  allowReorder?: boolean;
  onAdd: (name: string) => void;
  onRename: (oldName: string, newName: string) => void;
  onDelete: (name: string) => void;
  onMove?: (name: string, direction: 'up' | 'down') => void;
}

function EditableListCard({
  title,
  description,
  items,
  placeholder,
  protectedItems = [],
  allowReorder = false,
  onAdd,
  onRename,
  onDelete,
  onMove,
}: EditableListCardProps) {
  const [newItem, setNewItem] = useState('');
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    onAdd(newItem.trim());
    setNewItem('');
  };

  const handleSaveRename = (oldName: string) => {
    if (!editValue.trim()) return;
    onRename(oldName, editValue.trim());
    setEditingItem(null);
    setEditValue('');
  };

  return (
    <section className="mirror-card h-full rounded-2xl p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{description}</p>

      <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder={placeholder}
          aria-label={`Add new item to ${title}`}
          className="min-h-[44px] flex-1 rounded-xl border border-slate-200/90 bg-white/80 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] sm:min-h-[40px]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </form>

      <ul className="mt-4 divide-y divide-slate-200/60">
        {items.map((item, idx) => {
          const isProtected = protectedItems.includes(item);
          const isEditing = editingItem === item;

          return (
            <li key={item} className="flex items-center justify-between gap-2 py-2.5">
              {isEditing ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveRename(item);
                      if (e.key === 'Escape') setEditingItem(null);
                    }}
                    autoFocus
                    className="min-h-[38px] flex-1 rounded-lg border border-[#16A34A] bg-white px-2.5 text-sm text-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveRename(item)}
                    aria-label="Save name"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#16A34A] text-white hover:bg-[#15803D]"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    aria-label="Cancel rename"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="min-w-0 truncate text-sm text-slate-800">
                    <span className="font-medium">{item}</span>
                    {isProtected && (
                      <span className="ml-2 text-xs text-slate-400">Core stage</span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {allowReorder && onMove && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMove(item, 'up')}
                          aria-label={`Move ${item} up`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-white/80 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => onMove(item, 'down')}
                          aria-label={`Move ${item} down`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-white/80 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                    {!isProtected && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setEditValue(item);
                          }}
                          aria-label={`Edit ${item}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-white/80 hover:text-slate-900"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          aria-label={`Delete ${item}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SettingsView({
  profile,
  services,
  sources,
  stages,
  templates,
  onUpdateProfile,
  onAddService,
  onUpdateService,
  onDeleteService,
  onAddSource,
  onUpdateSource,
  onDeleteSource,
  onAddStage,
  onRenameStage,
  onMoveStageOrder,
  onDeleteStage,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onOpenLeadForm,
  onCopyLeadFormLink,
  onResetSampleData,
  cloudSync,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.role);
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [location, setLocation] = useState(profile.location);
  const [tinNumber, setTinNumber] = useState(profile.tinNumber ?? '');
  const [paymentInstructions, setPaymentInstructions] = useState(
    profile.paymentInstructions ?? ''
  );
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // WhatsApp Template editor state
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState<TemplateCategory>('Follow-up');
  const [tplBody, setTplBody] = useState('');

  useEffect(() => {
    setName(profile.name);
    setRole(profile.role);
    setBusinessName(profile.businessName);
    setEmail(profile.email);
    setPhone(profile.phone);
    setLocation(profile.location);
    setTinNumber(profile.tinNumber ?? '');
    setPaymentInstructions(profile.paymentInstructions ?? '');
    setAvatarUrl(profile.avatarUrl);
  }, [profile]);

  const isCustomUpload =
    Boolean(avatarUrl) && !PRESET_AVATARS.some((preset) => preset.url === avatarUrl);

  const isDirty =
    name !== profile.name ||
    role !== profile.role ||
    businessName !== profile.businessName ||
    email !== profile.email ||
    phone !== profile.phone ||
    location !== profile.location ||
    tinNumber !== (profile.tinNumber ?? '') ||
    paymentInstructions !== (profile.paymentInstructions ?? '') ||
    avatarUrl !== profile.avatarUrl;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose a valid image file (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError('Please choose an image smaller than 8 MB.');
      return;
    }
    setUploadError('');
    setIsUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to process this image.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateProfile({
      name: name.trim(),
      role: role.trim() || 'Admin & Sales',
      businessName: businessName.trim() || 'LeadConvert Digital Agency',
      email: email.trim(),
      phone: phone.trim(),
      location: location.trim(),
      tinNumber: tinNumber.trim(),
      paymentInstructions: paymentInstructions.trim(),
      avatarUrl,
    });
  };

  const handleSaveTemplate = (e: FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplBody.trim()) return;
    if (editingTplId) {
      onUpdateTemplate(editingTplId, {
        name: tplName.trim(),
        category: tplCategory,
        body: tplBody.trim(),
      });
    } else {
      onAddTemplate({
        name: tplName.trim(),
        category: tplCategory,
        body: tplBody.trim(),
      });
    }
    setEditingTplId(null);
    setTplName('');
    setTplCategory('Follow-up');
    setTplBody('');
  };

  const intakeUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?intake=1`
      : '?intake=1';

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Settings &amp; Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update your Admin &amp; Sales profile, avatar photo, services, lead sources, and pipeline stages.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <CloudSyncCard {...cloudSync} />

        {/* Single User Admin & Sales Profile + Avatar Upload/Picker */}
        <section className="mirror-card-accent rounded-2xl p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Admin &amp; Sales Profile
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Shown in the dashboard header, navigation avatar, and reports.
              </p>
            </div>
            {isDirty && (
              <span className="text-xs font-semibold text-[#D97706]">
                Unsaved changes
              </span>
            )}
          </div>

          {/* Live Avatar Preview + Upload */}
          <div className="mt-5 flex flex-col gap-4 border-b border-slate-200/70 pb-5 sm:flex-row sm:items-center">
            <AdminAvatar src={avatarUrl} name={name || profile.name} size="xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-bold text-slate-900">
                {name || profile.name}
              </p>
              <p className="text-sm font-medium text-[#15803D]">
                {role || profile.role}
              </p>
              <p className="truncate text-xs text-slate-500">
                {businessName || profile.businessName}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white/90 px-3.5 text-xs font-semibold text-slate-800 shadow-sm transition-colors hover:bg-white disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isUploading ? 'Processing...' : 'Upload Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAvatarUrl('');
                    setUploadError('');
                  }}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors ${
                    avatarUrl === ''
                      ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                      : 'border-slate-200/80 bg-white/70 text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  Use Initials
                </button>
              </div>
              {uploadError && (
                <p role="alert" className="mt-2 text-xs font-medium text-[#DC2626]">
                  {uploadError}
                </p>
              )}
            </div>
          </div>

          {/* Curated Studio Avatar Picker */}
          <div className="mt-4 border-b border-slate-200/70 pb-5">
            <p className="mb-2.5 text-xs font-semibold text-slate-700">
              Or pick a studio avatar
            </p>
            <div className="grid grid-cols-4 gap-2.5 sm:max-w-sm">
              {PRESET_AVATARS.map((preset) => {
                const selected = avatarUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setAvatarUrl(preset.url);
                      setUploadError('');
                    }}
                    aria-pressed={selected}
                    aria-label={`Select ${preset.label} avatar`}
                    className={`group flex cursor-pointer flex-col items-center gap-1.5 rounded-xl p-2 transition-all ${
                      selected
                        ? 'bg-white/95 ring-2 ring-[#16A34A] shadow-sm'
                        : 'bg-white/50 hover:bg-white/90'
                    }`}
                  >
                    <AdminAvatar src={preset.url} name={preset.label} size="md" />
                    <span
                      className={`text-[11px] font-medium ${
                        selected ? 'text-[#15803D]' : 'text-slate-600'
                      }`}
                    >
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {isCustomUpload && (
              <p className="mt-2 text-xs font-medium text-[#15803D]">
                Custom uploaded photo selected
              </p>
            )}
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-role"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Role Title
                </label>
                <input
                  id="profile-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-business"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Business Name
                </label>
                <input
                  id="profile-business"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-location"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Location
                </label>
                <input
                  id="profile-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-email"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-phone"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Phone (Default Call &amp; WhatsApp)
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 font-mono text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="profile-tin"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Business TIN (Printed on Invoices)
                </label>
                <input
                  id="profile-tin"
                  type="text"
                  value={tinNumber}
                  onChange={(e) => setTinNumber(e.target.value)}
                  placeholder="e.g. C0048291037"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 font-mono text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 sm:min-h-[40px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="profile-payment-info"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  MTN MoMo &amp; Bank Payment Instructions
                </label>
                <textarea
                  id="profile-payment-info"
                  rows={3}
                  value={paymentInstructions}
                  onChange={(e) => setPaymentInstructions(e.target.value)}
                  placeholder="MTN MoMo: 0244 000 000 · Bank Transfer details..."
                  className="w-full rounded-xl border border-slate-200/90 bg-white/85 px-3 py-2.5 text-sm text-slate-900 focus:border-[#16A34A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              {isDirty && (
                <button
                  type="button"
                  onClick={() => {
                    setName(profile.name);
                    setRole(profile.role);
                    setBusinessName(profile.businessName);
                    setEmail(profile.email);
                    setPhone(profile.phone);
                    setLocation(profile.location);
                    setTinNumber(profile.tinNumber ?? '');
                    setPaymentInstructions(profile.paymentInstructions ?? '');
                    setAvatarUrl(profile.avatarUrl);
                    setUploadError('');
                  }}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-slate-200 bg-white/85 px-5 text-sm font-semibold text-slate-700 hover:bg-white sm:min-h-[40px]"
                >
                  Discard
                </button>
              )}
              <button
                type="submit"
                className="min-h-[44px] cursor-pointer rounded-xl bg-[#16A34A] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] sm:min-h-[40px]"
              >
                Save Profile
              </button>
            </div>
          </form>
        </section>

        {/* Manage Services List */}
        <div className="lg:col-span-6">
          <EditableListCard
            title="Services List"
            description="Services available when adding or editing leads."
            items={services}
            placeholder="e.g. Video Production"
            onAdd={onAddService}
            onRename={onUpdateService}
            onDelete={onDeleteService}
          />
        </div>

        {/* Manage Lead Sources List */}
        <div className="lg:col-span-6">
          <EditableListCard
            title="Lead Sources"
            description="Channels tracked across the Dashboard, Leads filters, and Reports."
            items={sources}
            placeholder="e.g. LinkedIn"
            onAdd={onAddSource}
            onRename={onUpdateSource}
            onDelete={onDeleteSource}
          />
        </div>

        {/* Manage Lead Stages */}
        <div className="lg:col-span-6">
          <EditableListCard
            title="Pipeline Stages"
            description="Customize or reorder Kanban columns. Core stages (New, Won, Lost) stay protected."
            items={stages}
            placeholder="e.g. Discovery Call"
            protectedItems={PROTECTED_STAGES}
            allowReorder
            onAdd={onAddStage}
            onRename={onRenameStage}
            onDelete={onDeleteStage}
            onMove={onMoveStageOrder}
          />
        </div>

        {/* Public Lead Capture Form */}
        <section className="mirror-card rounded-2xl p-5 sm:p-6 lg:col-span-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Public Lead Capture Form
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Share this mobile-friendly intake link — every submission goes straight into your New leads column automatically.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 font-mono text-xs text-slate-700 break-all">
            {intakeUrl}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onCopyLeadFormLink}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Share Link
            </button>
            <button
              type="button"
              onClick={onOpenLeadForm}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 text-xs font-semibold text-white hover:bg-[#15803D]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Preview Lead Form
            </button>
          </div>
        </section>

        {/* WhatsApp Quick-Reply Templates Manager */}
        <section className="mirror-card rounded-2xl p-5 sm:p-6 lg:col-span-12 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  WhatsApp Quick-Reply Templates
                </h2>
                <p className="text-xs text-slate-500">
                  Use placeholders: {'{firstName}'}, {'{company}'}, {'{service}'}, {'{amount}'}, {'{businessName}'}, {'{adminPhone}'}, {'{docNumber}'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <form
              onSubmit={handleSaveTemplate}
              className="space-y-3 rounded-xl border border-slate-200/80 bg-white/75 p-4 lg:col-span-5"
            >
              <h3 className="text-sm font-semibold text-slate-900">
                {editingTplId ? 'Edit Template' : 'Add New Template'}
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Template name"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none"
                />
                <select
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value as TemplateCategory)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none"
                >
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={4}
                required
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                placeholder="Hello {firstName}, thanks for reaching out to {businessName}..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#16A34A] focus:outline-none"
              />
              <div className="flex gap-2">
                {editingTplId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTplId(null);
                      setTplName('');
                      setTplCategory('Follow-up');
                      setTplBody('');
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  {editingTplId ? 'Save Template' : 'Add Template'}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white/80 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{tpl.name}</p>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                          {tpl.category}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTplId(tpl.id);
                            setTplName(tpl.name);
                            setTplCategory(tpl.category);
                            setTplBody(tpl.body);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          aria-label={`Edit ${tpl.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(tpl.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${tpl.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {tpl.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Reset Local Data Utility */}
      <section className="mirror-card mt-6 flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Reset Sample Data
          </h2>
          <p className="text-xs text-slate-600">
            Restore the original 10 Ghanaian agency leads, 5 customers, and default lists in browser storage.
          </p>
        </div>

        {confirmReset ? (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[40px] cursor-pointer rounded-xl border border-slate-200 bg-white/90 px-4 text-xs font-semibold text-slate-700 hover:bg-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onResetSampleData();
                setConfirmReset(false);
              }}
              className="min-h-[40px] cursor-pointer rounded-xl bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-red-700"
            >
              Confirm Reset
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-[40px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white/90 px-4 text-xs font-semibold text-slate-800 hover:bg-white sm:w-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Sample Data</span>
          </button>
        )}
      </section>
    </main>
  );
}
