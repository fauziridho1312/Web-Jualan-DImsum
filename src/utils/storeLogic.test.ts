import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateLoyalCustomers,
  applyStockDeduction,
  buildOrderWhatsAppUrl,
  calculateCheckoutTotals,
  calculateVoucherDiscount,
  computeSalesSummary,
  estimateCourierFee,
  formatWhatsAppNumber,
  getDeliveryFee,
  getEffectiveUnitPrice,
  getNextOrderStatus,
  isOnlineCourierMethod,
  ONLINE_COURIER_METHODS,
  validateStockForCart,
} from './storeLogic';
import type { CartItem, Order, Product, PromoVoucher } from '../types/store';

const sampleProduct: Product = {
  id: 'p1',
  name: 'Siomay Ayam Udang Tobiko',
  category: 'Dimsum Kukus',
  description: 'Siomay segar',
  basePrice: 28000,
  flashSaleDiscountPercent: 20,
  imageUrl: '/img.jpg',
  stock: 10,
  rawMaterialName: 'Adonan Ayam Udang (gr)',
  rawMaterialStock: 2000,
  rawMaterialPerOrder: 160,
  soldCount: 15,
  rating: 4.9,
  isActive: true,
  hasSpiceOption: true,
  hasSauceOption: true,
  packOptions: [
    { id: 'pack-4', label: 'Isi 4 pcs', priceDelta: 0, stockUnits: 1 },
    { id: 'pack-8', label: 'Isi 8 pcs', priceDelta: 24000, stockUnits: 2 },
  ],
  reviews: [],
};

test('getEffectiveUnitPrice applies flash sale discount accurately', () => {
  // (28000 + 0) * 0.8 = 22400
  assert.equal(getEffectiveUnitPrice(sampleProduct, 0), 22400);
  // (28000 + 24000) * 0.8 = 41600
  assert.equal(getEffectiveUnitPrice(sampleProduct, 24000), 41600);
});

test('calculateVoucherDiscount validates minSubtotal and percent/fixed caps', () => {
  const pctVoucher: PromoVoucher = {
    id: 'v1',
    code: 'DIMSUM10',
    description: 'Diskon 10%',
    type: 'percent',
    value: 10,
    minSubtotal: 50000,
    isActive: true,
  };
  assert.equal(calculateVoucherDiscount(pctVoucher, 40000).valid, false);
  assert.equal(calculateVoucherDiscount(pctVoucher, 100000).discountAmount, 10000);

  const fixedVoucher: PromoVoucher = {
    id: 'v2',
    code: 'POTONG150K',
    description: 'Potongan besar',
    type: 'fixed',
    value: 150000,
    minSubtotal: 50000,
    isActive: true,
  };
  // Never exceeds subtotal
  assert.equal(calculateVoucherDiscount(fixedVoucher, 80000).discountAmount, 80000);
});

test('calculateCheckoutTotals computes free kurir_toko over Rp 150.000', () => {
  const cart: CartItem[] = [
    {
      cartItemId: 'c1',
      productId: 'p1',
      productName: 'Siomay',
      imageUrl: '/img.jpg',
      category: 'Dimsum Kukus',
      packId: 'pack-8',
      packLabel: 'Isi 8 pcs',
      note: '',
      unitPrice: 50000,
      stockUnitsPerItem: 2,
      quantity: 3, // subtotal 150.000
    },
  ];
  const totals = calculateCheckoutTotals(cart, 'kurir_toko');
  assert.equal(totals.subtotal, 150000);
  assert.equal(totals.deliveryFee, 0);
  assert.equal(totals.totalAmount, 150000);
});

