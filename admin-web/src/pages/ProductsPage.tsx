import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Gem, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatCurrencyINR, formatPurity } from '../lib/api';
import { Category, Product } from '../types';
import { AvailabilityBadge } from '../components/StatusBadge';
import { MediaImage } from '../components/MediaImage';

export const ProductsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('manage_products');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedPurity, setSelectedPurity] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [qrProduct, setQrProduct] = useState<Product | null>(null);

  const loadCatalogue = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory) params.set('categoryId', selectedCategory);
      if (selectedPurity) params.set('purity', selectedPurity);
      if (search.trim()) params.set('search', search.trim());

      const [prodRes, catRes] = await Promise.all([
        apiRequest<{ products: Product[] }>(`/products?${params.toString()}`),
        apiRequest<{ categories: Category[] }>('/products/categories'),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalogue();
  }, [selectedCategory, selectedPurity]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadCatalogue();
  };

  const handleDelete = async (product: Product) => {
    if (!window.confirm(`Remove ${product.productCode} (${product.name}) from active catalogue?`)) {
      return;
    }
    await apiRequest(`/products/${product.id}`, { method: 'DELETE' });
    await loadCatalogue();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Private Collection</p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Jewellery Catalogue
          </h1>
        </div>
        {canManage && (
          <Link
            to="/products/new"
            className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] transition"
          >
            <Plus className="h-4 w-4" />
            Add Jewellery Product
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2.5">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-[#27241C] bg-[#141418] px-3.5 py-2 text-xs text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={selectedPurity}
            onChange={(e) => setSelectedPurity(e.target.value)}
            className="rounded-xl border border-[#27241C] bg-[#141418] px-3.5 py-2 text-xs text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="">All Purities</option>
            <option value="K24">24K Gold</option>
            <option value="K22">22K Gold</option>
            <option value="K18">18K Gold</option>
          </select>
        </div>

        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D8577]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Product ID (e.g. GL-RNG-001) or name..."
            className="w-full rounded-xl border border-[#27241C] bg-[#141418] py-2.5 pl-9 pr-4 text-xs text-[#FAF7F0] placeholder-[#6B6559] focus:border-[#D4AF37] focus:outline-none"
          />
        </form>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2C281E] bg-[#121216] p-12 text-center">
          <Gem className="mx-auto h-10 w-10 text-[#6F685B]" />
          <p className="mt-3 font-display text-xl text-[#FAF7F0]">No Jewellery Products Found</p>
          <p className="mt-1 text-xs text-[#9E9689]">
            Add authentic jewellery products with real photography to populate your private wholesale catalogue.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const primaryImg = product.images[0]?.url;
            return (
              <div
                key={product.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#26231B] bg-[#131317] transition hover:border-[#D4AF37]/40"
              >
                <div className="relative h-56 bg-[#19181D]">
                  <MediaImage
                    src={primaryImg}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 rounded-md bg-black/75 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#E8D28E] border border-[#D4AF37]/30">
                    {product.productCode}
                  </span>
                  <div className="absolute right-3 top-3">
                    <AvailabilityBadge availability={product.availability} />
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#C9A449]">
                      <span>{product.category?.name}</span>
                      <span className="font-semibold">{formatPurity(product.purity)}</span>
                    </div>
                    <h2 className="mt-1 font-display text-xl font-semibold text-[#FAF7F0]">
                      {product.name}
                    </h2>
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#18181E] p-2.5 text-[11px] border border-[#232018]">
                      <div>
                        <p className="text-[#8D8577]">Gross</p>
                        <p className="font-semibold text-[#FAF7F0]">{product.grossWeightGrams}g</p>
                      </div>
                      <div>
                        <p className="text-[#8D8577]">Net Gold</p>
                        <p className="font-semibold text-[#FAF7F0]">{product.netWeightGrams}g</p>
                      </div>
                      <div>
                        <p className="text-[#8D8577]">Stock</p>
                        <p className="font-semibold text-[#FAF7F0]">{product.stockQuantity}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#221F18] pt-4">
                    <div>
                      <p className="text-[11px] text-[#8D8577]">Wholesale Price</p>
                      <p className="font-display text-2xl font-semibold text-[#D4AF37]">
                        {formatCurrencyINR(product.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setQrProduct(product)}
                        title="Show Product QR Code"
                        className="rounded-lg border border-[#2E2A20] p-2 text-[#C9A449] hover:border-[#D4AF37] cursor-pointer"
                      >
                        <QrCode className="h-4 w-4" />
                      </button>
                      {canManage && (
                        <>
                          <Link
                            to={`/products/${product.id}/edit`}
                            title="Edit Product"
                            className="rounded-lg border border-[#2E2A20] p-2 text-[#FAF7F0] hover:border-[#D4AF37]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Link>
                          <button
                            onClick={() => handleDelete(product)}
                            title="Delete Product"
                            className="rounded-lg border border-rose-500/30 p-2 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* QR Code Modal */}
      {qrProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#2D291F] bg-[#141418] p-6 text-center">
            <div className="flex items-center justify-between mb-4">
              <span className="font-mono text-xs text-[#D4AF37]">{qrProduct.productCode}</span>
              <button
                onClick={() => setQrProduct(null)}
                className="text-[#9E9689] hover:text-[#FAF7F0] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mx-auto inline-block rounded-xl bg-[#FAF7F0] p-4">
              <QRCodeSVG
                value={qrProduct.qrPayload || `GOLDLINK:PRODUCT:${qrProduct.productCode}`}
                size={190}
              />
            </div>
            <h3 className="mt-4 font-display text-xl text-[#FAF7F0]">{qrProduct.name}</h3>
            <p className="mt-1 text-xs text-[#9E9689]">
              {formatPurity(qrProduct.purity)} • Net {qrProduct.netWeightGrams}g •{' '}
              {formatCurrencyINR(qrProduct.price)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

