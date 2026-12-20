import type {
  CartItem,
  DeliveryMethod,
  DeliveryMethodId,
  Order,
  OrderStatus,
  Product,
  PromoVoucher,
  StockDeductionLog,
} from '../types/store';

export const DEFAULT_COURIER_DISTANCE_KM = 5;

export const DELIVERY_METHODS: DeliveryMethod[] = [
  {
    id: 'gojek',
    label: 'Gojek (GoSend Instant)',
    etaText: 'Estimasi 20–40 menit (antar langsung)',
    fee: 10000,
    perKmFee: 3000,
    minFee: 14000,
    isOnlineCourier: true,
    buyerPaysShipping: true,
  },
  {
    id: 'grab',
    label: 'Grab (GrabExpress Instant)',
    etaText: 'Estimasi 20–40 menit (antar langsung)',
    fee: 9500,
    perKmFee: 3200,
    minFee: 15000,
    isOnlineCourier: true,
    buyerPaysShipping: true,
  },
  {
    id: 'maxim',
    label: 'Maxim (Delivery)',
    etaText: 'Estimasi 25–50 menit (ekonomis)',
    fee: 7000,
    perKmFee: 2400,
    minFee: 10000,
    isOnlineCourier: true,
    buyerPaysShipping: true,
  },
  {
    id: 'lalamove',
    label: 'Lalamove (Same-Day / Instant)',
    etaText: 'Estimasi 30–60 menit (paket kecil–besar)',
    fee: 12000,
    perKmFee: 2800,
    minFee: 16000,
    isOnlineCourier: true,
    buyerPaysShipping: true,
  },
  {
    id: 'qmove',
    label: 'QMove (On-Demand Courier)',
    etaText: 'Estimasi 25–45 menit (kurir instan)',
    fee: 8500,
    perKmFee: 2600,
    minFee: 12000,
    isOnlineCourier: true,
    buyerPaysShipping: true,
  },
  {
    id: 'kurir_toko',
    label: 'Kurir Toko',
    etaText: 'Estimasi 45–60 menit (area kota)',
    fee: 12000,
  },
  {
    id: 'instant_courier',
    label: 'Instant Courier',
    etaText: 'Estimasi 25–40 menit (antar langsung)',
    fee: 22000,
  },
  {
    id: 'ekspedisi',
    label: 'Ekspedisi Reguler / Frozen',
    etaText: 'Estimasi 1–2 hari (kemasan thermal)',
    fee: 18000,
  },
  {
    id: 'pickup',
    label: 'Ambil di Toko (Pick-up)',
    etaText: 'Siap dalam 20 menit di outlet utama',
    fee: 0,
  },
];

export const ONLINE_COURIER_METHODS: DeliveryMethod[] = DELIVERY_METHODS.filter(
  (m) => m.isOnlineCourier
);

export function isOnlineCourierMethod(methodId: DeliveryMethodId): boolean {
  return Boolean(DELIVERY_METHODS.find((m) => m.id === methodId)?.isOnlineCourier);
}

export function normalizeCourierDistanceKm(distanceKm?: number): number {
  const numeric = Number(distanceKm);
  if (!Number.isFinite(numeric)) return DEFAULT_COURIER_DISTANCE_KM;
  return Math.min(50, Math.max(1, Math.round(numeric * 10) / 10));
}

export function estimateCourierFee(
  methodId: DeliveryMethodId,
  distanceKm: number = DEFAULT_COURIER_DISTANCE_KM
): number {
  const method = DELIVERY_METHODS.find((m) => m.id === methodId);
  if (!method) return 0;
  if (method.id === 'pickup') return 0;
  if (method.isOnlineCourier) {
    const safeKm = normalizeCourierDistanceKm(distanceKm);
    const raw = method.fee + safeKm * (method.perKmFee ?? 2500);
    const rounded = Math.ceil(raw / 500) * 500;
    return Math.max(method.minFee ?? method.fee, rounded);
  }
  return method.fee;
}

export function formatRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  return 'Rp ' + safe.toLocaleString('id-ID');
}

