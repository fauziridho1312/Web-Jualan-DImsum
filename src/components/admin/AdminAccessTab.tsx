import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import type { AdminRole } from '../../types/store';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

const ROOT_SUPERADMIN_EMAIL = 'fauzi.ridho1312@gmail.com';

export const AdminAccessTab: React.FC = () => {
  const { dbUser } = useAuth();
  const { adminAccounts, registerAdminAccount, toggleAdminAccountActive, deleteAdminAccount } =
    useStore();

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('admin');
  const [formError, setFormError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setActionMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setFormError('Masukkan alamat email Google yang valid.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerAdminAccount({
        email: normalizedEmail,
        displayName: displayName.trim() || normalizedEmail.split('@')[0],
        role,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Gagal mendaftarkan akun admin.');
        return;
      }
      setEmail('');
      setDisplayName('');
      setRole('admin');
      setActionMessage(`Email ${normalizedEmail} berhasil didaftarkan untuk akses panel admin.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (id: number) => {
    setFormError('');
    setActionMessage('');
    setBusyId(id);
    try {
      const res = await toggleAdminAccountActive(id);
      if (!res.ok) {
        setFormError(res.error ?? 'Gagal mengubah status akun.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number, targetEmail: string) => {
    setFormError('');
    setActionMessage('');
    setBusyId(id);
    try {
      const res = await deleteAdminAccount(id);
      if (!res.ok) {
        setFormError(res.error ?? 'Gagal menghapus akun.');
        return;
      }
      setActionMessage(`Akses panel admin untuk ${targetEmail} telah dicabut.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
          Manajemen Akses Admin &amp; Staf
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
          Hanya akun Google yang terdaftar dan berstatus aktif di daftar ini yang diizinkan masuk
          ke Console Penjual.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Registration Form */}
        <Card className="lg:col-span-5 p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <UserPlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Daftarkan Email Google Admin
              </h3>
            </div>

            <div>
              <label
                htmlFor="admin-reg-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Alamat Email Google *
              </label>
              <input
                id="admin-reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staf.kasir@gmail.com"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>

            <div>
              <label
                htmlFor="admin-reg-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Tampilan / Jabatan
              </label>
              <input
                id="admin-reg-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Rina — Admin Dapur"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>

            <div>
              <label
                htmlFor="admin-reg-role"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Peran Akses
              </label>
              <select
                id="admin-reg-role"
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              >
                <option value="admin">Admin Operasional (Produk, Pesanan, Promo, Laporan)</option>
                <option value="superadmin">Superadmin (Penuh + Kelola Akses Staf)</option>
              </select>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}

            {actionMessage && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{actionMessage}</span>
              </p>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              <UserPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'Mendaftarkan...' : 'Simpan & Berikan Akses'}</span>
            </Button>
          </form>
        </Card>

        {/* Registered Accounts Table */}
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Daftar Akun Google Terdaftar
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {adminAccounts.length} akun
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Akun &amp; Email Google</th>
                  <th className="py-2.5 px-4 font-medium">Peran</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {adminAccounts.map((acc) => {
                  const isRoot = acc.email.toLowerCase() === ROOT_SUPERADMIN_EMAIL;
                  const isCurrentSelf =
                    dbUser?.email?.toLowerCase() === acc.email.toLowerCase();
                  const isProtected = isRoot || isCurrentSelf;

                  return (
                    <tr
                      key={acc.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-50">
                          {acc.displayName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {acc.email}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-500 mt-0.5">
                          Didaftarkan oleh: {acc.addedByEmail}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-medium ${
                            acc.role === 'superadmin'
                              ? 'text-blue-700 dark:text-blue-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {acc.role === 'superadmin' ? 'Superadmin' : 'Admin Staf'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          disabled={isProtected || busyId === acc.id}
                          onClick={() => void handleToggle(acc.id)}
                          title={
                            isProtected
                              ? 'Akun superadmin utama atau sesi aktif tidak dapat dinonaktifkan'
                              : 'Ubah status aktif'
                          }
                          className={`px-2.5 py-1 rounded border text-[11px] font-medium whitespace-nowrap transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                            acc.isActive
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                              : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {acc.isActive ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isProtected ? (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {isRoot ? 'Superadmin Utama' : 'Sesi Aktif'}
                          </span>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === acc.id}
                            onClick={() => void handleDelete(acc.id, acc.email)}
                            className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                            aria-label={`Hapus akses ${acc.email}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
