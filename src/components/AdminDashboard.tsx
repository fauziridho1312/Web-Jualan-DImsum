import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  DatabaseBackup,
  LogIn,
  LogOut,
  Moon,
  Package,
  ShieldAlert,
  ShieldCheck,
  Store,
  Sun,
  Tag,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useTheme } from '../context/ThemeContext';
import { AdminAccessTab } from './admin/AdminAccessTab';
import { AdminAccountTab } from './admin/AdminAccountTab';
import { AdminBackupTab } from './admin/AdminBackupTab';
import { AdminCustomerRecapTab } from './admin/AdminCustomerRecapTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminProductsTab } from './admin/AdminProductsTab';
import { AdminPromosTab } from './admin/AdminPromosTab';
import { AdminReportsTab } from './admin/AdminReportsTab';
import { StoreLogo } from './StoreLogo';
import { Button } from './ui/button';
import { Card } from './ui/card';

type AdminTab =
  | 'reports'
  | 'products'
  | 'orders'
  | 'promos'
  | 'customers'
  | 'backup'
  | 'account'
  | 'access';

interface AdminDashboardProps {
  onBackToStorefront: () => void;
}

const BASE_ADMIN_TABS: {
  id: AdminTab;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'reports', label: 'Laporan & Keuangan', Icon: BarChart3 },
  { id: 'products', label: 'Produk & Stok', Icon: Package },
  { id: 'orders', label: 'Pesanan & Pengiriman', Icon: ClipboardList },
  { id: 'promos', label: 'Promo & Flash Sale', Icon: Tag },
  { id: 'customers', label: 'Rekapitulasi Pelanggan', Icon: Users },
  { id: 'backup', label: 'Backup & Restore', Icon: DatabaseBackup },
  { id: 'account', label: 'Identitas Outlet Toko', Icon: Store },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToStorefront }) => {
  const { firebaseUser, dbUser, authLoading, authError, signInWithGoogle, logout } = useAuth();
  const { storeIdentity, orders } = useStore();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<AdminTab>('reports');

  const isSuperAdmin = dbUser?.role === 'superadmin';
  const isStaff = dbUser?.role === 'admin' || dbUser?.role === 'superadmin';
  const activeOrderCount = orders.filter((o) => o.status !== 'Selesai').length;

  const visibleTabs = isSuperAdmin
    ? [...BASE_ADMIN_TABS, { id: 'access' as AdminTab, label: 'Akses Admin & Staf', Icon: ShieldCheck }]
    : BASE_ADMIN_TABS;

  const currentTabMeta =
    visibleTabs.find((t) => t.id === activeTab) ?? visibleTabs[0];

  const renderGateShell = (content: React.ReactNode) => (
    <div className="admin-theme min-h-screen flex flex-col bg-[#F1F5F9] dark:bg-[#090D16] text-slate-900 dark:text-slate-50 transition-colors">
      <header className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <StoreLogo identity={storeIdentity} size={30} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Console Penjual
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
              {storeIdentity.storeName}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Button variant="outline" size="sm" onClick={onBackToStorefront}>
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Etalase Toko</span>
          </Button>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">{content}</main>
    </div>
  );

  if (authLoading) {
    return renderGateShell(
      <Card className="max-w-md w-full p-8 text-center space-y-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
          Memeriksa sesi Console Penjual...
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Memverifikasi kredensial Google dengan daftar admin terdaftar.
        </p>
      </Card>
    );
  }

  if (!firebaseUser) {
    return renderGateShell(
      <Card className="max-w-md w-full p-8 space-y-5 text-center shadow-xs">
        <div className="w-12 h-12 mx-auto rounded-xl bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
            Console Operasional Penjual
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Portal manajemen internal untuk {storeIdentity.storeName}. Masuk dengan akun Google
            yang telah didaftarkan oleh Superadmin untuk mengelola pesanan, stok, dan laporan.
          </p>
        </div>
        {authError && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {authError}
          </p>
        )}
        <div className="space-y-2.5 pt-1">
          <Button onClick={signInWithGoogle} className="w-full" size="lg">
            <LogIn className="w-4 h-4" />
            <span>Masuk dengan Google</span>
          </Button>
          <Button variant="ghost" onClick={onBackToStorefront} className="w-full" size="sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Konsumen</span>
          </Button>
        </div>
      </Card>
    );
  }

  if (dbUser && !isStaff) {
    return renderGateShell(
      <Card className="max-w-md w-full p-8 space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            Akses Admin Belum Terdaftar
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Email <strong className="text-slate-900 dark:text-slate-50">{dbUser.email}</strong>{' '}
            belum didaftarkan atau sedang dinonaktifkan di daftar akses panel admin. Hubungi
            Superadmin untuk mendaftarkan email Google ini.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 pt-2 justify-center">
          <Button variant="outline" onClick={logout}>
            <LogOut className="w-4 h-4" />
            <span>Keluar &amp; Ganti Akun</span>
          </Button>
          <Button variant="ghost" onClick={onBackToStorefront}>
            <ArrowLeft className="w-4 h-4" />
            <span>Ke Etalase Toko</span>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="admin-theme min-h-screen flex flex-col lg:flex-row bg-[#F1F5F9] dark:bg-[#090D16] text-slate-900 dark:text-slate-50 transition-colors">
      {/* Dedicated Operations Left Sidebar */}
      <aside
        aria-label="Navigasi console penjual"
        className="w-full lg:w-[264px] shrink-0 bg-white dark:bg-[#111827] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col lg:sticky lg:top-0 lg:h-screen"
      >
        {/* Brand Block */}
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <StoreLogo identity={storeIdentity} size={30} />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Console Penjual
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                {storeIdentity.storeName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Button variant="outline" size="sm" onClick={onBackToStorefront}>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Toko</span>
            </Button>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex lg:flex-col gap-1.5 px-4 py-3 overflow-x-auto lg:overflow-x-hidden lg:flex-1">
          {visibleTabs.map(({ id, label, Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-selected={selected ? 'true' : 'false'}
                onClick={() => setActiveTab(id)}
                className={`nav-zoom-item flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  selected
                    ? 'bg-blue-600 dark:bg-blue-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-50'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {id === 'orders' && activeOrderCount > 0 && (
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                      selected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {activeOrderCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Actions */}
        <div className="hidden lg:block p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-2 py-1.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
              {dbUser?.displayName || storeIdentity.ownerName}
            </p>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {dbUser?.email || storeIdentity.email}
            </p>
            <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 mt-0.5">
              {isSuperAdmin ? 'Peran: Superadmin' : 'Peran: Admin Staf'}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onBackToStorefront}
            className="w-full justify-start"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Lihat Etalase Konsumen</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            className="w-full justify-start text-slate-600 dark:text-slate-400"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Sesi</span>
          </Button>
        </div>
      </aside>

      {/* Main Console Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Operations Header Bar */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 truncate">
            <span>Operations Console</span>
            <span>/</span>
            <strong className="text-slate-900 dark:text-slate-50 font-semibold">
              {currentTabMeta.label}
            </strong>
          </div>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Button variant="outline" size="sm" onClick={onBackToStorefront}>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Etalase Toko</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {activeTab === 'reports' && <AdminReportsTab />}
          {activeTab === 'products' && <AdminProductsTab />}
          {activeTab === 'orders' && <AdminOrdersTab />}
          {activeTab === 'promos' && <AdminPromosTab />}
          {activeTab === 'customers' && <AdminCustomerRecapTab />}
          {activeTab === 'backup' && <AdminBackupTab />}
          {activeTab === 'account' && <AdminAccountTab />}
          {activeTab === 'access' && isSuperAdmin && <AdminAccessTab />}
        </main>
      </div>
    </div>
  );
};