export function getEffectiveUnitPrice(product: Product, packPriceDelta: number): number {
  const rawPrice = product.basePrice + packPriceDelta;
  const discount = product.flashSaleDiscountPercent ?? 0;
  if (discount > 0 && discount <= 90) {
    return Math.round(rawPrice * (1 - discount / 100));
  }
  return Math.max(0, Math.round(rawPrice));
}

export function getDeliveryFee(
  methodId: DeliveryMethodId,
  subtotal: number,
  distanceKm: number = DEFAULT_COURIER_DISTANCE_KM
): number {
  if (methodId === 'pickup') return 0;
  const method = DELIVERY_METHODS.find((m) => m.id === methodId);
  if (!method) return 0;
  // Kurir online (Gojek, Grab, Maxim, Lalamove, QMove): biaya selalu ditanggung pembeli
  if (method.isOnlineCourier) {
    return estimateCourierFee(methodId, distanceKm);
  }
  // Gratis ongkir kurir toko untuk belanja >= Rp 150.000
  if (methodId === 'kurir_toko' && subtotal >= 150000) {
    return 0;
  }
  return method.fee;
}

export function calculateVoucherDiscount(
  voucher: PromoVoucher | undefined,
  subtotal: number
): { valid: boolean; discountAmount: number; reason?: string } {
  if (!voucher) {
    return { valid: false, discountAmount: 0, reason: 'Kode promo tidak ditemukan.' };
  }
  if (!voucher.isActive) {
    return { valid: false, discountAmount: 0, reason: 'Kode promo sudah tidak aktif.' };
  }
  if (subtotal < voucher.minSubtotal) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimal belanja ${formatRupiah(voucher.minSubtotal)} untuk kode ini.`,
    };
  }
  const rawDiscount =
    voucher.type === 'percent'
      ? Math.round((subtotal * voucher.value) / 100)
      : Math.round(voucher.value);

  return {
    valid: true,
    discountAmount: Math.min(subtotal, Math.max(0, rawDiscount)),
  };
}

export interface CheckoutTotals {
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
}

export function calculateCheckoutTotals(
  items: CartItem[],
  deliveryMethod: DeliveryMethodId,
  voucher?: PromoVoucher,
  distanceKm: number = DEFAULT_COURIER_DISTANCE_KM
): CheckoutTotals {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const deliveryFee = items.length > 0 ? getDeliveryFee(deliveryMethod, subtotal, distanceKm) : 0;
  const voucherEval = voucher ? calculateVoucherDiscount(voucher, subtotal) : { valid: false, discountAmount: 0 };
  const discountAmount = voucherEval.valid ? voucherEval.discountAmount : 0;
  const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);
  return {
    subtotal,
    deliveryFee,
    discountAmount,
    totalAmount,
  };
}

export function validateStockForCart(
  items: CartItem[],
  products: Product[]
): { ok: boolean; errors: string[] } {
  const requiredByProduct = new Map<string, number>();
  for (const item of items) {
    const prev = requiredByProduct.get(item.productId) ?? 0;
    requiredByProduct.set(item.productId, prev + item.stockUnitsPerItem * item.quantity);
  }

  const errors: string[] = [];
  for (const [productId, neededUnits] of requiredByProduct.entries()) {
    const product = products.find((p) => p.id === productId);
    if (!product || !product.isActive) {
      errors.push(`Produk "${product?.name ?? productId}" sedang tidak tersedia.`);
      continue;
    }
    if (neededUnits > product.stock) {
      errors.push(
        `Stok "${product.name}" tidak mencukupi (tersisa ${product.stock}, diminta ${neededUnits}).`
      );
    }
  }

  return { ok: errors.length === 0, errors };
}

export function applyStockDeduction(
  products: Product[],
  items: CartItem[],
  orderId: string,
  timestamp: string
): { updatedProducts: Product[]; logs: StockDeductionLog[] } {
  const neededByProduct = new Map<string, number>();
  const qtyByProduct = new Map<string, number>();
  for (const item of items) {
    neededByProduct.set(
      item.productId,
      (neededByProduct.get(item.productId) ?? 0) + item.stockUnitsPerItem * item.quantity
    );
    qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
  }

  const logs: StockDeductionLog[] = [];
  const updatedProducts = products.map((product) => {
    const unitsToDeduct = neededByProduct.get(product.id);
    if (!unitsToDeduct) return product;
    const rawDeducted = unitsToDeduct * product.rawMaterialPerOrder;
    const soldDelta = qtyByProduct.get(product.id) ?? 0;
    logs.push({
      id: `log-${orderId}-${product.id}`,
      orderId,
      productId: product.id,
      productName: product.name,
      unitsDeducted: unitsToDeduct,
      rawMaterialName: product.rawMaterialName,
      rawMaterialDeducted: rawDeducted,
      timestamp,
    });
    return {
      ...product,
      stock: Math.max(0, product.stock - unitsToDeduct),
      rawMaterialStock: Math.max(0, product.rawMaterialStock - rawDeducted),
      soldCount: product.soldCount + soldDelta,
    };
  });

  return { updatedProducts, logs };
}

export interface SalesSummary {
  totalRevenue: number;
  totalOrders: number;
  paidOrders: number;
  averageOrderValue: number;
  lowStockProducts: Product[];
  topProducts: { productId: string; productName: string; unitsSold: number; revenue: number }[];
}

export function computeSalesSummary(
  orders: Order[],
  products: Product[],
  period: 'all' | 'daily' | 'monthly' = 'all',
  referenceIsoDate?: string
): SalesSummary {
  const refDate = referenceIsoDate ? new Date(referenceIsoDate) : new Date();
  const filteredOrders = orders.filter((o) => {
    if (period === 'all') return true;
    const d = new Date(o.createdAt);
    if (period === 'daily') {
      return (
        d.getFullYear() === refDate.getFullYear() &&
        d.getMonth() === refDate.getMonth() &&
        d.getDate() === refDate.getDate()
      );
    }
    return d.getFullYear() === refDate.getFullYear() && d.getMonth() === refDate.getMonth();
  });

  const paidOrdersList = filteredOrders.filter((o) => o.paymentVerified || o.status !== 'Menunggu Bayar');
  const totalRevenue = paidOrdersList.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalOrders = filteredOrders.length;
  const paidOrders = paidOrdersList.length;
  const averageOrderValue = paidOrders > 0 ? Math.round(totalRevenue / paidOrders) : 0;

  const productPerf = new Map<string, { productName: string; unitsSold: number; revenue: number }>();
  for (const order of paidOrdersList) {
    for (const item of order.items) {
      const existing = productPerf.get(item.productId) ?? {
        productName: item.productName,
        unitsSold: 0,
        revenue: 0,
      };
      existing.unitsSold += item.quantity;
      existing.revenue += item.unitPrice * item.quantity;
      productPerf.set(item.productId, existing);
    }
  }

  const topProducts = Array.from(productPerf.entries())
    .map(([productId, data]) => ({ productId, ...data }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const lowStockProducts = products.filter((p) => p.isActive && p.stock <= 8);

  return {
    totalRevenue,
    totalOrders,
    paidOrders,
    averageOrderValue,
    lowStockProducts,
    topProducts,
  };
}

export function getNextOrderStatus(status: OrderStatus, deliveryMethod: DeliveryMethodId): OrderStatus | null {
  switch (status) {
    case 'Menunggu Bayar':
      return 'Diproses';
    case 'Diproses':
      return deliveryMethod === 'pickup' ? 'Siap Diambil' : 'Dikirim';
    case 'Dikirim':
    case 'Siap Diambil':
      return 'Selesai';
    case 'Selesai':
      return null;
  }
}

export interface LoyalCustomerSummary {
  customerPhone: string;
  customerName: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
  tier: 'Pelanggan Baru' | 'Pelanggan Tetap' | 'VIP Dimsum';
}

export function aggregateLoyalCustomers(orders: Order[]): LoyalCustomerSummary[] {
  const byPhone = new Map<string, LoyalCustomerSummary>();
  for (const order of orders) {
    const key = order.customerPhone.trim();
    const existing = byPhone.get(key);
    if (!existing) {
      byPhone.set(key, {
        customerPhone: key,
        customerName: order.customerName,
        orderCount: 1,
        totalSpent: order.totalAmount,
        lastOrderAt: order.createdAt,
        tier: 'Pelanggan Baru',
      });
    } else {
      existing.orderCount += 1;
      existing.totalSpent += order.totalAmount;
      if (order.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = order.createdAt;
        existing.customerName = order.customerName;
      }
    }
  }

  return Array.from(byPhone.values())
    .map((c): LoyalCustomerSummary => {
      const tier: LoyalCustomerSummary['tier'] =
        c.totalSpent >= 300000 || c.orderCount >= 3
          ? 'VIP Dimsum'
          : c.orderCount >= 2 || c.totalSpent >= 120000
          ? 'Pelanggan Tetap'
          : 'Pelanggan Baru';
      return {
        ...c,
        tier,
      };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent);
}

export function formatWhatsAppNumber(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  let normalized = digits;
  if (normalized.startsWith('0')) {
    normalized = '62' + normalized.slice(1);
  } else if (normalized.startsWith('8')) {
    normalized = '62' + normalized;
  }

  if (!normalized.startsWith('62') || normalized.length < 10 || normalized.length > 16) {
    return null;
  }
  return normalized;
}

export function buildOrderWhatsAppMessage(order: Order, storeName: string): string {
  const itemsSummary = order.items
    .map((item) => `• ${item.quantity}x ${item.productName} (${item.packLabel})`)
    .join('\n');
  const deliveryLabel =
    DELIVERY_METHODS.find((m) => m.id === order.deliveryMethod)?.label ?? order.deliveryMethod;
  const totalFormatted = formatRupiah(order.totalAmount);

  switch (order.status) {
    case 'Menunggu Bayar':
      return [
        `Halo Kak ${order.customerName}, terima kasih telah memesan di *${storeName}*!`,
        ``,
        `Berikut rincian pesanan *${order.id}*:`,
        itemsSummary,
        `Total Pembayaran: *${totalFormatted}*`,
        ``,
        `Saat ini pesanan masih menunggu konfirmasi pembayaran. Silakan unggah bukti bayar di halaman Pesanan Saya atau balas pesan ini agar dapur kami dapat langsung memprosesnya.`,
      ].join('\n');
    case 'Diproses':
      return [
        `Halo Kak ${order.customerName}, salam hangat dari *${storeName}*!`,
        ``,
        `Pesanan *${order.id}* sebesar *${totalFormatted}* sudah kami terima dan sedang *diproses/dikukus* di dapur kami:`,
        itemsSummary,
        `Metode: ${deliveryLabel}`,
        ``,
        `Kami akan mengabari kembali begitu pesanan siap dikirim/diambil.`,
      ].join('\n');
    case 'Dikirim':
      return [
        `Halo Kak ${order.customerName}, kabar baik dari *${storeName}*!`,
        ``,
        `Pesanan *${order.id}* sedang *dalam perjalanan* melalui *${deliveryLabel}* menuju alamat:`,
        `${order.customerAddress}`,
        `Estimasi Ongkos Kirim: *${formatRupiah(order.deliveryFee)}*${
          isOnlineCourierMethod(order.deliveryMethod) ? ' (ditanggung pembeli)' : ''
        }`,
        ``,
        `Mohon pastikan nomor ini aktif untuk koordinasi pengantaran kurir.`,
      ].join('\n');
    case 'Siap Diambil':
      return [
        `Halo Kak ${order.customerName}, pesanan *${order.id}* di *${storeName}* sudah *siap diambil* di outlet utama kami!`,
        ``,
        itemsSummary,
        `Total: *${totalFormatted}*`,
        ``,
        `Silakan tunjukkan kode pesanan *${order.id}* saat pengambilan.`,
      ].join('\n');
    case 'Selesai':
    default:
      return [
        `Halo Kak ${order.customerName}, terima kasih telah berbelanja di *${storeName}*!`,
        ``,
        `Pesanan *${order.id}* telah selesai. Semoga dimsum dan hidangan kami berkenan. Jangan lupa berikan ulasan pada halaman Pesanan Saya ya Kak!`,
      ].join('\n');
  }
}

export function buildOrderWhatsAppUrl(order: Order, storeName: string): string | null {
  const waNumber = formatWhatsAppNumber(order.customerPhone);
  if (!waNumber) return null;
  const message = buildOrderWhatsAppMessage(order, storeName);
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}

