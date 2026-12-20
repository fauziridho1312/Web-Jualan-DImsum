import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_STORE_IDENTITY } from '../data/seedData';
import type {
  AdminRole,
  CartItem,
  CustomerRecord,
  DeliveryMethodId,
  Order,
  OrderStatus,
  PaymentMethodId,
  Product,
  PromoVoucher,
  RegisteredAdminAccount,
  StockDeductionLog,
  StoreBackupPayload,
  StoreIdentity,
} from '../types/store';
import { useAuth } from './AuthContext';

const CART_STORAGE_KEY = 'kedai_dimsum_cart_v2';

function loadSavedCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as CartItem[];
  } catch {
    // ignore
  }
  return [];
}

export interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryMethod: DeliveryMethodId;
  estimatedDistanceKm?: number;
  promoCode?: string;
  paymentMethod: PaymentMethodId;
  paymentVerified: boolean;
  paymentProofDataUrl?: string;
  paymentProofName?: string;
}

export interface UpdateOrderDetailsInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryMethod: DeliveryMethodId;
  deliveryFee: number;
  status: OrderStatus;
  paymentVerified: boolean;
}

export interface RestoreBackupSummary {
  productsCount: number;
  reviewsCount: number;
  vouchersCount: number;
  ordersCount: number;
  stockLogsCount: number;
  customersCount: number;
}

