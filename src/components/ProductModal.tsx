import React, { useEffect, useState } from 'react';
import { Minus, Plus, Star, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product, SauceChoice, SpiceLevel } from '../types/store';
import { formatRupiah, getEffectiveUnitPrice } from '../utils/storeLogic';
import { ProductImage } from './ProductImage';

const SPICE_OPTIONS: SpiceLevel[] = ['Original', 'Pedas Sedang', 'Ekstra Pedas'];
const SAUCE_OPTIONS: SauceChoice[] = [
  'Chili Oil Signature',
  'Saus Mentai',
  'Saus Asam Manis',
  'Tanpa Saus',
];

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onAddedToCart: () => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  onClose,
  onAddedToCart,
}) => {
  const { addToCart } = useStore();
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel>('Original');
  const [sauceChoice, setSauceChoice] = useState<SauceChoice>('Chili Oil Signature');
  const [note, setNote] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (product) {
      setSelectedPackId(product.packOptions[0]?.id ?? '');
      setSpiceLevel('Original');
      setSauceChoice('Chili Oil Signature');
      setNote('');
      setQuantity(1);
      setErrorMsg('');
    }
  }, [product]);

  if (!product) return null;

  const selectedPack =
    product.packOptions.find((p) => p.id === selectedPackId) ?? product.packOptions[0];
  const unitPrice = getEffectiveUnitPrice(product, selectedPack?.priceDelta ?? 0);
  const maxQty = Math.max(
    1,
    Math.floor(product.stock / Math.max(1, selectedPack?.stockUnits ?? 1))
  );
  const hasStock = product.stock >= (selectedPack?.stockUnits ?? 1);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPack) return;
    const res = addToCart({
      productId: product.id,
      productName: product.name,
      imageUrl: product.imageUrl,
      category: product.category,
      packId: selectedPack.id,
      packLabel: selectedPack.label,
      spiceLevel: product.hasSpiceOption ? spiceLevel : undefined,
      sauceChoice: product.hasSauceOption ? sauceChoice : undefined,
      note: note.trim(),
      unitPrice,
      stockUnitsPerItem: selectedPack.stockUnits,
      quantity,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal menambahkan ke keranjang.');
      return;
    }
    onAddedToCart();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <div className="bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-xl max-w-3xl w-full overflow-hidden my-auto max-h-[90vh] flex flex-col text-[#18181B] dark:text-[#F4F4F5]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E3DC] dark:border-[#2B2F3A]">
          <span className="text-xs font-medium text-[#78716C] dark:text-[#A1A1AA]">
            {product.category}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail produk"
            className="p-1.5 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#F8F7F4] dark:hover:bg-[#22252D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 space-y-3">
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#EFECE6] dark:bg-[#22252D] border border-[#E5E3DC] dark:border-[#2B2F3A]">
                <ProductImage
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                  <span className="tabular-nums font-medium text-[#18181B] dark:text-[#F4F4F5]">
                    {product.rating.toFixed(1)}
                  </span>
                  <span>({product.reviews.length} ulasan)</span>
                </span>
                <span className="tabular-nums">Tersedia: {product.stock} stok</span>
              </div>
            </div>

            <div className="md:col-span-7 space-y-5">
              <div>
                <h2
                  id="modal-product-title"
                  className="font-display text-2xl font-semibold text-[#18181B] dark:text-[#F4F4F5]"
                >
                  {product.name}
                </h2>
                <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] mt-1.5 leading-relaxed">
                  {product.description}
                </p>
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-xl font-semibold tabular-nums">
                    {formatRupiah(unitPrice)}
                  </span>
                  {(product.flashSaleDiscountPercent ?? 0) > 0 && (
                    <span className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                      Diskon Flash Sale {product.flashSaleDiscountPercent}%
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold">Pilihan Isi / Kemasan</span>
                <div className="flex flex-wrap gap-2">
                  {product.packOptions.map((pack) => {
                    const active = pack.id === selectedPack?.id;
                    const packPrice = getEffectiveUnitPrice(product, pack.priceDelta);
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => {
                          setSelectedPackId(pack.id);
                          setQuantity(1);
                          setErrorMsg('');
                        }}
                        className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-[#B91C1C] dark:text-[#F87171]'
                            : 'border-[#E5E3DC] dark:border-[#2B2F3A] text-[#57534E] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {pack.label} · {formatRupiah(packPrice)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {product.hasSpiceOption && (
                <div className="space-y-2">
                  <span className="block text-xs font-semibold">Level Pedas</span>
                  <div className="flex flex-wrap gap-2">
                    {SPICE_OPTIONS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSpiceLevel(lvl)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          spiceLevel === lvl
                            ? 'border-[#18181B] dark:border-[#F4F4F5] bg-[#18181B] dark:bg-[#F4F4F5] text-white dark:text-[#18181B]'
                            : 'border-[#E5E3DC] dark:border-[#2B2F3A] text-[#57534E] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {product.hasSauceOption && (
                <div className="space-y-2">
                  <label htmlFor="select-sauce" className="block text-xs font-semibold">
                    Pilihan Jenis Saus
                  </label>
                  <select
                    id="select-sauce"
                    value={sauceChoice}
                    onChange={(e) => setSauceChoice(e.target.value as SauceChoice)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  >
                    {SAUCE_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="buyer-note" className="block text-xs font-semibold">
                  Catatan Khusus Pembeli (Opsional)
                </label>
                <textarea
                  id="buyer-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: kukus ekstra empuk, saus chili oil dipisah..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg placeholder:text-[#A8A29E] focus:outline-none focus:border-[#B91C1C]"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#F0EEE9] dark:border-[#2B2F3A]">
                <div className="flex items-center border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg">
                  <button
                    type="button"
                    aria-label="Kurangi jumlah"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-[#57534E] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-sm font-semibold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Tambah jumlah"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    className="p-2.5 text-[#57534E] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={!hasStock}
                  className="flex-1 sm:flex-initial px-6 py-2.5 rounded-lg bg-[#B91C1C] text-white text-sm font-medium hover:bg-[#991B1B] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {hasStock
                    ? `Tambah ke Keranjang · ${formatRupiah(unitPrice * quantity)}`
                    : 'Stok Tidak Mencukupi'}
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E5E3DC] dark:border-[#2B2F3A] pt-5 space-y-3">
            <h3 className="text-sm font-semibold">
              Ulasan Pembeli ({product.reviews.length})
            </h3>
            {product.reviews.length === 0 ? (
              <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                Belum ada ulasan tertulis untuk menu ini. Pesan dan jadilah yang pertama mengulas.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {product.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{rev.authorName}</span>
                      <span className="inline-flex items-center gap-0.5 tabular-nums text-amber-600 dark:text-amber-400">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
