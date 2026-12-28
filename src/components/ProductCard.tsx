import { Plus } from 'lucide-react';
import { formatTHB, type Product } from '../types';
import { SafeImage } from './BrandMark';

interface ProductCardProps {
  product: Product;
  categoryName: string;
  onViewDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  categoryName,
  onViewDetail,
  onQuickAdd,
}: ProductCardProps) {
  const outOfStock = product.stock <= 0;
  const subtleLabel = outOfStock
    ? 'สินค้าหมด'
    : product.isNew
    ? 'สินค้าใหม่'
    : product.bestseller
    ? 'ขายดี'
    : null;

  return (
    <article className="group flex flex-col bg-white rounded-xl overflow-hidden border border-[#EAE2D6] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-12px_rgba(46,34,27,0.16)]">
      {/* Uniform 4:3 Image Frame */}
      <button
        type="button"
        onClick={() => onViewDetail(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3EDE3] text-left focus:outline-none"
      >
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          fallbackLabel={product.name}
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {subtleLabel && (
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 text-[11px] font-medium rounded ${
              outOfStock
                ? 'bg-[#2E221B]/85 text-white'
                : product.isNew
                ? 'bg-[#EBF3F8]/95 text-[#38617D]'
                : 'bg-[#FAF8F4]/95 text-[#5C4033]'
            }`}
          >
            {subtleLabel}
          </span>
        )}
      </button>

      {/* Clean Card Content */}
      <div className="p-4 sm:p-5 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-xs text-[#6E5E54] mb-1.5">
          <span>{categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {outOfStock ? 'หมดชั่วคราว' : `คงเหลือ ${product.stock} ชิ้น`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onViewDetail(product)}
          className="text-left text-base font-semibold text-[#2E221B] hover:text-[#5C4033] transition-colors line-clamp-1 mb-1"
        >
          {product.name}
        </button>

        <p className="text-xs text-[#6E5E54] line-clamp-2 leading-relaxed mb-4 flex-1">
          {product.description}
        </p>

        {/* Color Swatches */}
        <div className="flex items-center gap-1.5 mb-4">
          {product.colors.slice(0, 4).map((c) => (
            <span
              key={c.name}
              title={c.name}
              style={{ backgroundColor: c.hex }}
              className="w-3.5 h-3.5 rounded-full border border-[#C7BBAF]"
            />
          ))}
          <span className="text-[11px] text-[#8C7B70] ml-1">
            {product.colors.length} สี · {product.sizes.join('/')}
          </span>
        </div>

        {/* Price & Action Baseline */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F0EAE0]">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-semibold text-[#5C4033] tabular-nums">
              {formatTHB(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-xs text-[#9E8E82] line-through tabular-nums">
                {formatTHB(product.compareAtPrice)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onViewDetail(product)}
              className="px-2.5 py-1.5 text-xs font-medium text-[#5C4033] hover:bg-[#F3EDE3] rounded-lg transition-colors whitespace-nowrap"
            >
              ดูรายละเอียด
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onQuickAdd(product)}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium bg-[#5C4033] text-white rounded-lg hover:bg-[#493227] disabled:bg-[#C7BBAF] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              หยิบใส่ตะกร้า
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
