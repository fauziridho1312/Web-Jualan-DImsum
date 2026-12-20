import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { exportSalesReportToExcel, exportSalesReportToPdf } from '../../utils/exportDocuments';
import { computeSalesSummary, DELIVERY_METHODS, formatRupiah } from '../../utils/storeLogic';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

export const AdminReportsTab: React.FC = () => {
  const { orders, products, storeIdentity } = useStore();
  const [period, setPeriod] = useState<'all' | 'daily' | 'monthly'>('all');

  const summary = useMemo(
    () => computeSalesSummary(orders, products, period),
    [orders, products, period]
  );

  const maxProductRevenue = Math.max(1, ...summary.topProducts.map((p) => p.revenue));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            Laporan Penjualan &amp; Keuangan
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Rekap omzet, rata-rata transaksi, performa menu terlaris, serta ekspor Excel dan PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div
            role="group"
            aria-label="Filter periode laporan"
            className="inline-flex p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg"
          >
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'daily', label: 'Harian' },
                { id: 'monthly', label: 'Bulanan' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  period === item.id
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => exportSalesReportToExcel(orders, products, storeIdentity.storeName)}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Ekspor Excel (.xlsx)</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportSalesReportToPdf(orders, summary, storeIdentity)}
          >
            <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Ekspor PDF</span>
          </Button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Omzet Terverifikasi</span>
          <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {formatRupiah(summary.totalRevenue)}
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
            Dari {summary.paidOrders} pesanan lunas
          </p>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Total Pesanan Masuk</span>
          <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {summary.totalOrders} pesanan
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
            {summary.totalOrders - summary.paidOrders} menunggu bayar
          </p>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Rata-rata Transaksi</span>
          <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {formatRupiah(summary.averageOrderValue)}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Per pesanan terbayar</p>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Peringatan Stok Menipis
          </span>
          <p className="text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {summary.lowStockProducts.length} menu
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Stok &le; 8 porsi/box</p>
        </Card>
      </div>

      {/* Top Products & Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Produk Terlaris
          </h3>
          {summary.topProducts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Belum ada data penjualan pada periode ini.
            </p>
          ) : (
            <div className="space-y-3">
              {summary.topProducts.map((tp) => {
                const widthPct = Math.max(8, Math.round((tp.revenue / maxProductRevenue) * 100));
                return (
                  <div key={tp.productId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-900 dark:text-slate-50">
                        {tp.productName}
                      </span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-400">
                        {tp.unitsSold} terjual ·{' '}
                        <strong className="text-slate-900 dark:text-slate-50">
                          {formatRupiah(tp.revenue)}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 dark:bg-blue-500 rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Stok Menipis &amp; Perlu Produksi
          </h3>
          {summary.lowStockProducts.length === 0 ? (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              Seluruh menu aktif memiliki stok aman (&gt; 8).
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {summary.lowStockProducts.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-50">{p.name}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {p.rawMaterialName}: {p.rawMaterialStock}
                    </p>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    Sisa {p.stock}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Transaction Ledger */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Riwayat Transaksi Keuangan
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">ID Pesanan</th>
                <th className="py-2.5 px-4 font-medium">Tanggal</th>
                <th className="py-2.5 px-4 font-medium">Pelanggan</th>
                <th className="py-2.5 px-4 font-medium">Metode Bayar &amp; Kirim</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {orders.map((o) => {
                const deliv =
                  DELIVERY_METHODS.find((m) => m.id === o.deliveryMethod)?.label ?? o.deliveryMethod;
                const payLabel =
                  o.paymentMethod === 'qris'
                    ? 'QRIS'
                    : o.paymentMethod === 'bank_transfer'
                    ? 'Transfer Bank'
                    : 'E-Wallet';
                return (
                  <tr
                    key={o.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-slate-50">
                      {o.id}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums">
                      {new Date(o.createdAt).toLocaleDateString('id-ID')}
                    </td>
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-50">
                      {o.customerName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {payLabel} · {deliv}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          o.status === 'Selesai'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : o.status === 'Menunggu Bayar'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-900 dark:text-slate-50'
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                      {formatRupiah(o.totalAmount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
