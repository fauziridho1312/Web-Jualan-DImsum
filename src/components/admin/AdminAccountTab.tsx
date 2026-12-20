import React, { useEffect, useState } from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { StoreIdentity } from '../../types/store';
import { StoreLogo } from '../StoreLogo';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

export const AdminAccountTab: React.FC = () => {
  const { storeIdentity, updateStoreIdentity } = useStore();
  const [draft, setDraft] = useState<StoreIdentity>(storeIdentity);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraft(storeIdentity);
  }, [storeIdentity]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({
          ...prev,
          logoKey: 'custom',
          customLogoUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.storeName.trim()) return;
    setIsSaving(true);
    try {
      await updateStoreIdentity({
        ...draft,
        storeName: draft.storeName.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
          Identitas Outlet &amp; Profil Toko
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Ubah nama toko, logo merek, identitas pemilik, dan kontak outlet yang tampil di halaman
          pelanggan dan dokumen PDF.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          {/* Logo Picker & Upload */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-slate-200 dark:border-slate-800">
            <StoreLogo identity={draft} size={56} />
            <div className="space-y-2 flex-1">
              <span className="block text-xs font-semibold text-slate-900 dark:text-slate-50">
                Logo Akun &amp; Toko
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'steamer', label: 'Klakat Kukus' },
                    { id: 'bamboo', label: 'Bambu' },
                    { id: 'bowl', label: 'Mangkuk Hangat' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, logoKey: preset.id }))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      draft.logoKey === preset.id
                        ? 'border-blue-600 dark:border-blue-400 bg-blue-600/10 text-blue-700 dark:text-blue-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-50 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Logo Kustom</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="sr-only" />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="store-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Toko *
              </label>
              <input
                id="store-name"
                type="text"
                required
                value={draft.storeName}
                onChange={(e) => setDraft((p) => ({ ...p, storeName: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>
            <div>
              <label
                htmlFor="owner-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Pemilik / Admin
              </label>
              <input
                id="owner-name"
                type="text"
                value={draft.ownerName}
                onChange={(e) => setDraft((p) => ({ ...p, ownerName: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="store-tagline"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Tagline / Deskripsi Singkat Toko
            </label>
            <textarea
              id="store-tagline"
              rows={2}
              value={draft.tagline}
              onChange={(e) => setDraft((p) => ({ ...p, tagline: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="store-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Email Akun Toko
              </label>
              <input
                id="store-email"
                type="email"
                value={draft.email}
                onChange={(e) => setDraft((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>
            <div>
              <label
                htmlFor="store-phone"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                No. WhatsApp Outlet
              </label>
              <input
                id="store-phone"
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="store-address"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Alamat Outlet Utama
            </label>
            <input
              id="store-address"
              type="text"
              value={draft.address}
              onChange={(e) => setDraft((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Identitas toko diperbarui di Cloud SQL
              </span>
            )}
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Menyimpan...' : 'Simpan Identitas Toko'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
