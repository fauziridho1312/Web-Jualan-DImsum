import { desc, eq } from 'drizzle-orm';
import type { AdminRole, RegisteredAdminAccount } from '../types/store.ts';
import { upsertCustomerOnLoginInDb } from './customers.ts';
import { db } from './index.ts';
import { adminAccounts, users } from './schema.ts';

export const SUPERADMIN_EMAIL = 'fauzi.ridho1312@gmail.com';

let superadminSeedPromise: Promise<void> | null = null;

export async function ensureInitialSuperadmin(): Promise<void> {
  if (!superadminSeedPromise) {
    superadminSeedPromise = (async () => {
      try {
        await db
          .insert(adminAccounts)
          .values({
            email: SUPERADMIN_EMAIL,
            displayName: 'Pemilik Toko (Superadmin)',
            role: 'superadmin',
            isActive: true,
            addedByEmail: 'system',
          })
          .onConflictDoUpdate({
            target: adminAccounts.email,
            set: {
              role: 'superadmin',
              isActive: true,
            },
          });
      } catch (err) {
        superadminSeedPromise = null;
        throw err;
      }
    })();
  }
  await superadminSeedPromise;
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    await ensureInitialSuperadmin();
    const normalizedEmail = email.trim().toLowerCase();

    let resolvedRole: 'superadmin' | 'admin' | 'customer' = 'customer';
    if (normalizedEmail === SUPERADMIN_EMAIL) {
      resolvedRole = 'superadmin';
    } else if (normalizedEmail) {
      const matched = await db
        .select()
        .from(adminAccounts)
        .where(eq(adminAccounts.email, normalizedEmail));
      const reg = matched[0];
      if (reg && reg.isActive) {
        resolvedRole = reg.role === 'superadmin' ? 'superadmin' : 'admin';
      }
    }

    const fallbackName = displayName || email.split('@')[0] || 'Pengguna';

    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail || email,
        displayName: fallbackName,
        role: resolvedRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail || email,
          displayName: fallbackName,
          role: resolvedRole,
        },
      })
      .returning();

    if (resolvedRole === 'customer') {
      await upsertCustomerOnLoginInDb({
        uid,
        email: normalizedEmail || email,
        displayName: fallbackName,
      });
    }

    return result[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function listAdminAccountsFromDb(): Promise<RegisteredAdminAccount[]> {
  try {
    await ensureInitialSuperadmin();
    const rows = await db
      .select()
      .from(adminAccounts)
      .orderBy(desc(adminAccounts.createdAt));

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      role: row.role === 'superadmin' ? 'superadmin' : 'admin',
      isActive: row.isActive,
      addedByEmail: row.addedByEmail,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database query failed in listAdminAccountsFromDb:', error);
    throw new Error('Gagal memuat daftar akun admin.', { cause: error });
  }
}

export async function registerAdminAccountInDb(input: {
  email: string;
  displayName: string;
  role: AdminRole;
  addedByEmail: string;
}): Promise<RegisteredAdminAccount> {
  await ensureInitialSuperadmin();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Format email Google tidak valid.');
  }
  if (normalizedEmail === SUPERADMIN_EMAIL && input.role !== 'superadmin') {
    throw new Error('Peran Superadmin utama tidak dapat diturunkan.');
  }

  const existing = await db
    .select()
    .from(adminAccounts)
    .where(eq(adminAccounts.email, normalizedEmail));
  if (existing[0]) {
    throw new Error(`Email ${normalizedEmail} sudah terdaftar di daftar admin.`);
  }

  const [created] = await db
    .insert(adminAccounts)
    .values({
      email: normalizedEmail,
      displayName: input.displayName.trim() || normalizedEmail.split('@')[0],
      role: input.role === 'superadmin' ? 'superadmin' : 'admin',
      isActive: true,
      addedByEmail: input.addedByEmail.trim().toLowerCase(),
    })
    .returning();

  // Immediately synchronize role if that Google account has previously signed in
  await db
    .update(users)
    .set({ role: created.role })
    .where(eq(users.email, normalizedEmail));

  return {
    id: created.id,
    email: created.email,
    displayName: created.displayName,
    role: created.role === 'superadmin' ? 'superadmin' : 'admin',
    isActive: created.isActive,
    addedByEmail: created.addedByEmail,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function toggleAdminAccountActiveInDb(
  accountId: number,
  actingEmail: string
): Promise<RegisteredAdminAccount> {
  await ensureInitialSuperadmin();
  const rows = await db
    .select()
    .from(adminAccounts)
    .where(eq(adminAccounts.id, accountId));
  const target = rows[0];
  if (!target) {
    throw new Error('Akun admin tidak ditemukan.');
  }
  if (
    target.email.toLowerCase() === SUPERADMIN_EMAIL ||
    target.email.toLowerCase() === actingEmail.trim().toLowerCase()
  ) {
    throw new Error('Akun Superadmin aktif yang sedang digunakan tidak dapat dinonaktifkan.');
  }

  const nextActive = !target.isActive;
  const [updated] = await db
    .update(adminAccounts)
    .set({ isActive: nextActive })
    .where(eq(adminAccounts.id, accountId))
    .returning();

  await db
    .update(users)
    .set({ role: nextActive ? updated.role : 'customer' })
    .where(eq(users.email, updated.email.toLowerCase()));

  return {
    id: updated.id,
    email: updated.email,
    displayName: updated.displayName,
    role: updated.role === 'superadmin' ? 'superadmin' : 'admin',
    isActive: updated.isActive,
    addedByEmail: updated.addedByEmail,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteAdminAccountInDb(
  accountId: number,
  actingEmail: string
): Promise<void> {
  await ensureInitialSuperadmin();
  const rows = await db
    .select()
    .from(adminAccounts)
    .where(eq(adminAccounts.id, accountId));
  const target = rows[0];
  if (!target) {
    throw new Error('Akun admin tidak ditemukan.');
  }
  if (
    target.email.toLowerCase() === SUPERADMIN_EMAIL ||
    target.email.toLowerCase() === actingEmail.trim().toLowerCase()
  ) {
    throw new Error('Akun Superadmin utama atau akun yang sedang login tidak dapat dihapus.');
  }

  await db.delete(adminAccounts).where(eq(adminAccounts.id, accountId));
  await db
    .update(users)
    .set({ role: 'customer' })
    .where(eq(users.email, target.email.toLowerCase()));
}
