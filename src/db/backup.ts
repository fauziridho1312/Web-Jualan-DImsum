import { desc } from 'drizzle-orm';
import type {
  DeliveryMethodId,
  OrderStatus,
  PaymentMethodId,
  ProductCategory,
  StoreBackupPayload,
} from '../types/store.ts';
import { db } from './index.ts';
import { ensureSeeded } from './repository.ts';
import {
  customers,
  orders,
  productReviews,
  products,
  stockLogs,
  storeSettings,
  vouchers,
} from './schema.ts';

function isSafeImageUrl(url?: string | null): boolean {
  if (!url) return true;
  const trimmed = String(url).trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^https:\/\/[a-zA-Z0-9.-]+/i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

function safeDate(value?: string | Date | null): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export async function exportStoreBackupFromDb(): Promise<StoreBackupPayload> {
  await ensureSeeded();
  const [settingsRows, productRows, reviewRows, voucherRows, orderRows, logRows, customerRows] =
    await Promise.all([
      db.select().from(storeSettings),
      db.select().from(products).orderBy(desc(products.soldCount)),
      db.select().from(productReviews).orderBy(desc(productReviews.createdAt)),
      db.select().from(vouchers),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(stockLogs).orderBy(desc(stockLogs.timestamp)),
      db.select().from(customers).orderBy(desc(customers.lastActivityAt)),
    ]);

  const settings = settingsRows[0];
  const storeIdentity = settings
    ? {
        storeName: settings.storeName,
        tagline: settings.tagline,
        ownerName: settings.ownerName,
        email: settings.email,
        phone: settings.phone,
        address: settings.address,
        logoKey: (settings.logoKey as StoreBackupPayload['storeIdentity']['logoKey']) ?? 'steamer',
        customLogoUrl: settings.customLogoUrl ?? undefined,
      }
    : {
        storeName: 'KATANYA DIMSUM',
        tagline: 'Dimsum artisan buatan tangan',
        ownerName: 'Pemilik',
        email: 'halo@katanyadimsum.dev',
        phone: '0812-0000-0000',
        address: 'Jakarta',
        logoKey: 'steamer' as const,
      };

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    storeName: storeIdentity.storeName,
    storeIdentity,
    products: productRows.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category as ProductCategory,
      description: p.description,
      basePrice: p.basePrice,
      flashSaleDiscountPercent: p.flashSaleDiscountPercent ?? undefined,
      imageUrl: p.imageUrl,
      stock: p.stock,
      rawMaterialName: p.rawMaterialName,
      rawMaterialStock: p.rawMaterialStock,
      rawMaterialPerOrder: p.rawMaterialPerOrder,
      soldCount: p.soldCount,
      rating: p.rating,
      isPopular: p.isPopular,
      isActive: p.isActive,
      packOptions: Array.isArray(p.packOptions) ? p.packOptions : [],
      hasSpiceOption: p.hasSpiceOption,
      hasSauceOption: p.hasSauceOption,
    })),
    productReviews: reviewRows.map((r) => ({
      id: r.id,
      productId: r.productId,
      orderId: r.orderId ?? null,
      authorName: r.authorName,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
    vouchers: voucherRows.map((v) => ({
      id: v.id,
      code: v.code,
      description: v.description,
      type: v.type === 'fixed' ? 'fixed' : 'percent',
      value: v.value,
      minSubtotal: v.minSubtotal,
      isActive: v.isActive,
    })),
    orders: orderRows.map((o) => ({
      id: o.id,
      userUid: o.userUid ?? null,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerAddress: o.customerAddress,
      items: Array.isArray(o.items) ? o.items : [],
      subtotal: o.subtotal,
      deliveryMethod: o.deliveryMethod as DeliveryMethodId,
      deliveryFee: o.deliveryFee,
      promoCode: o.promoCode ?? undefined,
      discountAmount: o.discountAmount,
      totalAmount: o.totalAmount,
      paymentMethod: o.paymentMethod as PaymentMethodId,
      paymentVerified: o.paymentVerified,
      paymentProofDataUrl: o.paymentProofDataUrl ?? undefined,
      paymentProofName: o.paymentProofName ?? undefined,
      status: o.status as OrderStatus,
      createdAt: o.createdAt.toISOString(),
    })),
    stockLogs: logRows.map((l) => ({
      id: l.id,
      orderId: l.orderId,
      productId: l.productId,
      productName: l.productName,
      unitsDeducted: l.unitsDeducted,
      rawMaterialName: l.rawMaterialName,
      rawMaterialDeducted: l.rawMaterialDeducted,
      timestamp: l.timestamp.toISOString(),
    })),
    customers: customerRows.map((c) => ({
      customerKey: c.customerKey,
      userUid: c.userUid ?? null,
      email: c.email ?? null,
      name: c.name,
      phone: c.phone ?? null,
      address: c.address ?? null,
      source:
        c.source === 'login' || c.source === 'login_and_order'
          ? c.source
          : 'order',
      orderCount: c.orderCount,
      totalSpent: c.totalSpent,
      lastActivityAt: c.lastActivityAt.toISOString(),
      createdAt: c.createdAt.toISOString(),
    })),
  };
}

export interface RestoreSummary {
  productsCount: number;
  reviewsCount: number;
  vouchersCount: number;
  ordersCount: number;
  stockLogsCount: number;
  customersCount: number;
}

export async function restoreStoreBackupInDb(
  payload: StoreBackupPayload,
  mode: 'merge' | 'replace' = 'merge'
): Promise<RestoreSummary> {
  const safeProducts = Array.isArray(payload.products) ? payload.products : [];
  const safeReviews = Array.isArray(payload.productReviews) ? payload.productReviews : [];
  const safeVouchers = Array.isArray(payload.vouchers) ? payload.vouchers : [];
  const safeOrders = Array.isArray(payload.orders) ? payload.orders : [];
  const safeLogs = Array.isArray(payload.stockLogs) ? payload.stockLogs : [];
  const safeCustomers = Array.isArray(payload.customers) ? payload.customers : [];

  if (payload.storeIdentity?.customLogoUrl && !isSafeImageUrl(payload.storeIdentity.customLogoUrl)) {
    throw new Error('Format URL logo toko di file backup tidak diizinkan.');
  }
  for (const p of safeProducts) {
    if (!p?.id || !p?.name) {
      throw new Error('Data produk dalam file backup tidak valid (id/nama kosong).');
    }
    if (!isSafeImageUrl(p.imageUrl)) {
      throw new Error(`URL gambar produk "${p.name}" di file backup tidak diizinkan.`);
    }
  }
  for (const o of safeOrders) {
    if (!o?.id || !o?.customerName) {
      throw new Error('Data pesanan dalam file backup tidak valid.');
    }
    if (!isSafeImageUrl(o.paymentProofDataUrl)) {
      throw new Error(`Bukti pembayaran pada pesanan "${o.id}" tidak valid.`);
    }
  }

  return await db.transaction(async (tx) => {
    if (mode === 'replace') {
      await tx.delete(productReviews);
      await tx.delete(stockLogs);
      await tx.delete(orders);
      await tx.delete(customers);
      await tx.delete(vouchers);
      await tx.delete(products);
    }

    if (payload.storeIdentity?.storeName?.trim()) {
      const idn = payload.storeIdentity;
      await tx
        .insert(storeSettings)
        .values({
          id: 1,
          storeName: String(idn.storeName).trim().slice(0, 120),
          tagline: String(idn.tagline ?? '').trim().slice(0, 300),
          ownerName: String(idn.ownerName ?? '').trim().slice(0, 120),
          email: String(idn.email ?? '').trim().slice(0, 120),
          phone: String(idn.phone ?? '').trim().slice(0, 40),
          address: String(idn.address ?? '').trim().slice(0, 300),
          logoKey:
            idn.logoKey === 'bamboo' || idn.logoKey === 'bowl' || idn.logoKey === 'custom'
              ? idn.logoKey
              : 'steamer',
          customLogoUrl: idn.customLogoUrl ? String(idn.customLogoUrl).trim() : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: storeSettings.id,
          set: {
            storeName: String(idn.storeName).trim().slice(0, 120),
            tagline: String(idn.tagline ?? '').trim().slice(0, 300),
            ownerName: String(idn.ownerName ?? '').trim().slice(0, 120),
            email: String(idn.email ?? '').trim().slice(0, 120),
            phone: String(idn.phone ?? '').trim().slice(0, 40),
            address: String(idn.address ?? '').trim().slice(0, 300),
            logoKey:
              idn.logoKey === 'bamboo' || idn.logoKey === 'bowl' || idn.logoKey === 'custom'
                ? idn.logoKey
                : 'steamer',
            customLogoUrl: idn.customLogoUrl ? String(idn.customLogoUrl).trim() : null,
            updatedAt: new Date(),
          },
        });
    }

    const restoredProductIds = new Set<string>();
    for (const p of safeProducts) {
      const id = String(p.id).trim();
      restoredProductIds.add(id);
      const packOptions = Array.isArray(p.packOptions) && p.packOptions.length > 0
        ? p.packOptions
        : [{ id: 'std', label: 'Porsi Standar', priceDelta: 0, stockUnits: 1 }];
      await tx
        .insert(products)
        .values({
          id,
          name: String(p.name).trim(),
          category: String(p.category || 'Dimsum Kukus'),
          description: String(p.description ?? ''),
          basePrice: Math.max(0, Math.round(Number(p.basePrice) || 0)),
          flashSaleDiscountPercent:
            p.flashSaleDiscountPercent && Number(p.flashSaleDiscountPercent) > 0
              ? Math.min(90, Math.round(Number(p.flashSaleDiscountPercent)))
              : null,
          imageUrl: String(p.imageUrl ?? '/src/assets/images/dimsum_kukus_siomay_1795401725805.jpg'),
          stock: Math.max(0, Math.round(Number(p.stock) || 0)),
          rawMaterialName: String(p.rawMaterialName ?? 'Bahan Baku'),
          rawMaterialStock: Math.max(0, Math.round(Number(p.rawMaterialStock) || 0)),
          rawMaterialPerOrder: Math.max(1, Math.round(Number(p.rawMaterialPerOrder) || 1)),
          soldCount: Math.max(0, Math.round(Number(p.soldCount) || 0)),
          rating: Math.min(5, Math.max(1, Number(p.rating) || 5)),
          isPopular: Boolean(p.isPopular),
          isActive: p.isActive !== false,
          packOptions,
          hasSpiceOption: Boolean(p.hasSpiceOption),
          hasSauceOption: Boolean(p.hasSauceOption),
        })
        .onConflictDoUpdate({
          target: products.id,
          set: {
            name: String(p.name).trim(),
            category: String(p.category || 'Dimsum Kukus'),
            description: String(p.description ?? ''),
            basePrice: Math.max(0, Math.round(Number(p.basePrice) || 0)),
            flashSaleDiscountPercent:
              p.flashSaleDiscountPercent && Number(p.flashSaleDiscountPercent) > 0
                ? Math.min(90, Math.round(Number(p.flashSaleDiscountPercent)))
                : null,
            imageUrl: String(p.imageUrl ?? '/src/assets/images/dimsum_kukus_siomay_1795401725805.jpg'),
            stock: Math.max(0, Math.round(Number(p.stock) || 0)),
            rawMaterialName: String(p.rawMaterialName ?? 'Bahan Baku'),
            rawMaterialStock: Math.max(0, Math.round(Number(p.rawMaterialStock) || 0)),
            rawMaterialPerOrder: Math.max(1, Math.round(Number(p.rawMaterialPerOrder) || 1)),
            soldCount: Math.max(0, Math.round(Number(p.soldCount) || 0)),
            rating: Math.min(5, Math.max(1, Number(p.rating) || 5)),
            isPopular: Boolean(p.isPopular),
            isActive: p.isActive !== false,
            packOptions,
            hasSpiceOption: Boolean(p.hasSpiceOption),
            hasSauceOption: Boolean(p.hasSauceOption),
          },
        });
    }

    const existingProdRows =
      mode === 'merge' ? await tx.select({ id: products.id }).from(products) : [];
    for (const row of existingProdRows) {
      restoredProductIds.add(row.id);
    }

    let reviewsCount = 0;
    for (const r of safeReviews) {
      const prodId = String(r.productId || '').trim();
      if (!r?.id || !prodId || !restoredProductIds.has(prodId)) continue;
      await tx
        .insert(productReviews)
        .values({
          id: String(r.id).trim(),
          productId: prodId,
          orderId: r.orderId ? String(r.orderId) : null,
          authorName: String(r.authorName ?? 'Pelanggan').slice(0, 100),
          rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
          comment: String(r.comment ?? '').slice(0, 600),
          createdAt: safeDate(r.createdAt),
        })
        .onConflictDoUpdate({
          target: productReviews.id,
          set: {
            rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
            comment: String(r.comment ?? '').slice(0, 600),
          },
        });
      reviewsCount += 1;
    }

    let vouchersCount = 0;
    for (const v of safeVouchers) {
      if (!v?.id || !v?.code) continue;
      const cleanCode = String(v.code).trim().toUpperCase();
      await tx
        .insert(vouchers)
        .values({
          id: String(v.id).trim(),
          code: cleanCode,
          description: String(v.description ?? `Promo ${cleanCode}`),
          type: v.type === 'fixed' ? 'fixed' : 'percent',
          value: Math.max(1, Math.round(Number(v.value) || 10)),
          minSubtotal: Math.max(0, Math.round(Number(v.minSubtotal) || 0)),
          isActive: v.isActive !== false,
        })
        .onConflictDoUpdate({
          target: vouchers.id,
          set: {
            code: cleanCode,
            description: String(v.description ?? `Promo ${cleanCode}`),
            type: v.type === 'fixed' ? 'fixed' : 'percent',
            value: Math.max(1, Math.round(Number(v.value) || 10)),
            minSubtotal: Math.max(0, Math.round(Number(v.minSubtotal) || 0)),
            isActive: v.isActive !== false,
          },
        });
      vouchersCount += 1;
    }

    let ordersCount = 0;
    for (const o of safeOrders) {
      if (!o?.id || !o?.customerName) continue;
      const items = Array.isArray(o.items) ? o.items : [];
      const subtotal = Math.max(0, Math.round(Number(o.subtotal) || 0));
      const deliveryFee = Math.max(0, Math.round(Number(o.deliveryFee) || 0));
      const discountAmount = Math.max(0, Math.round(Number(o.discountAmount) || 0));
      const totalAmount = Math.max(
        0,
        Math.round(Number(o.totalAmount) || subtotal + deliveryFee - discountAmount)
      );
      await tx
        .insert(orders)
        .values({
          id: String(o.id).trim(),
          userUid: o.userUid ? String(o.userUid) : null,
          customerName: String(o.customerName).trim(),
          customerPhone: String(o.customerPhone ?? '').trim(),
          customerAddress: String(o.customerAddress ?? '').trim(),
          items,
          subtotal,
          deliveryMethod: String(o.deliveryMethod || 'kurir_toko'),
          deliveryFee,
          promoCode: o.promoCode ? String(o.promoCode).trim().toUpperCase() : null,
          discountAmount,
          totalAmount,
          paymentMethod: String(o.paymentMethod || 'qris'),
          paymentVerified: Boolean(o.paymentVerified),
          paymentProofDataUrl: o.paymentProofDataUrl ? String(o.paymentProofDataUrl) : null,
          paymentProofName: o.paymentProofName ? String(o.paymentProofName) : null,
          status: String(o.status || 'Diproses'),
          createdAt: safeDate(o.createdAt),
        })
        .onConflictDoUpdate({
          target: orders.id,
          set: {
            customerName: String(o.customerName).trim(),
            customerPhone: String(o.customerPhone ?? '').trim(),
            customerAddress: String(o.customerAddress ?? '').trim(),
            items,
            subtotal,
            deliveryMethod: String(o.deliveryMethod || 'kurir_toko'),
            deliveryFee,
            promoCode: o.promoCode ? String(o.promoCode).trim().toUpperCase() : null,
            discountAmount,
            totalAmount,
            paymentMethod: String(o.paymentMethod || 'qris'),
            paymentVerified: Boolean(o.paymentVerified),
            status: String(o.status || 'Diproses'),
          },
        });
      ordersCount += 1;
    }

    let stockLogsCount = 0;
    for (const l of safeLogs) {
      if (!l?.id || !l?.orderId || !l?.productId) continue;
      await tx
        .insert(stockLogs)
        .values({
          id: String(l.id).trim(),
          orderId: String(l.orderId).trim(),
          productId: String(l.productId).trim(),
          productName: String(l.productName ?? ''),
          unitsDeducted: Math.max(0, Math.round(Number(l.unitsDeducted) || 0)),
          rawMaterialName: String(l.rawMaterialName ?? ''),
          rawMaterialDeducted: Math.max(0, Math.round(Number(l.rawMaterialDeducted) || 0)),
          timestamp: safeDate(l.timestamp),
        })
        .onConflictDoUpdate({
          target: stockLogs.id,
          set: {
            unitsDeducted: Math.max(0, Math.round(Number(l.unitsDeducted) || 0)),
            rawMaterialDeducted: Math.max(0, Math.round(Number(l.rawMaterialDeducted) || 0)),
          },
        });
      stockLogsCount += 1;
    }

    let customersCount = 0;
    for (const c of safeCustomers) {
      if (!c?.customerKey || !c?.name) continue;
      const source =
        c.source === 'login' || c.source === 'login_and_order' ? c.source : 'order';
      await tx
        .insert(customers)
        .values({
          customerKey: String(c.customerKey).trim(),
          userUid: c.userUid ? String(c.userUid) : null,
          email: c.email ? String(c.email).trim().toLowerCase() : null,
          name: String(c.name).trim(),
          phone: c.phone ? String(c.phone).trim() : null,
          address: c.address ? String(c.address).trim() : null,
          source,
          orderCount: Math.max(0, Math.round(Number(c.orderCount) || 0)),
          totalSpent: Math.max(0, Math.round(Number(c.totalSpent) || 0)),
          lastActivityAt: safeDate(c.lastActivityAt),
          createdAt: safeDate(c.createdAt),
        })
        .onConflictDoUpdate({
          target: customers.customerKey,
          set: {
            name: String(c.name).trim(),
            phone: c.phone ? String(c.phone).trim() : null,
            email: c.email ? String(c.email).trim().toLowerCase() : null,
            address: c.address ? String(c.address).trim() : null,
            source,
            orderCount: Math.max(0, Math.round(Number(c.orderCount) || 0)),
            totalSpent: Math.max(0, Math.round(Number(c.totalSpent) || 0)),
            lastActivityAt: safeDate(c.lastActivityAt),
          },
        });
      customersCount += 1;
    }

    return {
      productsCount: safeProducts.length,
      reviewsCount,
      vouchersCount,
      ordersCount,
      stockLogsCount,
      customersCount,
    };
  });
}
