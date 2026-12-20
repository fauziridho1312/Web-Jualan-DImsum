import { count, desc, eq } from 'drizzle-orm';
import {
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_STOCK_LOGS,
  INITIAL_STORE_IDENTITY,
  INITIAL_VOUCHERS,
} from '../data/seedData.ts';
import type {
  DeliveryMethodId,
  Order,
  OrderItemSnapshot,
  OrderStatus,
  PaymentMethodId,
  Product,
  ProductCategory,
  ProductReview,
  PromoVoucher,
  StockDeductionLog,
  StoreIdentity,
} from '../types/store.ts';
import {
  calculateVoucherDiscount,
  getDeliveryFee,
  getEffectiveUnitPrice,
} from '../utils/storeLogic.ts';
import { upsertCustomerOnOrderInDb } from './customers.ts';
import { db } from './index.ts';
import {
  orders,
  productReviews,
  products,
  stockLogs,
  storeSettings,
  vouchers,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ total }] = await db.select({ total: count() }).from(products);
        if (Number(total) > 0) return;

        await db.transaction(async (tx) => {
          const [{ total: innerTotal }] = await tx.select({ total: count() }).from(products);
          if (Number(innerTotal) > 0) return;

          await tx
            .insert(storeSettings)
            .values({
              id: 1,
              storeName: INITIAL_STORE_IDENTITY.storeName,
              tagline: INITIAL_STORE_IDENTITY.tagline,
              ownerName: INITIAL_STORE_IDENTITY.ownerName,
              email: INITIAL_STORE_IDENTITY.email,
              phone: INITIAL_STORE_IDENTITY.phone,
              address: INITIAL_STORE_IDENTITY.address,
              logoKey: INITIAL_STORE_IDENTITY.logoKey,
              customLogoUrl: INITIAL_STORE_IDENTITY.customLogoUrl ?? null,
            })
            .onConflictDoNothing();

          for (const p of INITIAL_PRODUCTS) {
            await tx
              .insert(products)
              .values({
                id: p.id,
                name: p.name,
                category: p.category,
                description: p.description,
                basePrice: p.basePrice,
                flashSaleDiscountPercent: p.flashSaleDiscountPercent ?? null,
                imageUrl: p.imageUrl,
                stock: p.stock,
                rawMaterialName: p.rawMaterialName,
                rawMaterialStock: p.rawMaterialStock,
                rawMaterialPerOrder: p.rawMaterialPerOrder,
                soldCount: p.soldCount,
                rating: p.rating,
                isPopular: Boolean(p.isPopular),
                isActive: p.isActive,
                packOptions: p.packOptions,
                hasSpiceOption: p.hasSpiceOption,
                hasSauceOption: p.hasSauceOption,
              })
              .onConflictDoNothing();

            for (const rev of p.reviews) {
              await tx
                .insert(productReviews)
                .values({
                  id: rev.id,
                  productId: p.id,
                  orderId: rev.orderId ?? null,
                  authorName: rev.authorName,
                  rating: rev.rating,
                  comment: rev.comment,
                  createdAt: new Date(rev.createdAt),
                })
                .onConflictDoNothing();
            }
          }

          for (const v of INITIAL_VOUCHERS) {
            await tx
              .insert(vouchers)
              .values({
                id: v.id,
                code: v.code,
                description: v.description,
                type: v.type,
                value: v.value,
                minSubtotal: v.minSubtotal,
                isActive: v.isActive,
              })
              .onConflictDoNothing();
          }

          for (const o of INITIAL_ORDERS) {
            await tx
              .insert(orders)
              .values({
                id: o.id,
                userUid: null,
                customerName: o.customerName,
                customerPhone: o.customerPhone,
                customerAddress: o.customerAddress,
                items: o.items,
                subtotal: o.subtotal,
                deliveryMethod: o.deliveryMethod,
                deliveryFee: o.deliveryFee,
                promoCode: o.promoCode ?? null,
                discountAmount: o.discountAmount,
                totalAmount: o.totalAmount,
                paymentMethod: o.paymentMethod,
                paymentVerified: o.paymentVerified,
                paymentProofDataUrl: o.paymentProofDataUrl ?? null,
                paymentProofName: o.paymentProofName ?? null,
                status: o.status,
                createdAt: new Date(o.createdAt),
              })
              .onConflictDoNothing();
          }

          for (const log of INITIAL_STOCK_LOGS) {
            await tx
              .insert(stockLogs)
              .values({
                id: log.id,
                orderId: log.orderId,
                productId: log.productId,
                productName: log.productName,
                unitsDeducted: log.unitsDeducted,
                rawMaterialName: log.rawMaterialName,
                rawMaterialDeducted: log.rawMaterialDeducted,
                timestamp: new Date(log.timestamp),
              })
              .onConflictDoNothing();
          }
        });
      } catch (err) {
        seedPromise = null;
        throw err;
      }
    })();
  }
  await seedPromise;
}

