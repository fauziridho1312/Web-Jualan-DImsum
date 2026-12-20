import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type {
  CustomerRecord,
  Order,
  OrderItemSnapshot,
  PackOption,
  Product,
  StoreBackupPayload,
  StoreIdentity,
} from '../types/store';
import {
  DELIVERY_METHODS,
  formatRupiah,
  isOnlineCourierMethod,
  type SalesSummary,
} from './storeLogic';

export function exportSalesReportToExcel(
  orders: Order[],
  products: Product[],
  storeName: string
): void {
  const wb = XLSX.utils.book_new();

  const orderRows = orders.map((o) => {
    const deliveryLabel =
      DELIVERY_METHODS.find((m) => m.id === o.deliveryMethod)?.label ?? o.deliveryMethod;
    return {
      'ID Pesanan': o.id,
      Tanggal: new Date(o.createdAt).toLocaleString('id-ID'),
      Pelanggan: o.customerName,
      'No. WhatsApp': o.customerPhone,
      Alamat: o.customerAddress,
      'Metode Pengiriman': deliveryLabel,
      'Metode Pembayaran': o.paymentMethod.toUpperCase(),
      'Verifikasi Bayar': o.paymentVerified ? 'Lunas' : 'Menunggu',
      Status: o.status,
      Subtotal: o.subtotal,
      Ongkir: o.deliveryFee,
      Diskon: o.discountAmount,
      'Total Bayar': o.totalAmount,
    };
  });
  const wsOrders = XLSX.utils.json_to_sheet(orderRows);
  XLSX.utils.book_append_sheet(wb, wsOrders, 'Riwayat Transaksi');

  const productRows = products.map((p) => ({
    'ID Menu': p.id,
    'Nama Menu': p.name,
    Kategori: p.category,
    'Harga Dasar': p.basePrice,
    'Flash Sale (%)': p.flashSaleDiscountPercent ?? 0,
    'Stok Jadi': p.stock,
    'Bahan Baku': p.rawMaterialName,
    'Stok Bahan Baku': p.rawMaterialStock,
    Terjual: p.soldCount,
    Rating: p.rating,
    Status: p.isActive ? 'Aktif' : 'Nonaktif',
  }));
  const wsProducts = XLSX.utils.json_to_sheet(productRows);
  XLSX.utils.book_append_sheet(wb, wsProducts, 'Produk & Stok');

  const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `laporan-${slug}-${dateStamp}.xlsx`);
}

export function exportSalesReportToPdf(
  orders: Order[],
  summary: SalesSummary,
  storeIdentity: StoreIdentity
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`Laporan Keuangan & Penjualan — ${storeIdentity.storeName}`, 40, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  doc.text(
    `${storeIdentity.address} | Telp: ${storeIdentity.phone} | Dicetak: ${new Date().toLocaleString('id-ID')}`,
    40,
    y
  );
  y += 24;

  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Ringkasan Keuangan', 40, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`• Total Omzet Terverifikasi: ${formatRupiah(summary.totalRevenue)}`, 48, y);
  y += 15;
  doc.text(`• Total Pesanan Masuk: ${summary.totalOrders} (${summary.paidOrders} lunas)`, 48, y);
  y += 15;
  doc.text(`• Rata-rata Transaksi: ${formatRupiah(summary.averageOrderValue)}`, 48, y);
  y += 24;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Produk Terlaris', 40, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  summary.topProducts.forEach((tp, idx) => {
    doc.text(
      `${idx + 1}. ${tp.productName} — ${tp.unitsSold} terjual (${formatRupiah(tp.revenue)})`,
      48,
      y
    );
    y += 15;
  });

  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Riwayat Transaksi Terbaru', 40, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  orders.slice(0, 20).forEach((o) => {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    doc.text(
      `${o.id} | ${new Date(o.createdAt).toLocaleDateString('id-ID')} | ${o.customerName} | ${o.status} | ${formatRupiah(o.totalAmount)}`,
      44,
      y
    );
    y += 14;
  });

  const slug = storeIdentity.storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`laporan-keuangan-${slug}.pdf`);
}

