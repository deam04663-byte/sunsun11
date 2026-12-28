import { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { formatTHB, type Product } from '../types';
import { SafeImage } from './BrandMark';

interface ProductDetailModalProps {
  product: Product | null;
  categoryName: string;
  onClose: () => void;
  onAddToCart: (product: Product, color: string, size: string, qty: number) => void;
  onBuyNow: (product: Product, color: string, size: string, qty: number) => void;
}

export function ProductDetailModal({
  product,
  categoryName,
  onClose,
  onAddToCart,
  onBuyNow,
}: ProductDetailModalProps) {
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      setSelectedColor(product.colors[0]?.name || 'มาตรฐาน');
      setSelectedSize(product.sizes[0] || 'M');
      setQuantity(1);
    }
  }, [product]);

  if (!product) return null;

  const outOfStock = product.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E221B]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdp-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E6DDD0] shadow-2xl grid grid-cols-1 md:grid-cols-12"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่าง"
          className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-white/90 border border-[#E6DDD0] flex items-center justify-center text-[#5C4033] hover:bg-[#F3EDE3] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Image Column */}
        <div className="md:col-span-6 bg-[#F3EDE3] flex items-stretch">
          <SafeImage
            src={product.imageUrl}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full min-h-[280px] md:min-h-[460px] object-cover object-center"
          />
        </div>

        {/* Right Purchase Module */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col">
          <div className="flex items-center gap-2 text-xs text-[#6E5E54] mb-2">
            <span>{categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">รหัส {product.sku}</span>
          </div>

          <h2 id="pdp-title" className="text-2xl font-semibold text-[#2E221B] leading-snug mb-2">
            {product.name}
          </h2>

          <div className="flex items-baseline gap-3 mb-4">
            <span className="text-2xl font-semibold text-[#5C4033] tabular-nums">
              {formatTHB(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <>
                <span className="text-sm text-[#9E8E82] line-through tabular-nums">
                  {formatTHB(product.compareAtPrice)}
                </span>
                <span className="text-xs font-medium text-[#38617D]">
                  ประหยัด {formatTHB(product.compareAtPrice - product.price)}
                </span>
              </>
            )}
          </div>

          <p className="text-sm text-[#54463D] leading-relaxed mb-6">{product.description}</p>

          {/* Color Selector */}
          <div className="mb-5">
            <p className="text-xs font-medium text-[#2E221B] mb-2">
              สี: <span className="text-[#6E5E54] font-normal">{selectedColor}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((c) => {
                const active = selectedColor === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#5C4033] bg-[#F3EDE3] text-[#2E221B]'
                        : 'border-[#E6DDD0] bg-white text-[#6E5E54] hover:border-[#B9A38E]'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: c.hex }}
                      className="w-3.5 h-3.5 rounded-full border border-[#C7BBAF] flex items-center justify-center"
                    >
                      {active && <Check className="w-2.5 h-2.5 text-[#2E221B]" />}
                    </span>
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector */}
          <div className="mb-5">
            <p className="text-xs font-medium text-[#2E221B] mb-2">ขนาด</p>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => {
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[46px] h-10 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#5C4033] bg-[#5C4033] text-white'
                        : 'border-[#E6DDD0] bg-white text-[#2E221B] hover:border-[#5C4033]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Stock */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="inline-flex items-center border border-[#E6DDD0] rounded-lg bg-[#FAF8F4]">
              <button
                type="button"
                aria-label="ลดจำนวน"
                disabled={quantity <= 1 || outOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-10 h-10 flex items-center justify-center text-[#5C4033] hover:bg-[#F3EDE3] disabled:opacity-40 rounded-l-lg"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-medium tabular-nums">
                {outOfStock ? 0 : quantity}
              </span>
              <button
                type="button"
                aria-label="เพิ่มจำนวน"
                disabled={quantity >= product.stock || outOfStock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                className="w-10 h-10 flex items-center justify-center text-[#5C4033] hover:bg-[#F3EDE3] disabled:opacity-40 rounded-r-lg"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#6E5E54] tabular-nums">
              {outOfStock ? 'สินค้าหมดชั่วคราว' : `มีสินค้าพร้อมส่ง ${product.stock} ชิ้น`}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-6">
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(product, selectedColor, selectedSize, quantity)}
              className="h-11 px-4 inline-flex items-center justify-center gap-2 rounded-lg border border-[#5C4033] text-[#5C4033] text-sm font-medium hover:bg-[#F3EDE3] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              เพิ่มลงตะกร้า
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onBuyNow(product, selectedColor, selectedSize, quantity)}
              className="h-11 px-4 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] disabled:bg-[#C7BBAF] disabled:cursor-not-allowed transition-colors"
            >
              สั่งซื้อทันที
            </button>
          </div>

          {/* Material & Care */}
          <div className="mt-auto pt-4 border-t border-[#F0EAE0] space-y-2 text-xs text-[#6E5E54]">
            {product.material && (
              <p>
                <span className="font-medium text-[#2E221B]">เนื้อผ้า:</span> {product.material}
              </p>
            )}
            {product.care && (
              <p>
                <span className="font-medium text-[#2E221B]">การดูแลรักษา:</span> {product.care}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
