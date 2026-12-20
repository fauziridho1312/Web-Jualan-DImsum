import React, { useMemo, useState } from 'react';
import {
  Eye,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Search,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { CustomerRecord, CustomerTier } from '../../types/store';
import {
  exportCustomerRecapToExcel,
  exportCustomerRecapToPdf,
} from '../../utils/exportDocuments';
import { formatRupiah, formatWhatsAppNumber } from '../../utils/storeLogic';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

export const AdminCustomerRecapTab: React.FC = () => {
  const { customers, storeIdentity } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'Semua' | CustomerTier>('Semua');
  const [sourceFilter, setSourceFilter] = useState<
    'Semua' | 'login_and_order' | 'order' | 'login'
  >('Semua');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (tierFilter !== 'Semua' && c.tier !== tierFilter) return false;
      if (sourceFilter !== 'Semua' && c.source !== sourceFilter) return false;
      if (!q) return true;
      const inIdentity =
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? '').toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q);
      const inProducts = c.purchasedProducts.some((p) =>
        p.productName.toLowerCase().includes(q)
      );
      return inIdentity || inProducts;
    });
  }, [customers, searchQuery, tierFilter, sourceFilter]);

  const recapTotals = useMemo(() => {
    const totalCustomers = customers.length;
    const orderingCustomers = customers.filter((c) => c.orderCount > 0).length;
    const totalUnitsPurchased = customers.reduce((s, c) => s + c.totalItemsPurchased, 0);
    const totalSpentAll = customers.reduce((s, c) => s + c.totalSpent, 0);
    return {
      totalCustomers,
      orderingCustomers,
      totalUnitsPurchased,
      totalSpentAll,
    };
  }, [customers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            Rekapitulasi Data Pelanggan &amp; Pembelian Produk
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Ringkasan pelanggan dari database Cloud SQL beserta keseluruhan produk yang pernah
            dibeli, jumlah transaksi, dan total belanja.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportCustomerRecapToExcel(filteredCustomers, storeIdentity.storeName)}
            disabled={filteredCustomers.length === 0}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Ekspor Excel (.xlsx)</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportCustomerRecapToPdf(filteredCustomers, storeIdentity)}
            disabled={filteredCustomers.length === 0}
          >
            <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Ekspor PDF</span>
          </Button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Total Pelanggan Database
          </span>
          <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {recapTotals.totalCustomers} pelanggan
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Dari masuk akun &amp; checkout
          </p>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Pelanggan Pernah Memesan
          </span>
          <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {recapTotals.orderingCustomers} pelanggan
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
            Aktif bertransaksi
          </p>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Total Produk Dibeli Keseluruhan
          </span>
          <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {recapTotals.totalUnitsPurchased} item
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Akumulasi seluruh menu
          </p>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Akumulasi Belanja Pelanggan
          </span>
          <p className="text-xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            {formatRupiah(recapTotals.totalSpentAll)}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Total nilai pesanan tercatat
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama pelanggan, no. WA, email, atau produk yang dibeli..."
            aria-label="Cari rekapitulasi pelanggan"
            className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter segmen pelanggan"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as 'Semua' | CustomerTier)}
            className="px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg"
          >
            <option value="Semua">Semua Segmen</option>
            <option value="VIP Dimsum">VIP Dimsum</option>
            <option value="Pelanggan Tetap">Pelanggan Tetap</option>
            <option value="Pelanggan Baru">Pelanggan Baru</option>
          </select>
          <select
            aria-label="Filter aktivitas pelanggan"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(
                e.target.value as 'Semua' | 'login_and_order' | 'order' | 'login'
              )
            }
            className="px-3 py-2 text-xs bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg"
          >
            <option value="Semua">Semua Aktivitas</option>
            <option value="login_and_order">Masuk &amp; Pesan</option>
            <option value="order">Pesanan</option>
            <option value="login">Sudah Masuk</option>
          </select>
        </div>
      </Card>

      {/* Main Customer Recap Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Data Pelanggan &amp; Rincian Pembelian Produk
            </h3>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            Menampilkan {filteredCustomers.length} dari {customers.length} pelanggan
          </span>
        </div>

        {filteredCustomers.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Tidak ada data pelanggan yang cocok dengan filter pencarian.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Pelanggan &amp; Kontak</th>
                  <th className="py-2.5 px-4 font-medium">Aktivitas &amp; Segmen</th>
                  <th className="py-2.5 px-4 font-medium">Produk Dibeli Keseluruhan</th>
                  <th className="py-2.5 px-4 font-medium text-right">Transaksi</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total Belanja</th>
                  <th className="py-2.5 px-4 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredCustomers.map((c) => {
                  const waNumber = c.phone ? formatWhatsAppNumber(c.phone) : null;
                  const waText = encodeURIComponent(
                    `Halo Kak ${c.name}, terima kasih telah menjadi pelanggan ${storeIdentity.storeName}!`
                  );
                  const sourceLabel =
                    c.source === 'login_and_order'
                      ? 'Masuk & Pesan'
                      : c.source === 'login'
                      ? 'Sudah Masuk'
                      : 'Pesanan';

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-50">{c.name}</p>
                        <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          WA: {c.phone || 'Belum diisi'}
                        </p>
                        {c.email && (
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {c.email}
                          </p>
                        )}
                        {c.address && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[220px] truncate">
                            {c.address}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p
                          className={`font-semibold ${
                            c.tier === 'VIP Dimsum'
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-900 dark:text-slate-50'
                          }`}
                        >
                          {c.tier}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {sourceLabel}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 min-w-[240px]">
                        {c.purchasedProducts.length === 0 ? (
                          <span className="text-slate-400">Belum ada pembelian produk</span>
                        ) : (
                          <ul className="space-y-1">
                            {c.purchasedProducts.slice(0, 3).map((p) => (
                              <li
                                key={p.productId}
                                className="flex items-center justify-between gap-3 text-[11px]"
                              >
                                <span className="text-slate-800 dark:text-slate-200 truncate max-w-[190px]">
                                  <strong className="font-mono">{p.totalQty}×</strong>{' '}
                                  {p.productName}
                                </span>
                                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {formatRupiah(p.totalSpent)}
                                </span>
                              </li>
                            ))}
                            {c.purchasedProducts.length > 3 && (
                              <li className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                                +{c.purchasedProducts.length - 3} produk lainnya
                              </li>
                            )}
                          </ul>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                          {c.orderCount}× pesanan
                        </p>
                        <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {c.totalItemsPurchased} item
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-50 whitespace-nowrap">
                        {formatRupiah(c.totalSpent)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedCustomer(c)}
                            aria-label={`Lihat rincian pembelian ${c.name}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </Button>
                          {waNumber && (
                            <a
                              href={`https://wa.me/${waNumber}?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WA</span>
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Customer Purchase Detail Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-customer-detail-title"
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 my-auto text-slate-900 dark:text-slate-50">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 id="modal-customer-detail-title" className="text-base font-semibold">
                  Rincian Pembelian: {selectedCustomer.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  {selectedCustomer.phone || selectedCustomer.email || 'Tanpa kontak'} ·{' '}
                  {selectedCustomer.tier}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup rincian pelanggan"
                onClick={() => setSelectedCustomer(null)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Transaksi</span>
                <p className="font-semibold tabular-nums mt-0.5">
                  {selectedCustomer.orderCount}×
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Total Produk</span>
                <p className="font-semibold tabular-nums mt-0.5">
                  {selectedCustomer.totalItemsPurchased} item
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Total Belanja</span>
                <p className="font-semibold tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
                  {formatRupiah(selectedCustomer.totalSpent)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold flex items-center gap-1.5 text-slate-900 dark:text-slate-50">
                <ShoppingBag className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Daftar Keseluruhan Produk yang Dibeli</span>
              </h4>
              {selectedCustomer.purchasedProducts.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pelanggan ini belum memiliki transaksi pembelian produk.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-64 overflow-y-auto">
                  {selectedCustomer.purchasedProducts.map((item) => (
                    <li
                      key={item.productId}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-50 truncate">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Terakhir beli:{' '}
                          {new Date(item.lastPurchasedAt).toLocaleDateString('id-ID')}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-semibold text-slate-900 dark:text-slate-50">
                          {item.totalQty}× item
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatRupiah(item.totalSpent)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
              <Button variant="outline" size="sm" onClick={() => setSelectedCustomer(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