export function exportOrderReceiptToPdf(order: Order, storeIdentity: StoreIdentity): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a5' });
  let y = 40;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(storeIdentity.storeName, 32, y);
  y += 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(`${storeIdentity.address} · ${storeIdentity.phone}`, 32, y);
  y += 20;

  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Struk Pesanan #${order.id}`, 32, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Tanggal: ${new Date(order.createdAt).toLocaleString('id-ID')} · Status: ${order.status}`,
    32,
    y
  );
  y += 14;
  doc.text(`Pelanggan: ${order.customerName} (${order.customerPhone})`, 32, y);
  y += 14;
  doc.text(`Alamat: ${order.customerAddress}`, 32, y);
  y += 20;

  doc.setFont('helvetica', 'bold');
  doc.text('Rincian Menu:', 32, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  order.items.forEach((item) => {
    doc.text(
      `${item.quantity}x ${item.productName} (${item.packLabel}) — ${formatRupiah(
        item.unitPrice * item.quantity
      )}`,
      36,
      y
    );
    y += 13;
    const extras = [item.spiceLevel, item.sauceChoice, item.note && `Catatan: ${item.note}`]
      .filter(Boolean)
      .join(' · ');
    if (extras) {
      doc.setTextColor(100, 100, 100);
      doc.text(`   ${extras}`, 36, y);
      doc.setTextColor(24, 24, 27);
      y += 12;
    }
  });

  y += 10;
  doc.text(`Subtotal: ${formatRupiah(order.subtotal)}`, 32, y);
  y += 13;
  doc.text(`Ongkos Kirim: ${formatRupiah(order.deliveryFee)}`, 32, y);
  y += 13;
  if (isOnlineCourierMethod(order.deliveryMethod)) {
    doc.setFontSize(8);
    doc.setTextColor(90, 90, 90);
    const dLabel =
      DELIVERY_METHODS.find((m) => m.id === order.deliveryMethod)?.label ?? order.deliveryMethod;
    doc.text(`Kurir: ${dLabel} (estimasi biaya ditanggung pembeli)`, 32, y);
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    y += 13;
  }
  if (order.discountAmount > 0) {
    doc.text(`Diskon (${order.promoCode ?? 'Promo'}): -${formatRupiah(order.discountAmount)}`, 32, y);
    y += 13;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Total Pembayaran: ${formatRupiah(order.totalAmount)}`, 32, y + 4);

  doc.save(`struk-${order.id}.pdf`);
}

export function exportCustomerRecapToExcel(
  customers: CustomerRecord[],
  storeName: string
): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = customers.map((c) => ({
    'ID Pelanggan': c.id,
    Nama: c.name,
    'No. WhatsApp': c.phone ?? '-',
    Email: c.email ?? '-',
    Alamat: c.address ?? '-',
    Sumber:
      c.source === 'login_and_order'
        ? 'Masuk & Pesan'
        : c.source === 'login'
        ? 'Sudah Masuk'
        : 'Pesanan',
    Segmen: c.tier,
    'Total Transaksi': c.orderCount,
    'Total Produk Dibeli (Item)': c.totalItemsPurchased,
    'Total Belanja (Rp)': c.totalSpent,
    'Rincian Produk Dibeli':
      c.purchasedProducts.length > 0
        ? c.purchasedProducts
            .map((p) => `${p.productName} (${p.totalQty}x, ${formatRupiah(p.totalSpent)})`)
            .join('; ')
        : '-',
    'Aktivitas Terakhir': new Date(c.lastActivityAt).toLocaleString('id-ID'),
  }));
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Pelanggan');

  const itemRows: Record<string, string | number>[] = [];
  for (const c of customers) {
    for (const p of c.purchasedProducts) {
      itemRows.push({
        'Nama Pelanggan': c.name,
        'No. WhatsApp': c.phone ?? '-',
        'Nama Produk': p.productName,
        'Jumlah Dibeli': p.totalQty,
        'Total Nilai Produk (Rp)': p.totalSpent,
        'Pembelian Terakhir': new Date(p.lastPurchasedAt).toLocaleString('id-ID'),
      });
    }
  }
  if (itemRows.length > 0) {
    const wsItems = XLSX.utils.json_to_sheet(itemRows);
    XLSX.utils.book_append_sheet(wb, wsItems, 'Rincian Pembelian Produk');
  }

  const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `rekap-pelanggan-${slug}-${dateStamp}.xlsx`);
}

export function exportCustomerRecapToPdf(
  customers: CustomerRecord[],
  storeIdentity: StoreIdentity
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`Rekapitulasi Data Pelanggan — ${storeIdentity.storeName}`, 40, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(
    `Dicetak: ${new Date().toLocaleString('id-ID')} | Total Pelanggan: ${customers.length}`,
    40,
    y
  );
  y += 22;

  doc.setTextColor(24, 24, 27);
  customers.forEach((c, idx) => {
    if (y > 740) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      `${idx + 1}. ${c.name} (${c.phone ?? c.email ?? 'Tanpa Kontak'}) — ${c.tier} · ${c.orderCount}x · ${formatRupiah(c.totalSpent)}`,
      40,
      y
    );
    y += 13;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const prodSummary =
      c.purchasedProducts.length > 0
        ? c.purchasedProducts
            .map((p) => `${p.totalQty}x ${p.productName} (${formatRupiah(p.totalSpent)})`)
            .join(', ')
        : 'Belum ada transaksi pembelian produk';
    const lines = doc.splitTextToSize(`   Produk dibeli: ${prodSummary}`, 510) as string[];
    lines.forEach((line) => {
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, 40, y);
      y += 12;
    });
    y += 6;
  });

  const slug = storeIdentity.storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`rekap-pelanggan-${slug}.pdf`);
}

export function exportBackupToJson(backup: StoreBackupPayload): void {
  const slug = backup.storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'toko';
  const dateStamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `backup-${slug}-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupToExcel(backup: StoreBackupPayload): void {
  const wb = XLSX.utils.book_new();

  const identitySheet = XLSX.utils.json_to_sheet([
    {
      version: backup.version,
      exportedAt: backup.exportedAt,
      storeName: backup.storeIdentity.storeName,
      tagline: backup.storeIdentity.tagline,
      ownerName: backup.storeIdentity.ownerName,
      email: backup.storeIdentity.email,
      phone: backup.storeIdentity.phone,
      address: backup.storeIdentity.address,
      logoKey: backup.storeIdentity.logoKey,
      customLogoUrl: backup.storeIdentity.customLogoUrl ?? '',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, identitySheet, 'Identitas Toko');

  const productSheet = XLSX.utils.json_to_sheet(
    backup.products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      basePrice: p.basePrice,
      flashSaleDiscountPercent: p.flashSaleDiscountPercent ?? 0,
      imageUrl: p.imageUrl,
      stock: p.stock,
      rawMaterialName: p.rawMaterialName,
      rawMaterialStock: p.rawMaterialStock,
      rawMaterialPerOrder: p.rawMaterialPerOrder,
      soldCount: p.soldCount,
      rating: p.rating,
      isPopular: p.isPopular ? 'true' : 'false',
      isActive: p.isActive ? 'true' : 'false',
      hasSpiceOption: p.hasSpiceOption ? 'true' : 'false',
      hasSauceOption: p.hasSauceOption ? 'true' : 'false',
      packOptionsJson: JSON.stringify(p.packOptions ?? []),
    }))
  );
  XLSX.utils.book_append_sheet(wb, productSheet, 'Produk');

  const reviewSheet = XLSX.utils.json_to_sheet(
    backup.productReviews.map((r) => ({
      id: r.id,
      productId: r.productId,
      orderId: r.orderId ?? '',
      authorName: r.authorName,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
    }))
  );
  XLSX.utils.book_append_sheet(wb, reviewSheet, 'Ulasan');

  const voucherSheet = XLSX.utils.json_to_sheet(
    backup.vouchers.map((v) => ({
      id: v.id,
      code: v.code,
      description: v.description,
      type: v.type,
      value: v.value,
      minSubtotal: v.minSubtotal,
      isActive: v.isActive ? 'true' : 'false',
    }))
  );
  XLSX.utils.book_append_sheet(wb, voucherSheet, 'Voucher');

  const orderSheet = XLSX.utils.json_to_sheet(
    backup.orders.map((o) => ({
      id: o.id,
      userUid: o.userUid ?? '',
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerAddress: o.customerAddress,
      subtotal: o.subtotal,
      deliveryMethod: o.deliveryMethod,
      deliveryFee: o.deliveryFee,
      promoCode: o.promoCode ?? '',
      discountAmount: o.discountAmount,
      totalAmount: o.totalAmount,
      paymentMethod: o.paymentMethod,
      paymentVerified: o.paymentVerified ? 'true' : 'false',
      paymentProofName: o.paymentProofName ?? '',
      status: o.status,
      createdAt: o.createdAt,
      itemsJson: JSON.stringify(o.items ?? []),
    }))
  );
  XLSX.utils.book_append_sheet(wb, orderSheet, 'Pesanan');

  const logSheet = XLSX.utils.json_to_sheet(
    backup.stockLogs.map((l) => ({
      id: l.id,
      orderId: l.orderId,
      productId: l.productId,
      productName: l.productName,
      unitsDeducted: l.unitsDeducted,
      rawMaterialName: l.rawMaterialName,
      rawMaterialDeducted: l.rawMaterialDeducted,
      timestamp: l.timestamp,
    }))
  );
  XLSX.utils.book_append_sheet(wb, logSheet, 'Log Stok');

  const customerSheet = XLSX.utils.json_to_sheet(
    backup.customers.map((c) => ({
      customerKey: c.customerKey,
      userUid: c.userUid ?? '',
      email: c.email ?? '',
      name: c.name,
      phone: c.phone ?? '',
      address: c.address ?? '',
      source: c.source,
      orderCount: c.orderCount,
      totalSpent: c.totalSpent,
      lastActivityAt: c.lastActivityAt,
      createdAt: c.createdAt,
    }))
  );
  XLSX.utils.book_append_sheet(wb, customerSheet, 'Pelanggan');

  const slug = backup.storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'toko';
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `backup-${slug}-${dateStamp}.xlsx`);
}

