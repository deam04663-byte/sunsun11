import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { formatTHB, type CartItem, type Product, type StoreInfo } from '../types';
import { SafeImage } from './BrandMark';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  storeInfo: StoreInfo | null;
  promoCode: string;
  promoDiscount: number;
  promoTitle: string | null;
  promoError: string | null;
  onClose: () => void;
  onUpdateQty: (productId: string, color: string, size: string, nextQty: number) => void;
  onRemoveItem: (productId: string, color: string, size: string) => void;
  onApplyPromo: (code: string) => Promise<void>;
  onClearPromo: () => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  products,
  storeInfo,
  promoCode,
  promoDiscount,
  promoTitle,
  promoError,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyPromo,
  onClearPromo,
  onCheckout,
}: CartDrawerProps) {
  const [codeInput, setCodeInput] = useState(promoCode);
  const [applying, setApplying] = useState(false);

  if (!open) return null;

  const detailed = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return product ? { item, product } : null;
    })
    .filter(Boolean) as { item: CartItem; product: Product }[];

  const subtotal = detailed.reduce((sum, { item, product }) => sum + product.price * item.quantity, 0);
  const threshold = storeInfo?.freeShippingThreshold || 1500;
  const baseShipping = storeInfo?.shippingFee || 60;
  const effectiveDiscount = Math.min(promoDiscount, subtotal);
  const afterDiscount = Math.max(0, subtotal - effectiveDiscount);
  const shippingFee = detailed.length === 0 ? 0 : afterDiscount >= threshold ? 0 : baseShipping;
  const total = afterDiscount + shippingFee;
  const freeShipRemaining = Math.max(0, threshold - afterDiscount);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setApplying(true);
    try {
      await onApplyPromo(codeInput.trim().toUpperCase());
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#2E221B]/45 backdrop-blur-[1px]" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="ตะกร้าสินค้า"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#E6DDD0]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E6DDD0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#5C4033]" />
            <h2 className="text-lg font-semibold text-[#2E221B]">
              ตะกร้าสินค้า ({detailed.reduce((s, d) => s + d.item.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดตะกร้าสินค้า"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E5E54] hover:bg-[#F3EDE3] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {detailed.length > 0 && (
          <div className="px-6 py-3 bg-[#EBF3F8] border-b border-[#C9DDE9] text-xs text-[#2E221B]">
            <p className="mb-1.5">
              {freeShipRemaining === 0
                ? 'คุณได้รับสิทธิ์จัดส่งฟรีแล้ว'
                : `ซื้อเพิ่มอีก ${formatTHB(freeShipRemaining)} เพื่อรับสิทธิ์จัดส่งฟรี`}
            </p>
            <div className="w-full h-1.5 bg-white rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4A7B9D] transition-all duration-300"
                style={{ width: `${Math.min(100, (afterDiscount / threshold) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Item List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {detailed.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-12 h-12 text-[#C7BBAF] mb-3 stroke-[1.3]" />
              <p className="text-base font-medium text-[#2E221B] mb-1">ตะกร้าสินค้าของคุณยังว่างอยู่</p>
              <p className="text-sm text-[#6E5E54] mb-5">เลือกชมเสื้อกันหนาวรุ่นใหม่และหยิบลงตะกร้าได้เลย</p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#5C4033] text-white text-sm font-medium rounded-lg hover:bg-[#493227] transition-colors"
              >
                เลือกดูสินค้า
              </button>
            </div>
          ) : (
            detailed.map(({ item, product }) => (
              <div
                key={`${item.productId}-${item.color}-${item.size}`}
                className="flex gap-3.5 pb-4 border-b border-[#F0EAE0]"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#F3EDE3] shrink-0">
                  <SafeImage
                    src={product.imageUrl}
                    alt={product.name}
                    fallbackLabel={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-[#2E221B] line-clamp-1">
                      {product.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.productId, item.color, item.size)}
                      aria-label={`ลบ ${product.name}`}
                      className="text-[#9E8E82] hover:text-[#9C3D3D] p-1 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#6E5E54] mb-2">
                    สี {item.color} · ขนาด {item.size}
                  </p>
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#E6DDD0] rounded-lg bg-[#FAF8F4]">
                      <button
                        type="button"
                        aria-label="ลดจำนวน"
                        onClick={() => onUpdateQty(item.productId, item.color, item.size, item.quantity - 1)}
                        className="w-7 h-7 flex items-center justify-center text-[#5C4033] hover:bg-[#F3EDE3] rounded-l-lg"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="เพิ่มจำนวน"
                        disabled={item.quantity >= product.stock}
                        onClick={() => onUpdateQty(item.productId, item.color, item.size, item.quantity + 1)}
                        className="w-7 h-7 flex items-center justify-center text-[#5C4033] hover:bg-[#F3EDE3] disabled:opacity-40 rounded-r-lg"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#5C4033] tabular-nums">
                      {formatTHB(product.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer / Promo / Totals */}
        {detailed.length > 0 && (
          <div className="p-6 border-t border-[#E6DDD0] bg-[#FAF8F4] space-y-4">
            {/* Promo code input */}
            <div>
              {promoTitle ? (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#EBF3F8] border border-[#C9DDE9] text-xs">
                  <div className="flex items-center gap-2 text-[#2E221B] min-w-0">
                    <Tag className="w-3.5 h-3.5 text-[#4A7B9D] shrink-0" />
                    <span className="truncate font-medium">
                      {promoCode} — {promoTitle}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClearPromo();
                      setCodeInput('');
                    }}
                    className="text-[#4A7B9D] hover:text-[#2E221B] ml-2 shrink-0"
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApply} className="flex gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="กรอกโค้ดส่วนลด เช่น WINTER15"
                    className="flex-1 bg-white border border-[#E6DDD0] rounded-lg px-3 py-2 text-xs text-[#2E221B] placeholder:text-[#9A8B81] focus:border-[#4A7B9D] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={applying}
                    className="px-4 py-2 rounded-lg border border-[#5C4033] text-[#5C4033] text-xs font-medium hover:bg-[#F3EDE3] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {applying ? 'กำลังตรวจ...' : 'ใช้โค้ด'}
                  </button>
                </form>
              )}
              {promoError && <p className="text-xs text-[#9C3D3D] mt-1.5">{promoError}</p>}
            </div>

            {/* Summary */}
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#6E5E54]">
                <span>ยอดรวมสินค้า</span>
                <span className="tabular-nums">{formatTHB(subtotal)}</span>
              </div>
              {effectiveDiscount > 0 && (
                <div className="flex justify-between text-[#38617D]">
                  <span>ส่วนลดโปรโมชั่น</span>
                  <span className="tabular-nums">-{formatTHB(effectiveDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6E5E54]">
                <span>ค่าจัดส่ง</span>
                <span className="tabular-nums">{shippingFee === 0 ? 'ฟรี' : formatTHB(shippingFee)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E6DDD0] text-base font-semibold text-[#2E221B]">
                <span>ยอดชำระสุทธิ</span>
                <span className="tabular-nums text-[#5C4033]">{formatTHB(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full h-12 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] transition-colors"
            >
              ดำเนินการสั่งซื้อ
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
