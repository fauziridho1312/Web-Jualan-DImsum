import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { OrderItemSnapshot, PackOption } from '../types/store.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminAccounts = pgTable('admin_accounts', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('admin'), // 'superadmin' | 'admin'
  isActive: boolean('is_active').notNull().default(true),
  addedByEmail: text('added_by_email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const storeSettings = pgTable('store_settings', {
  id: integer('id').primaryKey(),
  storeName: text('store_name').notNull(),
  tagline: text('tagline').notNull(),
  ownerName: text('owner_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  logoKey: text('logo_key').notNull().default('steamer'),
  customLogoUrl: text('custom_logo_url'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  basePrice: integer('base_price').notNull(),
  flashSaleDiscountPercent: integer('flash_sale_discount_percent'),
  imageUrl: text('image_url').notNull(),
  stock: integer('stock').notNull(),
  rawMaterialName: text('raw_material_name').notNull(),
  rawMaterialStock: integer('raw_material_stock').notNull(),
  rawMaterialPerOrder: integer('raw_material_per_order').notNull(),
  soldCount: integer('sold_count').notNull().default(0),
  rating: doublePrecision('rating').notNull().default(5.0),
  isPopular: boolean('is_popular').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  packOptions: jsonb('pack_options').$type<PackOption[]>().notNull(),
  hasSpiceOption: boolean('has_spice_option').notNull().default(true),
  hasSauceOption: boolean('has_sauce_option').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const productReviews = pgTable('product_reviews', {
  id: text('id').primaryKey(),
  productId: text('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: text('order_id'),
  authorName: text('author_name').notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vouchers = pgTable('vouchers', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  type: text('type').notNull(),
  value: integer('value').notNull(),
  minSubtotal: integer('min_subtotal').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  userUid: text('user_uid'),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerAddress: text('customer_address').notNull(),
  items: jsonb('items').$type<OrderItemSnapshot[]>().notNull(),
  subtotal: integer('subtotal').notNull(),
  deliveryMethod: text('delivery_method').notNull(),
  deliveryFee: integer('delivery_fee').notNull(),
  promoCode: text('promo_code'),
  discountAmount: integer('discount_amount').notNull().default(0),
  totalAmount: integer('total_amount').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentVerified: boolean('payment_verified').notNull().default(false),
  paymentProofDataUrl: text('payment_proof_data_url'),
  paymentProofName: text('payment_proof_name'),
  status: text('status').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stockLogs = pgTable('stock_logs', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull(),
  productId: text('product_id').notNull(),
  productName: text('product_name').notNull(),
  unitsDeducted: integer('units_deducted').notNull(),
  rawMaterialName: text('raw_material_name').notNull(),
  rawMaterialDeducted: integer('raw_material_deducted').notNull(),
  timestamp: timestamp('timestamp').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  customerKey: text('customer_key').notNull().unique(),
  userUid: text('user_uid'),
  email: text('email'),
  name: text('name').notNull(),
  phone: text('phone'),
  address: text('address'),
  source: text('source').notNull().default('order'), // 'login' | 'order' | 'login_and_order'
  orderCount: integer('order_count').notNull().default(0),
  totalSpent: integer('total_spent').notNull().default(0),
  lastActivityAt: timestamp('last_activity_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
