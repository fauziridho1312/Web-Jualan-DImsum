import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileJson,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { StoreBackupPayload } from '../../types/store';
import {
  exportBackupToExcel,
  exportBackupToJson,
  parseBackupFromExcelFile,
} from '../../utils/exportDocuments';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

export const AdminBackupTab: React.FC = () => {
  const {
    products,
    vouchers,
    orders,
    customers,
    stockLogs,
    fetchBackupPayload,
    restoreFromBackup,
  } = useStore();

  const [exportingFormat, setExportingFormat] = useState<'json' | 'xlsx' | null>(null);
  const [exportMessage, setExportMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [pendingBackup, setPendingBackup] = useState<StoreBackupPayload | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [isParsing, setIsParsing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const handleBackupDownload = async (format: 'json' | 'xlsx') => {
    setExportMessage(null);
    setExportingFormat(format);
    try {
      const res = await fetchBackupPayload();
      if (!res.ok || !res.backup) {
        setExportMessage({ ok: false, text: res.error ?? 'Gagal mengambil data backup.' });
        return;
      }
      if (format === 'json') {
        exportBackupToJson(res.backup);
        setExportMessage({
          ok: true,
          text: `Backup JSON berhasil diunduh (${res.backup.products.length} produk, ${res.backup.orders.length} pesanan, ${res.backup.customers.length} pelanggan).`,
        });
      } else {
        exportBackupToExcel(res.backup);
        setExportMessage({
          ok: true,
          text: `Backup Spreadsheet (.xlsx) berhasil diunduh dalam 7 sheet lengkap.`,
        });
      }
    } finally {
      setExportingFormat(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoreMessage(null);
    setPendingBackup(null);
    setUploadedFileName(file.name);
    setIsParsing(true);

    try {
      const lower = file.name.toLowerCase();
      let parsed: StoreBackupPayload;
      if (lower.endsWith('.json')) {
        const text = await file.text();
        parsed = JSON.parse(text) as StoreBackupPayload;
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        parsed = await parseBackupFromExcelFile(file);
      } else {
        setRestoreMessage({
          ok: false,
          text: 'Format file tidak didukung. Gunakan file .json atau .xlsx hasil backup.',
        });
        return;
      }

      if (!parsed || typeof parsed !== 'object') {
        setRestoreMessage({ ok: false, text: 'Isi file backup tidak valid.' });
        return;
      }
      setPendingBackup(parsed);
    } catch {
      setRestoreMessage({
        ok: false,
        text: 'Gagal membaca file backup. Pastikan file JSON atau Spreadsheet (.xlsx) tidak rusak.',
      });
    } finally {
      setIsParsing(false);
    }
  };

  const handleExecuteRestore = async () => {
    if (!pendingBackup) return;
    setRestoreMessage(null);
    setIsRestoring(true);
    try {
      const res = await restoreFromBackup(pendingBackup, restoreMode);
      if (!res.ok) {
        setRestoreMessage({ ok: false, text: res.error ?? 'Gagal memulihkan database.' });
        return;
      }
      const s = res.summary;
      setRestoreMessage({
        ok: true,
        text: s
          ? `Restore berhasil (${restoreMode === 'replace' ? 'Ganti Semua' : 'Gabungkan'}): ${s.productsCount} produk, ${s.vouchersCount} voucher, ${s.ordersCount} pesanan, ${s.customersCount} pelanggan, ${s.stockLogsCount} log stok.`
          : 'Data toko berhasil dipulihkan dari file backup.',
      });
      setPendingBackup(null);
      setUploadedFileName('');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
          Backup &amp; Restore Database Toko
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Unduh cadangan lengkap data toko (produk, ulasan, voucher, pesanan, log stok, dan
          pelanggan) dalam format JSON atau Spreadsheet (.xlsx), serta pulihkan kapan saja. Tersedia
          untuk Admin Penjual dan Superadmin.
        </p>
      </div>

      {/* Current Live Snapshot */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Produk', value: products.length },
          { label: 'Voucher', value: vouchers.length },
          { label: 'Pesanan', value: orders.length },
          { label: 'Pelanggan', value: customers.length },
          { label: 'Log Stok', value: stockLogs.length },
        ].map((item) => (
          <Card key={item.label} className="p-3.5 text-center space-y-0.5">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {item.value}
            </p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Backup Section */}
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                1. Backup Data Sekarang
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Simpan salinan penuh database PostgreSQL ke komputer Anda dalam format JSON atau
                Spreadsheet Excel (.xlsx). Akun admin &amp; staf tidak ikut ditimpa demi keamanan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Button
              onClick={() => void handleBackupDownload('json')}
              disabled={exportingFormat !== null}
              className="w-full"
            >
              <FileJson className="w-4 h-4" />
              <span>{exportingFormat === 'json' ? 'Menyiapkan...' : 'Backup JSON (.json)'}</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => void handleBackupDownload('xlsx')}
              disabled={exportingFormat !== null}
              className="w-full"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                {exportingFormat === 'xlsx' ? 'Menyiapkan...' : 'Backup Spreadsheet (.xlsx)'}
              </span>
            </Button>
          </div>

          {exportMessage && (
            <p
              role="status"
              className={`text-xs font-medium inline-flex items-start gap-1.5 ${
                exportMessage.ok
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {exportMessage.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{exportMessage.text}</span>
            </p>
          )}
        </Card>

        {/* Restore Section */}
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <DatabaseBackup className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                2. Restore dari File Backup
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Unggah file <span className="font-mono">.json</span> atau{' '}
                <span className="font-mono">.xlsx</span> hasil backup. Anda dapat memeriksa
                ringkasan data sebelum konfirmasi pemulihan.
              </p>
            </div>
          </div>

          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 cursor-pointer hover:border-blue-500 dark:hover:border-blue-400 transition-colors text-center">
            <Upload className="w-5 h-5 text-slate-500 dark:text-slate-400" />
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {isParsing
                ? 'Membaca file backup...'
                : uploadedFileName
                ? `File dipilih: ${uploadedFileName}`
                : 'Pilih File Backup (.json atau .xlsx)'}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Klik untuk memilih file dari perangkat Anda
            </span>
            <input
              type="file"
              accept=".json,.xlsx,.xls,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
          </label>

          {pendingBackup && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-50">
                  Pratinjau: {pendingBackup.storeIdentity?.storeName || pendingBackup.storeName}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {pendingBackup.exportedAt
                    ? new Date(pendingBackup.exportedAt).toLocaleString('id-ID')
                    : '-'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                <span>Produk: <strong>{pendingBackup.products?.length ?? 0}</strong></span>
                <span>Ulasan: <strong>{pendingBackup.productReviews?.length ?? 0}</strong></span>
                <span>Voucher: <strong>{pendingBackup.vouchers?.length ?? 0}</strong></span>
                <span>Pesanan: <strong>{pendingBackup.orders?.length ?? 0}</strong></span>
                <span>Pelanggan: <strong>{pendingBackup.customers?.length ?? 0}</strong></span>
                <span>Log Stok: <strong>{pendingBackup.stockLogs?.length ?? 0}</strong></span>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <p className="font-medium text-slate-900 dark:text-slate-50">Mode Restore:</p>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    value="merge"
                    checked={restoreMode === 'merge'}
                    onChange={() => setRestoreMode('merge')}
                    className="accent-blue-600 mt-0.5"
                  />
                  <span>
                    <strong>Gabungkan &amp; Perbarui (Aman)</strong> — Menambahkan data baru dan
                    memperbarui ID yang sama tanpa menghapus data lain.
                  </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    value="replace"
                    checked={restoreMode === 'replace'}
                    onChange={() => setRestoreMode('replace')}
                    className="accent-red-600 mt-0.5"
                  />
                  <span>
                    <strong>Ganti Semua Data Operasional</strong> — Mengganti seluruh produk,
                    voucher, pesanan, log stok, dan pelanggan sesuai isi file backup.
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isRestoring}
                  onClick={() => {
                    setPendingBackup(null);
                    setUploadedFileName('');
                  }}
                >
                  Batal
                </Button>
                <Button
                  size="sm"
                  disabled={isRestoring}
                  onClick={() => void handleExecuteRestore()}
                  className={
                    restoreMode === 'replace'
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : undefined
                  }
                >
                  <DatabaseBackup className="w-3.5 h-3.5" />
                  <span>{isRestoring ? 'Memulihkan...' : 'Pulihkan Data Sekarang'}</span>
                </Button>
              </div>
            </div>
          )}

          {restoreMessage && (
            <p
              role="status"
              className={`text-xs font-medium inline-flex items-start gap-1.5 ${
                restoreMessage.ok
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {restoreMessage.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{restoreMessage.text}</span>
            </p>
          )}
        </Card>
      </div>
    </div>
  );
};
