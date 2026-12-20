import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileDown,
  LogIn,
  LogOut,
  PackageCheck,
  Star,
  Truck,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import type { Order, OrderStatus } from '../types/store';
import { exportOrderReceiptToPdf } from '../utils/exportDocuments';
import { DELIVERY_METHODS, formatRupiah, isOnlineCourierMethod } from '../utils/storeLogic';
import { Button } from './ui/button';
import { Card } from './ui/card';

const STATUS_FILTERS: ('Semua' | OrderStatus)[] = [
  'Semua',
  'Menunggu Bayar',
  'Diproses',
  'Dikirim',
  'Siap Diambil',
  'Selesai',
];

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'Menunggu Bayar':
      return 0;
    case 'Diproses':
      return 1;
    case 'Dikirim':
    case 'Siap Diambil':
      return 2;
    case 'Selesai':
      return 3;
  }
}

interface CustomerOrdersViewProps {
  highlightedOrderId?: string | null;
  onBackToCatalog: () => void;
  onRequireLogin: () => void;
}

export const CustomerOrdersView: React.FC<CustomerOrdersViewProps> = ({
  highlightedOrderId,
  onBackToCatalog,
  onRequireLogin,
}) => {
  const { firebaseUser, dbUser, authLoading, logout } = useAuth();
  const { orders, storeIdentity, confirmOrderPayment, submitProductReview, checkInCustomerProfile } =
    useStore();
  const [filterStatus, setFilterStatus] = useState<'Semua' | OrderStatus>('Semua');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileFeedback, setProfileFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<{
    orderId: string;
    productId: string;
    productName: string;
    authorName: string;
  } | null>(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const handleSaveCustomerCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    const nameToSave = dbUser?.displayName || firebaseUser?.displayName || '';
    const phoneToSave = profilePhone.trim();
    if (!phoneToSave) {
      setProfileFeedback({ ok: false, text: 'Masukkan nomor WhatsApp aktif Anda.' });
      return;
    }
    setSavingProfile(true);
    const res = await checkInCustomerProfile({ name: nameToSave, phone: phoneToSave });
    setSavingProfile(false);
    if (!res.ok) {
      setProfileFeedback({ ok: false, text: res.error ?? 'Gagal menyimpan data pelanggan.' });
      return;
    }
    setProfileFeedback({
      ok: true,
      text: 'Data nama dan nomor WhatsApp Anda tersimpan di database pelanggan.',
    });
  };

  const filteredOrders =
    filterStatus === 'Semua'
      ? orders
      : orders.filter((o) => o.status === filterStatus);

  const handleUploadProof = (order: Order, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void confirmOrderPayment(order.id, reader.result, file.name, true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !reviewComment.trim()) return;
    await submitProductReview(
      reviewTarget.orderId,
      reviewTarget.productId,
      reviewTarget.authorName,
      ratingValue,
      reviewComment.trim()
    );
    setReviewTarget(null);
    setReviewComment('');
    setRatingValue(5);
  };

  return (
    <main className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E3DC] dark:border-[#2B2F3A] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Status &amp; Riwayat Pesanan
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] mt-1">
            Lacak progres dapur, pengiriman kurir, cetak struk PDF, dan beri ulasan menu.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={onBackToCatalog}
          className="self-start sm:self-auto"
        >
          Pesan Menu Lain
        </Button>
      </div>

      {/* Loading state while verifying buyer session */}
      {authLoading ? (
        <Card className="p-8 sm:p-10 text-center space-y-3 max-w-xl mx-auto">
          <div className="w-10 h-10 mx-auto rounded-full border-2 border-[#E5E3DC] dark:border-[#2B2F3A] border-t-[#B91C1C] dark:border-t-[#DC2626] animate-spin" />
          <p className="text-sm text-[#57534E] dark:text-[#A1A1AA]">
            Memeriksa status login pembeli...
          </p>
        </Card>
      ) : !firebaseUser ? (
        <Card className="p-8 sm:p-10 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#B91C1C]/10 dark:bg-[#DC2626]/20 text-[#B91C1C] dark:text-[#F87171] flex items-center justify-center">
            <LogIn className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-semibold">
              Masuk sebagai Pembeli Diperlukan
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#A1A1AA]">
              Untuk menjaga privasi data pesanan Anda, silakan masuk dengan akun Google pembeli
              untuk melihat status pengiriman, struk PDF, dan riwayat Pesanan Saya.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <Button onClick={onRequireLogin}>
              <LogIn className="w-4 h-4" />
              <span>Masuk Pembeli dengan Google</span>
            </Button>
            <Button variant="outline" onClick={onBackToCatalog}>
              Kembali ke Katalog
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* Customer Logged-In Profile / WhatsApp Check-In */}
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {`Masuk sebagai ${dbUser?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'Pembeli'}`}
                  </p>
                  <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
                    Akun Anda tercatat otomatis. Lengkapi nomor WhatsApp agar kami mudah mengirim
                    info promo dan status pesanan.
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={logout} className="self-start sm:self-auto">
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </Button>
            </div>

        <form onSubmit={handleSaveCustomerCheckIn} className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="tel"
            value={profilePhone}
            onChange={(e) => setProfilePhone(e.target.value)}
            placeholder="No. WhatsApp (cth: 0812xxxx)"
            aria-label="Nomor WhatsApp pelanggan"
            className="sm:w-56 px-3 py-1.5 text-xs bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg focus:outline-none focus:border-[#B91C1C]"
          />
          <Button type="submit" size="sm" disabled={savingProfile} className="self-start">
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil WA'}
          </Button>
        </form>

        {profileFeedback && (
          <p
            className={`text-xs font-medium ${
              profileFeedback.ok ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#DC2626]'
            }`}
          >
            {profileFeedback.text}
          </p>
        )}
      </Card>

      {highlightedOrderId && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3 text-xs text-[#15803D] dark:text-emerald-300"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Pesanan <strong className="font-mono">{highlightedOrderId}</strong> berhasil disimpan ke PostgreSQL dan stok produk otomatis terpotong.
          </span>
        </div>
      )}

      <div role="tablist" aria-label="Filter status pesanan" className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            role="tab"
            type="button"
            aria-selected={filterStatus === st}
            onClick={() => setFilterStatus(st)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filterStatus === st
                ? 'bg-[#18181B] dark:bg-[#F4F4F5] text-white dark:text-[#18181B]'
                : 'bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] text-[#57534E] dark:text-[#A1A1AA]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <p className="text-base font-semibold">Belum ada pesanan di kategori ini</p>
          <p className="text-sm text-[#57534E] dark:text-[#A1A1AA]">
            Pesanan baru yang Anda buat akan muncul di sini beserta pelacakan statusnya.
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {filteredOrders.map((order) => {
            const currentStep = getStepIndex(order.status);
            const deliveryLabel =
              DELIVERY_METHODS.find((m) => m.id === order.deliveryMethod)?.label ??
              order.deliveryMethod;
            const steps = [
              { label: 'Menunggu Bayar', Icon: Clock },
              { label: 'Diproses Dapur', Icon: PackageCheck },
              {
                label: order.deliveryMethod === 'pickup' ? 'Siap Diambil' : 'Dalam Pengiriman',
                Icon: Truck,
              },
              { label: 'Selesai', Icon: CheckCircle2 },
            ];
            const isHighlighted = highlightedOrderId === order.id;

            return (
              <Card
                key={order.id}
                className={`p-5 sm:p-6 space-y-5 ${
                  isHighlighted ? 'border-[#B91C1C] dark:border-[#DC2626]' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F0EEE9] dark:border-[#2B2F3A] pb-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs text-[#78716C] dark:text-[#A1A1AA]">
                      <span className="font-mono font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                        {order.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(order.createdAt).toLocaleString('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p className="text-sm font-medium">
                      {order.customerName} · {deliveryLabel}
                      {isOnlineCourierMethod(order.deliveryMethod) && (
                        <span className="text-xs text-[#78716C] dark:text-[#A1A1AA] font-normal">
                          {' '}
                          (Ongkir {formatRupiah(order.deliveryFee)} ditanggung pembeli)
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${
                        order.status === 'Selesai'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-[#15803D] dark:text-emerald-300'
                          : order.status === 'Menunggu Bayar'
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-[#B45309] dark:text-amber-300'
                          : 'bg-[#F8F7F4] dark:bg-[#0F1115] border-[#E5E3DC] dark:border-[#2B2F3A]'
                      }`}
                    >
                      {order.status}
                    </span>
                    <span className="text-base font-semibold tabular-nums">
                      {formatRupiah(order.totalAmount)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => exportOrderReceiptToPdf(order, storeIdentity)}
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Struk PDF</span>
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {steps.map((step, idx) => {
                    const reached = idx <= currentStep;
                    const Icon = step.Icon;
                    return (
                      <div
                        key={step.label}
                        className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${
                          reached
                            ? 'border-[#15803D]/30 bg-emerald-50/50 dark:bg-emerald-950/30 text-[#15803D] dark:text-emerald-300 font-semibold'
                            : 'border-[#E5E3DC] dark:border-[#2B2F3A] bg-[#F8F7F4] dark:bg-[#0F1115] text-[#78716C] dark:text-[#A1A1AA]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{step.label}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="divide-y divide-[#F0EEE9] dark:divide-[#2B2F3A]">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${order.id}-${item.productId}-${idx}`}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {item.quantity}× {item.productName}{' '}
                          <span className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                            ({item.packLabel})
                          </span>
                        </p>
                        <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                          {[item.spiceLevel, item.sauceChoice, item.note && `Catatan: ${item.note}`]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <span className="text-sm font-medium tabular-nums">
                          {formatRupiah(item.unitPrice * item.quantity)}
                        </span>
                        {order.status === 'Selesai' && !item.reviewed && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewTarget({
                                orderId: order.id,
                                productId: item.productId,
                                productName: item.productName,
                                authorName: order.customerName,
                              });
                              setRatingValue(5);
                              setReviewComment('');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-[#E5E3DC] dark:border-[#2B2F3A] text-xs font-medium hover:border-[#B91C1C]"
                          >
                            Beri Ulasan
                          </button>
                        )}
                        {item.reviewed && (
                          <span className="text-xs text-[#15803D] dark:text-emerald-400 font-medium">
                            Sudah Diulas
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {order.status === 'Menunggu Bayar' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                    <p className="text-xs text-[#92400E] dark:text-amber-300">
                      Menunggu konfirmasi pembayaran via{' '}
                      <span className="font-semibold uppercase">{order.paymentMethod}</span>.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] text-xs font-medium cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Unggah Bukti</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleUploadProof(order, e)}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          void confirmOrderPayment(order.id, undefined, undefined, true)
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-medium hover:bg-[#166534]"
                      >
                        Verifikasi Pembayaran
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-review-title"
        >
          <form
            onSubmit={handleReviewSubmit}
            className="bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h2 id="modal-review-title" className="font-display text-xl font-semibold">
              Ulas Menu: {reviewTarget.productName}
            </h2>
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold">Rating Kepuasan</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Beri ${star} bintang`}
                    onClick={() => setRatingValue(star)}
                    className="p-1"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= ratingValue
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-[#D6D3D1] dark:text-[#3F3F46]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="review-text" className="block text-xs font-semibold">
                Komentar Anda
              </label>
              <textarea
                id="review-text"
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Ceritakan rasa, porsi, atau pengemasan pesanan..."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg focus:outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setReviewTarget(null)}>
                Batal
              </Button>
              <Button type="submit" size="sm">
                Kirim Ulasan
              </Button>
            </div>
          </form>
        </div>
      )}
        </>
      )}
    </main>
  );
};
