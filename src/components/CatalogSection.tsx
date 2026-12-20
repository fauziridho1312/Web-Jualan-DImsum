import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product, ProductCategory } from '../types/store';
import { formatRupiah, getEffectiveUnitPrice } from '../utils/storeLogic';
import { ProductImage } from './ProductImage';
import { Button } from './ui/button';
import { Card } from './ui/card';

const CATEGORIES: ('Semua' | ProductCategory)[] = [
  'Semua',
  'Dimsum Kukus',
  'Dimsum Goreng',
  'Frozen Food',
  'Saus & Chili Oil',
  'Minuman',
  'Paket Bundling',
];

type SortOption = 'popular' | 'price_asc' | 'price_desc' | 'rating';

interface CatalogSectionProps {
  onSelectProduct: (product: Product) => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({ onSelectProduct }) => {
  const { products } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | ProductCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const activeProducts = useMemo(() => products.filter((p) => p.isActive), [products]);

  const recommendedProducts = useMemo(() => {
    return activeProducts
      .filter((p) => p.isPopular || p.category === 'Paket Bundling' || (p.flashSaleDiscountPercent ?? 0) > 0)
      .slice(0, 3);
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = activeProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === 'Semua' || product.category === selectedCategory;
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') {
        return getEffectiveUnitPrice(a, 0) - getEffectiveUnitPrice(b, 0);
      }
      if (sortBy === 'price_desc') {
        return getEffectiveUnitPrice(b, 0) - getEffectiveUnitPrice(a, 0);
      }
      if (sortBy === 'rating') {
        return b.rating - a.rating;
      }
      return b.soldCount - a.soldCount;
    });
  }, [activeProducts, searchQuery, selectedCategory, sortBy]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-14 pt-8 pb-16">
      {/* Rekomendasi Populer & Paket Hemat */}
      <section id="paket-hemat" aria-labelledby="heading-rekomendasi" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#E5E3DC] dark:border-[#2B2F3A] pb-4">
          <div>
            <h2
              id="heading-rekomendasi"
              className="font-display text-2xl font-semibold text-[#18181B] dark:text-[#F4F4F5]"
            >
              Rekomendasi Populer &amp; Paket Hemat
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] mt-1">
              Menu terlaris dapur hari ini dan bundling keluarga dengan potongan langsung.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Paket Bundling');
              document.getElementById('katalog-menu')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="text-sm font-medium text-[#B91C1C] dark:text-[#F87171] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Semua Paket Bundling
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {recommendedProducts.map((product) => {
            const effectivePrice = getEffectiveUnitPrice(product, 0);
            const hasDiscount = (product.flashSaleDiscountPercent ?? 0) > 0;
            return (
              <Card
                key={product.id}
                className="group overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="aspect-[4/3] bg-[#EFECE6] dark:bg-[#22252D] overflow-hidden">
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[#78716C] dark:text-[#A1A1AA]">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Terjual {product.soldCount}</span>
                      {hasDiscount && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#B91C1C] dark:text-[#F87171]">
                            Hemat {product.flashSaleDiscountPercent}%
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5] leading-snug">
                      {product.name}
                    </h3>
                    <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] line-clamp-2">
                      {product.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F0EEE9] dark:border-[#2B2F3A]">
                    <div className="flex flex-col">
                      <span className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F5] tabular-nums">
                        {formatRupiah(effectivePrice)}
                      </span>
                      {hasDiscount && (
                        <span className="text-xs text-[#78716C] dark:text-[#A1A1AA] line-through tabular-nums">
                          {formatRupiah(product.basePrice)}
                        </span>
                      )}
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onSelectProduct(product)}
                      disabled={product.stock <= 0}
                    >
                      {product.stock > 0 ? 'Pilih Varian' : 'Stok Habis'}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Katalog Lengkap & Pencarian */}
      <section id="katalog-menu" aria-labelledby="heading-katalog" className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2
              id="heading-katalog"
              className="font-display text-2xl font-semibold text-[#18181B] dark:text-[#F4F4F5]"
            >
              Katalog Menu &amp; Kategori
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] mt-1">
              Pilih dimsum kukus, goreng, frozen food, chili oil, hingga minuman pendamping.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-4 h-4 text-[#78716C] dark:text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="catalog-search" className="sr-only">
                Cari menu dimsum
              </label>
              <input
                id="catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari siomay, hakau, chili oil..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg text-[#18181B] dark:text-[#F4F4F5] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#B91C1C]"
              />
            </div>

            <div className="relative flex items-center">
              <SlidersHorizontal
                className="w-4 h-4 text-[#78716C] dark:text-[#A1A1AA] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="catalog-sort" className="sr-only">
                Urutkan menu
              </label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="pl-9 pr-8 py-2 text-sm bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] rounded-lg text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:border-[#B91C1C]"
              >
                <option value="popular">Paling Laris</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
                <option value="rating">Rating Tertinggi</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Filter kategori produk"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {CATEGORIES.map((category) => {
            const isSelected = selectedCategory === category;
            return (
              <button
                key={category}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-[#18181B] dark:bg-[#F4F4F5] text-white dark:text-[#18181B]'
                    : 'bg-white dark:bg-[#181A20] border border-[#E5E3DC] dark:border-[#2B2F3A] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <Card className="p-12 text-center space-y-3">
            <p className="text-base font-semibold">
              Menu tidak ditemukan untuk kata kunci tersebut
            </p>
            <p className="text-sm text-[#57534E] dark:text-[#A1A1AA]">
              Coba hapus filter kategori atau gunakan kata kunci lain seperti siomay atau frozen.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('Semua');
              }}
            >
              Reset Pencarian
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const effectivePrice = getEffectiveUnitPrice(product, 0);
              const hasDiscount = (product.flashSaleDiscountPercent ?? 0) > 0;
              return (
                <Card
                  key={product.id}
                  className="overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] bg-[#EFECE6] dark:bg-[#22252D] overflow-hidden">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#78716C] dark:text-[#A1A1AA]">
                        <span className="truncate">{product.category}</span>
                        <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                          {product.rating.toFixed(1)} · Stok {product.stock}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5] leading-snug">
                        {product.name}
                      </h3>
                      <p className="text-sm text-[#57534E] dark:text-[#A1A1AA] line-clamp-2">
                        {product.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F0EEE9] dark:border-[#2B2F3A]">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F5] tabular-nums">
                          {formatRupiah(effectivePrice)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-[#78716C] dark:text-[#A1A1AA] line-through tabular-nums">
                            {formatRupiah(product.basePrice)}
                          </span>
                        )}
                      </div>
                      <Button
                        size="sm"
                        onClick={() => onSelectProduct(product)}
                        disabled={product.stock <= 0}
                        aria-label={`Pesan ${product.name}`}
                      >
                        {product.stock > 0 ? 'Pilih Varian' : 'Habis'}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
