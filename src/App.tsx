import React, { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { BuyerAuthModal } from './components/BuyerAuthModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CustomerOrdersView } from './components/CustomerOrdersView';
import { ProductModal } from './components/ProductModal';
import { type ConsumerNavKey, type ConsumerView, TopNav } from './components/TopNav';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { ThemeProvider } from './context/ThemeContext';
import type { Product } from './types/store';

type AppRoute = 'storefront' | 'orders' | 'admin';

function resolveRouteFromPathname(pathname: string): AppRoute {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/orders')) return 'orders';
  return 'storefront';
}

const AppShell: React.FC = () => {
  const { storeIdentity, isLoading, loadError, refreshStorefront } = useStore();
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromPathname(window.location.pathname)
  );
  const [activeNavKey, setActiveNavKey] = useState<ConsumerNavKey>(() =>
    window.location.pathname.startsWith('/orders') ? 'orders' : 'katalog-menu'
  );
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [buyerAuthOpen, setBuyerAuthOpen] = useState(false);
  const [buyerAuthReason, setBuyerAuthReason] = useState<string | undefined>(undefined);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const next = resolveRouteFromPathname(window.location.pathname);
      setRoute(next);
      setActiveNavKey(next === 'orders' ? 'orders' : 'katalog-menu');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (route === 'admin') {
      document.title = `Console Penjual — ${storeIdentity.storeName}`;
    } else {
      document.title = `${storeIdentity.storeName} — Dimsum Artisan & Kuliner`;
    }
  }, [route, storeIdentity.storeName]);

  const navigateToPath = (nextPath: '/' | '/orders' | '/admin', sectionId?: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    const nextRoute = resolveRouteFromPathname(nextPath);
    setRoute(nextRoute);

    if (nextRoute === 'orders') {
      setActiveNavKey('orders');
    } else if (nextRoute === 'storefront') {
      setActiveNavKey(sectionId === 'paket-hemat' ? 'paket-hemat' : 'katalog-menu');
    }

    if (nextRoute === 'storefront' && sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleConsumerNavigate = (view: ConsumerView, sectionId?: string) => {
    navigateToPath(view === 'orders' ? '/orders' : '/', sectionId);
  };

  const openBuyerLogin = (reason?: string) => {
    setBuyerAuthReason(reason);
    setBuyerAuthOpen(true);
  };

  if (route === 'admin') {
    return <AdminDashboard onBackToStorefront={() => navigateToPath('/')} />;
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F7F4] dark:bg-[#0F1115] text-[#18181B] dark:text-[#F4F4F5] transition-colors">
      <TopNav
        activeView={route === 'orders' ? 'orders' : 'storefront'}
        activeNavKey={activeNavKey}
        onNavigate={handleConsumerNavigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenBuyerLogin={() => openBuyerLogin()}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1">
          {isLoading && route === 'storefront' ? (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 rounded-xl border border-[#E5E3DC] dark:border-[#2B2F3A] bg-white dark:bg-[#181A20] animate-pulse"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="max-w-[720px] mx-auto px-4 py-16 text-center space-y-3">
              <p className="text-base font-semibold">{loadError}</p>
              <button
                type="button"
                onClick={() => void refreshStorefront()}
                className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-sm font-medium"
              >
                Muat Ulang Data
              </button>
            </div>
          ) : (
            <>
              {route === 'storefront' && (
                <main>
                  <CatalogSection onSelectProduct={(p) => setSelectedProduct(p)} />
                </main>
              )}

              {route === 'orders' && (
                <CustomerOrdersView
                  highlightedOrderId={highlightedOrderId}
                  onBackToCatalog={() => navigateToPath('/', 'katalog-menu')}
                  onRequireLogin={() =>
                    openBuyerLogin(
                      'Silakan masuk dengan akun Google Anda untuk melihat status dan riwayat Pesanan Saya.'
                    )
                  }
                />
              )}
            </>
          )}
        </div>

        <footer className="border-t border-[#E5E3DC] dark:border-[#2B2F3A] bg-white dark:bg-[#181A20]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#57534E] dark:text-[#A1A1AA]">
            <div>
              <p className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                {storeIdentity.storeName}
              </p>
              <p className="mt-0.5">
                {storeIdentity.address} · WhatsApp {storeIdentity.phone}
              </p>
            </div>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => navigateToPath('/', 'katalog-menu')}
                className="hover:text-[#18181B] dark:hover:text-white"
              >
                Katalog
              </button>
              <button
                type="button"
                onClick={() => navigateToPath('/orders')}
                className="hover:text-[#18181B] dark:hover:text-white"
              >
                Lacak Pesanan
              </button>
              <button
                type="button"
                onClick={() => navigateToPath('/admin')}
                className="hover:text-[#18181B] dark:hover:text-white"
              >
                Portal Penjual
              </button>
            </div>
          </div>
        </footer>
      </div>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddedToCart={() => setCartOpen(true)}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onRequireBuyerLogin={() =>
          openBuyerLogin(
            'Silakan masuk dengan akun Google sebagai pembeli terlebih dahulu untuk menyelesaikan pembelian produk.'
          )
        }
        onOrderSuccess={(orderId) => {
          setCartOpen(false);
          setHighlightedOrderId(orderId);
          navigateToPath('/orders');
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
      />

      <BuyerAuthModal
        open={buyerAuthOpen}
        reason={buyerAuthReason}
        onClose={() => setBuyerAuthOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <StoreProvider>
          <AppShell />
        </StoreProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
