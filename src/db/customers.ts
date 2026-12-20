import { desc, eq } from 'drizzle-orm';
import type { CustomerRecord, CustomerTier } from '../types/store.ts';
import { db } from './index.ts';
import { customers, orders, users } from './schema.ts';

export function normalizeCustomerPhoneKey(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length >= 8) {
    let normalized = digits;
    if (normalized.startsWith('0')) {
      normalized = '62' + normalized.slice(1);
    } else if (normalized.startsWith('8')) {
      normalized = '62' + normalized;
    }
    return `wa:${normalized}`;
  }
  return `raw:${rawPhone.trim().toLowerCase()}`;
}

export function computeCustomerTier(orderCount: number, totalSpent: number): CustomerTier {
  if (totalSpent >= 300000 || orderCount >= 3) return 'VIP Dimsum';
  if (orderCount >= 2 || totalSpent >= 120000) return 'Pelanggan Tetap';
  return 'Pelanggan Baru';
}

type DbLike = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function upsertCustomerOnLoginInDb(input: {
  uid: string;
  email: string;
  displayName?: string | null;
  phone?: string | null;
}): Promise<void> {
  const cleanName = input.displayName?.trim() || input.email.split('@')[0] || 'Pelanggan';
  const cleanEmail = input.email.trim().toLowerCase() || null;
  const cleanPhone = input.phone?.trim() || null;

  const byUid = await db.select().from(customers).where(eq(customers.userUid, input.uid));
  const existing = byUid[0];

  if (existing) {
    await db
      .update(customers)
      .set({
        name: cleanName,
        email: cleanEmail ?? existing.email,
        phone: cleanPhone ?? existing.phone,
        source: existing.orderCount > 0 ? 'login_and_order' : 'login',
        lastActivityAt: new Date(),
      })
      .where(eq(customers.id, existing.id));
    return;
  }

  // If phone was supplied and matches an existing order-only customer, link them
  if (cleanPhone) {
    const phoneKey = normalizeCustomerPhoneKey(cleanPhone);
    const byPhone = await db
      .select()
      .from(customers)
      .where(eq(customers.customerKey, phoneKey));
    if (byPhone[0]) {
      await db
        .update(customers)
        .set({
          userUid: input.uid,
          email: cleanEmail ?? byPhone[0].email,
          name: cleanName,
          source: byPhone[0].orderCount > 0 ? 'login_and_order' : 'login',
          lastActivityAt: new Date(),
        })
        .where(eq(customers.id, byPhone[0].id));
      return;
    }
  }

  const key = `uid:${input.uid}`;
  await db
    .insert(customers)
    .values({
      customerKey: key,
      userUid: input.uid,
      email: cleanEmail,
      name: cleanName,
      phone: cleanPhone,
      source: 'login',
      orderCount: 0,
      totalSpent: 0,
      lastActivityAt: new Date(),
    })
    .onConflictDoUpdate({
      target: customers.customerKey,
      set: {
        email: cleanEmail,
        name: cleanName,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        lastActivityAt: new Date(),
      },
    });
}

export async function upsertCustomerOnOrderInDb(
  executor: DbLike,
  input: {
    userUid?: string | null;
    customerName: string;
    customerPhone: string;
    customerAddress?: string;
    orderTotal: number;
    createdAt?: Date;
    incrementStats?: boolean;
  }
): Promise<void> {
  const cleanName = input.customerName.trim();
  const cleanPhone = input.customerPhone.trim();
  const cleanAddress = input.customerAddress?.trim() || null;
  const phoneKey = normalizeCustomerPhoneKey(cleanPhone);
  const activityDate = input.createdAt ?? new Date();
  const shouldIncrement = input.incrementStats ?? true;

  // 1. Prefer matching by authenticated userUid if available
  if (input.userUid) {
    const byUid = await executor
      .select()
      .from(customers)
      .where(eq(customers.userUid, input.userUid));
    if (byUid[0]) {
      const prev = byUid[0];
      await executor
        .update(customers)
        .set({
          name: cleanName,
          phone: cleanPhone,
          address: cleanAddress ?? prev.address,
          source: 'login_and_order',
          orderCount: shouldIncrement ? prev.orderCount + 1 : prev.orderCount,
          totalSpent: shouldIncrement ? prev.totalSpent + input.orderTotal : prev.totalSpent,
          lastActivityAt:
            activityDate > prev.lastActivityAt ? activityDate : prev.lastActivityAt,
        })
        .where(eq(customers.id, prev.id));
      return;
    }
  }

  // 2. Match by normalized WhatsApp / phone key
  const byKey = await executor
    .select()
    .from(customers)
    .where(eq(customers.customerKey, phoneKey));
  const existing = byKey[0];

  if (existing) {
    const nextSource =
      existing.userUid || input.userUid ? 'login_and_order' : existing.source;
    await executor
      .update(customers)
      .set({
        name: cleanName,
        phone: cleanPhone,
        address: cleanAddress ?? existing.address,
        userUid: existing.userUid ?? input.userUid ?? null,
        source: nextSource,
        orderCount: shouldIncrement ? existing.orderCount + 1 : existing.orderCount,
        totalSpent: shouldIncrement ? existing.totalSpent + input.orderTotal : existing.totalSpent,
        lastActivityAt:
          activityDate > existing.lastActivityAt ? activityDate : existing.lastActivityAt,
      })
      .where(eq(customers.id, existing.id));
    return;
  }

  // 3. Insert new customer record
  await executor.insert(customers).values({
    customerKey: phoneKey,
    userUid: input.userUid ?? null,
    email: null,
    name: cleanName,
    phone: cleanPhone,
    address: cleanAddress,
    source: input.userUid ? 'login_and_order' : 'order',
    orderCount: shouldIncrement ? 1 : 0,
    totalSpent: shouldIncrement ? input.orderTotal : 0,
    lastActivityAt: activityDate,
    createdAt: activityDate,
  });
}

