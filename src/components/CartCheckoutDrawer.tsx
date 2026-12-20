import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, LogIn, Minus, Plus, QrCode, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import type { DeliveryMethodId, PaymentMethodId } from '../types/store';
import {
  calculateCheckoutTotals,
  calculateVoucherDiscount,
  DEFAULT_COURIER_DISTANCE_KM,
  DELIVERY_METHODS,
  estimateCourierFee,
  formatRupiah,
  isOnlineCourierMethod,
  normalizeCourierDistanceKm,
  ONLINE_COURIER_METHODS,
} from '../utils/storeLogic';
import { ProductImage } from './ProductImage';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  onRequireBuyerLogin: () => void;
  onOrderSuccess: (orderId: string) => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  onClose,
  onRequireBuyerLogin,
  onOrderSuccess,
}) => {
  const { firebaseUser, dbUser } = useAuth();
  const { cart, vouchers, updateCartQty, removeFromCart, placeOrder } = useStore();

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethodId>('gojek');
  const [distanceKmInput, setDistanceKmInput] = useState<string>(String(DEFAULT_COURIER_DISTANCE_KM));
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string>('');
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  useEffect(() => {
    if (open && dbUser?.displayName && !customerName) {
      setCustomerName(dbUser.displayName);
    }
  }, [open, dbUser?.displayName, customerName]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('qris');
  const [autoVerifyPayment, setAutoVerifyPayment] = useState(true);
  const [proofDataUrl, setProofDataUrl] = useState<string | undefined>(undefined);
  const [proofName, setProofName] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const safeDistanceKm = useMemo(
    () => normalizeCourierDistanceKm(Number(distanceKmInput)),
    [distanceKmInput]
  );

  const appliedVoucher = useMemo(
    () => vouchers.find((v) => v.code.toUpperCase() === appliedPromoCode.toUpperCase()),
    [vouchers, appliedPromoCode]
  );

  const totals = useMemo(
    () => calculateCheckoutTotals(cart, deliveryMethod, appliedVoucher, safeDistanceKm),
    [cart, deliveryMethod, appliedVoucher, safeDistanceKm]
  );

  const otherDeliveryMethods = useMemo(
    () => DELIVERY_METHODS.filter((m) => !m.isOnlineCourier),
    []
  );
  const selectedMethodIsOnlineCourier = isOnlineCourierMethod(deliveryMethod);
  const selectedDeliveryMeta = DELIVERY_METHODS.find((m) => m.id === deliveryMethod);

  if (!open) return null;

  const handleApplyPromo = () => {
    const trimmed = promoInput.trim().toUpperCase();
    if (!trimmed) {
      setAppliedPromoCode('');
      setPromoFeedback(null);
      return;
    }
    const found = vouchers.find((v) => v.code.toUpperCase() === trimmed);
    const evalResult = calculateVoucherDiscount(found, totals.subtotal);
    if (!evalResult.valid) {
      setAppliedPromoCode('');
      setPromoFeedback({ ok: false, text: evalResult.reason ?? 'Kode promo tidak berlaku.' });
      return;
    }
    setAppliedPromoCode(found!.code);
    setPromoFeedback({
      ok: true,
      text: `Kode ${found!.code} aktif — hemat ${formatRupiah(evalResult.discountAmount)}.`,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!firebaseUser) {
      setFormError('Silakan masuk sebagai pembeli terlebih dahulu untuk menyelesaikan pesanan.');
      onRequireBuyerLogin();
      return;
    }
    if (!customerName.trim()) {
      setFormError('Nama lengkap pemesan wajib diisi.');
      return;
    }
    if (!customerPhone.trim()) {
      setFormError('Nomor WhatsApp aktif wajib diisi.');
      return;
    }
    if (deliveryMethod !== 'pickup' && !customerAddress.trim()) {
      setFormError('Alamat pengiriman wajib diisi untuk metode pengantaran.');
      return;
    }

    setSubmitting(true);
    const result = await placeOrder({
      customerName,
      customerPhone,
      customerAddress,
      deliveryMethod,
      estimatedDistanceKm: selectedMethodIsOnlineCourier ? safeDistanceKm : undefined,
      promoCode: appliedPromoCode || undefined,
      paymentMethod,
      paymentVerified: autoVerifyPayment || Boolean(proofDataUrl),
      paymentProofDataUrl: proofDataUrl,
      paymentProofName: proofName,
    });
    setSubmitting(false);

    if (!result.ok || !result.order) {
      setFormError(result.error ?? 'Gagal memproses pesanan.');
      return;
    }

    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setPromoInput('');
    setAppliedPromoCode('');
    setPromoFeedback(null);
    setProofDataUrl(undefined);
    setProofName(undefined);
    onOrderSuccess(result.order.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-cart-title"
    >
      <div className="bg-white dark:bg-[#181A20] w-full max-w-lg h-full flex flex-col border-l border-[#E5E3DC] dark:border-[#2B2F3A] text-[#18181B] dark:text-[#F4F4F5]">
        <div className="px-6 py-4 border-b border-[#E5E3DC] dark:border-[#2B2F3A] flex items-center justify-between">
          <div>
            <h2 id="drawer-cart-title" className="font-display text-xl font-semibold">
              Keranjang &amp; Checkout
            </h2>
            <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] tabular-nums">
              {cart.reduce((s, c) => s + c.quantity, 0)} item siap dipesan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang belanja"
            className="p-2 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#F8F7F4] dark:hover:bg-[#22252D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <p className="text-base font-semibold">Keranjang belanja masih kosong</p>
            <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-xs">
              Pilih dimsum kukus, goreng, frozen pack, atau chili oil dari katalog untuk mulai memesan.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#18181B] dark:bg-[#F4F4F5] text-white dark:text-[#18181B] text-sm font-medium hover:bg-[#B91C1C] dark:hover:bg-[#DC2626] dark:hover:text-white transition-colors"
            >
              Lihat Katalog Menu
            </button>
          </div>
        ) : (
          <form onSubmit={handleCheckoutSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="space-y-3">
              {cart.map((item) => (
                <div
                  key={item.cartItemId}
                  className="flex gap-3 p-3 rounded-lg border border-[#E5E3DC] dark:border-[#2B2F3A] bg-[#F8F7F4] dark:bg-[#0F1115]"
                >
                  <div className="w-16 h-16 rounded-md overflow-hidden bg-[#EFECE6] dark:bg-[#22252D] shrink-0">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold truncate">{item.productName}</h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.cartItemId)}
                        aria-label={`Hapus ${item.productName} dari keranjang`}
                        className="text-[#78716C] hover:text-[#DC2626] p-0.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                      {[item.packLabel, item.spiceLevel, item.sauceChoice]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {item.note && (
                      <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] italic">
                        Catatan: {item.note}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatRupiah(item.unitPrice * item.quantity)}
                      </span>
                      <div className="flex items-center border border-[#E5E3DC] dark:border-[#2B2F3A] bg-white dark:bg-[#181A20] rounded-md">
                        <button
                          type="button"
                          aria-label={`Kurangi jumlah ${item.productName}`}
                          onClick={() => updateCartQty(item.cartItemId, item.quantity - 1)}
                          className="p-1.5 text-[#57534E] dark:text-[#A1A1AA]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Tambah jumlah ${item.productName}`}
                          onClick={() => updateCartQty(item.cartItemId, item.quantity + 1)}
                          className="p-1.5 text-[#57534E] dark:text-[#A1A1AA]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-[#E5E3DC] dark:border-[#2B2F3A] pt-4">
              <label htmlFor="promo-code-input" className="block text-xs font-semibold">
                Kode Promo / Voucher
              </label>
              <div className="flex gap-2">
                <input
                  id="promo-code-input"
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Masukkan kode voucher"
                  className="flex-1 px-3 py-2 text-sm bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg uppercase font-mono focus:outline-none focus:border-[#B91C1C]"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-4 py-2 rounded-lg border border-[#18181B] dark:border-[#F4F4F5] text-xs font-medium hover:bg-[#18181B] hover:text-white dark:hover:bg-[#F4F4F5] dark:hover:text-[#18181B] transition-colors whitespace-nowrap"
                >
                  Terapkan
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                <span>Voucher tersedia:</span>
                {vouchers
                  .filter((v) => v.isActive)
                  .map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setPromoInput(v.code);
                        const evalRes = calculateVoucherDiscount(v, totals.subtotal);
                        if (evalRes.valid) {
                          setAppliedPromoCode(v.code);
                          setPromoFeedback({
                            ok: true,
                            text: `Kode ${v.code} aktif — hemat ${formatRupiah(evalRes.discountAmount)}.`,
                          });
                        } else {
                          setAppliedPromoCode('');
                          setPromoFeedback({
                            ok: false,
                            text: evalRes.reason ?? 'Kode promo belum memenuhi syarat.',
                          });
                        }
                      }}
                      className="font-mono font-medium text-[#B91C1C] dark:text-[#F87171] hover:underline"
                    >
                      {v.code}
                    </button>
                  ))}
              </div>
              {promoFeedback && (
                <p
                  className={`text-xs font-medium ${
                    promoFeedback.ok ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#DC2626]'
                  }`}
                >
                  {promoFeedback.text}
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-[#E5E3DC] dark:border-[#2B2F3A] pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-semibold">
                  Pilih Jasa Kurir Online &amp; Pengiriman
                </span>
                {selectedMethodIsOnlineCourier && (
                  <span className="text-[11px] font-medium text-[#B91C1C] dark:text-[#F87171]">
                    Ditanggung pembeli
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F8F7F4] dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A]">
                <label
                  htmlFor="courier-distance-km"
                  className="text-[11px] font-medium text-[#57534E] dark:text-[#A1A1AA]"
                >
                  Estimasi jarak pengiriman (km)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="courier-distance-km"
                    type="number"
                    min={1}
                    max={50}
                    step={0.5}
                    value={distanceKmInput}
                    onChange={(e) => setDistanceKmInput(e.target.value)}
                    className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums text-right bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-md focus:outline-none focus:border-[#B91C1C]"
                  />
                  <span className="text-xs text-[#78716C] dark:text-[#A1A1AA]">km</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#78716C] dark:text-[#A1A1AA]">
                  Jasa Kurir Online (Biaya Kurir Ditanggung Pembeli)
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {ONLINE_COURIER_METHODS.map((method) => {
                    const selected = deliveryMethod === method.id;
                    const estimatedFee = estimateCourierFee(method.id, safeDistanceKm);
                    return (
                      <label
                        key={method.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#B91C1C] bg-[#B91C1C]/10'
                            : 'border-[#E5E3DC] dark:border-[#2B2F3A] hover:border-[#D6D3D1] dark:hover:border-[#3F4554]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="radio"
                            name="deliveryMethod"
                            value={method.id}
                            checked={selected}
                            onChange={() => setDeliveryMethod(method.id)}
                            className="accent-[#B91C1C] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{method.label}</div>
                            <div className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                              {method.etaText} · {safeDistanceKm} km
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xs font-semibold tabular-nums block">
                            ~{formatRupiah(estimatedFee)}
                          </span>
                          <span className="text-[10px] text-[#78716C] dark:text-[#A1A1AA]">
                            estimasi
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-[#78716C] dark:text-[#A1A1AA]">
                  Opsi Lainnya
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {otherDeliveryMethods.map((method) => {
                    const selected = deliveryMethod === method.id;
                    const effectiveFee =
                      method.id === 'kurir_toko' && totals.subtotal >= 150000 ? 0 : method.fee;
                    return (
                      <label
                        key={method.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#B91C1C] bg-[#B91C1C]/10'
                            : 'border-[#E5E3DC] dark:border-[#2B2F3A]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="deliveryMethod"
                            value={method.id}
                            checked={selected}
                            onChange={() => setDeliveryMethod(method.id)}
                            className="accent-[#B91C1C]"
                          />
                          <div>
                            <div className="text-xs font-semibold">{method.label}</div>
                            <div className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">
                              {method.etaText}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold tabular-nums">
                          {effectiveFee === 0 ? 'Gratis' : formatRupiah(effectiveFee)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {selectedMethodIsOnlineCourier && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-[11px] text-[#92400E] dark:text-amber-300">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>
                    Estimasi biaya jasa kurir <strong>{selectedDeliveryMeta?.label}</strong> sebesar{' '}
                    <strong>{formatRupiah(totals.deliveryFee)}</strong> (jarak ~{safeDistanceKm} km){' '}
                    <strong>sepenuhnya ditanggung oleh pembeli</strong>.
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-[#E5E3DC] dark:border-[#2B2F3A] pt-4">
              <span className="block text-xs font-semibold">Data Penerima</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cust-name" className="block text-[11px] text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Nama Pemesan *
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Nadia Kusuma"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
                <div>
                  <label htmlFor="cust-phone" className="block text-[11px] text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    No. WhatsApp *
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>
              {deliveryMethod !== 'pickup' && (
                <div>
                  <label htmlFor="cust-addr" className="block text-[11px] text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Alamat Lengkap Pengiriman *
                  </label>
                  <textarea
                    id="cust-addr"
                    rows={2}
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Nama jalan, nomor rumah, patokan..."
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-[#E5E3DC] dark:border-[#2B2F3A] pt-4">
              <span className="block text-xs font-semibold">Pembayaran Digital &amp; Konfirmasi</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'qris', label: 'QRIS' },
                    { id: 'bank_transfer', label: 'Transfer Bank' },
                    { id: 'ewallet', label: 'E-Wallet' },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                      paymentMethod === pm.id
                        ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-[#B91C1C] dark:text-[#F87171]'
                        : 'border-[#E5E3DC] dark:border-[#2B2F3A] text-[#57534E] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8F7F4] dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] space-y-2.5 text-xs">
                {paymentMethod === 'qris' && (
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-md bg-white border border-[#E5E3DC] flex items-center justify-center shrink-0">
                      <QrCode className="w-8 h-8 text-[#18181B]" />
                    </div>
                    <div>
                      <p className="font-semibold">QRIS Instan Kedai Dimsum</p>
                      <p className="text-[#57534E] dark:text-[#A1A1AA]">
                        Scan melalui GoPay, OVO, Dana, ShopeePay, atau m-Banking.
                      </p>
                    </div>
                  </div>
                )}
                {paymentMethod === 'bank_transfer' && (
                  <div>
                    <p className="font-semibold">
                      Transfer Virtual Account BCA: <span className="font-mono">8801 2345 9910</span>
                    </p>
                    <p className="text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                      Mandiri VA: <span className="font-mono">8950 0011 7820</span>
                    </p>
                  </div>
                )}
                {paymentMethod === 'ewallet' && (
                  <div>
                    <p className="font-semibold">
                      GoPay / OVO / DANA: <span className="font-mono">0812-9000-4411</span>
                    </p>
                    <p className="text-[#57534E] dark:text-[#A1A1AA] mt-0.5">
                      Verifikasi otomatis tersedia atau unggah tangkapan layar bukti bayar.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E3DC] dark:border-[#2B2F3A]">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={autoVerifyPayment}
                      onChange={(e) => setAutoVerifyPayment(e.target.checked)}
                      className="accent-[#15803D]"
                    />
                    <span>Verifikasi pembayaran otomatis sekarang</span>
                  </label>

                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#E5E3DC] dark:border-[#2B2F3A] bg-white dark:bg-[#181A20] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{proofName ? 'Ganti Bukti' : 'Unggah Bukti'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                {proofName && (
                  <p className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Bukti terlampir: {proofName}
                  </p>
                )}
              </div>
            </div>

            <div className="border-t border-[#E5E3DC] dark:border-[#2B2F3A] pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-[#57534E] dark:text-[#A1A1AA]">
                <span>Subtotal Produk</span>
                <span className="tabular-nums">{formatRupiah(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#57534E] dark:text-[#A1A1AA]">
                <span>
                  {selectedMethodIsOnlineCourier
                    ? `Estimasi Kurir ${selectedDeliveryMeta?.label.split(' ')[0]} (ditanggung pembeli)`
                    : 'Ongkos Kirim'}
                </span>
                <span className="tabular-nums">
                  {totals.deliveryFee === 0 ? 'Gratis' : formatRupiah(totals.deliveryFee)}
                </span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-[#15803D] dark:text-emerald-400">
                  <span>Diskon Promo ({appliedPromoCode})</span>
                  <span className="tabular-nums">-{formatRupiah(totals.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold pt-2 border-t border-[#F0EEE9] dark:border-[#2B2F3A]">
                <span>Total Bayar</span>
                <span className="tabular-nums">{formatRupiah(totals.totalAmount)}</span>
              </div>
            </div>

            {!firebaseUser && (
              <div className="p-3.5 rounded-xl bg-[#B91C1C]/8 dark:bg-[#DC2626]/15 border border-[#B91C1C]/30 dark:border-[#DC2626]/40 space-y-2.5">
                <p className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  Masuk sebagai pembeli terlebih dahulu untuk menyelesaikan pembelian produk.
                </p>
                <button
                  type="button"
                  onClick={onRequireBuyerLogin}
                  className="w-full py-2 px-3 rounded-lg bg-[#18181B] dark:bg-[#F4F4F5] text-white dark:text-[#18181B] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#B91C1C] dark:hover:bg-[#DC2626] dark:hover:text-white transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Masuk Pembeli dengan Google</span>
                </button>
              </div>
            )}

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-[#B91C1C] text-white text-sm font-medium hover:bg-[#991B1B] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Memproses Pesanan...'
                : firebaseUser
                ? `Buat Pesanan · ${formatRupiah(totals.totalAmount)}`
                : 'Masuk Pembeli & Lanjutkan Checkout'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