export async function getStoreIdentityFromDb(): Promise<StoreIdentity> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(storeSettings).where(eq(storeSettings.id, 1));
    const row = rows[0];
    if (!row) return INITIAL_STORE_IDENTITY;
    return {
      storeName: row.storeName,
      tagline: row.tagline,
      ownerName: row.ownerName,
      email: row.email,
      phone: row.phone,
      address: row.address,
      logoKey: row.logoKey as StoreIdentity['logoKey'],
      customLogoUrl: row.customLogoUrl ?? undefined,
    };
  } catch (error) {
    console.error('Database query failed in getStoreIdentityFromDb:', error);
    throw new Error('Gagal memuat identitas toko.', { cause: error });
  }
}

export async function getProductsWithReviewsFromDb(includeInactive = false): Promise<Product[]> {
  try {
    await ensureSeeded();
    const productRows = includeInactive
      ? await db.select().from(products).orderBy(desc(products.soldCount))
      : await db
          .select()
          .from(products)
          .where(eq(products.isActive, true))
          .orderBy(desc(products.soldCount));

    const reviewRows = await db
      .select()
      .from(productReviews)
      .orderBy(desc(productReviews.createdAt));

    const reviewsByProduct = new Map<string, ProductReview[]>();
    for (const r of reviewRows) {
      const list = reviewsByProduct.get(r.productId) ?? [];
      list.push({
        id: r.id,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        orderId: r.orderId ?? undefined,
      });
      reviewsByProduct.set(r.productId, list);
    }

    return productRows.map((p) => ({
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
      packOptions: p.packOptions,
      hasSpiceOption: p.hasSpiceOption,
      hasSauceOption: p.hasSauceOption,
      reviews: reviewsByProduct.get(p.id) ?? [],
    }));
  } catch (error) {
    console.error('Database query failed in getProductsWithReviewsFromDb:', error);
    throw new Error('Gagal memuat daftar menu.', { cause: error });
  }
}

export async function getVouchersFromDb(includeInactive = false): Promise<PromoVoucher[]> {
  try {
    await ensureSeeded();
    const rows = includeInactive
      ? await db.select().from(vouchers)
      : await db.select().from(vouchers).where(eq(vouchers.isActive, true));

    return rows.map((v) => ({
      id: v.id,
      code: v.code,
      description: v.description,
      type: v.type as 'percent' | 'fixed',
      value: v.value,
      minSubtotal: v.minSubtotal,
      isActive: v.isActive,
    }));
  } catch (error) {
    console.error('Database query failed in getVouchersFromDb:', error);
    throw new Error('Gagal memuat daftar voucher.', { cause: error });
  }
}

export async function getOrdersFromDb(): Promise<Order[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    return rows.map((o) => ({
      id: o.id,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerAddress: o.customerAddress,
      items: o.items,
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
    }));
  } catch (error) {
    console.error('Database query failed in getOrdersFromDb:', error);
    throw new Error('Gagal memuat riwayat pesanan.', { cause: error });
  }
}

