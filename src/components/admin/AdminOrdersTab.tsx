import React, { useState } from 'react';
import { CheckCircle2, FileText, MessageCircle, Pencil, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { DeliveryMethodId, Order, OrderStatus } from '../../types/store';
import { exportOrderReceiptToPdf } from '../../utils/exportDocuments';
import {
  buildOrderWhatsAppUrl,
  DELIVERY_METHODS,
  formatRupiah,
  getNextOrderStatus,
  isOnlineCourierMethod,
} from '../../utils/storeLogic';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

const ORDER_STATUSES: OrderStatus[] = [
  'Menunggu Bayar',
  'Diproses',
  'Dikirim',
  'Siap Diambil',
  'Selesai',
];

export const AdminOrdersTab: React.FC = () => {
  const {
    orders,
    storeIdentity,
    updateOrderStatusAndDelivery,
    updateOrderDetails,
    deleteOrder,
  } = useStore();
  const [statusFilter, setStatusFilter] = useState<'Semua' | OrderStatus>('Semua');

  // Edit modal state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editDeliveryMethod, setEditDeliveryMethod] = useState<DeliveryMethodId>('gojek');
  const [editDeliveryFee, setEditDeliveryFee] = useState('0');
  const [editStatus, setEditStatus] = useState<OrderStatus>('Diproses');
  const [editPaymentVerified, setEditPaymentVerified] = useState(false);
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Delete confirm modal state
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [restoreStockOnDelete, setRestoreStockOnDelete] = useState(true);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const visibleOrders =
    statusFilter === 'Semua' ? orders : orders.filter((o) => o.status === statusFilter);

  const openEditModal = (order: Order) => {
    setEditingOrder(order);
    setEditName(order.customerName);
    setEditPhone(order.customerPhone);
    setEditAddress(order.customerAddress);
    setEditDeliveryMethod(order.deliveryMethod);
    setEditDeliveryFee(String(order.deliveryFee));
    setEditStatus(order.status);
    setEditPaymentVerified(order.paymentVerified);
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setEditError('');

    if (!editName.trim() || !editPhone.trim()) {
      setEditError('Nama dan nomor WhatsApp pembeli wajib diisi.');
      return;
    }
    if (editDeliveryMethod !== 'pickup' && !editAddress.trim()) {
      setEditError('Alamat pengiriman wajib diisi untuk metode pengantaran.');
      return;
    }
    const feeNum = Math.max(0, Math.round(Number(editDeliveryFee) || 0));

    setIsSavingEdit(true);
    try {
      const res = await updateOrderDetails(editingOrder.id, {
        customerName: editName.trim(),
        customerPhone: editPhone.trim(),
        customerAddress: editAddress.trim(),
        deliveryMethod: editDeliveryMethod,
        deliveryFee: feeNum,
        status: editStatus,
        paymentVerified: editPaymentVerified,
      });
      if (!res.ok) {
        setEditError(res.error ?? 'Gagal menyimpan perubahan pesanan.');
        return;
      }
      setEditingOrder(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingOrder) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      const res = await deleteOrder(deletingOrder.id, restoreStockOnDelete);
      if (!res.ok) {
        setDeleteError(res.error ?? 'Gagal menghapus pesanan.');
        return;
      }
      setDeletingOrder(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const previewEditTotal = editingOrder
    ? Math.max(
        0,
        editingOrder.subtotal +
          Math.max(0, Math.round(Number(editDeliveryFee) || 0)) -
          editingOrder.discountAmount
      )
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            Manajemen Pesanan &amp; Pengiriman
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Kelola antrean dapur, edit atau hapus pesanan, atur kurir online/pick-up, hubungi
            pembeli via WhatsApp, dan cetak struk PDF.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div role="tablist" aria-label="Filter antrean pesanan" className="flex flex-wrap gap-1.5">
        {(['Semua', ...ORDER_STATUSES] as const).map((st) => (
          <button
            key={st}
            role="tab"
            type="button"
            aria-selected={statusFilter === st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              statusFilter === st
                ? 'bg-blue-600 dark:bg-blue-500 text-white'
                : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {visibleOrders.length === 0 ? (
          <Card className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Tidak ada pesanan dengan status {statusFilter}.
          </Card>
        ) : (
          visibleOrders.map((order) => {
            const nextStatus = getNextOrderStatus(order.status, order.deliveryMethod);
            const waUrl = buildOrderWhatsAppUrl(order, storeIdentity.storeName);
            const isOnlineCourier = isOnlineCourierMethod(order.deliveryMethod);

            return (
              <Card key={order.id} className="p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-50">
                        {order.id}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-medium text-slate-900 dark:text-slate-50">
                        {order.customerName}
                      </span>
                      <span className="font-mono text-slate-600 dark:text-slate-400">
                        ({order.customerPhone})
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {order.customerAddress}
                      {isOnlineCourier && (
                        <span className="ml-1.5 text-amber-700 dark:text-amber-400 font-medium">
                          · Ongkir {formatRupiah(order.deliveryFee)} ditanggung pembeli
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-50 mr-1">
                      {formatRupiah(order.totalAmount)}
                    </span>
                    <span
                      className={`text-xs font-medium px-2.5 py-1 rounded border ${
                        order.paymentVerified
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {order.paymentVerified ? 'Lunas Terverifikasi' : 'Belum Terverifikasi'}
                    </span>

                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Kirim pesan WhatsApp otomatis untuk status ${order.status}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat WA</span>
                      </a>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled
                        title="Nomor WhatsApp pembeli tidak valid"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>No. WA Invalid</span>
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => exportOrderReceiptToPdf(order, storeIdentity)}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Struk PDF</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Edit pesanan ${order.id}`}
                      onClick={() => openEditModal(order)}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Hapus pesanan ${order.id}`}
                      onClick={() => {
                        setDeleteError('');
                        setRestoreStockOnDelete(true);
                        setDeletingOrder(order);
                      }}
                      className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </Button>
                  </div>
                </div>

                {/* Items summary */}
                <ul className="space-y-1.5 text-xs text-slate-900 dark:text-slate-100">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="flex justify-between gap-4">
                      <span>
                        <strong>{item.quantity}×</strong> {item.productName} ({item.packLabel}
                        {item.spiceLevel ? `, ${item.spiceLevel}` : ''}
                        {item.sauceChoice ? `, ${item.sauceChoice}` : ''})
                        {item.note ? ` — "${item.note}"` : ''}
                      </span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-400">
                        {formatRupiah(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.paymentProofDataUrl && (
                  <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <img
                      src={order.paymentProofDataUrl}
                      alt={`Bukti bayar ${order.id}`}
                      className="w-12 h-12 rounded object-cover border border-slate-200 dark:border-slate-700"
                    />
                    <span className="text-xs text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Bukti pembayaran terlampir ({order.paymentProofName ?? 'lampiran'})
                    </span>
                  </div>
                )}

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`deliv-${order.id}`}
                        className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap"
                      >
                        Metode Kirim:
                      </label>
                      <select
                        id={`deliv-${order.id}`}
                        value={order.deliveryMethod}
                        onChange={(e) =>
                          void updateOrderStatusAndDelivery(
                            order.id,
                            order.status,
                            e.target.value as DeliveryMethodId
                          )
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#090D16] text-slate-900 dark:text-slate-50"
                      >
                        {DELIVERY_METHODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`status-${order.id}`}
                        className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap"
                      >
                        Status:
                      </label>
                      <select
                        id={`status-${order.id}`}
                        value={order.status}
                        onChange={(e) =>
                          void updateOrderStatusAndDelivery(
                            order.id,
                            e.target.value as OrderStatus,
                            undefined,
                            e.target.value !== 'Menunggu Bayar' ? true : order.paymentVerified
                          )
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#090D16] text-slate-900 dark:text-slate-50"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {nextStatus && (
                    <Button
                      size="sm"
                      onClick={() =>
                        void updateOrderStatusAndDelivery(order.id, nextStatus, undefined, true)
                      }
                    >
                      Lanjut ke: {nextStatus}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Edit Order Modal */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-edit-order-title"
        >
          <form
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 my-auto text-slate-900 dark:text-slate-50"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 id="modal-edit-order-title" className="text-base font-semibold">
                  Edit Pesanan: {editingOrder.id}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Perubahan data pembeli, kurir, ongkir, atau status akan disimpan ke PostgreSQL.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal edit pesanan"
                onClick={() => setEditingOrder(null)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="eo-name" className="block text-xs font-medium mb-1">
                  Nama Pembeli *
                </label>
                <input
                  id="eo-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="eo-phone" className="block text-xs font-medium mb-1">
                  No. WhatsApp *
                </label>
                <input
                  id="eo-phone"
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="eo-delivery" className="block text-xs font-medium mb-1">
                  Jasa Kurir / Pengiriman
                </label>
                <select
                  id="eo-delivery"
                  value={editDeliveryMethod}
                  onChange={(e) => setEditDeliveryMethod(e.target.value as DeliveryMethodId)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {DELIVERY_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="eo-fee" className="block text-xs font-medium mb-1">
                  Biaya Kurir / Ongkir (Rp)
                </label>
                <input
                  id="eo-fee"
                  type="number"
                  min={0}
                  step={500}
                  value={editDeliveryFee}
                  onChange={(e) => setEditDeliveryFee(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg font-mono tabular-nums"
                />
              </div>
            </div>

            {editDeliveryMethod !== 'pickup' && (
              <div>
                <label htmlFor="eo-addr" className="block text-xs font-medium mb-1">
                  Alamat Pengiriman *
                </label>
                <textarea
                  id="eo-addr"
                  rows={2}
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label htmlFor="eo-status" className="block text-xs font-medium mb-1">
                  Status Pesanan
                </label>
                <select
                  id="eo-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={editPaymentVerified}
                  onChange={(e) => setEditPaymentVerified(e.target.checked)}
                  className="accent-blue-600"
                />
                <span>Pembayaran sudah terverifikasi</span>
              </label>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                Estimasi Total Bayar (Subtotal - Diskon + Ongkir)
              </span>
              <strong className="font-mono text-sm text-blue-600 dark:text-blue-400 tabular-nums">
                {formatRupiah(previewEditTotal)}
              </strong>
            </div>

            {editError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {editError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button variant="outline" size="sm" onClick={() => setEditingOrder(null)}>
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isSavingEdit}>
                {isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Order Confirm Modal */}
      {deletingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-delete-order-title"
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-slate-900 dark:text-slate-50">
            <div className="flex items-start justify-between gap-3">
              <h3 id="modal-delete-order-title" className="text-base font-semibold">
                Hapus Pesanan?
              </h3>
              <button
                type="button"
                aria-label="Tutup konfirmasi hapus pesanan"
                onClick={() => setDeletingOrder(null)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Pesanan{' '}
              <strong className="font-mono text-slate-900 dark:text-slate-50">
                {deletingOrder.id}
              </strong>{' '}
              milik <strong className="text-slate-900 dark:text-slate-50">{deletingOrder.customerName}</strong>{' '}
              ({formatRupiah(deletingOrder.totalAmount)}) akan dihapus permanen beserta log stok
              terkait dari database PostgreSQL.
            </p>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={restoreStockOnDelete}
                onChange={(e) => setRestoreStockOnDelete(e.target.checked)}
                className="accent-blue-600"
              />
              <span>Kembalikan stok produk &amp; bahan baku dari pesanan ini</span>
            </label>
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
                onClick={() => setDeletingOrder(null)}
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
                <span>{isDeleting ? 'Menghapus...' : 'Ya, Hapus Pesanan'}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
