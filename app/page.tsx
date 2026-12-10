"use client";
import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { nanoid } from 'nanoid';
import AuthModal from '@/components/AuthModal';
import SettingsModal, { UserSettingsData } from '@/components/SettingsModal';
import { 
  Building2, 
  User, 
  Phone, 
  Calendar, 
  Hash, 
  Plus, 
  Trash2, 
  Share2, 
  Eye, 
  Edit3, 
  CheckCircle2, 
  Receipt, 
  Copy, 
  Check, 
  ArrowUpRight, 
  Percent,
  Sparkles,
  Loader2,
  Settings,
  LogIn,
  QrCode
} from 'lucide-react';

interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

const DEFAULT_SETTINGS: UserSettingsData = {
  full_name: '',
  business_name: 'Swift Fix Plumbing & Electrical',
  business_phone: '+91 98765 43210',
  business_address: '',
  business_email: '',
  logo_url: '',
  upi_id: '',
  default_currency: '₹',
  default_tax_percent: 5,
  default_notes: 'Payment due within 7 days. Thank you for your business!',
  invoice_prefix: 'INV-2026-',
  next_invoice_number: 1,
};

function InvoiceApp() {
  const searchParams = useSearchParams();

  // Auth & Settings State
  const [user, setUser] = useState<any>(null);
  const [userSettings, setUserSettings] = useState<UserSettingsData>(DEFAULT_SETTINGS);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Navigation / View state
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [isClientView, setIsClientView] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedShortUrl, setSavedShortUrl] = useState('');

  // Business profile state
  const [businessName, setBusinessName] = useState(DEFAULT_SETTINGS.business_name);
  const [businessPhone, setBusinessPhone] = useState(DEFAULT_SETTINGS.business_phone);
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessLogoUrl, setBusinessLogoUrl] = useState('');
  const [businessUpiId, setBusinessUpiId] = useState('');
  const [currency, setCurrency] = useState(DEFAULT_SETTINGS.default_currency);

  // Document metadata
  const [docType, setDocType] = useState('Invoice');
  const [invoiceNumber, setInvoiceNumber] = useState('INV-2026-001');
  const [issueDate, setIssueDate] = useState('2026-12-10');
  const [status, setStatus] = useState('Pending');

  // Client Details
  const [clientName, setClientName] = useState('Michael Vance');
  const [clientPhone, setClientPhone] = useState('919876543210');
  const [notes, setNotes] = useState(DEFAULT_SETTINGS.default_notes);
  
  // Line Items
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: '1', description: 'Kitchen sink pipe leak repair & valve replacement', quantity: 1, rate: 1200 },
    { id: '2', description: 'Heavy-duty brass shut-off valve parts', quantity: 2, rate: 350 },
    { id: '3', description: 'Service diagnostic call fee', quantity: 1, rate: 450 },
  ]);

  // Adjustments
  const [taxPercent, setTaxPercent] = useState(5);
  const [discountAmount, setDiscountAmount] = useState(150);
  const [origin, setOrigin] = useState('');

  // Apply loaded settings to editor state
  const applySettingsToEditor = (s: UserSettingsData) => {
    setUserSettings(s);
    if (s.business_name) setBusinessName(s.business_name);
    if (s.business_phone) setBusinessPhone(s.business_phone);
    setBusinessAddress(s.business_address || '');
    setBusinessLogoUrl(s.logo_url || '');
    setBusinessUpiId(s.upi_id || '');
    if (s.default_currency) setCurrency(s.default_currency);
    if (s.default_tax_percent !== undefined) setTaxPercent(Number(s.default_tax_percent) || 0);
    if (s.default_notes) setNotes(s.default_notes);

    const prefix = s.invoice_prefix ?? 'INV-2026-';
    const seq = s.next_invoice_number || 1;
    setInvoiceNumber(`${prefix}${String(seq).padStart(3, '0')}`);
  };

  // Load user settings from Supabase
  const fetchUserSettings = async (userId: string) => {
    const { data } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (data) {
      applySettingsToEditor({
        full_name: data.full_name || '',
        business_name: data.business_name || DEFAULT_SETTINGS.business_name,
        business_phone: data.business_phone || DEFAULT_SETTINGS.business_phone,
        business_address: data.business_address || '',
        business_email: data.business_email || '',
        logo_url: data.logo_url || '',
        upi_id: data.upi_id || '',
        default_currency: data.default_currency || '₹',
        default_tax_percent: Number(data.default_tax_percent ?? 5),
        default_notes: data.default_notes || DEFAULT_SETTINGS.default_notes,
        invoice_prefix: data.invoice_prefix ?? 'INV-2026-',
        next_invoice_number: Number(data.next_invoice_number || 1),
      });
    }
  };

  // Auth listener & initial session check
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        fetchUserSettings(currentUser.id);
      } else {
        const savedProfile = localStorage.getItem('quickbill_business_profile');
        if (savedProfile) {
          try {
            const parsed = JSON.parse(savedProfile);
            if (parsed.businessName) setBusinessName(parsed.businessName);
            if (parsed.businessPhone) setBusinessPhone(parsed.businessPhone);
            if (parsed.businessUpiId) setBusinessUpiId(parsed.businessUpiId);
          } catch (e) {
            console.error('Failed to parse local profile', e);
          }
        }
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        fetchUserSettings(currentUser.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Auto-save guest profile to localStorage when logged out
  useEffect(() => {
    if (!user) {
      localStorage.setItem(
        'quickbill_business_profile',
        JSON.stringify({ businessName, businessPhone, businessUpiId })
      );
    }
  }, [user, businessName, businessPhone, businessUpiId]);

  // Set default issue date and client origin
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
      setIssueDate(new Date().toISOString().split('T')[0]);
    }
  }, []);

  // Legacy URL parameter hydration fallback
  useEffect(() => {
    const dataParam = searchParams.get('data');
    const previewParam = searchParams.get('preview');

    if (dataParam) {
      try {
        const parsed = JSON.parse(decodeURIComponent(dataParam));
        if (parsed.docType) setDocType(parsed.docType);
        if (parsed.invoiceNumber) setInvoiceNumber(parsed.invoiceNumber);
        if (parsed.issueDate) setIssueDate(parsed.issueDate);
        if (parsed.status) setStatus(parsed.status);
        if (parsed.businessName) setBusinessName(parsed.businessName);
        if (parsed.businessPhone) setBusinessPhone(parsed.businessPhone);
        if (parsed.clientName) setClientName(parsed.clientName);
        if (parsed.clientPhone) setClientPhone(parsed.clientPhone);
        if (parsed.currency) setCurrency(parsed.currency);
        if (parsed.taxPercent !== undefined) setTaxPercent(Number(parsed.taxPercent) || 0);
        if (parsed.discountAmount !== undefined) setDiscountAmount(Number(parsed.discountAmount) || 0);
        if (parsed.notes) setNotes(parsed.notes);
        if (parsed.items && Array.isArray(parsed.items)) setItems(parsed.items);

        setIsClientView(true);
        setActiveTab('preview');
      } catch (err) {
        console.error('Failed to parse invoice data from URL:', err);
      }
    } else if (previewParam === 'true') {
      setActiveTab('preview');
    }
  }, [searchParams]);

  // Math calculations
  const subtotal = useMemo(() => {
    return items.reduce((acc, item) => {
      const q = Number(item.quantity) || 0;
      const r = Number(item.rate) || 0;
      return acc + q * r;
    }, 0);
  }, [items]);

  const taxAmount = useMemo(() => {
    const rate = Number(taxPercent) || 0;
    return (subtotal * rate) / 100;
  }, [subtotal, taxPercent]);

  const grandTotal = useMemo(() => {
    const disc = Number(discountAmount) || 0;
    return Math.max(0, subtotal + taxAmount - disc);
  }, [subtotal, taxAmount, discountAmount]);

  // Item manipulations
  const handleAddItem = () => {
    const newItem: InvoiceItem = {
      id: Date.now().toString(),
      description: '',
      quantity: 1,
      rate: 0,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleUpdateItem = (id: string, field: keyof InvoiceItem, value: any) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setIsSettingsModalOpen(false);
  };

  // Save invoice via server API route and increment sequence number if logged in
  const saveInvoiceToSupabase = async (): Promise<string | null> => {
    setIsSaving(true);
    try {
      const shortSlug = nanoid(6);

      const response = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shortSlug,
          userId: user?.id || null,
          clientName,
          clientPhone,
          invoiceNumber,
          issueDate,
          status,
          currency,
          items,
          subtotal,
          taxPercent,
          discountAmount,
          grandTotal,
          notes,
          businessName,
          businessPhone,
          businessAddress,
          businessLogoUrl,
          businessUpiId,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        console.error('Server save error:', result.error);
        alert(`Database error: ${result.error}`);
        return null;
      }

      if (user) {
        const nextSeq = (userSettings.next_invoice_number || 1) + 1;
        await supabase
          .from('user_settings')
          .update({ next_invoice_number: nextSeq })
          .eq('user_id', user.id);

        const updatedSettings = { ...userSettings, next_invoice_number: nextSeq };
        setUserSettings(updatedSettings);
        setInvoiceNumber(`${updatedSettings.invoice_prefix}${String(nextSeq).padStart(3, '0')}`);
      }

      const shortUrl = `${origin || window.location.origin}/i/${shortSlug}`;
      setSavedShortUrl(shortUrl);
      return shortUrl;
    } catch (err) {
      console.error('Unexpected error saving invoice:', err);
      alert('Failed to generate invoice link. Please try again.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  // Format WhatsApp message text
  const buildWhatsAppMessage = (linkUrl: string) => {
    const itemsList = items
      .filter((i) => i.description.trim() !== '')
      .map(
        (i) =>
          `• ${i.description} (x${i.quantity}) - ${currency}${((Number(i.quantity) || 0) * (Number(i.rate) || 0)).toFixed(2)}`
      )
      .join('\n');

    return `Hello *${clientName || 'there'}*,\n\nHere is your *${docType} #${invoiceNumber}* from *${businessName}*:\n\n${itemsList ? `${itemsList}\n\n` : ''}💰 *Total Due:* *${currency}${grandTotal.toFixed(2)}*\n\n📄 *View & pay online:*\n${linkUrl}\n\n_${notes}_`;
  };

  // Primary Action: Save -> Generate Short Link -> Open WhatsApp
  const handleSendWhatsApp = async () => {
    const shortUrl = await saveInvoiceToSupabase();
    if (!shortUrl) return;

    const messageText = buildWhatsAppMessage(shortUrl);
    const cleanPhone = clientPhone.replace(/\D/g, '');
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`
      : `https://wa.me/?text=${encodeURIComponent(messageText)}`;

    window.open(waUrl, '_blank');
  };

  // Copy Short Link Action
  const handleCopyLink = async () => {
    const shortUrl = savedShortUrl || (await saveInvoiceToSupabase());
    if (!shortUrl) return;

    navigator.clipboard.writeText(shortUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Copy Formatted Message Action
  const handleCopyMessage = async () => {
    const shortUrl = savedShortUrl || (await saveInvoiceToSupabase());
    if (!shortUrl) return;

    navigator.clipboard.writeText(buildWhatsAppMessage(shortUrl));
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-28 font-sans antialiased">
      {/* Modals */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        user={user}
        settings={userSettings}
        onSaveSettings={(updated) => applySettingsToEditor(updated)}
        onLogout={handleLogout}
      />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3 shadow-sm">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            {businessLogoUrl ? (
              <img
                src={businessLogoUrl}
                alt={businessName}
                className="w-9 h-9 rounded-xl object-cover border border-slate-200 shadow-xs"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <Receipt className="w-5 h-5" />
              </div>
            )}
            <div>
              <h1 className="font-bold text-slate-900 text-base leading-tight">QuickBill</h1>
              <p className="text-[11px] font-medium text-emerald-600 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> WhatsApp Invoices
              </p>
            </div>
          </div>

          {!isClientView && (
            <div className="flex items-center gap-1.5">
              {/* View Mode Toggle */}
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === 'editor'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === 'preview'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" /> Preview
                </button>
              </div>

              {/* Account / Settings Button */}
              {user ? (
                <button
                  type="button"
                  onClick={() => setIsSettingsModalOpen(true)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition-all"
                  title="Account & Business Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded-xl border border-emerald-200 transition-all"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Log In</span>
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-xl mx-auto px-4 pt-4">
        {activeTab === 'editor' ? (
          <div className="space-y-4">
            {/* Quick Meta Controls Card */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {/* Document Type Switch */}
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Type</label>
                  <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                    {['Invoice', 'Quote'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDocType(t)}
                        className={`text-xs font-semibold py-1.5 rounded-lg transition-all ${
                          docType === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Status Badge Select */}
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 text-xs font-semibold rounded-xl px-2.5 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Pending">Pending Payment</option>
                    <option value="Paid">Paid / Settled</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mb-1">
                    <Hash className="w-3 h-3" /> Number
                  </label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full text-xs font-medium px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mb-1">
                    <Calendar className="w-3 h-3" /> Date
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full text-xs font-medium px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full text-xs font-semibold px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="₹">INR (₹)</option>
                    <option value="$">USD ($)</option>
                    <option value="€">EUR (€)</option>
                    <option value="£">GBP (£)</option>
                    <option value="A$">AUD (A$)</option>
                    <option value="C$">CAD (C$)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Sender & Receiver Card */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wider">
                    <Building2 className="w-3.5 h-3.5 text-emerald-600" /> Your Business
                  </div>
                  {user ? (
                    <button
                      type="button"
                      onClick={() => setIsSettingsModalOpen(true)}
                      className="text-[11px] font-semibold text-emerald-600 hover:underline"
                    >
                      Edit Logo & Defaults
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAuthModalOpen(true)}
                      className="text-[11px] font-semibold text-emerald-600 hover:underline"
                    >
                      Sign in to save logo
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Business / Trade Name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full text-sm font-medium px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <input
                    type="text"
                    placeholder="Your Phone / Support"
                    value={businessPhone}
                    onChange={(e) => setBusinessPhone(e.target.value)}
                    className="w-full text-sm font-medium px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <div className="relative sm:col-span-2">
                    <input
                      type="text"
                      placeholder="Your UPI ID for QR Payment (e.g. name@okaxis)"
                      value={businessUpiId}
                      onChange={(e) => setBusinessUpiId(e.target.value)}
                      className="w-full text-sm font-mono pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <QrCode className="w-3.5 h-3.5 text-emerald-600 absolute left-2.5 top-3" />
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wider">
                  <User className="w-3.5 h-3.5 text-emerald-600" /> Client Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Client Name (e.g., John Doe)"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full text-sm font-medium px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <div className="relative">
                    <input
                      type="tel"
                      placeholder="Client WhatsApp No. (e.g. 919876543210)"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      className="w-full text-sm font-medium pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 pl-1">
                  Tip: Include the country code without '+' or dashes for instant direct chat redirection.
                </p>
              </div>
            </div>

            {/* Line Items Section */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Items & Services ({items.length})
                </h3>
                <span className="text-[11px] text-slate-400">Rate × Qty</span>
              </div>

              <div className="space-y-2.5">
                {items.map((item, index) => {
                  const lineTotal = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
                  return (
                    <div
                      key={item.id}
                      className="p-3 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2 relative transition-all focus-within:border-emerald-300 focus-within:bg-white"
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-[11px] font-bold text-slate-400 mt-2">{index + 1}.</span>
                        <input
                          type="text"
                          placeholder="Item or service description..."
                          value={item.description}
                          onChange={(e) => handleUpdateItem(item.id, 'description', e.target.value)}
                          className="flex-1 text-xs sm:text-sm font-semibold bg-transparent border-0 p-0 focus:outline-none text-slate-800 placeholder-slate-400"
                        />
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-1 text-slate-300 hover:text-rose-500 transition-colors"
                            title="Delete item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/60 items-center">
                        <div>
                          <label className="text-[10px] text-slate-400 font-bold block">QTY</label>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => handleUpdateItem(item.id, 'quantity', Number(e.target.value) || 0)}
                            className="w-full text-xs font-bold px-2 py-1 bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 font-bold block">RATE ({currency})</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.rate}
                            onChange={(e) => handleUpdateItem(item.id, 'rate', Number(e.target.value) || 0)}
                            className="w-full text-xs font-bold px-2 py-1 bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none"
                          />
                        </div>
                        <div className="text-right">
                          <label className="text-[10px] text-slate-400 font-bold block">TOTAL</label>
                          <div className="text-xs font-bold text-slate-900 mt-1">
                            {currency}{lineTotal.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleAddItem}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200/80 active:scale-[0.99] text-slate-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border border-dashed border-slate-300 transition-all"
              >
                <Plus className="w-3.5 h-3.5" /> Add Another Item
              </button>
            </div>

            {/* Calculations & Adjustments */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-800">{currency}{subtotal.toFixed(2)}</span>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-1 text-slate-500">
                    <Percent className="w-3.5 h-3.5" />
                    <span>Tax Rate (%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(Number(e.target.value) || 0)}
                      className="w-14 text-right text-xs font-bold px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                    <span className="w-16 text-right font-semibold text-slate-700">
                      +{currency}{taxAmount.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500">Discount ({currency})</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                      className="w-14 text-right text-xs font-bold px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                    <span className="w-16 text-right font-semibold text-rose-600">
                      -{currency}{(Number(discountAmount) || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase">Grand Total</div>
                    <div className="text-[10px] text-slate-400">All taxes & adjustments included</div>
                  </div>
                  <div className="text-xl font-extrabold text-emerald-700">
                    {currency}{grandTotal.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase block mb-1">Notes / Terms</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full text-xs font-medium px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 resize-none"
                  placeholder="Payment instructions, bank wire, or UPI details..."
                />
              </div>
            </div>
          </div>
        ) : (
          /* PREVIEW / RECEIPT VIEW */
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md relative overflow-hidden">
              <div className="flex justify-between items-start pb-4 border-b border-slate-100">
                <div className="flex items-start gap-3">
                  {businessLogoUrl && (
                    <img
                      src={businessLogoUrl}
                      alt={businessName}
                      className="w-12 h-12 rounded-2xl object-cover border border-slate-200 shrink-0"
                    />
                  )}
                  <div>
                    <div className="text-base font-bold text-slate-900">{businessName}</div>
                    <div className="text-xs text-slate-400">{businessPhone}</div>
                    {businessAddress && (
                      <div className="text-[11px] text-slate-400 mt-0.5 max-w-[200px]">{businessAddress}</div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      status === 'Paid'
                        ? 'bg-emerald-100 text-emerald-800'
                        : status === 'Pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {status}
                  </span>
                  <div className="text-xs font-bold text-slate-800 mt-1">
                    {docType} #{invoiceNumber}
                  </div>
                  <div className="text-[11px] text-slate-400">{issueDate}</div>
                </div>
              </div>

              <div className="py-3 border-b border-slate-100 flex justify-between items-center text-xs">
                <div>
                  <span className="text-slate-400 font-bold uppercase text-[10px] block">Billed To</span>
                  <div className="font-semibold text-slate-800">{clientName || 'Valued Customer'}</div>
                </div>
                {clientPhone && <div className="text-right text-slate-500">{clientPhone}</div>}
              </div>

              <div className="py-4 space-y-2">
                <div className="text-[10px] font-bold text-slate-400 uppercase grid grid-cols-12 pb-1 border-b border-slate-100">
                  <span className="col-span-7">Description</span>
                  <span className="col-span-2 text-center">Qty</span>
                  <span className="col-span-3 text-right">Amount</span>
                </div>
                {items.map((item) => (
                  <div key={item.id} className="text-xs grid grid-cols-12 py-1 items-center">
                    <span className="col-span-7 font-medium text-slate-700 pr-1 truncate">
                      {item.description || 'Custom line item'}
                    </span>
                    <span className="col-span-2 text-center text-slate-500">{item.quantity}</span>
                    <span className="col-span-3 text-right font-semibold text-slate-800">
                      {currency}
                      {((Number(item.quantity) || 0) * (Number(item.rate) || 0)).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>
                    {currency}
                    {subtotal.toFixed(2)}
                  </span>
                </div>
                {taxAmount > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Tax ({taxPercent}%)</span>
                    <span>
                      +{currency}
                      {taxAmount.toFixed(2)}
                    </span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Discount</span>
                    <span>
                      -{currency}
                      {(Number(discountAmount) || 0).toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Due</span>
                  <span className="text-emerald-700 font-extrabold">
                    {currency}
                    {grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {notes && (
                <div className="mt-4 p-2.5 bg-slate-50 rounded-xl text-[11px] text-slate-500 border border-slate-100">
                  <span className="font-semibold text-slate-700 block mb-0.5">Note:</span>
                  {notes}
                </div>
              )}

              {!isClientView && (
                <div className="mt-4 pt-3 border-t border-dashed border-slate-200 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="truncate pr-2">
                    {savedShortUrl ? `Short link: ${savedShortUrl}` : 'Short link generated on Send/Copy'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    disabled={isSaving}
                    className="text-emerald-700 font-bold hover:underline shrink-0 disabled:opacity-50"
                  >
                    {copiedLink ? 'Copied!' : 'Generate & Copy Link'}
                  </button>
                </div>
              )}
            </div>

            {/* Formatted WhatsApp Message Preview */}
            {!isClientView && (
              <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5" /> WhatsApp Message Preview
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    disabled={isSaving}
                    className="text-[11px] font-semibold text-emerald-800 bg-emerald-200/60 hover:bg-emerald-200 px-2 py-0.5 rounded-lg flex items-center gap-1 transition-all disabled:opacity-50"
                  >
                    {copiedMessage ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedMessage ? 'Copied' : 'Copy Text'}
                  </button>
                </div>
                <pre className="text-[11px] text-emerald-950 font-mono whitespace-pre-wrap bg-white/80 p-3 rounded-xl border border-emerald-100 leading-relaxed max-h-48 overflow-y-auto">
                  {buildWhatsAppMessage(savedShortUrl || `${origin || 'https://whatsapp-invoice-nine.vercel.app'}/i/xxxxxx`)}
                </pre>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Bottom Action Bar */}
      {!isClientView && (
        <footer className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 shadow-lg">
          <div className="max-w-xl mx-auto flex items-center gap-3">
            <div className="flex-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-none">
                {docType} Total
              </div>
              <div className="text-lg font-black text-slate-900 leading-tight">
                {currency}
                {grandTotal.toFixed(2)}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              disabled={isSaving}
              className="p-3 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 rounded-xl transition-all border border-slate-200 disabled:opacity-50"
              title="Generate & Copy Short Link"
            >
              {copiedLink ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={handleSendWhatsApp}
              disabled={isSaving}
              className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-5 py-3 rounded-xl font-bold text-sm shadow-md shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-70"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Link...</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Send on WhatsApp</span>
                  <ArrowUpRight className="w-4 h-4 opacity-75" />
                </>
              )}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-400 font-semibold">Loading invoice...</div>}>
      <InvoiceApp />
    </Suspense>
  );
}