export async function getOrdersForBuyerFromDb(userUid: string): Promise<Order[]> {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.userUid, userUid))
      .orderBy(desc(orders.createdAt));
    return rows.map((o) => ({
      id: o.id,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerAddress: o.customerAddress,
      items: o.items,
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
    }));
  } catch (error) {
    console.error('Database query failed in getOrdersForBuyerFromDb:', error);
    throw new Error('Gagal memuat riwayat pesanan pembeli.', { cause: error });
  }
}

export async function getOrderOwnerUidFromDb(orderId: string): Promise<string | null | undefined> {
  const rows = await db
    .select({ userUid: orders.userUid })
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!rows[0]) return undefined;
  return rows[0].userUid;
}

export async function getStockLogsFromDb(): Promise<StockDeductionLog[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(stockLogs).orderBy(desc(stockLogs.timestamp));
    return rows.map((l) => ({
      id: l.id,
      orderId: l.orderId,
      productId: l.productId,
      productName: l.productName,
      unitsDeducted: l.unitsDeducted,
      rawMaterialName: l.rawMaterialName,
      rawMaterialDeducted: l.rawMaterialDeducted,
      timestamp: l.timestamp.toISOString(),
    }));
  } catch (error) {
    console.error('Database query failed in getStockLogsFromDb:', error);
    throw new Error('Gagal memuat log stok.', { cause: error });
  }
}

export interface CreateOrderPayload {
  userUid?: string | null;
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
  items: {
    productId: string;
    packId: string;
    spiceLevel?: OrderItemSnapshot['spiceLevel'];
    sauceChoice?: OrderItemSnapshot['sauceChoice'];
    note: string;
    quantity: number;
  }[];
}