test('validateStockForCart blocks over-ordering and applyStockDeduction updates both product and raw material stock', () => {
  const overCart: CartItem[] = [
    {
      cartItemId: 'c1',
      productId: 'p1',
      productName: 'Siomay',
      imageUrl: '/img.jpg',
      category: 'Dimsum Kukus',
      packId: 'pack-8',
      packLabel: 'Isi 8 pcs',
      note: '',
      unitPrice: 41600,
      stockUnitsPerItem: 2,
      quantity: 6, // needs 12 stock units, only 10 available
    },
  ];
  assert.equal(validateStockForCart(overCart, [sampleProduct]).ok, false);

  const validCart: CartItem[] = [{ ...overCart[0], quantity: 3 }]; // needs 6 stock units
  assert.equal(validateStockForCart(validCart, [sampleProduct]).ok, true);

  const { updatedProducts, logs } = applyStockDeduction(
    [sampleProduct],
    validCart,
    'ORD-1001',
    '2026-11-22T10:00:00.000Z'
  );
  assert.equal(updatedProducts[0].stock, 4); // 10 - 6
  assert.equal(updatedProducts[0].rawMaterialStock, 2000 - 6 * 160);
  assert.equal(updatedProducts[0].soldCount, 18);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].unitsDeducted, 6);
});

test('getNextOrderStatus routes pickup vs delivery properly', () => {
  assert.equal(getNextOrderStatus('Diproses', 'pickup'), 'Siap Diambil');
  assert.equal(getNextOrderStatus('Diproses', 'kurir_toko'), 'Dikirim');
  assert.equal(getNextOrderStatus('Dikirim', 'kurir_toko'), 'Selesai');
  assert.equal(getNextOrderStatus('Selesai', 'pickup'), null);
});

test('computeSalesSummary & aggregateLoyalCustomers summarize revenue and tiers', () => {
  const orders: Order[] = [
    {
      id: 'ORD-1',
      customerName: 'Budi',
      customerPhone: '08123',
      customerAddress: 'Jl. Melati',
      items: [
        {
          productId: 'p1',
          productName: 'Siomay',
          packLabel: 'Isi 8 pcs',
          note: '',
          unitPrice: 50000,
          quantity: 4,
          stockUnitsPerItem: 2,
        },
      ],
      subtotal: 200000,
      deliveryMethod: 'kurir_toko',
      deliveryFee: 0,
      discountAmount: 0,
      totalAmount: 200000,
      paymentMethod: 'qris',
      paymentVerified: true,
      status: 'Selesai',
      createdAt: '2026-11-22T09:00:00.000Z',
    },
    {
      id: 'ORD-2',
      customerName: 'Budi',
      customerPhone: '08123',
      customerAddress: 'Jl. Melati',
      items: [
        {
          productId: 'p1',
          productName: 'Siomay',
          packLabel: 'Isi 8 pcs',
          note: '',
          unitPrice: 50000,
          quantity: 3,
          stockUnitsPerItem: 2,
        },
      ],
      subtotal: 150000,
      deliveryMethod: 'pickup',
      deliveryFee: 0,
      discountAmount: 0,
      totalAmount: 150000,
      paymentMethod: 'ewallet',
      paymentVerified: true,
      status: 'Diproses',
      createdAt: '2026-11-22T12:00:00.000Z',
    },
  ];
  const summary = computeSalesSummary(orders, [sampleProduct], 'daily', '2026-11-22T15:00:00.000Z');
  assert.equal(summary.totalRevenue, 350000);
  assert.equal(summary.paidOrders, 2);
  assert.equal(summary.topProducts[0].unitsSold, 7);

  const customers = aggregateLoyalCustomers(orders);
  assert.equal(customers.length, 1);
  assert.equal(customers[0].tier, 'VIP Dimsum');
});

test('formatWhatsAppNumber normalizes Indonesian phone numbers and rejects invalid ones', () => {
  assert.equal(formatWhatsAppNumber('0812-3456-7890'), '6281234567890');
  assert.equal(formatWhatsAppNumber('+62 813 9999 0000'), '6281399990000');
  assert.equal(formatWhatsAppNumber('81290004411'), '6281290004411');
  assert.equal(formatWhatsAppNumber('12345'), null);
});

