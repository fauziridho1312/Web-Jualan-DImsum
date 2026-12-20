import React from 'react';
import { LogIn, LogOut, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { Button } from './ui/button';

interface BuyerAuthModalProps {
  open: boolean;
  reason?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const BuyerAuthModal: React.FC<BuyerAuthModalProps> = ({
  open,
  reason,
  onClose,
  onSuccess,
}) => {
  const { firebaseUser, dbUser, authError, signInWithGoogle, logout } = useAuth();
  const { storeIdentity } = useStore();
  const [signingIn, setSigningIn] = React.useState(false);

  React.useEffect(() => {
    if (open && firebaseUser) {
      onSuccess?.();
      onClose();
    }
  }, [open, firebaseUser, onSuccess, onClose]);

  if (!open) return null;

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="buyer-auth-modal-title"
    >
      <div className="bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-2xl max-w-md w-full p-6 space-y-5 text-[#18181B] dark:text-[#F4F4F5] shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#B91C1C]/10 dark:bg-[#DC2626]/20 text-[#B91C1C] dark:text-[#F87171] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 id="buyer-auth-modal-title" className="font-display text-xl font-semibold">
                Masuk sebagai Pembeli
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                {storeIdentity.storeName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog login pembeli"
            className="p-1.5 rounded-lg text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#F8F7F4] dark:hover:bg-[#22252D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
          {reason ||
            'Masuk dengan akun Google Anda untuk menyelesaikan pembelian produk, memilih kurir online, dan memantau riwayat di menu Pesanan Saya.'}
        </p>

        <div className="p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#0F1115] border border-[#E5E3DC] dark:border-[#2B2F3A] space-y-1.5 text-xs text-[#57534E] dark:text-[#A1A1AA]">
          <p className="inline-flex items-center gap-2 font-medium text-[#18181B] dark:text-[#F4F4F5]">
            <ShieldCheck className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0" />
            Keuntungan akun pembeli:
          </p>
          <ul className="list-disc list-inside space-y-0.5 pl-1">
            <li>Checkout cepat &amp; riwayat pesanan tersimpan aman per akun.</li>
            <li>Pilih kurir Gojek, Grab, Maxim, Lalamove, atau QMove.</li>
            <li>Unggah bukti pembayaran, cetak struk PDF, dan beri ulasan menu.</li>
          </ul>
        </div>

        {authError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {authError}
          </p>
        )}

        {!firebaseUser ? (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleGoogleLogin()}
              className="w-full py-2.5 px-4 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </button>
            <Button variant="ghost" size="sm" onClick={onClose} className="w-full">
              Nanti saja, lanjut lihat katalog
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
              Terhubung sebagai{' '}
              <strong className="text-[#18181B] dark:text-[#F4F4F5]">
                {dbUser?.displayName || firebaseUser.email}
              </strong>
            </p>
            <Button variant="outline" size="sm" onClick={logout} className="w-full">
              <LogOut className="w-4 h-4" />
              <span>Keluar Akun</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
