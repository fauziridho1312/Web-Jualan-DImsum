import React from 'react';
import {
  ClipboardList,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Package,
  ShoppingBag,
  Sun,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useTheme } from '../context/ThemeContext';
import { StoreLogo } from './StoreLogo';

export type ConsumerView = 'storefront' | 'orders';
export type ConsumerNavKey = 'katalog-menu' | 'paket-hemat' | 'orders';

interface TopNavProps {
  activeView: ConsumerView;
  activeNavKey: ConsumerNavKey;
  onNavigate: (view: ConsumerView, sectionId?: string) => void;
  onOpenCart: () => void;
  onOpenBuyerLogin: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeNavKey,
  onNavigate,
  onOpenCart,
  onOpenBuyerLogin,
}) => {
  const { firebaseUser, dbUser, logout } = useAuth();
  const { storeIdentity, cart, orders } = useStore();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const pendingOrdersCount = firebaseUser
    ? orders.filter((o) => o.status !== 'Selesai').length
    : 0;

  const navItems: {
    key: ConsumerNavKey;
    label: string;
    view: ConsumerView;
    sectionId?: string;
    Icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      key: 'katalog-menu',
      label: 'Katalog Menu',
      view: 'storefront',
      sectionId: 'katalog-menu',
      Icon: UtensilsCrossed,
    },
    {
      key: 'paket-hemat',
      label: 'Paket Hemat',
      view: 'storefront',
      sectionId: 'paket-hemat',
      Icon: Package,
    },
    {
      key: 'orders',
      label: 'Pesanan Saya',
      view: 'orders',
      Icon: ClipboardList,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
    },
  ];

  const handleLinkClick = (view: ConsumerView, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(view, sectionId);
  };

  const renderSidebarBody = () => (
    <>
      {/* Brand Block */}
      <div className="h-16 px-4 border-b border-[#E5E3DC] dark:border-[#2B2F3A] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleLinkClick('storefront', 'katalog-menu')}
          className="nav-zoom-item flex items-center gap-2.5 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] rounded-lg"
        >
          <StoreLogo identity={storeIdentity} size={32} />
          <div className="min-w-0">
            <span className="font-display text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5] block truncate">
              {storeIdentity.storeName}
            </span>
            <span className="text-[11px] text-[#78716C] dark:text-[#A1A1AA] block truncate">
              Dimsum Artisan
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#EFECE6] dark:hover:bg-[#22252D]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Left Navigation Links with Zoom-In Animation */}
      <nav aria-label="Navigasi utama" className="flex-1 px-4 py-3 space-y-1.5 overflow-y-auto overflow-x-hidden">
        <p className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#71717A]">
          Menu Toko
        </p>
        {navItems.map(({ key, label, view, sectionId, Icon, badge }) => {
          const selected = activeNavKey === key;
          return (
            <button
              key={key}
              type="button"
              data-selected={selected ? 'true' : 'false'}
              onClick={() => handleLinkClick(view, sectionId)}
              className={`nav-zoom-item w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-left ${
                selected
                  ? 'bg-[#B91C1C] dark:bg-[#DC2626] text-white shadow-sm'
                  : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#EFECE6] dark:hover:bg-[#22252D] hover:text-[#18181B] dark:hover:text-[#F4F4F5]'
              }`}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
              {badge !== undefined && (
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                    selected
                      ? 'bg-white/20 text-white'
                      : 'bg-[#B91C1C]/10 dark:bg-[#DC2626]/20 text-[#B91C1C] dark:text-[#F87171]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-4 mt-4 border-t border-[#E5E3DC] dark:border-[#2B2F3A] space-y-2">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#71717A]">
            Belanja
          </p>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenCart();
            }}
            aria-label={`Buka keranjang belanja, ${totalCartItems} item`}
            className="nav-zoom-item w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#18181B] dark:bg-[#F4F4F5] text-white dark:text-[#18181B] text-sm font-medium hover:bg-[#B91C1C] dark:hover:bg-[#DC2626] dark:hover:text-white"
          >
            <span className="inline-flex items-center gap-2.5">
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Keranjang</span>
            </span>
            <span className="tabular-nums font-mono text-xs bg-white/15 dark:bg-black/15 px-1.5 py-0.5 rounded">
              {totalCartItems}
            </span>
          </button>
        </div>
      </nav>

      {/* Bottom Buyer Auth & Theme Toggle Block */}
      <div className="p-3 border-t border-[#E5E3DC] dark:border-[#2B2F3A] space-y-2 shrink-0">
        {firebaseUser ? (
          <div className="p-2.5 rounded-xl bg-[#F8F7F4] dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] space-y-2">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#15803D] dark:text-emerald-400">
                Akun Pembeli
              </p>
              <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5] truncate mt-0.5">
                {dbUser?.displayName || firebaseUser.displayName || 'Pembeli'}
              </p>
              <p className="text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA] truncate">
                {dbUser?.email || firebaseUser.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void logout();
              }}
              className="nav-zoom-item w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E3DC] dark:border-[#2B2F3A] bg-white dark:bg-[#181A20] text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] hover:text-[#DC2626] dark:hover:text-[#F87171]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Pembeli</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenBuyerLogin();
            }}
            className="nav-zoom-item w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#B91C1C]/40 dark:border-[#DC2626]/50 bg-[#B91C1C]/5 dark:bg-[#DC2626]/10 text-[#B91C1C] dark:text-[#F87171] text-sm font-semibold hover:bg-[#B91C1C] hover:text-white dark:hover:bg-[#DC2626] dark:hover:text-white"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Masuk Pembeli</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="nav-zoom-item w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E5E3DC] dark:border-[#2B2F3A] bg-white dark:bg-[#0F1115] text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
        >
          <span>{theme === 'dark' ? 'Mode Gelap Aktif' : 'Mode Terang Aktif'}</span>
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile / Tablet Compact Top Bar */}
      <header className="lg:hidden sticky top-0 z-40 h-14 px-4 bg-white/95 dark:bg-[#181A20]/95 backdrop-blur-sm border-b border-[#E5E3DC] dark:border-[#2B2F3A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka menu navigasi kiri"
            aria-expanded={mobileMenuOpen}
            className="p-2 rounded-lg border border-[#E5E3DC] dark:border-[#2B2F3A] text-[#18181B] dark:text-[#F4F4F5]"
          >
            <Menu className="w-4 h-4" />
          </button>
          <StoreLogo identity={storeIdentity} size={26} />
          <span className="font-display text-sm font-semibold truncate text-[#18181B] dark:text-[#F4F4F5]">
            {storeIdentity.storeName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!firebaseUser && (
            <button
              type="button"
              onClick={onOpenBuyerLogin}
              className="px-2.5 py-1.5 rounded-lg border border-[#B91C1C]/40 text-[#B91C1C] dark:text-[#F87171] text-xs font-medium"
            >
              Masuk
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Buka keranjang belanja, ${totalCartItems} item`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-medium"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="tabular-nums font-mono">{totalCartItems}</span>
          </button>
        </div>
      </header>

      {/* Mobile Slide-in Left Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            aria-label="Navigasi seluler"
            className="relative z-10 w-[272px] max-w-[85vw] h-full bg-white dark:bg-[#181A20] border-r border-[#E5E3DC] dark:border-[#2B2F3A] flex flex-col shadow-2xl"
          >
            {renderSidebarBody()}
          </aside>
        </div>
      )}

      {/* Desktop Dedicated Sticky Left Sidebar */}
      <aside
        aria-label="Sidebar menu toko"
        className="hidden lg:flex lg:flex-col w-[256px] shrink-0 bg-white dark:bg-[#181A20] border-r border-[#E5E3DC] dark:border-[#2B2F3A] sticky top-0 h-screen"
      >
        {renderSidebarBody()}
      </aside>
    </>
  );
};