interface StoreContextValue {
  products: Product[];
  vouchers: PromoVoucher[];
  orders: Order[];
  stockLogs: StockDeductionLog[];
  customers: CustomerRecord[];
  adminAccounts: RegisteredAdminAccount[];
  storeIdentity: StoreIdentity;
  cart: CartItem[];
  isLoading: boolean;
  loadError: string | null;
  refreshStorefront: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
  addToCart: (item: Omit<CartItem, 'cartItemId'>) => { ok: boolean; error?: string };
  updateCartQty: (cartItemId: string, nextQty: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  placeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  checkInCustomerProfile: (input: {
    name?: string;
    phone?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  confirmOrderPayment: (
    orderId: string,
    proofDataUrl?: string,
    proofName?: string,
    autoVerified?: boolean
  ) => Promise<void>;
  submitProductReview: (
    orderId: string,
    productId: string,
    authorName: string,
    rating: number,
    comment: string
  ) => Promise<void>;
  upsertProduct: (product: Product) => Promise<void>;
  toggleProductActive: (productId: string) => Promise<void>;
  deleteProduct: (productId: string) => Promise<{ ok: boolean; error?: string }>;
  updateProductQuickStockAndPrice: (
    productId: string,
    stock: number,
    basePrice: number,
    flashSaleDiscountPercent?: number
  ) => Promise<void>;
  updateOrderStatusAndDelivery: (
    orderId: string,
    status: OrderStatus,
    deliveryMethod?: DeliveryMethodId,
    paymentVerified?: boolean
  ) => Promise<void>;
  updateOrderDetails: (
    orderId: string,
    payload: UpdateOrderDetailsInput
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteOrder: (
    orderId: string,
    restoreStock?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  fetchBackupPayload: () => Promise<{ ok: boolean; backup?: StoreBackupPayload; error?: string }>;
  restoreFromBackup: (
    backup: StoreBackupPayload,
    mode: 'merge' | 'replace'
  ) => Promise<{ ok: boolean; summary?: RestoreBackupSummary; error?: string }>;
  addVoucher: (voucher: Omit<PromoVoucher, 'id'>) => Promise<{ ok: boolean; error?: string }>;
  updateVoucher: (
    voucherId: string,
    voucher: Omit<PromoVoucher, 'id'>
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteVoucher: (voucherId: string) => Promise<{ ok: boolean; error?: string }>;
  toggleVoucherActive: (voucherId: string) => Promise<void>;
  updateStoreIdentity: (identity: StoreIdentity) => Promise<void>;
  registerAdminAccount: (input: {
    email: string;
    displayName: string;
    role: AdminRole;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleAdminAccountActive: (accountId: number) => Promise<{ ok: boolean; error?: string }>;
  deleteAdminAccount: (accountId: number) => Promise<{ ok: boolean; error?: string }>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { dbUser, getIdToken } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [vouchers, setVouchers] = useState<PromoVoucher[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stockLogs, setStockLogs] = useState<StockDeductionLog[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<RegisteredAdminAccount[]>([]);
  const [storeIdentity, setStoreIdentity] = useState<StoreIdentity>(INITIAL_STORE_IDENTITY);
  const [cart, setCart] = useState<CartItem[]>(() => loadSavedCart());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isStaffUser = dbUser?.role === 'admin' || dbUser?.role === 'superadmin';

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const refreshStorefront = useCallback(async () => {
    try {
      setLoadError(null);
      const token = await getIdToken();
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

      const [sfRes, ordRes] = await Promise.all([
        fetch('/api/storefront'),
        fetch('/api/orders', { headers }),
      ]);

      if (!sfRes.ok) {
        throw new Error('Gagal memuat data katalog dari server.');
      }
      const sfData = (await sfRes.json()) as {
        storeIdentity: StoreIdentity;
        products: Product[];
        vouchers: PromoVoucher[];
      };

      setStoreIdentity(sfData.storeIdentity);
      setProducts(sfData.products);
      setVouchers(sfData.vouchers);

      if (ordRes.ok) {
        const ordData = (await ordRes.json()) as { orders: Order[] };
        setOrders(ordData.orders);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
    } finally {
      setIsLoading(false);
    }
  }, [getIdToken]);

  const refreshAdminData = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch('/api/admin/bootstrap', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      storeIdentity: StoreIdentity;
      products: Product[];
      vouchers: PromoVoucher[];
      orders: Order[];
      stockLogs: StockDeductionLog[];
      customers?: CustomerRecord[];
      adminAccounts?: RegisteredAdminAccount[];
    };
    setStoreIdentity(data.storeIdentity);
    setProducts(data.products);
    setVouchers(data.vouchers);
    setOrders(data.orders);
    setStockLogs(data.stockLogs);
    setCustomers(data.customers ?? []);
    setAdminAccounts(data.adminAccounts ?? []);
  }, [getIdToken]);

  useEffect(() => {
    void refreshStorefront();
  }, [refreshStorefront, dbUser?.uid]);

  useEffect(() => {
    if (isStaffUser) {
      void refreshAdminData();
    } else {
      setAdminAccounts([]);
      setCustomers([]);
    }
  }, [isStaffUser, refreshAdminData]);

  const addToCart = (item: Omit<CartItem, 'cartItemId'>): { ok: boolean; error?: string } => {
    const product = products.find((p) => p.id === item.productId);
    if (!product || !product.isActive) {
      return { ok: false, error: 'Menu ini sedang tidak tersedia.' };
    }

    const existingUnitsInCart = cart
      .filter((c) => c.productId === item.productId)
      .reduce((sum, c) => sum + c.stockUnitsPerItem * c.quantity, 0);

    const addedUnits = item.stockUnitsPerItem * item.quantity;
    if (existingUnitsInCart + addedUnits > product.stock) {
      return {
        ok: false,
        error: `Stok tersisa hanya ${product.stock} porsi/kemasan.`,
      };
    }

    setCart((prev) => {
      const matchIdx = prev.findIndex(
        (c) =>
          c.productId === item.productId &&
          c.packId === item.packId &&
          c.spiceLevel === item.spiceLevel &&
          c.sauceChoice === item.sauceChoice &&
          c.note.trim() === item.note.trim()
      );
      if (matchIdx >= 0) {
        const updated = [...prev];
        updated[matchIdx] = {
          ...updated[matchIdx],
          quantity: updated[matchIdx].quantity + item.quantity,
          unitPrice: item.unitPrice,
        };
        return updated;
      }
      return [
        ...prev,
        {
          ...item,
          cartItemId: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
      ];
    });
    return { ok: true };
  };

  const updateCartQty = (cartItemId: string, nextQty: number) => {
    if (nextQty <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    const target = cart.find((c) => c.cartItemId === cartItemId);
    if (!target) return;
    const product = products.find((p) => p.id === target.productId);
    if (!product) return;

    const otherUnits = cart
      .filter((c) => c.productId === target.productId && c.cartItemId !== cartItemId)
      .reduce((sum, c) => sum + c.stockUnitsPerItem * c.quantity, 0);

    if (otherUnits + target.stockUnitsPerItem * nextQty > product.stock) {
      return;
    }

    setCart((prev) =>
      prev.map((c) => (c.cartItemId === cartItemId ? { ...c, quantity: nextQty } : c))
    );
  };

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => prev.filter((c) => c.cartItemId !== cartItemId));
  };

  const clearCart = () => setCart([]);

  const placeOrder = async (
    input: PlaceOrderInput
  ): Promise<{ ok: boolean; order?: Order; error?: string }> => {
    if (cart.length === 0) {
      return { ok: false, error: 'Keranjang belanja masih kosong.' };
    }
    try {
      const token = await getIdToken();
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...input,
          items: cart.map((c) => ({
            productId: c.productId,
            packId: c.packId,
            spiceLevel: c.spiceLevel,
            sauceChoice: c.sauceChoice,
            note: c.note,
            quantity: c.quantity,
          })),
        }),
      });

      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        return { ok: false, error: data.error ?? 'Gagal membuat pesanan.' };
      }

      setCart([]);
      await refreshStorefront();
      if (isStaffUser) {
        await refreshAdminData();
      }
      return { ok: true, order: data.order };
    } catch {
      return { ok: false, error: 'Koneksi ke server terputus.' };
    }
  };

  const checkInCustomerProfile = async (input: {
    name?: string;
    phone?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const token = await getIdToken();
      const res = await fetch('/api/customers/check-in', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        return { ok: false, error: data.error ?? 'Gagal menyimpan data pelanggan.' };
      }
      if (isStaffUser) {
        await refreshAdminData();
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi ke server terputus.' };
    }
  };

  const confirmOrderPayment = async (
    orderId: string,
    proofDataUrl?: string,
    proofName?: string,
    autoVerified?: boolean
  ) => {
    const token = await getIdToken();
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/confirm-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ proofDataUrl, proofName, autoVerified }),
    });
    if (res.ok) {
      await refreshStorefront();
      if (isStaffUser) await refreshAdminData();
    }
  };

