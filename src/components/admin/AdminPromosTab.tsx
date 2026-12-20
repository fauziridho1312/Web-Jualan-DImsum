import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Sparkles, Trash2, Users, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { PromoVoucher } from '../../types/store';
import { formatRupiah, getEffectiveUnitPrice } from '../../utils/storeLogic';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

export const AdminPromosTab: React.FC = () => {
  const {
    products,
    vouchers,
    customers,
    addVoucher,
    updateVoucher,
    deleteVoucher,
    toggleVoucherActive,
    updateProductQuickStockAndPrice,
  } = useStore();

  // Create Voucher state
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('15');
  const [minSubtotal, setMinSubtotal] = useState('60000');
  const [voucherError, setVoucherError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Edit Voucher modal state
  const [editingVoucher, setEditingVoucher] = useState<PromoVoucher | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editType, setEditType] = useState<'percent' | 'fixed'>('percent');
  const [editValue, setEditValue] = useState('10');
  const [editMinSubtotal, setEditMinSubtotal] = useState('0');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editError, setEditError] = useState('');
  const [isUpdatingVoucher, setIsUpdatingVoucher] = useState(false);

  // Delete Voucher confirm modal state
  const [deletingVoucher, setDeletingVoucher] = useState<PromoVoucher | null>(null);
  const [deleteVoucherError, setDeleteVoucherError] = useState('');
  const [isDeletingVoucher, setIsDeletingVoucher] = useState(false);

  // Flash sale add/manage state
  const [flashProductId, setFlashProductId] = useState<string>('');
  const [flashPercentInput, setFlashPercentInput] = useState<string>('15');
  const [flashFilter, setFlashFilter] = useState<'all' | 'active'>('all');
  const [flashFeedback, setFlashFeedback] = useState('');

  const selectedFlashProduct = useMemo(() => {
    const idToUse = flashProductId || products[0]?.id;
    return products.find((p) => p.id === idToUse) ?? null;
  }, [products, flashProductId]);

  const visibleFlashProducts = useMemo(() => {
    if (flashFilter === 'active') {
      return products.filter((p) => (p.flashSaleDiscountPercent ?? 0) > 0);
    }
    return products;
  }, [products, flashFilter]);

  const handleAddVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherError('');
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setVoucherError('Kode voucher tidak boleh kosong.');
      return;
    }
    if (vouchers.some((v) => v.code === cleanCode)) {
      setVoucherError('Kode voucher sudah ada.');
      return;
    }
    const numVal = Number(value);
    if (!Number.isFinite(numVal) || numVal <= 0) {
      setVoucherError('Nilai potongan harus lebih dari 0.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await addVoucher({
        code: cleanCode,
        description: description.trim() || `Promo ${cleanCode}`,
        type,
        value: Math.round(numVal),
        minSubtotal: Math.max(0, Math.round(Number(minSubtotal) || 0)),
        isActive: true,
      });
      if (!res.ok) {
        setVoucherError(res.error ?? 'Gagal menambahkan voucher.');
        return;
      }
      setCode('');
      setDescription('');
      setValue('15');
    } finally {
      setIsSaving(false);
    }
  };

  const openEditVoucherModal = (v: PromoVoucher) => {
    setEditingVoucher(v);
    setEditCode(v.code);
    setEditDescription(v.description);
    setEditType(v.type);
    setEditValue(String(v.value));
    setEditMinSubtotal(String(v.minSubtotal));
    setEditIsActive(v.isActive);
    setEditError('');
  };

  const handleSaveEditVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucher) return;
    setEditError('');

    const cleanCode = editCode.trim().toUpperCase();
    if (!cleanCode) {
      setEditError('Kode voucher wajib diisi.');
      return;
    }
    const numVal = Number(editValue);
    if (!Number.isFinite(numVal) || numVal <= 0) {
      setEditError('Nilai potongan harus lebih dari 0.');
      return;
    }

    setIsUpdatingVoucher(true);
    try {
      const res = await updateVoucher(editingVoucher.id, {
        code: cleanCode,
        description: editDescription.trim() || `Promo ${cleanCode}`,
        type: editType,
        value: Math.round(numVal),
        minSubtotal: Math.max(0, Math.round(Number(editMinSubtotal) || 0)),
        isActive: editIsActive,
      });
      if (!res.ok) {
        setEditError(res.error ?? 'Gagal menyimpan perubahan voucher.');
        return;
      }
      setEditingVoucher(null);
    } finally {
      setIsUpdatingVoucher(false);
    }
  };

  const handleConfirmDeleteVoucher = async () => {
    if (!deletingVoucher) return;
    setDeleteVoucherError('');
    setIsDeletingVoucher(true);
    try {
      const res = await deleteVoucher(deletingVoucher.id);
      if (!res.ok) {
        setDeleteVoucherError(res.error ?? 'Gagal menghapus voucher.');
        return;
      }
      setDeletingVoucher(null);
    } finally {
      setIsDeletingVoucher(false);
    }
  };

  const handleApplyFlashSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFlashProduct) return;
    const pct = Math.min(75, Math.max(1, Math.round(Number(flashPercentInput) || 0)));
    await updateProductQuickStockAndPrice(
      selectedFlashProduct.id,
      selectedFlashProduct.stock,
      selectedFlashProduct.basePrice,
      pct
    );
    setFlashFeedback(
      `Flash sale ${pct}% diterapkan pada ${selectedFlashProduct.name}.`
    );
    setTimeout(() => setFlashFeedback(''), 3000);
  };

  const activeFlashCount = products.filter(
    (p) => (p.flashSaleDiscountPercent ?? 0) > 0
  ).length;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
          Manajemen Promo, Voucher &amp; Flash Sale
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Tambah, ubah, aktifkan, atau hapus kode voucher serta kelola program flash sale produk.
          Data pelanggan tersimpan otomatis di database.
        </p>
      </div>

      {/* Voucher Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-5">
          <form onSubmit={handleAddVoucher} className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Tambah Voucher Promo Baru
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="v-code"
                  className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1"
                >
                  Kode Voucher *
                </label>
                <input
                  id="v-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="JUMATBERKAH"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg uppercase font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor="v-type"
                  className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1"
                >
                  Tipe Diskon
                </label>
                <select
                  id="v-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as 'percent' | 'fixed')}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg"
                >
                  <option value="percent">Persentase (%)</option>
                  <option value="fixed">Nominal (Rp)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="v-val"
                  className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1"
                >
                  Nilai ({type === 'percent' ? '%' : 'Rp'})
                </label>
                <input
                  id="v-val"
                  type="number"
                  min={1}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor="v-min"
                  className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1"
                >
                  Min. Belanja (Rp)
                </label>
                <input
                  id="v-min"
                  type="number"
                  min={0}
                  step={5000}
                  value={minSubtotal}
                  onChange={(e) => setMinSubtotal(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="v-desc"
                className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1"
              >
                Keterangan Promo
              </label>
              <input
                id="v-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Diskon spesial akhir pekan"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg"
              />
            </div>

            {voucherError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {voucherError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={isSaving}>
              <Plus className="w-4 h-4" />
              <span>{isSaving ? 'Menyimpan...' : 'Tambah Voucher'}</span>
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Daftar Kode Voucher
            </h3>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {vouchers.length} voucher
            </span>
          </div>
          {vouchers.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400">
              Belum ada voucher promo. Tambahkan voucher baru melalui formulir di samping.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {vouchers.map((v) => (
                <div
                  key={v.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-50">
                      {v.code}{' '}
                      <span className="font-sans font-normal text-slate-600 dark:text-slate-400">
                        — {v.type === 'percent' ? `${v.value}%` : formatRupiah(v.value)} (Min.{' '}
                        {formatRupiah(v.minSubtotal)})
                      </span>
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {v.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleVoucherActive(v.id)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                        v.isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {v.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditVoucherModal(v)}
                      aria-label={`Edit voucher ${v.code}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDeleteVoucherError('');
                        setDeletingVoucher(v);
                      }}
                      aria-label={`Hapus voucher ${v.code}`}
                      className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Flash Sale & Diskon Paket Per Produk */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Manajemen Flash Sale &amp; Diskon Produk</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tambahkan produk ke program flash sale, ubah persentase diskon langsung, atau hapus
              flash sale kapan saja.
            </p>
          </div>
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto text-xs">
            <button
              type="button"
              onClick={() => setFlashFilter('all')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                flashFilter === 'all'
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Semua Produk ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setFlashFilter('active')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                flashFilter === 'active'
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sedang Flash Sale ({activeFlashCount})
            </button>
          </div>
        </div>

        {/* Add / Update Flash Sale Control Bar */}
        {products.length > 0 && (
          <form
            onSubmit={handleApplyFlashSale}
            className="px-5 py-4 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-end gap-3"
          >
            <div className="flex-1 min-w-0">
              <label
                htmlFor="flash-product-select"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Pilih Produk untuk Flash Sale
              </label>
              <select
                id="flash-product-select"
                value={selectedFlashProduct?.id ?? ''}
                onChange={(e) => setFlashProductId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatRupiah(p.basePrice)})
                    {p.flashSaleDiscountPercent ? ` — Diskon ${p.flashSaleDiscountPercent}%` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full md:w-36">
              <label
                htmlFor="flash-percent-input"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Diskon (%)
              </label>
              <input
                id="flash-percent-input"
                type="number"
                min={1}
                max={75}
                value={flashPercentInput}
                onChange={(e) => setFlashPercentInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg font-mono tabular-nums"
              />
            </div>
            {selectedFlashProduct && (
              <div className="text-xs text-slate-600 dark:text-slate-400 pb-1.5 tabular-nums whitespace-nowrap">
                Harga Promo:{' '}
                <strong className="text-blue-600 dark:text-blue-400">
                  {formatRupiah(
                    Math.round(
                      selectedFlashProduct.basePrice *
                        (1 - Math.min(75, Math.max(1, Number(flashPercentInput) || 0)) / 100)
                    )
                  )}
                </strong>
              </div>
            )}
            <Button type="submit" size="sm" className="self-start md:self-auto">
              <Plus className="w-3.5 h-3.5" />
              <span>Pasang Flash Sale</span>
            </Button>
          </form>
        )}

        {flashFeedback && (
          <p className="px-5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 border-b border-slate-200 dark:border-slate-800">
            {flashFeedback}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Menu</th>
                <th className="py-2.5 px-4 font-medium">Kategori</th>
                <th className="py-2.5 px-4 font-medium">Harga Normal</th>
                <th className="py-2.5 px-4 font-medium">Harga Setelah Promo</th>
                <th className="py-2.5 px-4 font-medium">Diskon Flash Sale (%)</th>
                <th className="py-2.5 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleFlashProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada produk yang sedang aktif di Flash Sale.
                  </td>
                </tr>
              ) : (
                visibleFlashProducts.map((p) => {
                  const pct = p.flashSaleDiscountPercent ?? 0;
                  const promoPrice = getEffectiveUnitPrice(p, 0);
                  return (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-50">
                        {p.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{p.category}</td>
                      <td className="py-3 px-4 tabular-nums text-slate-600 dark:text-slate-400">
                        {formatRupiah(p.basePrice)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold">
                        {pct > 0 ? (
                          <span className="text-blue-600 dark:text-blue-400">
                            {formatRupiah(promoPrice)}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">Normal</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            aria-label={`Diskon flash sale ${p.name}`}
                            min={0}
                            max={75}
                            value={pct}
                            onChange={(e) =>
                              void updateProductQuickStockAndPrice(
                                p.id,
                                p.stock,
                                p.basePrice,
                                Math.min(75, Math.max(0, Number(e.target.value) || 0))
                              )
                            }
                            className="w-16 px-2 py-1 bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded font-mono tabular-nums"
                          />
                          <span className="text-slate-500 dark:text-slate-400">%</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {pct > 0 ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void updateProductQuickStockAndPrice(p.id, p.stock, p.basePrice, 0)
                            }
                            aria-label={`Hapus flash sale ${p.name}`}
                            className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus Promo</span>
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Ringkasan Pelanggan Database */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {customers.length} Pelanggan Tercatat Otomatis di Database
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Lihat rincian pembelian produk keseluruhan per pelanggan, ekspor Excel/PDF, dan kontak
              WhatsApp di menu <strong>Rekapitulasi Pelanggan</strong>.
            </p>
          </div>
        </div>
      </Card>

      {/* Edit Voucher Modal */}
      {editingVoucher && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-edit-voucher-title"
        >
          <form
            onSubmit={handleSaveEditVoucher}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-slate-900 dark:text-slate-50"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 id="modal-edit-voucher-title" className="text-base font-semibold">
                Edit Voucher: {editingVoucher.code}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal edit voucher"
                onClick={() => setEditingVoucher(null)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ev-code" className="block text-xs font-medium mb-1">
                  Kode Voucher *
                </label>
                <input
                  id="ev-code"
                  type="text"
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg uppercase font-mono"
                />
              </div>
              <div>
                <label htmlFor="ev-type" className="block text-xs font-medium mb-1">
                  Tipe Diskon
                </label>
                <select
                  id="ev-type"
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as 'percent' | 'fixed')}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="percent">Persentase (%)</option>
                  <option value="fixed">Nominal (Rp)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ev-val" className="block text-xs font-medium mb-1">
                  Nilai ({editType === 'percent' ? '%' : 'Rp'})
                </label>
                <input
                  id="ev-val"
                  type="number"
                  min={1}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="ev-min" className="block text-xs font-medium mb-1">
                  Min. Belanja (Rp)
                </label>
                <input
                  id="ev-min"
                  type="number"
                  min={0}
                  step={5000}
                  value={editMinSubtotal}
                  onChange={(e) => setEditMinSubtotal(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ev-desc" className="block text-xs font-medium mb-1">
                Keterangan Promo
              </label>
              <input
                id="ev-desc"
                type="text"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={editIsActive}
                onChange={(e) => setEditIsActive(e.target.checked)}
                className="accent-blue-600"
              />
              <span>Voucher aktif dan dapat digunakan pembeli</span>
            </label>

            {editError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {editError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button variant="outline" size="sm" onClick={() => setEditingVoucher(null)}>
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isUpdatingVoucher}>
                {isUpdatingVoucher ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Voucher Modal */}
      {deletingVoucher && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-delete-voucher-title"
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-slate-900 dark:text-slate-50">
            <div className="flex items-start justify-between gap-3">
              <h3 id="modal-delete-voucher-title" className="text-base font-semibold">
                Hapus Kode Voucher?
              </h3>
              <button
                type="button"
                aria-label="Tutup konfirmasi hapus voucher"
                onClick={() => setDeletingVoucher(null)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Voucher{' '}
              <strong className="font-mono text-slate-900 dark:text-slate-50">
                {deletingVoucher.code}
              </strong>{' '}
              akan dihapus permanen dari daftar promo di database PostgreSQL.
            </p>
            {deleteVoucherError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {deleteVoucherError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="outline"
                size="sm"
                disabled={isDeletingVoucher}
                onClick={() => setDeletingVoucher(null)}
              >
                Batal
              </Button>
              <Button
                size="sm"
                disabled={isDeletingVoucher}
                onClick={() => void handleConfirmDeleteVoucher()}
                className="bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700 text-white"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingVoucher ? 'Menghapus...' : 'Ya, Hapus Voucher'}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
