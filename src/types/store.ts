export type ProductCategory =
  | 'Dimsum Kukus'
  | 'Dimsum Goreng'
  | 'Frozen Food'
  | 'Saus & Chili Oil'
  | 'Minuman'
  | 'Paket Bundling';

export interface PackOption {
  id: string;
  label: string;
  priceDelta: number;
  stockUnits: number; // how many base stock units this pack deducts (e.g. 1 pack = 1 unit, or 2x = 2 units)
}

export interface ProductReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
  orderId?: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  basePrice: number;
  flashSaleDiscountPercent?: number; // 0-90 if on flash sale
  imageUrl: string;
  stock: number;
  rawMaterialName: string;
  rawMaterialStock: number; // e.g., grams or units of raw dough/filling
  rawMaterialPerOrder: number;
  soldCount: number;
  rating: number;
  isPopular?: boolean;
  isActive: boolean;
  packOptions: PackOption[];
  hasSpiceOption: boolean;
  hasSauceOption: boolean;
  reviews: ProductReview[];
}

export type SpiceLevel = 'Original' | 'Pedas Sedang' | 'Ekstra Pedas';
export type SauceChoice = 'Chili Oil Signature' | 'Saus Mentai' | 'Saus Asam Manis' | 'Tanpa Saus';

export interface CartItem {
  cartItemId: string;
  productId: string;
  productName: string;
  imageUrl: string;
  category: ProductCategory;
  packId: string;
  packLabel: string;
  spiceLevel?: SpiceLevel;
  sauceChoice?: SauceChoice;
  note: string;
  unitPrice: number;
  stockUnitsPerItem: number;
  quantity: number;
}

export type DeliveryMethodId =
  | 'gojek'
  | 'grab'
  | 'maxim'
  | 'lalamove'
  | 'qmove'
  | 'kurir_toko'
  | 'instant_courier'
  | 'ekspedisi'
  | 'pickup';

export interface DeliveryMethod {
  id: DeliveryMethodId;
  label: string;
  etaText: string;
  fee: number;
  isOnlineCourier?: boolean;
  perKmFee?: number;
  minFee?: number;
  buyerPaysShipping?: boolean;
}

export type PaymentMethodId = 'qris' | 'bank_transfer' | 'ewallet';

export type OrderStatus =
  | 'Menunggu Bayar'
  | 'Diproses'
  | 'Dikirim'
  | 'Siap Diambil'
  | 'Selesai';

export interface OrderItemSnapshot {
  productId: string;
  productName: string;
  packLabel: string;
  spiceLevel?: SpiceLevel;
  sauceChoice?: SauceChoice;
  note: string;
  unitPrice: number;
  quantity: number;
  stockUnitsPerItem: number;
  reviewed?: boolean;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  deliveryMethod: DeliveryMethodId;
  deliveryFee: number;
  promoCode?: string;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethodId;
  paymentVerified: boolean;
  paymentProofDataUrl?: string;
  paymentProofName?: string;
  status: OrderStatus;
  createdAt: string;
}

export interface PromoVoucher {
  id: string;
  code: string;
  description: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotal: number;
  isActive: boolean;
}

export interface StockDeductionLog {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  unitsDeducted: number;
  rawMaterialName: string;
  rawMaterialDeducted: number;
  timestamp: string;
}

export interface StoreIdentity {
  storeName: string;
  tagline: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  logoKey: 'steamer' | 'bamboo' | 'bowl' | 'custom';
  customLogoUrl?: string;
}

export type AdminRole = 'superadmin' | 'admin';

export interface RegisteredAdminAccount {
  id: number;
  email: string;
  displayName: string;
  role: AdminRole;
  isActive: boolean;
  addedByEmail: string;
  createdAt: string;
}

export type CustomerTier = 'Pelanggan Baru' | 'Pelanggan Tetap' | 'VIP Dimsum';

export interface CustomerPurchasedProduct {
  productId: string;
  productName: string;
  totalQty: number;
  totalSpent: number;
  lastPurchasedAt: string;
}

export interface CustomerRecord {
  id: number;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  source: 'login' | 'order' | 'login_and_order';
  orderCount: number;
  totalSpent: number;
  totalItemsPurchased: number;
  purchasedProducts: CustomerPurchasedProduct[];
  tier: CustomerTier;
  lastActivityAt: string;
  createdAt: string;
}

export interface BackupProductReview {
  id: string;
  productId: string;
  orderId?: string | null;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BackupCustomerRow {
  customerKey: string;
  userUid?: string | null;
  email?: string | null;
  name: string;
  phone?: string | null;
  address?: string | null;
  source: 'login' | 'order' | 'login_and_order';
  orderCount: number;
  totalSpent: number;
  lastActivityAt: string;
  createdAt: string;
}

export interface BackupOrderRow extends Order {
  userUid?: string | null;
}

export interface StoreBackupPayload {
  version: number;
  exportedAt: string;
  storeName: string;
  storeIdentity: StoreIdentity;
  products: Omit<Product, 'reviews'>[];
  productReviews: BackupProductReview[];
  vouchers: PromoVoucher[];
  orders: BackupOrderRow[];
  stockLogs: StockDeductionLog[];
  customers: BackupCustomerRow[];
}