function parseBool(v: unknown, fallback = false): boolean {
  if (typeof v === 'boolean') return v;
  const s = String(v ?? '').trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'ya' || s === 'aktif') return true;
  if (s === 'false' || s === '0' || s === 'tidak' || s === 'nonaktif') return false;
  return fallback;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function parseBackupFromExcelFile(file: File): Promise<StoreBackupPayload> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  const readSheet = <T extends Record<string, unknown>>(name: string): T[] => {
    const ws = wb.Sheets[name];
    if (!ws) return [];
    return XLSX.utils.sheet_to_json<T>(ws, { defval: '' });
  };

  const identityRows = readSheet('Identitas Toko');
  const idRow = identityRows[0];
  const storeIdentity: StoreIdentity = idRow
    ? {
        storeName: String(idRow.storeName || 'KATANYA DIMSUM'),
        tagline: String(idRow.tagline || ''),
        ownerName: String(idRow.ownerName || ''),
        email: String(idRow.email || ''),
        phone: String(idRow.phone || ''),
        address: String(idRow.address || ''),
        logoKey:
          idRow.logoKey === 'bamboo' || idRow.logoKey === 'bowl' || idRow.logoKey === 'custom'
            ? idRow.logoKey
            : 'steamer',
        customLogoUrl: idRow.customLogoUrl ? String(idRow.customLogoUrl) : undefined,
      }
    : {
        storeName: 'KATANYA DIMSUM',
        tagline: '',
        ownerName: '',
        email: '',
        phone: '',
        address: '',
        logoKey: 'steamer',
      };

  const products = readSheet('Produk')
    .filter((r) => String(r.id || '').trim() && String(r.name || '').trim())
    .map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category || 'Dimsum Kukus') as Product['category'],
      description: String(r.description || ''),
      basePrice: Number(r.basePrice) || 0,
      flashSaleDiscountPercent:
        Number(r.flashSaleDiscountPercent) > 0
          ? Number(r.flashSaleDiscountPercent)
          : undefined,
      imageUrl: String(r.imageUrl || '/src/assets/images/dimsum_kukus_siomay_1795401725805.jpg'),
      stock: Number(r.stock) || 0,
      rawMaterialName: String(r.rawMaterialName || 'Bahan Baku'),
      rawMaterialStock: Number(r.rawMaterialStock) || 0,
      rawMaterialPerOrder: Math.max(1, Number(r.rawMaterialPerOrder) || 1),
      soldCount: Number(r.soldCount) || 0,
      rating: Number(r.rating) || 5,
      isPopular: parseBool(r.isPopular, false),
      isActive: parseBool(r.isActive, true),
      hasSpiceOption: parseBool(r.hasSpiceOption, true),
      hasSauceOption: parseBool(r.hasSauceOption, true),
      packOptions: safeJsonParse<PackOption[]>(r.packOptionsJson, [
        { id: 'std', label: 'Porsi Standar', priceDelta: 0, stockUnits: 1 },
      ]),
    }));

  const productReviews = readSheet('Ulasan')
    .filter((r) => String(r.id || '').trim() && String(r.productId || '').trim())
    .map((r) => ({
      id: String(r.id),
      productId: String(r.productId),
      orderId: r.orderId ? String(r.orderId) : null,
      authorName: String(r.authorName || 'Pelanggan'),
      rating: Number(r.rating) || 5,
      comment: String(r.comment || ''),
      createdAt: String(r.createdAt || new Date().toISOString()),
    }));

  const vouchers = readSheet('Voucher')
    .filter((r) => String(r.id || '').trim() && String(r.code || '').trim())
    .map((r) => ({
      id: String(r.id),
      code: String(r.code).toUpperCase(),
      description: String(r.description || ''),
      type: (String(r.type) === 'fixed' ? 'fixed' : 'percent') as 'percent' | 'fixed',
      value: Number(r.value) || 10,
      minSubtotal: Number(r.minSubtotal) || 0,
      isActive: parseBool(r.isActive, true),
    }));

  const orders = readSheet('Pesanan')
    .filter((r) => String(r.id || '').trim() && String(r.customerName || '').trim())
    .map((r) => ({
      id: String(r.id),
      userUid: r.userUid ? String(r.userUid) : null,
      customerName: String(r.customerName),
      customerPhone: String(r.customerPhone || ''),
      customerAddress: String(r.customerAddress || ''),
      subtotal: Number(r.subtotal) || 0,
      deliveryMethod: String(r.deliveryMethod || 'kurir_toko') as Order['deliveryMethod'],
      deliveryFee: Number(r.deliveryFee) || 0,
      promoCode: r.promoCode ? String(r.promoCode) : undefined,
      discountAmount: Number(r.discountAmount) || 0,
      totalAmount: Number(r.totalAmount) || 0,
      paymentMethod: String(r.paymentMethod || 'qris') as Order['paymentMethod'],
      paymentVerified: parseBool(r.paymentVerified, false),
      paymentProofName: r.paymentProofName ? String(r.paymentProofName) : undefined,
      status: String(r.status || 'Diproses') as Order['status'],
      createdAt: String(r.createdAt || new Date().toISOString()),
      items: safeJsonParse<OrderItemSnapshot[]>(r.itemsJson, []),
    }));

  const stockLogs = readSheet('Log Stok')
    .filter((r) => String(r.id || '').trim() && String(r.orderId || '').trim())
    .map((r) => ({
      id: String(r.id),
      orderId: String(r.orderId),
      productId: String(r.productId || ''),
      productName: String(r.productName || ''),
      unitsDeducted: Number(r.unitsDeducted) || 0,
      rawMaterialName: String(r.rawMaterialName || ''),
      rawMaterialDeducted: Number(r.rawMaterialDeducted) || 0,
      timestamp: String(r.timestamp || new Date().toISOString()),
    }));

  const customers = readSheet('Pelanggan')
    .filter((r) => String(r.customerKey || '').trim() && String(r.name || '').trim())
    .map((r) => ({
      customerKey: String(r.customerKey),
      userUid: r.userUid ? String(r.userUid) : null,
      email: r.email ? String(r.email) : null,
      name: String(r.name),
      phone: r.phone ? String(r.phone) : null,
      address: r.address ? String(r.address) : null,
      source: (r.source === 'login' || r.source === 'login_and_order'
        ? r.source
        : 'order') as 'login' | 'order' | 'login_and_order',
      orderCount: Number(r.orderCount) || 0,
      totalSpent: Number(r.totalSpent) || 0,
      lastActivityAt: String(r.lastActivityAt || new Date().toISOString()),
      createdAt: String(r.createdAt || new Date().toISOString()),
    }));

  return {
    version: Number(idRow?.version) || 1,
    exportedAt: String(idRow?.exportedAt || new Date().toISOString()),
    storeName: storeIdentity.storeName,
    storeIdentity,
    products,
    productReviews,
    vouchers,
    orders,
    stockLogs,
    customers,
  };
}


