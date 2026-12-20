import React, { useState } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PRODUCT_IMAGE_GALLERY } from '../../data/seedData';
import type { Product, ProductCategory } from '../../types/store';
import { formatRupiah } from '../../utils/storeLogic';
import { ProductImage } from '../ProductImage';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Dimsum Kukus',
  'Dimsum Goreng',
  'Frozen Food',
  'Saus & Chili Oil',
  'Minuman',
  'Paket Bundling',
];

export const AdminProductsTab: React.FC = () => {
  const {
    products,
    stockLogs,
    upsertProduct,
    toggleProductActive,
    deleteProduct,
    updateProductQuickStockAndPrice,
  } = useStore();

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Dimsum Kukus');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState('28000');
  const [stock, setStock] = useState('25');
  const [rawMaterialName, setRawMaterialName] = useState('Adonan Ayam Udang (gr)');
  const [rawMaterialStock, setRawMaterialStock] = useState('4000');
  const [rawMaterialPerOrder, setRawMaterialPerOrder] = useState('150');
  const [imageUrl, setImageUrl] = useState(PRODUCT_IMAGE_GALLERY[0].url);
  const [hasSpiceOption, setHasSpiceOption] = useState(true);
  const [hasSauceOption, setHasSauceOption] = useState(true);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const openAddModal = () => {
    setEditingProduct(null);
    setIsAdding(true);
    setName('');
    setCategory('Dimsum Kukus');
    setDescription('');
    setBasePrice('28000');
    setStock('25');
    setRawMaterialName('Adonan Ayam Udang (gr)');
    setRawMaterialStock('4000');
    setRawMaterialPerOrder('150');
    setImageUrl(PRODUCT_IMAGE_GALLERY[0].url);
    setHasSpiceOption(true);
    setHasSauceOption(true);
    setFormError('');
  };

  const openEditModal = (p: Product) => {
    setIsAdding(false);
    setEditingProduct(p);
    setName(p.name);
    setCategory(p.category);
    setDescription(p.description);
    setBasePrice(String(p.basePrice));
    setStock(String(p.stock));
    setRawMaterialName(p.rawMaterialName);
    setRawMaterialStock(String(p.rawMaterialStock));
    setRawMaterialPerOrder(String(p.rawMaterialPerOrder));
    setImageUrl(p.imageUrl);
    setHasSpiceOption(p.hasSpiceOption);
    setHasSauceOption(p.hasSauceOption);
    setFormError('');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !description.trim()) {
      setFormError('Nama menu dan deskripsi wajib diisi.');
      return;
    }
    const parsedPrice = Number(basePrice);
    const parsedStock = Number(stock);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('Harga dasar harus berupa angka lebih dari 0.');
      return;
    }

    const nextProduct: Product = editingProduct
      ? {
          ...editingProduct,
          name: name.trim(),
          category,
          description: description.trim(),
          basePrice: Math.round(parsedPrice),
          stock: Math.max(0, Math.round(parsedStock)),
          rawMaterialName: rawMaterialName.trim() || 'Bahan Baku Utama',
          rawMaterialStock: Math.max(0, Math.round(Number(rawMaterialStock) || 0)),
          rawMaterialPerOrder: Math.max(1, Math.round(Number(rawMaterialPerOrder) || 1)),
          imageUrl,
          hasSpiceOption,
          hasSauceOption,
        }
      : {
          id: `prod-${Date.now()}`,
          name: name.trim(),
          category,
          description: description.trim(),
          basePrice: Math.round(parsedPrice),
          imageUrl,
          stock: Math.max(0, Math.round(parsedStock)),
          rawMaterialName: rawMaterialName.trim() || 'Bahan Baku Utama',
          rawMaterialStock: Math.max(0, Math.round(Number(rawMaterialStock) || 1000)),
          rawMaterialPerOrder: Math.max(1, Math.round(Number(rawMaterialPerOrder) || 1)),
          soldCount: 0,
          rating: 5.0,
          isPopular: false,
          isActive: true,
          hasSpiceOption,
          hasSauceOption,
          packOptions: [
            { id: 'p-std', label: 'Porsi Reguler', priceDelta: 0, stockUnits: 1 },
            { id: 'p-lg', label: 'Porsi Besar (2x)', priceDelta: Math.round(parsedPrice * 0.85), stockUnits: 2 },
          ],
          reviews: [],
        };

    setIsSaving(true);
    try {
      await upsertProduct(nextProduct);
      setEditingProduct(null);
      setIsAdding(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteProduct) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      const res = await deleteProduct(confirmDeleteProduct.id);
      if (!res.ok) {
        setDeleteError(res.error ?? 'Gagal menghapus produk.');
        return;
      }
      setConfirmDeleteProduct(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            Manajemen Produk, Harga &amp; Stok Otomatis
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Perubahan menu, harga, stok, dan status aktif tersimpan di PostgreSQL dan langsung
            tampil di katalog.
          </p>
        </div>
        <Button onClick={openAddModal} size="sm" className="self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          <span>Tambah Menu Baru</span>
        </Button>
      </div>

      {/* Products Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Produk</th>
                <th className="py-2.5 px-4 font-medium">Kategori</th>
                <th className="py-2.5 px-4 font-medium">Harga Dasar</th>
                <th className="py-2.5 px-4 font-medium">Stok Jadi</th>
                <th className="py-2.5 px-4 font-medium">Bahan Baku</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                        <ProductImage
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-50 truncate max-w-[200px]">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Terjual {p.soldCount}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {p.category}
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      aria-label={`Harga ${p.name}`}
                      value={p.basePrice}
                      min={1000}
                      step={500}
                      onChange={(e) =>
                        void updateProductQuickStockAndPrice(
                          p.id,
                          p.stock,
                          Number(e.target.value) || p.basePrice,
                          p.flashSaleDiscountPercent
                        )
                      }
                      className="w-24 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded font-mono tabular-nums text-slate-900 dark:text-slate-50 bg-white dark:bg-[#090D16]"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      aria-label={`Stok ${p.name}`}
                      value={p.stock}
                      min={0}
                      onChange={(e) =>
                        void updateProductQuickStockAndPrice(
                          p.id,
                          Number(e.target.value) || 0,
                          p.basePrice,
                          p.flashSaleDiscountPercent
                        )
                      }
                      className={`w-16 px-2 py-1 border rounded font-mono tabular-nums bg-white dark:bg-[#090D16] ${
                        p.stock <= 8
                          ? 'border-amber-400 text-amber-700 dark:text-amber-400 font-semibold'
                          : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50'
                      }`}
                    />
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums">
                    <span>{p.rawMaterialName}: </span>
                    <strong className="text-slate-900 dark:text-slate-50">
                      {p.rawMaterialStock}
                    </strong>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => void toggleProductActive(p.id)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap ${
                        p.isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {p.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(p)}
                        aria-label={`Ubah detail ${p.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDeleteError('');
                          setConfirmDeleteProduct(p);
                        }}
                        aria-label={`Hapus produk ${p.name}`}
                        className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Automatic Stock Deduction Log */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Log Pemotongan Stok Otomatis (Produk Jadi &amp; Bahan Baku)
          </h3>
        </div>
        {stockLogs.length === 0 ? (
          <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
            Belum ada riwayat pemotongan stok otomatis.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Waktu</th>
                  <th className="py-2.5 px-4 font-medium">Pesanan</th>
                  <th className="py-2.5 px-4 font-medium">Menu</th>
                  <th className="py-2.5 px-4 font-medium text-right">Stok Jadi Terpotong</th>
                  <th className="py-2.5 px-4 font-medium text-right">Bahan Baku Terpotong</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {stockLogs.slice(0, 10).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 tabular-nums">
                      {new Date(log.timestamp).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-900 dark:text-slate-50">
                      {log.orderId}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-50">
                      {log.productName}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                      -{log.unitsDeducted}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      -{log.rawMaterialDeducted} ({log.rawMaterialName})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add/Edit Product Modal */}
      {(isAdding || editingProduct) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-admin-product-title"
        >
          <form
            onSubmit={handleSaveProduct}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full p-6 space-y-4 my-auto text-slate-900 dark:text-slate-50"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 id="modal-admin-product-title" className="text-lg font-semibold">
                {editingProduct ? `Edit Menu: ${editingProduct.name}` : 'Tambah Menu Baru'}
              </h3>
              <button
                type="button"
                aria-label="Tutup form produk"
                onClick={() => {
                  setEditingProduct(null);
                  setIsAdding(false);
                }}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-name" className="block text-xs font-medium mb-1">
                  Nama Produk *
                </label>
                <input
                  id="prod-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Lumpia Kulit Tahu"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                />
              </div>
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-medium mb-1">
                  Kategori
                </label>
                <select
                  id="prod-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prod-desc" className="block text-xs font-medium mb-1">
                Deskripsi Produk *
              </label>
              <textarea
                id="prod-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan bahan utama, tekstur, dan saran penyajian..."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="prod-price" className="block text-xs font-medium mb-1">
                  Harga Dasar (Rp) *
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min={1000}
                  step={500}
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {formatRupiah(Number(basePrice) || 0)}
                </span>
              </div>
              <div>
                <label htmlFor="prod-stock" className="block text-xs font-medium mb-1">
                  Stok Produk Jadi
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="prod-raw-name" className="block text-xs font-medium mb-1">
                  Bahan Baku
                </label>
                <input
                  id="prod-raw-name"
                  type="text"
                  value={rawMaterialName}
                  onChange={(e) => setRawMaterialName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-raw-stock" className="block text-xs font-medium mb-1">
                  Stok Bahan Baku Total
                </label>
                <input
                  id="prod-raw-stock"
                  type="number"
                  min={0}
                  value={rawMaterialStock}
                  onChange={(e) => setRawMaterialStock(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="prod-raw-per" className="block text-xs font-medium mb-1">
                  Pemakaian per Porsi
                </label>
                <input
                  id="prod-raw-per"
                  type="number"
                  min={1}
                  value={rawMaterialPerOrder}
                  onChange={(e) => setRawMaterialPerOrder(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Foto Produk</span>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer hover:underline">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Foto Kustom</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" />
                </label>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {PRODUCT_IMAGE_GALLERY.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setImageUrl(img.url)}
                    title={img.label}
                    className={`aspect-square rounded-md overflow-hidden border-2 ${
                      imageUrl === img.url ? 'border-blue-600 dark:border-blue-400' : 'border-transparent'
                    }`}
                  >
                    <ProductImage src={img.url} alt={img.label} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasSpiceOption}
                  onChange={(e) => setHasSpiceOption(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>Tampilkan opsi level pedas</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasSauceOption}
                  onChange={(e) => setHasSauceOption(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>Tampilkan opsi pilihan saus</span>
              </label>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingProduct(null);
                  setIsAdding(false);
                }}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isSaving}>
                {isSaving ? 'Menyimpan...' : 'Simpan Menu'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Product Modal */}
      {confirmDeleteProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-delete-product-title"
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-slate-900 dark:text-slate-50">
            <div className="flex items-start justify-between gap-3">
              <h3 id="modal-delete-product-title" className="text-base font-semibold">
                Hapus Produk dari Katalog?
              </h3>
              <button
                type="button"
                aria-label="Tutup konfirmasi hapus"
                onClick={() => setConfirmDeleteProduct(null)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Produk <strong className="text-slate-900 dark:text-slate-50">{confirmDeleteProduct.name}</strong>{' '}
              akan dihapus permanen dari katalog toko dan database PostgreSQL. Catatan riwayat
              pesanan sebelumnya tetap tersimpan aman.
            </p>
            {deleteError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {deleteError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteProduct(null)}
              >
                Batal
              </Button>
              <Button
                size="sm"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700 text-white"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Menghapus...' : 'Ya, Hapus Produk'}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