  const submitProductReview = async (
    orderId: string,
    productId: string,
    authorName: string,
    rating: number,
    comment: string
  ) => {
    const token = await getIdToken();
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ productId, authorName, rating, comment }),
    });
    if (res.ok) {
      await refreshStorefront();
    }
  };

  const adminHeaders = async (): Promise<HeadersInit> => {
    const token = await getIdToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const upsertProduct = async (product: Product) => {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: await adminHeaders(),
      body: JSON.stringify(product),
    });
    if (res.ok) {
      await refreshAdminData();
    }
  };

  const toggleProductActive = async (productId: string) => {
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/toggle`, {
      method: 'PATCH',
      headers: await adminHeaders(),
    });
    if (res.ok) {
      await refreshAdminData();
    }
  };

  const deleteProduct = async (
    productId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      headers: await adminHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error ?? 'Gagal menghapus produk.' };
    }
    await refreshAdminData();
    return { ok: true };
  };

  const updateProductQuickStockAndPrice = async (
    productId: string,
    stock: number,
    basePrice: number,
    flashSaleDiscountPercent?: number
  ) => {
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/quick`, {
      method: 'PATCH',
      headers: await adminHeaders(),
      body: JSON.stringify({ stock, basePrice, flashSaleDiscountPercent }),
    });
    if (res.ok) {
      await refreshAdminData();
    }
  };

  const updateOrderStatusAndDelivery = async (
    orderId: string,
    status: OrderStatus,
    deliveryMethod?: DeliveryMethodId,
    paymentVerified?: boolean
  ) => {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: await adminHeaders(),
      body: JSON.stringify({ status, deliveryMethod, paymentVerified }),
    });
    if (res.ok) {
      await refreshAdminData();
    }
  };

  const updateOrderDetails = async (
    orderId: string,
    payload: UpdateOrderDetailsInput
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: await adminHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        return { ok: false, error: data.error ?? 'Gagal memperbarui pesanan.' };
      }
      await refreshAdminData();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi ke server terputus.' };
    }
  };

  const deleteOrder = async (
    orderId: string,
    restoreStock = false
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const query = restoreStock ? '?restoreStock=true' : '';
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}${query}`, {
        method: 'DELETE',
        headers: await adminHeaders(),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        return { ok: false, error: data.error ?? 'Gagal menghapus pesanan.' };
      }
      await refreshAdminData();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi ke server terputus.' };
    }
  };

  const fetchBackupPayload = async (): Promise<{
    ok: boolean;
    backup?: StoreBackupPayload;
    error?: string;
  }> => {
    try {
      const res = await fetch('/api/admin/backup', {
        headers: await adminHeaders(),
      });
      const data = (await res.json()) as { backup?: StoreBackupPayload; error?: string };
      if (!res.ok || !data.backup) {
        return { ok: false, error: data.error ?? 'Gagal mengunduh data backup.' };
      }
      return { ok: true, backup: data.backup };
    } catch {
      return { ok: false, error: 'Koneksi ke server terputus.' };
    }
  };

  const restoreFromBackup = async (
    backup: StoreBackupPayload,
    mode: 'merge' | 'replace'
  ): Promise<{ ok: boolean; summary?: RestoreBackupSummary; error?: string }> => {
    try {
      const res = await fetch('/api/admin/restore', {
        method: 'POST',
        headers: await adminHeaders(),
        body: JSON.stringify({ backup, mode }),
      });
      const data = (await res.json()) as {
        summary?: RestoreBackupSummary;
        error?: string;
      };
      if (!res.ok) {
        return { ok: false, error: data.error ?? 'Gagal memulihkan data backup.' };
      }
      await refreshAdminData();
      await refreshStorefront();
      return { ok: true, summary: data.summary };
    } catch {
      return { ok: false, error: 'Koneksi ke server terputus.' };
    }
  };

  const addVoucher = async (
    voucher: Omit<PromoVoucher, 'id'>
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch('/api/admin/vouchers', {
      method: 'POST',
      headers: await adminHeaders(),
      body: JSON.stringify(voucher),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error ?? 'Gagal menambahkan voucher.' };
    }
    await refreshAdminData();
    return { ok: true };
  };

  const toggleVoucherActive = async (voucherId: string) => {
    const res = await fetch(`/api/admin/vouchers/${encodeURIComponent(voucherId)}/toggle`, {
      method: 'PATCH',
      headers: await adminHeaders(),
    });
    if (res.ok) {
      await refreshAdminData();
    }
  };

  const updateVoucher = async (
    voucherId: string,
    voucher: Omit<PromoVoucher, 'id'>
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch(`/api/admin/vouchers/${encodeURIComponent(voucherId)}`, {
      method: 'PUT',
      headers: await adminHeaders(),
      body: JSON.stringify(voucher),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error ?? 'Gagal memperbarui voucher.' };
    }
    await refreshAdminData();
    return { ok: true };
  };

  const deleteVoucher = async (
    voucherId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch(`/api/admin/vouchers/${encodeURIComponent(voucherId)}`, {
      method: 'DELETE',
      headers: await adminHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error ?? 'Gagal menghapus voucher.' };
    }
    await refreshAdminData();
    return { ok: true };
  };

  const updateStoreIdentity = async (identity: StoreIdentity) => {
    const res = await fetch('/api/admin/store-identity', {
      method: 'PUT',
      headers: await adminHeaders(),
      body: JSON.stringify(identity),
    });
    if (res.ok) {
      await refreshAdminData();
    }
  };

  const registerAdminAccount = async (input: {
    email: string;
    displayName: string;
    role: AdminRole;
  }): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch('/api/admin/accounts', {
      method: 'POST',
      headers: await adminHeaders(),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error ?? 'Gagal mendaftarkan akun admin.' };
    }
    await refreshAdminData();
    return { ok: true };
  };

  const toggleAdminAccountActive = async (
    accountId: number
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch(`/api/admin/accounts/${accountId}/toggle`, {
      method: 'PATCH',
      headers: await adminHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error ?? 'Gagal mengubah status akun admin.' };
    }
    await refreshAdminData();
    return { ok: true };
  };

  const deleteAdminAccount = async (
    accountId: number
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch(`/api/admin/accounts/${accountId}`, {
      method: 'DELETE',
      headers: await adminHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error ?? 'Gagal menghapus akun admin.' };
    }
    await refreshAdminData();
    return { ok: true };
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        vouchers,
        orders,
        stockLogs,
        customers,
        adminAccounts,
        storeIdentity,
        cart,
        isLoading,
        loadError,
        refreshStorefront,
        refreshAdminData,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        placeOrder,
        checkInCustomerProfile,
        confirmOrderPayment,
        submitProductReview,
        upsertProduct,
        toggleProductActive,
        deleteProduct,
        updateProductQuickStockAndPrice,
        updateOrderStatusAndDelivery,
        updateOrderDetails,
        deleteOrder,
        fetchBackupPayload,
        restoreFromBackup,
        addVoucher,
        updateVoucher,
        deleteVoucher,
        toggleVoucherActive,
        updateStoreIdentity,
        registerAdminAccount,
        toggleAdminAccountActive,
        deleteAdminAccount,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