export async function createOrderInDb(payload: CreateOrderPayload): Promise<Order> {
  await ensureSeeded();
  try {
    return await db.transaction(async (tx) => {
      const now = new Date();
      const orderSnapshots: OrderItemSnapshot[] = [];
      let subtotal = 0;

      // Aggregate requested stock units per product
      const neededByProduct = new Map<string, { units: number; qty: number }>();

      for (const reqItem of payload.items) {
        const qty = Math.max(1, Math.floor(reqItem.quantity));
        const prodRows = await tx
          .select()
          .from(products)
          .where(eq(products.id, reqItem.productId));
        const prod = prodRows[0];
        if (!prod || !prod.isActive) {
          throw new Error(`Produk "${reqItem.productId}" sedang tidak tersedia.`);
        }

        const pack =
          prod.packOptions.find((pk) => pk.id === reqItem.packId) ?? prod.packOptions[0];
        if (!pack) {
          throw new Error(`Varian kemasan tidak valid untuk "${prod.name}".`);
        }

        const domainProd: Product = {
          id: prod.id,
          name: prod.name,
          category: prod.category as ProductCategory,
          description: prod.description,
          basePrice: prod.basePrice,
          flashSaleDiscountPercent: prod.flashSaleDiscountPercent ?? undefined,
          imageUrl: prod.imageUrl,
          stock: prod.stock,
          rawMaterialName: prod.rawMaterialName,
          rawMaterialStock: prod.rawMaterialStock,
          rawMaterialPerOrder: prod.rawMaterialPerOrder,
          soldCount: prod.soldCount,
          rating: prod.rating,
          isPopular: prod.isPopular,
          isActive: prod.isActive,
          packOptions: prod.packOptions,
          hasSpiceOption: prod.hasSpiceOption,
          hasSauceOption: prod.hasSauceOption,
          reviews: [],
        };

        const unitPrice = getEffectiveUnitPrice(domainProd, pack.priceDelta);
        subtotal += unitPrice * qty;

        orderSnapshots.push({
          productId: prod.id,
          productName: prod.name,
          packLabel: pack.label,
          spiceLevel: prod.hasSpiceOption ? reqItem.spiceLevel : undefined,
          sauceChoice: prod.hasSauceOption ? reqItem.sauceChoice : undefined,
          note: reqItem.note.trim(),
          unitPrice,
          quantity: qty,
          stockUnitsPerItem: pack.stockUnits,
          reviewed: false,
        });

        const prev = neededByProduct.get(prod.id) ?? { units: 0, qty: 0 };
        neededByProduct.set(prod.id, {
          units: prev.units + pack.stockUnits * qty,
          qty: prev.qty + qty,
        });
      }

      // Generate Order ID
      const [{ total: existingOrdersCount }] = await tx.select({ total: count() }).from(orders);
      const seq = String(Number(existingOrdersCount) + 1).padStart(2, '0');
      const dateStr = now.toISOString().slice(2, 10).replace(/-/g, '');
      const orderId = `ORD-${dateStr}-${seq}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

      // Validate and deduct stock
      for (const [productId, req] of neededByProduct.entries()) {
        const prodRows = await tx.select().from(products).where(eq(products.id, productId));
        const prod = prodRows[0];
        if (!prod || req.units > prod.stock) {
          throw new Error(
            `Stok "${prod?.name ?? productId}" tidak mencukupi (tersisa ${prod?.stock ?? 0}, diminta ${req.units}).`
          );
        }

        const rawDeducted = req.units * prod.rawMaterialPerOrder;
        await tx
          .update(products)
          .set({
            stock: Math.max(0, prod.stock - req.units),
            rawMaterialStock: Math.max(0, prod.rawMaterialStock - rawDeducted),
            soldCount: prod.soldCount + req.qty,
          })
          .where(eq(products.id, productId));

        await tx.insert(stockLogs).values({
          id: `log-${orderId}-${productId}`,
          orderId,
          productId,
          productName: prod.name,
          unitsDeducted: req.units,
          rawMaterialName: prod.rawMaterialName,
          rawMaterialDeducted: rawDeducted,
          timestamp: now,
        });
      }

      // Compute delivery fee & voucher discount server-side
      const deliveryFee = getDeliveryFee(
        payload.deliveryMethod,
        subtotal,
        payload.estimatedDistanceKm
      );
      let discountAmount = 0;
      let appliedCode: string | null = null;

      if (payload.promoCode?.trim()) {
        const cleanCode = payload.promoCode.trim().toUpperCase();
        const voucherRows = await tx
          .select()
          .from(vouchers)
          .where(eq(vouchers.code, cleanCode));
        const v = voucherRows[0];
        if (v) {
          const evalRes = calculateVoucherDiscount(
            {
              id: v.id,
              code: v.code,
              description: v.description,
              type: v.type as 'percent' | 'fixed',
              value: v.value,
              minSubtotal: v.minSubtotal,
              isActive: v.isActive,
            },
            subtotal
          );
          if (evalRes.valid) {
            discountAmount = evalRes.discountAmount;
            appliedCode = v.code;
          }
        }
      }

      const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);
      const isVerified = payload.paymentVerified || Boolean(payload.paymentProofDataUrl);
      const status: OrderStatus = isVerified ? 'Diproses' : 'Menunggu Bayar';

      const [inserted] = await tx
        .insert(orders)
        .values({
          id: orderId,
          userUid: payload.userUid ?? null,
          customerName: payload.customerName.trim(),
          customerPhone: payload.customerPhone.trim(),
          customerAddress:
            payload.deliveryMethod === 'pickup'
              ? 'Ambil di Outlet Utama'
              : payload.customerAddress.trim(),
          items: orderSnapshots,
          subtotal,
          deliveryMethod: payload.deliveryMethod,
          deliveryFee,
          promoCode: appliedCode,
          discountAmount,
          totalAmount,
          paymentMethod: payload.paymentMethod,
          paymentVerified: isVerified,
          paymentProofDataUrl: payload.paymentProofDataUrl ?? null,
          paymentProofName: payload.paymentProofName ?? null,
          status,
          createdAt: now,
        })
        .returning();

      await upsertCustomerOnOrderInDb(tx, {
        userUid: payload.userUid ?? null,
        customerName: inserted.customerName,
        customerPhone: inserted.customerPhone,
        customerAddress: inserted.customerAddress,
        orderTotal: inserted.totalAmount,
        createdAt: inserted.createdAt,
        incrementStats: true,
      });

      return {
        id: inserted.id,
        customerName: inserted.customerName,
        customerPhone: inserted.customerPhone,
        customerAddress: inserted.customerAddress,
        items: inserted.items,
        subtotal: inserted.subtotal,
        deliveryMethod: inserted.deliveryMethod as DeliveryMethodId,
        deliveryFee: inserted.deliveryFee,
        promoCode: inserted.promoCode ?? undefined,
        discountAmount: inserted.discountAmount,
        totalAmount: inserted.totalAmount,
        paymentMethod: inserted.paymentMethod as PaymentMethodId,
        paymentVerified: inserted.paymentVerified,
        paymentProofDataUrl: inserted.paymentProofDataUrl ?? undefined,
        paymentProofName: inserted.paymentProofName ?? undefined,
        status: inserted.status as OrderStatus,
        createdAt: inserted.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('Database transaction failed in createOrderInDb:', error);
    if (error instanceof Error && error.message.startsWith('Stok')) {
      throw error;
    }
    if (error instanceof Error && error.message.startsWith('Produk')) {
      throw error;
    }
    throw new Error('Gagal membuat pesanan di server.', { cause: error });
  }
}

export async function confirmOrderPaymentInDb(
  orderId: string,
  proofDataUrl?: string,
  proofName?: string,
  autoVerified?: boolean
): Promise<Order | null> {
  try {
    await ensureSeeded();
    const existingRows = await db.select().from(orders).where(eq(orders.id, orderId));
    const current = existingRows[0];
    if (!current) return null;

    const nextVerified = autoVerified ? true : current.paymentVerified;
    const nextStatus =
      autoVerified && current.status === 'Menunggu Bayar' ? 'Diproses' : current.status;

    const [updated] = await db
      .update(orders)
      .set({
        paymentProofDataUrl: proofDataUrl ?? current.paymentProofDataUrl,
        paymentProofName: proofName ?? current.paymentProofName,
        paymentVerified: nextVerified,
        status: nextStatus,
      })
      .where(eq(orders.id, orderId))
      .returning();

    return {
      id: updated.id,
      customerName: updated.customerName,
      customerPhone: updated.customerPhone,
      customerAddress: updated.customerAddress,
      items: updated.items,
      subtotal: updated.subtotal,
      deliveryMethod: updated.deliveryMethod as DeliveryMethodId,
      deliveryFee: updated.deliveryFee,
      promoCode: updated.promoCode ?? undefined,
      discountAmount: updated.discountAmount,
      totalAmount: updated.totalAmount,
      paymentMethod: updated.paymentMethod as PaymentMethodId,
      paymentVerified: updated.paymentVerified,
      paymentProofDataUrl: updated.paymentProofDataUrl ?? undefined,
      paymentProofName: updated.paymentProofName ?? undefined,
      status: updated.status as OrderStatus,
      createdAt: updated.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Database query failed in confirmOrderPaymentInDb:', error);
    throw new Error('Gagal mengonfirmasi pembayaran pesanan.', { cause: error });
  }
}

export async function submitProductReviewInDb(
  orderId: string,
  productId: string,
  authorName: string,
  rating: number,
  comment: string
): Promise<void> {
  try {
    await ensureSeeded();
    await db.transaction(async (tx) => {
      const safeRating = Math.min(5, Math.max(1, Math.round(rating)));
      await tx.insert(productReviews).values({
        id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId,
        orderId,
        authorName: authorName.trim(),
        rating: safeRating,
        comment: comment.trim(),
      });

      const allReviews = await tx
        .select()
        .from(productReviews)
        .where(eq(productReviews.productId, productId));
      const avg =
        allReviews.length > 0
          ? Number(
              (
                allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length
              ).toFixed(1)
            )
          : 5.0;

      await tx.update(products).set({ rating: avg }).where(eq(products.id, productId));

      const orderRows = await tx.select().from(orders).where(eq(orders.id, orderId));
      const ord = orderRows[0];
      if (ord) {
        const nextItems = ord.items.map((item) =>
          item.productId === productId ? { ...item, reviewed: true } : item
        );
        await tx.update(orders).set({ items: nextItems }).where(eq(orders.id, orderId));
      }
    });
  } catch (error) {
    console.error('Database query failed in submitProductReviewInDb:', error);
    throw new Error('Gagal menyimpan ulasan produk.', { cause: error });
  }
}

export async function upsertProductInDb(product: Product): Promise<void> {
  try {
    await ensureSeeded();
    await db
      .insert(products)
      .values({
        id: product.id,
        name: product.name,
        category: product.category,
        description: product.description,
        basePrice: product.basePrice,
        flashSaleDiscountPercent: product.flashSaleDiscountPercent ?? null,
        imageUrl: product.imageUrl,
        stock: product.stock,
        rawMaterialName: product.rawMaterialName,
        rawMaterialStock: product.rawMaterialStock,
        rawMaterialPerOrder: product.rawMaterialPerOrder,
        soldCount: product.soldCount,
        rating: product.rating,
        isPopular: Boolean(product.isPopular),
        isActive: product.isActive,
        packOptions: product.packOptions,
        hasSpiceOption: product.hasSpiceOption,
        hasSauceOption: product.hasSauceOption,
      })
      .onConflictDoUpdate({
        target: products.id,
        set: {
          name: product.name,
          category: product.category,
          description: product.description,
          basePrice: product.basePrice,
          flashSaleDiscountPercent: product.flashSaleDiscountPercent ?? null,
          imageUrl: product.imageUrl,
          stock: product.stock,
          rawMaterialName: product.rawMaterialName,
          rawMaterialStock: product.rawMaterialStock,
          rawMaterialPerOrder: product.rawMaterialPerOrder,
          isActive: product.isActive,
          packOptions: product.packOptions,
          hasSpiceOption: product.hasSpiceOption,
          hasSauceOption: product.hasSauceOption,
        },
      });
  } catch (error) {
    console.error('Database query failed in upsertProductInDb:', error);
    throw new Error('Gagal menyimpan data menu.', { cause: error });
  }
}

export async function toggleProductActiveInDb(productId: string): Promise<void> {
  try {
    const rows = await db.select().from(products).where(eq(products.id, productId));
    if (!rows[0]) return;
    await db
      .update(products)
      .set({ isActive: !rows[0].isActive })
      .where(eq(products.id, productId));
  } catch (error) {
    console.error('Database query failed in toggleProductActiveInDb:', error);
    throw new Error('Gagal mengubah status menu.', { cause: error });
  }
}

export async function deleteProductInDb(productId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(products)
      .where(eq(products.id, productId))
      .returning({ id: products.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database query failed in deleteProductInDb:', error);
    throw new Error('Gagal menghapus produk dari database.', { cause: error });
  }
}

export async function updateProductQuickInDb(
  productId: string,
  stock: number,
  basePrice: number,
  flashSaleDiscountPercent?: number
): Promise<void> {
  try {
    await db
      .update(products)
      .set({
        stock: Math.max(0, Math.round(stock)),
        basePrice: Math.max(0, Math.round(basePrice)),
        flashSaleDiscountPercent:
          flashSaleDiscountPercent && flashSaleDiscountPercent > 0
            ? Math.min(90, Math.round(flashSaleDiscountPercent))
            : null,
      })
      .where(eq(products.id, productId));
  } catch (error) {
    console.error('Database query failed in updateProductQuickInDb:', error);
    throw new Error('Gagal memperbarui stok atau harga.', { cause: error });
  }
}

export async function updateOrderStatusAndDeliveryInDb(
  orderId: string,
  status: OrderStatus,
  deliveryMethod?: DeliveryMethodId,
  paymentVerified?: boolean
): Promise<void> {
  try {
    const rows = await db.select().from(orders).where(eq(orders.id, orderId));
    const current = rows[0];
    if (!current) return;

    await db
      .update(orders)
      .set({
        status,
        deliveryMethod: deliveryMethod ?? current.deliveryMethod,
        paymentVerified: paymentVerified ?? current.paymentVerified,
      })
      .where(eq(orders.id, orderId));
  } catch (error) {
    console.error('Database query failed in updateOrderStatusAndDeliveryInDb:', error);
    throw new Error('Gagal memperbarui status pesanan.', { cause: error });
  }
}

export interface UpdateOrderDetailsPayload {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryMethod: DeliveryMethodId;
  deliveryFee: number;
  status: OrderStatus;
  paymentVerified: boolean;
}

export async function updateOrderDetailsInDb(
  orderId: string,
  payload: UpdateOrderDetailsPayload
): Promise<Order | null> {
  try {
    const rows = await db.select().from(orders).where(eq(orders.id, orderId));
    const current = rows[0];
    if (!current) return null;

    const safeDeliveryFee = Math.max(0, Math.round(Number(payload.deliveryFee) || 0));
    const nextTotalAmount = Math.max(
      0,
      current.subtotal + safeDeliveryFee - current.discountAmount
    );

    const [updated] = await db
      .update(orders)
      .set({
        customerName: payload.customerName.trim(),
        customerPhone: payload.customerPhone.trim(),
        customerAddress:
          payload.deliveryMethod === 'pickup'
            ? 'Ambil di Outlet Utama'
            : payload.customerAddress.trim(),
        deliveryMethod: payload.deliveryMethod,
        deliveryFee: safeDeliveryFee,
        totalAmount: nextTotalAmount,
        status: payload.status,
        paymentVerified: payload.paymentVerified,
      })
      .where(eq(orders.id, orderId))
      .returning();

    return {
      id: updated.id,
      customerName: updated.customerName,
      customerPhone: updated.customerPhone,
      customerAddress: updated.customerAddress,
      items: updated.items,
      subtotal: updated.subtotal,
      deliveryMethod: updated.deliveryMethod as DeliveryMethodId,
      deliveryFee: updated.deliveryFee,
      promoCode: updated.promoCode ?? undefined,
      discountAmount: updated.discountAmount,
      totalAmount: updated.totalAmount,
      paymentMethod: updated.paymentMethod as PaymentMethodId,
      paymentVerified: updated.paymentVerified,
      paymentProofDataUrl: updated.paymentProofDataUrl ?? undefined,
      paymentProofName: updated.paymentProofName ?? undefined,
      status: updated.status as OrderStatus,
      createdAt: updated.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Database query failed in updateOrderDetailsInDb:', error);
    throw new Error('Gagal menyimpan perubahan pesanan.', { cause: error });
  }
}

export async function deleteOrderInDb(
  orderId: string,
  restoreStock = false
): Promise<boolean> {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx.select().from(orders).where(eq(orders.id, orderId));
      const existing = existingRows[0];
      if (!existing) return false;

      if (restoreStock) {
        for (const item of existing.items) {
          const prodRows = await tx
            .select()
            .from(products)
            .where(eq(products.id, item.productId));
          const prod = prodRows[0];
          if (!prod) continue;
          const units = Math.max(1, item.stockUnitsPerItem) * Math.max(1, item.quantity);
          const rawUnits = units * prod.rawMaterialPerOrder;
          await tx
            .update(products)
            .set({
              stock: prod.stock + units,
              rawMaterialStock: prod.rawMaterialStock + rawUnits,
              soldCount: Math.max(0, prod.soldCount - item.quantity),
            })
            .where(eq(products.id, prod.id));
        }
      }

      await tx.delete(stockLogs).where(eq(stockLogs.orderId, orderId));
      const deleted = await tx
        .delete(orders)
        .where(eq(orders.id, orderId))
        .returning({ id: orders.id });
      return deleted.length > 0;
    });
  } catch (error) {
    console.error('Database query failed in deleteOrderInDb:', error);
    throw new Error('Gagal menghapus pesanan.', { cause: error });
  }
}

export async function addVoucherInDb(voucher: Omit<PromoVoucher, 'id'>): Promise<PromoVoucher> {
  try {
    const id = `vouch-${Date.now()}`;
    const cleanCode = voucher.code.trim().toUpperCase();
    await db.insert(vouchers).values({
      id,
      code: cleanCode,
      description: voucher.description,
      type: voucher.type,
      value: Math.round(voucher.value),
      minSubtotal: Math.max(0, Math.round(voucher.minSubtotal)),
      isActive: voucher.isActive,
    });
    return { ...voucher, id, code: cleanCode };
  } catch (error) {
    console.error('Database query failed in addVoucherInDb:', error);
    throw new Error('Gagal membuat voucher baru.', { cause: error });
  }
}

export async function toggleVoucherActiveInDb(voucherId: string): Promise<void> {
  try {
    const rows = await db.select().from(vouchers).where(eq(vouchers.id, voucherId));
    if (!rows[0]) return;
    await db
      .update(vouchers)
      .set({ isActive: !rows[0].isActive })
      .where(eq(vouchers.id, voucherId));
  } catch (error) {
    console.error('Database query failed in toggleVoucherActiveInDb:', error);
    throw new Error('Gagal mengubah status voucher.', { cause: error });
  }
}

export async function updateVoucherInDb(
  voucherId: string,
  voucher: Omit<PromoVoucher, 'id'>
): Promise<PromoVoucher | null> {
  try {
    const cleanCode = voucher.code.trim().toUpperCase();
    if (!cleanCode) {
      throw new Error('Kode voucher wajib diisi.');
    }
    const existingByCode = await db
      .select()
      .from(vouchers)
      .where(eq(vouchers.code, cleanCode));
    if (existingByCode[0] && existingByCode[0].id !== voucherId) {
      throw new Error(`Kode voucher ${cleanCode} sudah digunakan promo lain.`);
    }

    const [updated] = await db
      .update(vouchers)
      .set({
        code: cleanCode,
        description: voucher.description.trim() || `Promo ${cleanCode}`,
        type: voucher.type,
        value: Math.max(1, Math.round(voucher.value)),
        minSubtotal: Math.max(0, Math.round(voucher.minSubtotal)),
        isActive: voucher.isActive,
      })
      .where(eq(vouchers.id, voucherId))
      .returning();

    if (!updated) return null;
    return {
      id: updated.id,
      code: updated.code,
      description: updated.description,
      type: updated.type as 'percent' | 'fixed',
      value: updated.value,
      minSubtotal: updated.minSubtotal,
      isActive: updated.isActive,
    };
  } catch (error) {
    console.error('Database query failed in updateVoucherInDb:', error);
    if (error instanceof Error && error.message.includes('Kode voucher')) {
      throw error;
    }
    throw new Error('Gagal memperbarui data voucher.', { cause: error });
  }
}

export async function deleteVoucherInDb(voucherId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(vouchers)
      .where(eq(vouchers.id, voucherId))
      .returning({ id: vouchers.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database query failed in deleteVoucherInDb:', error);
    throw new Error('Gagal menghapus voucher.', { cause: error });
  }
}

export async function updateStoreIdentityInDb(identity: StoreIdentity): Promise<void> {
  try {
    await db
      .insert(storeSettings)
      .values({
        id: 1,
        storeName: identity.storeName.trim(),
        tagline: identity.tagline.trim(),
        ownerName: identity.ownerName.trim(),
        email: identity.email.trim(),
        phone: identity.phone.trim(),
        address: identity.address.trim(),
        logoKey: identity.logoKey,
        customLogoUrl: identity.customLogoUrl ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: storeSettings.id,
        set: {
          storeName: identity.storeName.trim(),
          tagline: identity.tagline.trim(),
          ownerName: identity.ownerName.trim(),
          email: identity.email.trim(),
          phone: identity.phone.trim(),
          address: identity.address.trim(),
          logoKey: identity.logoKey,
          customLogoUrl: identity.customLogoUrl ?? null,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error('Database query failed in updateStoreIdentityInDb:', error);
    throw new Error('Gagal menyimpan identitas toko.', { cause: error });
  }
}
