import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  exportStoreBackupFromDb,
  restoreStoreBackupInDb,
} from './src/db/backup.ts';
import {
  addVoucherInDb,
  confirmOrderPaymentInDb,
  createOrderInDb,
  deleteOrderInDb,
  deleteProductInDb,
  deleteVoucherInDb,
  getOrderOwnerUidFromDb,
  getOrdersForBuyerFromDb,
  getOrdersFromDb,
  getProductsWithReviewsFromDb,
  getStockLogsFromDb,
  getStoreIdentityFromDb,
  getVouchersFromDb,
  submitProductReviewInDb,
  toggleProductActiveInDb,
  toggleVoucherActiveInDb,
  updateOrderDetailsInDb,
  updateOrderStatusAndDeliveryInDb,
  updateProductQuickInDb,
  updateStoreIdentityInDb,
  updateVoucherInDb,
  upsertProductInDb,
} from './src/db/repository.ts';
import {
  getCustomersFromDb,
  upsertCustomerOnLoginInDb,
  upsertCustomerOnOrderInDb,
} from './src/db/customers.ts';
import {
  deleteAdminAccountInDb,
  listAdminAccountsFromDb,
  registerAdminAccountInDb,
  toggleAdminAccountActiveInDb,
} from './src/db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAdmin,
  requireAuth,
  requireSuperAdmin,
} from './src/middleware/auth.ts';
import type {
  AdminRole,
  DeliveryMethodId,
  OrderStatus,
  PaymentMethodId,
  Product,
  StoreBackupPayload,
  StoreIdentity,
} from './src/types/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function isSafeAssetOrImageUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^https:\/\/[a-zA-Z0-9.-]+/i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '10mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Auth profile endpoint
  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.dbUser });
  });

  // Auto-save customer name & WhatsApp when a customer checks in / logs in on storefront
  app.post('/api/customers/check-in', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body as { name?: string; phone?: string };
      const cleanName = body.name?.trim() || req.dbUser?.displayName?.trim() || '';
      const cleanPhone = body.phone?.trim() || '';

      if (!cleanName && !cleanPhone) {
        return res.status(400).json({ error: 'Nama pelanggan atau nomor WhatsApp wajib diisi.' });
      }

      if (req.user?.uid) {
        await upsertCustomerOnLoginInDb({
          uid: req.user.uid,
          email: req.dbUser?.email ?? req.user.email ?? '',
          displayName: cleanName || req.dbUser?.displayName || 'Pelanggan',
          phone: cleanPhone || null,
        });
      } else if (cleanPhone) {
        const { db } = await import('./src/db/index.ts');
        await upsertCustomerOnOrderInDb(db, {
          userUid: null,
          customerName: cleanName || 'Pelanggan',
          customerPhone: cleanPhone,
          orderTotal: 0,
          incrementStats: false,
        });
      } else {
        return res.status(400).json({ error: 'Nomor WhatsApp wajib diisi untuk masuk tanpa Google.' });
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('Customer check-in failed:', error);
      res.status(500).json({ error: 'Gagal menyimpan data pelanggan.' });
    }
  });

  // Public storefront data
  app.get('/api/storefront', async (_req, res) => {
    try {
      const [storeIdentity, products, vouchers] = await Promise.all([
        getStoreIdentityFromDb(),
        getProductsWithReviewsFromDb(false),
        getVouchersFromDb(false),
      ]);
      res.json({ storeIdentity, products, vouchers });
    } catch (error) {
      console.error('Failed to load storefront:', error);
      res.status(500).json({ error: 'Gagal memuat data katalog.' });
    }
  });

  // Orders feed (scoped per authenticated buyer; admins see all orders)
  app.get('/api/orders', optionalAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid) {
        return res.json({ orders: [] });
      }
      const role = req.dbUser?.role;
      const isStaff = role === 'admin' || role === 'superadmin';
      const orders = isStaff
        ? await getOrdersFromDb()
        : await getOrdersForBuyerFromDb(req.user.uid);
      res.json({ orders });
    } catch (error) {
      console.error('Failed to load orders:', error);
      res.status(500).json({ error: 'Gagal memuat daftar pesanan.' });
    }
  });

  // Create customer order (requires buyer login; transactional stock deduction)
  app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body as {
        customerName?: string;
        customerPhone?: string;
        customerAddress?: string;
        deliveryMethod?: DeliveryMethodId;
        estimatedDistanceKm?: number;
        promoCode?: string;
        paymentMethod?: PaymentMethodId;
        paymentVerified?: boolean;
        paymentProofDataUrl?: string;
        paymentProofName?: string;
        items?: {
          productId: string;
          packId: string;
          spiceLevel?: 'Original' | 'Pedas Sedang' | 'Ekstra Pedas';
          sauceChoice?:
            | 'Chili Oil Signature'
            | 'Saus Mentai'
            | 'Saus Asam Manis'
            | 'Tanpa Saus';
          note?: string;
          quantity: number;
        }[];
      };

      if (!body.customerName?.trim() || !body.customerPhone?.trim()) {
        return res.status(400).json({ error: 'Nama dan nomor WhatsApp wajib diisi.' });
      }
      if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
        return res.status(400).json({ error: 'Keranjang pesanan kosong.' });
      }
      if (!isSafeAssetOrImageUrl(body.paymentProofDataUrl)) {
        return res.status(400).json({ error: 'Format bukti pembayaran tidak valid.' });
      }
      const deliveryMethod = body.deliveryMethod ?? 'gojek';
      const allowedDeliveryMethods: DeliveryMethodId[] = [
        'gojek',
        'grab',
        'maxim',
        'lalamove',
        'qmove',
        'kurir_toko',
        'instant_courier',
        'ekspedisi',
        'pickup',
      ];
      if (!allowedDeliveryMethods.includes(deliveryMethod)) {
        return res.status(400).json({ error: 'Metode pengiriman tidak valid.' });
      }
      if (deliveryMethod !== 'pickup' && !body.customerAddress?.trim()) {
        return res.status(400).json({ error: 'Alamat pengiriman wajib diisi.' });
      }

      const estimatedDistanceKm =
        body.estimatedDistanceKm !== undefined && Number.isFinite(Number(body.estimatedDistanceKm))
          ? Math.min(50, Math.max(1, Number(body.estimatedDistanceKm)))
          : 5;

      const order = await createOrderInDb({
        userUid: req.user!.uid,
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerAddress: body.customerAddress ?? '',
        deliveryMethod,
        estimatedDistanceKm,
        promoCode: body.promoCode,
        paymentMethod: body.paymentMethod ?? 'qris',
        paymentVerified: Boolean(body.paymentVerified),
        paymentProofDataUrl: body.paymentProofDataUrl,
        paymentProofName: body.paymentProofName,
        items: body.items.map((it) => ({
          productId: String(it.productId),
          packId: String(it.packId),
          spiceLevel: it.spiceLevel,
          sauceChoice: it.sauceChoice,
          note: String(it.note ?? '').slice(0, 300),
          quantity: Math.min(100, Math.max(1, Math.floor(Number(it.quantity) || 1))),
        })),
      });

      res.status(201).json({ order });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal membuat pesanan.';
      const status = msg.startsWith('Stok') || msg.startsWith('Produk') ? 409 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Confirm customer order payment (owner or admin only)
  app.post('/api/orders/:id/confirm-payment', requireAuth, async (req: AuthRequest, res) => {
    try {
      const orderId = String(req.params.id);
      const ownerUid = await getOrderOwnerUidFromDb(orderId);
      if (ownerUid === undefined) {
        return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      }
      const isStaff = req.dbUser?.role === 'admin' || req.dbUser?.role === 'superadmin';
      if (!isStaff && ownerUid !== req.user?.uid) {
        return res.status(403).json({ error: 'Anda tidak memiliki izin untuk pesanan ini.' });
      }

      const { proofDataUrl, proofName, autoVerified } = req.body as {
        proofDataUrl?: string;
        proofName?: string;
        autoVerified?: boolean;
      };
      if (!isSafeAssetOrImageUrl(proofDataUrl)) {
        return res.status(400).json({ error: 'Format file bukti pembayaran tidak valid.' });
      }
      const updated = await confirmOrderPaymentInDb(
        orderId,
        proofDataUrl,
        proofName ? String(proofName).slice(0, 140) : undefined,
        Boolean(autoVerified)
      );
      if (!updated) {
        return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Confirm payment error:', error);
      res.status(500).json({ error: 'Gagal memverifikasi pembayaran.' });
    }
  });

  // Submit customer product review (owner or admin only)
  app.post('/api/orders/:id/review', requireAuth, async (req: AuthRequest, res) => {
    try {
      const orderId = String(req.params.id);
      const ownerUid = await getOrderOwnerUidFromDb(orderId);
      if (ownerUid === undefined) {
        return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      }
      const isStaff = req.dbUser?.role === 'admin' || req.dbUser?.role === 'superadmin';
      if (!isStaff && ownerUid !== req.user?.uid) {
        return res.status(403).json({ error: 'Anda tidak memiliki izin mengulas pesanan ini.' });
      }

      const { productId, authorName, rating, comment } = req.body as {
        productId?: string;
        authorName?: string;
        rating?: number;
        comment?: string;
      };
      if (!productId || !authorName?.trim() || !comment?.trim()) {
        return res.status(400).json({ error: 'Data ulasan tidak lengkap.' });
      }
      const parsedRating = Number(rating);
      if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return res.status(400).json({ error: 'Rating harus bernilai 1 sampai 5.' });
      }
      await submitProductReviewInDb(
        orderId,
        String(productId),
        authorName.slice(0, 100),
        parsedRating,
        comment.slice(0, 600)
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('Review submission error:', error);
      res.status(500).json({ error: 'Gagal menyimpan ulasan.' });
    }
  });

  // Protected Admin Routes (Firebase Auth + Admin/Superadmin role verified server-side)
  app.get('/api/admin/bootstrap', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const isSuper = req.dbUser?.role === 'superadmin';
      const [storeIdentity, products, vouchers, orders, stockLogs, customers, adminAccounts] =
        await Promise.all([
          getStoreIdentityFromDb(),
          getProductsWithReviewsFromDb(true),
          getVouchersFromDb(true),
          getOrdersFromDb(),
          getStockLogsFromDb(),
          getCustomersFromDb(),
          isSuper ? listAdminAccountsFromDb() : Promise.resolve([]),
        ]);
      res.json({ storeIdentity, products, vouchers, orders, stockLogs, customers, adminAccounts });
    } catch (error) {
      console.error('Admin bootstrap error:', error);
      res.status(500).json({ error: 'Gagal memuat data admin.' });
    }
  });

  app.post('/api/admin/products', requireAuth, requireAdmin, async (req, res) => {
    try {
      const product = req.body as Product;
      if (!product?.id || !product?.name) {
        return res.status(400).json({ error: 'Data produk wajib diisi.' });
      }
      if (!isSafeAssetOrImageUrl(product.imageUrl)) {
        return res.status(400).json({ error: 'URL gambar produk tidak diizinkan.' });
      }
      await upsertProductInDb(product);
      res.json({ ok: true });
    } catch (error) {
      console.error('Upsert product error:', error);
      res.status(500).json({ error: 'Gagal menyimpan produk.' });
    }
  });

  app.patch('/api/admin/products/:id/toggle', requireAuth, requireAdmin, async (req, res) => {
    try {
      await toggleProductActiveInDb(String(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Toggle product error:', error);
      res.status(500).json({ error: 'Gagal mengubah status produk.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const productId = String(req.params.id || '').trim();
      if (!productId) {
        return res.status(400).json({ error: 'ID produk tidak valid.' });
      }
      const deleted = await deleteProductInDb(productId);
      if (!deleted) {
        return res.status(404).json({ error: 'Produk tidak ditemukan.' });
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete product error:', error);
      res.status(500).json({ error: 'Gagal menghapus produk.' });
    }
  });

  app.patch('/api/admin/products/:id/quick', requireAuth, requireAdmin, async (req, res) => {
    try {
      const { stock, basePrice, flashSaleDiscountPercent } = req.body as {
        stock: number;
        basePrice: number;
        flashSaleDiscountPercent?: number;
      };
      if (!Number.isFinite(Number(stock)) || !Number.isFinite(Number(basePrice))) {
        return res.status(400).json({ error: 'Nilai stok dan harga harus berupa angka.' });
      }
      await updateProductQuickInDb(
        String(req.params.id),
        Number(stock),
        Number(basePrice),
        flashSaleDiscountPercent
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('Quick update product error:', error);
      res.status(500).json({ error: 'Gagal memperbarui stok/harga.' });
    }
  });

  app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const { status, deliveryMethod, paymentVerified } = req.body as {
        status: OrderStatus;
        deliveryMethod?: DeliveryMethodId;
        paymentVerified?: boolean;
      };
      await updateOrderStatusAndDeliveryInDb(
        String(req.params.id),
        status,
        deliveryMethod,
        paymentVerified
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('Update order error:', error);
      res.status(500).json({ error: 'Gagal memperbarui pesanan.' });
    }
  });

  app.put('/api/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const orderId = String(req.params.id || '').trim();
      const body = req.body as {
        customerName?: string;
        customerPhone?: string;
        customerAddress?: string;
        deliveryMethod?: DeliveryMethodId;
        deliveryFee?: number;
        status?: OrderStatus;
        paymentVerified?: boolean;
      };
      if (!orderId || !body.customerName?.trim() || !body.customerPhone?.trim()) {
        return res.status(400).json({ error: 'Nama dan nomor WhatsApp pembeli wajib diisi.' });
      }
      const deliveryMethod: DeliveryMethodId = body.deliveryMethod ?? 'kurir_toko';
      if (deliveryMethod !== 'pickup' && !body.customerAddress?.trim()) {
        return res.status(400).json({ error: 'Alamat pengiriman wajib diisi.' });
      }
      const updated = await updateOrderDetailsInDb(orderId, {
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerAddress: body.customerAddress ?? '',
        deliveryMethod,
        deliveryFee: Number(body.deliveryFee) || 0,
        status: body.status ?? 'Diproses',
        paymentVerified: Boolean(body.paymentVerified),
      });
      if (!updated) {
        return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Edit order error:', error);
      res.status(500).json({ error: 'Gagal menyimpan perubahan pesanan.' });
    }
  });

  app.delete('/api/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const orderId = String(req.params.id || '').trim();
      if (!orderId) {
        return res.status(400).json({ error: 'ID pesanan tidak valid.' });
      }
      const restoreStock = req.query.restoreStock === 'true';
      const deleted = await deleteOrderInDb(orderId, restoreStock);
      if (!deleted) {
        return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete order error:', error);
      res.status(500).json({ error: 'Gagal menghapus pesanan.' });
    }
  });

  // Backup & Restore (available for both Admin Penjual and Superadmin)
  app.get('/api/admin/backup', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const backup = await exportStoreBackupFromDb();
      res.json({ backup });
    } catch (error) {
      console.error('Backup export error:', error);
      res.status(500).json({ error: 'Gagal membuat backup database.' });
    }
  });

  app.post('/api/admin/restore', requireAuth, requireAdmin, async (req, res) => {
    try {
      const body = req.body as {
        mode?: 'merge' | 'replace';
        backup?: StoreBackupPayload;
      };
      const payload = body?.backup;
      if (!payload || typeof payload !== 'object') {
        return res.status(400).json({ error: 'Format file backup tidak valid.' });
      }
      const hasAnySection =
        Array.isArray(payload.products) ||
        Array.isArray(payload.vouchers) ||
        Array.isArray(payload.orders) ||
        Array.isArray(payload.customers) ||
        Boolean(payload.storeIdentity?.storeName);
      if (!hasAnySection) {
        return res.status(400).json({ error: 'File backup tidak berisi data toko yang dikenali.' });
      }
      const mode = body.mode === 'replace' ? 'replace' : 'merge';
      const summary = await restoreStoreBackupInDb(payload, mode);
      res.json({ ok: true, summary });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal memulihkan data backup.';
      console.error('Restore backup error:', error);
      res.status(msg.includes('tidak valid') || msg.includes('tidak diizinkan') ? 400 : 500).json({
        error: msg,
      });
    }
  });

  app.post('/api/admin/vouchers', requireAuth, requireAdmin, async (req, res) => {
    try {
      const body = req.body as {
        code?: string;
        description?: string;
        type?: 'percent' | 'fixed';
        value?: number;
        minSubtotal?: number;
        isActive?: boolean;
      };
      if (!body.code?.trim()) {
        return res.status(400).json({ error: 'Kode voucher wajib diisi.' });
      }
      const created = await addVoucherInDb({
        code: body.code,
        description: body.description ?? '',
        type: body.type ?? 'percent',
        value: Number(body.value) || 10,
        minSubtotal: Number(body.minSubtotal) || 0,
        isActive: body.isActive ?? true,
      });
      res.status(201).json({ voucher: created });
    } catch (error) {
      console.error('Create voucher error:', error);
      res.status(500).json({ error: 'Gagal membuat voucher.' });
    }
  });

  app.patch('/api/admin/vouchers/:id/toggle', requireAuth, requireAdmin, async (req, res) => {
    try {
      await toggleVoucherActiveInDb(String(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Toggle voucher error:', error);
      res.status(500).json({ error: 'Gagal mengubah status voucher.' });
    }
  });

  app.put('/api/admin/vouchers/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const voucherId = String(req.params.id || '').trim();
      const body = req.body as {
        code?: string;
        description?: string;
        type?: 'percent' | 'fixed';
        value?: number;
        minSubtotal?: number;
        isActive?: boolean;
      };
      if (!voucherId || !body.code?.trim()) {
        return res.status(400).json({ error: 'ID dan kode voucher wajib diisi.' });
      }
      const updated = await updateVoucherInDb(voucherId, {
        code: body.code,
        description: body.description ?? '',
        type: body.type === 'fixed' ? 'fixed' : 'percent',
        value: Math.max(1, Number(body.value) || 10),
        minSubtotal: Math.max(0, Number(body.minSubtotal) || 0),
        isActive: body.isActive ?? true,
      });
      if (!updated) {
        return res.status(404).json({ error: 'Voucher tidak ditemukan.' });
      }
      res.json({ voucher: updated });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal memperbarui voucher.';
      res.status(msg.includes('sudah digunakan') ? 409 : 500).json({ error: msg });
    }
  });

  app.delete('/api/admin/vouchers/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const voucherId = String(req.params.id || '').trim();
      if (!voucherId) {
        return res.status(400).json({ error: 'ID voucher tidak valid.' });
      }
      const deleted = await deleteVoucherInDb(voucherId);
      if (!deleted) {
        return res.status(404).json({ error: 'Voucher tidak ditemukan.' });
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete voucher error:', error);
      res.status(500).json({ error: 'Gagal menghapus voucher.' });
    }
  });

  app.put('/api/admin/store-identity', requireAuth, requireAdmin, async (req, res) => {
    try {
      const identity = req.body as StoreIdentity;
      if (!identity?.storeName?.trim()) {
        return res.status(400).json({ error: 'Nama toko wajib diisi.' });
      }
      if (!isSafeAssetOrImageUrl(identity.customLogoUrl)) {
        return res.status(400).json({ error: 'Format logo toko tidak valid.' });
      }
      await updateStoreIdentityInDb(identity);
      res.json({ ok: true });
    } catch (error) {
      console.error('Update store identity error:', error);
      res.status(500).json({ error: 'Gagal memperbarui identitas toko.' });
    }
  });

  // Superadmin-only: manage registered admin Google accounts
  app.get('/api/admin/accounts', requireAuth, requireSuperAdmin, async (_req, res) => {
    try {
      const accounts = await listAdminAccountsFromDb();
      res.json({ accounts });
    } catch (error) {
      console.error('List admin accounts error:', error);
      res.status(500).json({ error: 'Gagal memuat daftar akun admin.' });
    }
  });

  app.post('/api/admin/accounts', requireAuth, requireSuperAdmin, async (req: AuthRequest, res) => {
    try {
      const body = req.body as {
        email?: string;
        displayName?: string;
        role?: AdminRole;
      };
      if (!body.email?.trim()) {
        return res.status(400).json({ error: 'Email Google wajib diisi.' });
      }
      const created = await registerAdminAccountInDb({
        email: body.email,
        displayName: body.displayName ?? '',
        role: body.role === 'superadmin' ? 'superadmin' : 'admin',
        addedByEmail: req.dbUser?.email ?? 'superadmin',
      });
      res.status(201).json({ account: created });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal mendaftarkan akun admin.';
      const status = msg.includes('valid') || msg.includes('terdaftar') || msg.includes('Superadmin')
        ? 400
        : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.patch(
    '/api/admin/accounts/:id/toggle',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthRequest, res) => {
      try {
        const accountId = Number(req.params.id);
        if (!Number.isInteger(accountId) || accountId <= 0) {
          return res.status(400).json({ error: 'ID akun tidak valid.' });
        }
        const updated = await toggleAdminAccountActiveInDb(
          accountId,
          req.dbUser?.email ?? ''
        );
        res.json({ account: updated });
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal mengubah status akun admin.';
        res.status(msg.includes('tidak') ? 400 : 500).json({ error: msg });
      }
    }
  );

  app.delete(
    '/api/admin/accounts/:id',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthRequest, res) => {
      try {
        const accountId = Number(req.params.id);
        if (!Number.isInteger(accountId) || accountId <= 0) {
          return res.status(400).json({ error: 'ID akun tidak valid.' });
        }
        await deleteAdminAccountInDb(accountId, req.dbUser?.email ?? '');
        res.json({ ok: true });
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal menghapus akun admin.';
        res.status(msg.includes('tidak') ? 400 : 500).json({ error: msg });
      }
    }
  );

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // Vite middleware in dev, static assets in prod
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
