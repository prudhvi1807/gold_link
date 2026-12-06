import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2, UploadCloud } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Category, GoldPurity, Product, ProductAvailability } from '../types';
import { MediaImage } from '../components/MediaImage';

export const ProductFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [productCode, setProductCode] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [purity, setPurity] = useState<GoldPurity>('K22');
  const [grossWeightGrams, setGrossWeightGrams] = useState('');
  const [netWeightGrams, setNetWeightGrams] = useState('');
  const [stoneWeightGrams, setStoneWeightGrams] = useState('0');
  const [makingCharges, setMakingCharges] = useState('');
  const [price, setPrice] = useState('');
  const [availability, setAvailability] = useState<ProductAvailability>('IN_STOCK');
  const [stockQuantity, setStockQuantity] = useState('1');
  const [description, setDescription] = useState('');
  const [existingProduct, setExistingProduct] = useState<Product | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadInitial = async () => {
      const catRes = await apiRequest<{ categories: Category[] }>('/products/categories');
      setCategories(catRes.categories);
      if (!isEdit && catRes.categories.length > 0) {
        setCategoryId(catRes.categories[0].id);
      }

      if (isEdit && id) {
        const prodRes = await apiRequest<{ product: Product }>(`/products/${id}`);
        const p = prodRes.product;
        setExistingProduct(p);
        setProductCode(p.productCode);
        setName(p.name);
        setCategoryId(p.categoryId);
        setPurity(p.purity);
        setGrossWeightGrams(String(p.grossWeightGrams));
        setNetWeightGrams(String(p.netWeightGrams));
        setStoneWeightGrams(String(p.stoneWeightGrams));
        setMakingCharges(String(p.makingCharges));
        setPrice(String(p.price));
        setAvailability(p.availability);
        setStockQuantity(String(p.stockQuantity));
        setDescription(p.description);
      }
    };
    loadInitial().catch((err) =>
      setError(err instanceof Error ? err.message : 'Failed to load product data')
    );
  }, [id, isEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        productCode: productCode.trim(),
        name: name.trim(),
        categoryId,
        purity,
        grossWeightGrams: Number(grossWeightGrams),
        netWeightGrams: Number(netWeightGrams),
        stoneWeightGrams: Number(stoneWeightGrams || 0),
        makingCharges: Number(makingCharges),
        price: Number(price),
        availability,
        stockQuantity: Number(stockQuantity),
        description: description.trim(),
      };

      let savedId = id;
      if (isEdit && id) {
        await apiRequest(`/products/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        const res = await apiRequest<{ product: Product }>('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        savedId = res.product.id;
      }

      if (selectedFiles.length > 0 && savedId) {
        const formData = new FormData();
        selectedFiles.forEach((f) => formData.append('images', f));
        await apiRequest(`/products/${savedId}/images`, {
          method: 'POST',
          body: formData,
        });
      }

      navigate('/products');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save jewellery product');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveImage = async (imageId: string) => {
    if (!id) return;
    await apiRequest(`/products/${id}/images/${imageId}`, { method: 'DELETE' });
    const prodRes = await apiRequest<{ product: Product }>(`/products/${id}`);
    setExistingProduct(prodRes.product);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        to="/products"
        className="inline-flex items-center gap-2 text-xs text-[#C9A449] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Jewellery Catalogue
      </Link>

      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">
          {isEdit ? 'Modify Collection Item' : 'New Collection Item'}
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
          {isEdit ? `Edit ${existingProduct?.productCode || 'Product'}` : 'Add New Jewellery Product'}
        </h1>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-[#26231B] bg-[#131317] p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
              Unique Product ID *
            </label>
            <input
              required
              value={productCode}
              onChange={(e) => setProductCode(e.target.value.toUpperCase())}
              placeholder="GL-NCK-104"
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 font-mono text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
              Product Name *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Royal Nakshi Bridal Haram"
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">Category *</label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">Gold Purity *</label>
            <select
              value={purity}
              onChange={(e) => setPurity(e.target.value as GoldPurity)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="K22">22K Hallmark Gold</option>
              <option value="K18">18K Gold</option>
              <option value="K24">24K Fine Gold</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
              Gross Weight (grams) *
            </label>
            <input
              required
              type="number"
              step="0.001"
              value={grossWeightGrams}
              onChange={(e) => setGrossWeightGrams(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
              Net Gold Weight (grams) *
            </label>
            <input
              required
              type="number"
              step="0.001"
              value={netWeightGrams}
              onChange={(e) => setNetWeightGrams(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
              Stone Weight (grams)
            </label>
            <input
              type="number"
              step="0.001"
              value={stoneWeightGrams}
              onChange={(e) => setStoneWeightGrams(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
              Making Charges (INR) *
            </label>
            <input
              required
              type="number"
              step="0.01"
              value={makingCharges}
              onChange={(e) => setMakingCharges(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
              Wholesale Price (INR) *
            </label>
            <input
              required
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">Availability</label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as ProductAvailability)}
                className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3 py-2.5 text-xs text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="IN_STOCK">In Stock</option>
                <option value="MADE_TO_ORDER">Made to Order</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">Stock Qty</label>
              <input
                type="number"
                min={0}
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3 py-2.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
            Product Description & Craftsmanship Notes *
          </label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe finish, hallmark certification, craftsmanship, and sizing details..."
            className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] p-3.5 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
          />
        </div>

        {/* Existing Photos */}
        {existingProduct && existingProduct.images.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium text-[#B8B1A4]">Uploaded Photographs</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {existingProduct.images.map((img) => (
                <div
                  key={img.id}
                  className="relative overflow-hidden rounded-xl border border-[#2C281E] bg-[#18181E]"
                >
                  <MediaImage src={img.url} alt={img.altText || ''} className="h-24 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(img.id)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-black/80 p-1 text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Authentic Product Photography Upload */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
            Upload Authentic Jewellery Photographs (JPEG, PNG, WebP)
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#3A3426] bg-[#18181D] p-6 hover:border-[#D4AF37]">
            <UploadCloud className="h-7 w-7 text-[#D4AF37]" />
            <span className="mt-2 text-xs text-[#E8D28E]">
              {selectedFiles.length > 0
                ? `${selectedFiles.length} photograph(s) selected`
                : 'Click to select real product images (up to 8 files)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex justify-end gap-3 border-t border-[#24211A] pt-4">
          <Link
            to="/products"
            className="rounded-lg border border-[#2E2A20] px-5 py-2.5 text-xs font-medium text-[#B8B1A4]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#D4AF37] px-6 py-2.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving Product...' : isEdit ? 'Save Product Changes' : 'Create Product'}
          </button>
        </div>
      </form>
    </div>
  );
};