test('buildOrderWhatsAppUrl composes status-specific message URLs cleanly', () => {
  const baseOrder: Order = {
    id: 'ORD-261123-01',
    customerName: 'Sari Dewi',
    customerPhone: '0812-7777-8888',
    customerAddress: 'Jl. Kemang No. 5',
    items: [
      {
        productId: 'p1',
        productName: 'Hakau Udang',
        packLabel: 'Isi 4 pcs',
        note: '',
        unitPrice: 32000,
        quantity: 2,
        stockUnitsPerItem: 1,
      },
    ],
    subtotal: 64000,
    deliveryMethod: 'kurir_toko',
    deliveryFee: 12000,
    discountAmount: 0,
    totalAmount: 76000,
    paymentMethod: 'qris',
    paymentVerified: false,
    status: 'Menunggu Bayar',
    createdAt: '2026-11-22T12:00:00.000Z',
  };

  const pendingUrl = buildOrderWhatsAppUrl(baseOrder, 'Kedai Dimsum Harum');
  assert.ok(pendingUrl && pendingUrl.startsWith('https://wa.me/6281277778888?text='));
  assert.ok(decodeURIComponent(pendingUrl).includes('menunggu konfirmasi pembayaran'));

  const shippedUrl = buildOrderWhatsAppUrl({ ...baseOrder, status: 'Dikirim' }, 'Kedai Dimsum Harum');
  assert.ok(shippedUrl && decodeURIComponent(shippedUrl).includes('dalam perjalanan'));

  const invalidPhoneUrl = buildOrderWhatsAppUrl({ ...baseOrder, customerPhone: '00' }, 'Kedai Dimsum Harum');
  assert.equal(invalidPhoneUrl, null);
});

test('online couriers include Gojek, Grab, Maxim, Lalamove, QMove and charge buyer regardless of subtotal', () => {
  const ids = ONLINE_COURIER_METHODS.map((m) => m.id);
  assert.deepEqual(ids, ['gojek', 'grab', 'maxim', 'lalamove', 'qmove']);

  for (const id of ids) {
    assert.equal(isOnlineCourierMethod(id), true);
    const feeShort = estimateCourierFee(id, 3);
    const feeLong = estimateCourierFee(id, 12);
    assert.ok(feeLong > feeShort, `Expected ${id} 12km fee > 3km fee`);
    // Even for large subtotal (>= 150.000), buyer still pays online courier fee
    assert.equal(getDeliveryFee(id, 500000, 12), feeLong);
  }
  assert.equal(isOnlineCourierMethod('pickup'), false);
  assert.equal(getDeliveryFee('pickup', 50000, 10), 0);
});

test('buildOrderWhatsAppUrl mentions buyer-paid courier shipping for online couriers', () => {
  const order: Order = {
    id: 'ORD-261220-01',
    customerName: 'Andi Pratama',
    customerPhone: '0812-8888-9999',
    customerAddress: 'Jl. Sudirman No. 10',
    items: [
      {
        productId: 'p1',
        productName: 'Siomay Tobiko',
        packLabel: 'Isi 4 pcs',
        note: '',
        unitPrice: 28000,
        quantity: 2,
        stockUnitsPerItem: 1,
      },
    ],
    subtotal: 56000,
    deliveryMethod: 'lalamove',
    deliveryFee: 26000,
    discountAmount: 0,
    totalAmount: 82000,
    paymentMethod: 'qris',
    paymentVerified: true,
    status: 'Dikirim',
    createdAt: '2026-12-20T12:00:00.000Z',
  };
  const url = buildOrderWhatsAppUrl(order, 'KATANYA DIMSUM');
  assert.ok(url);
  assert.ok(decodeURIComponent(url).includes('ditanggung pembeli'));
  assert.ok(decodeURIComponent(url).includes('Lalamove'));
});