let customerBackfillPromise: Promise<void> | null = null;

export async function ensureCustomersBackfilled(): Promise<void> {
  if (!customerBackfillPromise) {
    customerBackfillPromise = (async () => {
      try {
        const existingRows = await db
          .select({ customerKey: customers.customerKey, userUid: customers.userUid })
          .from(customers);
        const existingKeys = new Set(existingRows.map((r) => r.customerKey));
        const existingUids = new Set(
          existingRows.map((r) => r.userUid).filter((v): v is string => Boolean(v))
        );

        // Backfill signed-in customer users that aren't in customers yet
        const customerUsers = await db
          .select()
          .from(users)
          .where(eq(users.role, 'customer'));
        for (const u of customerUsers) {
          if (!existingUids.has(u.uid)) {
            await upsertCustomerOnLoginInDb({
              uid: u.uid,
              email: u.email,
              displayName: u.displayName,
            });
            existingUids.add(u.uid);
          }
        }

        // Backfill historical orders for phone keys that aren't in customers yet
        const existingOrders = await db.select().from(orders).orderBy(orders.createdAt);
        const newlyBackfilledKeys = new Set<string>();
        for (const ord of existingOrders) {
          const phoneKey = normalizeCustomerPhoneKey(ord.customerPhone);
          const alreadyTrackedBeforeStartup =
            existingKeys.has(phoneKey) ||
            (ord.userUid ? existingUids.has(ord.userUid) : false);
          if (alreadyTrackedBeforeStartup && !newlyBackfilledKeys.has(phoneKey)) {
            continue;
          }
          newlyBackfilledKeys.add(phoneKey);
          await upsertCustomerOnOrderInDb(db, {
            userUid: ord.userUid,
            customerName: ord.customerName,
            customerPhone: ord.customerPhone,
            customerAddress: ord.customerAddress,
            orderTotal: ord.totalAmount,
            createdAt: ord.createdAt,
            incrementStats: true,
          });
        }
      } catch (err) {
        customerBackfillPromise = null;
        throw err;
      }
    })();
  }
  await customerBackfillPromise;
}

export async function getCustomersFromDb(): Promise<CustomerRecord[]> {
  try {
    await ensureCustomersBackfilled();
    const [rows, allOrders] = await Promise.all([
      db.select().from(customers).orderBy(desc(customers.lastActivityAt)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
    ]);

    const uidToCustomerId = new Map<string, number>();
    const phoneKeyToCustomerId = new Map<string, number>();
    for (const row of rows) {
      if (row.userUid) uidToCustomerId.set(row.userUid, row.id);
      if (row.phone) phoneKeyToCustomerId.set(normalizeCustomerPhoneKey(row.phone), row.id);
      phoneKeyToCustomerId.set(row.customerKey, row.id);
    }

    const recapByCustomerId = new Map<
      number,
      {
        totalItemsPurchased: number;
        products: Map<
          string,
          {
            productId: string;
            productName: string;
            totalQty: number;
            totalSpent: number;
            lastPurchasedAt: string;
          }
        >;
      }
    >();

    for (const ord of allOrders) {
      const matchedId =
        (ord.userUid ? uidToCustomerId.get(ord.userUid) : undefined) ??
        phoneKeyToCustomerId.get(normalizeCustomerPhoneKey(ord.customerPhone));
      if (!matchedId) continue;

      let entry = recapByCustomerId.get(matchedId);
      if (!entry) {
        entry = { totalItemsPurchased: 0, products: new Map() };
        recapByCustomerId.set(matchedId, entry);
      }

      const ordIso = ord.createdAt.toISOString();
      for (const item of ord.items) {
        entry.totalItemsPurchased += item.quantity;
        const existingProd = entry.products.get(item.productId);
        const lineTotal = item.unitPrice * item.quantity;
        if (!existingProd) {
          entry.products.set(item.productId, {
            productId: item.productId,
            productName: item.productName,
            totalQty: item.quantity,
            totalSpent: lineTotal,
            lastPurchasedAt: ordIso,
          });
        } else {
          existingProd.totalQty += item.quantity;
          existingProd.totalSpent += lineTotal;
          if (ordIso > existingProd.lastPurchasedAt) {
            existingProd.lastPurchasedAt = ordIso;
          }
        }
      }
    }

    return rows.map((row) => {
      const recap = recapByCustomerId.get(row.id);
      const purchasedProducts = recap
        ? Array.from(recap.products.values()).sort((a, b) => b.totalQty - a.totalQty)
        : [];
      return {
        id: row.id,
        name: row.name,
        phone: row.phone ?? undefined,
        email: row.email ?? undefined,
        address: row.address ?? undefined,
        source:
          row.source === 'login' || row.source === 'login_and_order'
            ? row.source
            : 'order',
        orderCount: row.orderCount,
        totalSpent: row.totalSpent,
        totalItemsPurchased: recap?.totalItemsPurchased ?? 0,
        purchasedProducts,
        tier: computeCustomerTier(row.orderCount, row.totalSpent),
        lastActivityAt: row.lastActivityAt.toISOString(),
        createdAt: row.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('Database query failed in getCustomersFromDb:', error);
    throw new Error('Gagal memuat daftar pelanggan.', { cause: error });
  }
}
