"use client";
import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import {
  X,
  User,
  Building2,
  QrCode,
  Sliders,
  Upload,
  LogOut,
  Save,
  Loader2,
  CheckCircle2,
} from 'lucide-react';

export interface UserSettingsData {
  full_name: string;
  business_name: string;
  business_phone: string;
  business_address: string;
  business_email: string;
  logo_url: string;
  upi_id: string;
  default_currency: string;
  default_tax_percent: number;
  default_notes: string;
  invoice_prefix: string;
  next_invoice_number: number;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  settings: UserSettingsData;
  onSaveSettings: (updated: UserSettingsData) => void;
  onLogout: () => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  user,
  settings,
  onSaveSettings,
  onLogout,
}: SettingsModalProps) {
  const [activeSection, setActiveSection] = useState<'profile' | 'business' | 'upi' | 'preferences'>('business');
  const [form, setForm] = useState<UserSettingsData>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  if (!isOpen || !user) return null;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${user.id}/logo-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('logos').getPublicUrl(filePath);
      setForm((prev) => ({ ...prev, logo_url: data.publicUrl }));
    } catch (err: any) {
      alert(`Logo upload failed: ${err.message}`);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);

    const { error } = await supabase
      .from('user_settings')
      .upsert({
        user_id: user.id,
        ...form,
        updated_at: new Date().toISOString(),
      });

    setSaving(false);

    if (error) {
      alert(`Error saving settings: ${error.message}`);
    } else {
      onSaveSettings(form);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    }
  };

  const formattedSampleNumber = `${form.invoice_prefix}${String(form.next_invoice_number).padStart(3, '0')}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Account & Business Settings</h2>
            <p className="text-[11px] text-slate-400">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1.5 mx-6 mt-4 rounded-xl text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setActiveSection('business')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 ${
              activeSection === 'business' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> Business
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('upi')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 ${
              activeSection === 'upi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" /> UPI ID
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('preferences')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 ${
              activeSection === 'preferences' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" /> Invoices
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('profile')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 ${
              activeSection === 'profile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <User className="w-3.5 h-3.5" /> Profile
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4 flex-1">
          {savedBanner && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Settings saved & synced to your invoice editor!</span>
            </div>
          )}

          {activeSection === 'business' && (
            <div className="space-y-3">
              {/* Business Logo Upload */}
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1.5">
                  Business Logo
                </label>
                <div className="flex items-center gap-4">
                  {form.logo_url ? (
                    <img
                      src={form.logo_url}
                      alt="Business Logo"
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-200 bg-slate-50"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[10px] text-slate-400 text-center px-1">
                      No Logo
                    </div>
                  )}
                  <label className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-all">
                    {uploadingLogo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo (PNG/JPG)'}</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Business / Trade Name
                </label>
                <input
                  type="text"
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  placeholder="Swift Fix Plumbing & Electrical"
                  className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Business Phone
                </label>
                <input
                  type="text"
                  value={form.business_phone}
                  onChange={(e) => setForm({ ...form, business_phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Business Address / GSTIN (Optional)
                </label>
                <textarea
                  rows={2}
                  value={form.business_address}
                  onChange={(e) => setForm({ ...form, business_address: e.target.value })}
                  placeholder="123 Anna Salai, Coimbatore, Tamil Nadu"
                  className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>
            </div>
          )}

          {activeSection === 'upi' && (
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Merchant / Personal UPI ID
                </label>
                <input
                  type="text"
                  value={form.upi_id}
                  onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
                  placeholder="yourname@okaxis or 9876543210@ybl"
                  className="w-full text-sm font-mono px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  This UPI ID will automatically populate every new invoice and generate a dynamic QR code on your customer&apos;s receipt link.
                </p>
              </div>
            </div>
          )}

          {activeSection === 'preferences' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    Invoice Prefix
                  </label>
                  <input
                    type="text"
                    value={form.invoice_prefix}
                    onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value })}
                    placeholder="INV-2026-"
                    className="w-full text-sm font-mono px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    Next Sequence #
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.next_invoice_number}
                    onChange={(e) => setForm({ ...form, next_invoice_number: Number(e.target.value) || 1 })}
                    className="w-full text-sm font-mono px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="text-[11px] text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg font-medium">
                Next invoice will auto-number as: <strong>{formattedSampleNumber}</strong>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    Default Currency
                  </label>
                  <select
                    value={form.default_currency}
                    onChange={(e) => setForm({ ...form, default_currency: e.target.value })}
                    className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  >
                    <option value="₹">INR (₹)</option>
                    <option value="$">USD ($)</option>
                    <option value="€">EUR (€)</option>
                    <option value="£">GBP (£)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                    Default Tax (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={form.default_tax_percent}
                    onChange={(e) => setForm({ ...form, default_tax_percent: Number(e.target.value) || 0 })}
                    className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Default Invoice Footer Notes
                </label>
                <textarea
                  rows={2}
                  value={form.default_notes}
                  onChange={(e) => setForm({ ...form, default_notes: e.target.value })}
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none resize-none"
                />
              </div>
            </div>
          )}

          {activeSection === 'profile' && (
            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                  Registered Email
                </label>
                <input
                  type="text"
                  disabled
                  value={user.email || ''}
                  className="w-full text-sm px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out of Account</span>
                </button>
              </div>
            </div>
          )}

          {/* Save Button */}
          <div className="pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Settings</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}