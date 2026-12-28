import { useEffect, useState } from 'react';
import { Banknote, Building2, CheckCircle2, Copy, QrCode, X } from 'lucide-react';
import {
  PAYMENT_METHOD_LABELS,
  formatTHB,
  type CartItem,
  type Order,
  type PaymentMethod,
  type Product,
  type PublicUser,
  type StoreInfo,
} from '../types';
import { apiRequest } from '../lib/api';

interface CheckoutModalProps {
  open: boolean;
  user: PublicUser | null;
  token: string | null;
  items: CartItem[];
  products: Product[];
  storeInfo: StoreInfo | null;
  promoCode: string;
  promoDiscount: number;
  onClose: () => void;
  onOrderSuccess: (order: Order) => void;
}

function PromptPayQrGraphic({ value }: { value: string }) {
  // Deterministic decorative QR-style matrix derived from amount/id for clean vector preview
  const size = 15;
  const seed = value.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 13);
  const cells: boolean[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 5 && c < 5;
      const inTopRight = r < 5 && c >= size - 5;
      const inBottomLeft = r >= size - 5 && c < 5;
      if (inTopLeft || inTopRight || inBottomLeft) {
        const lr = r >= size - 5 ? r - (size - 5) : r;
        const lc = c >= size - 5 ? c - (size - 5) : c;
        const border = lr === 0 || lr === 4 || lc === 0 || lc === 4;
        const center = lr === 2 && lc === 2;
        cells.push(border || center);
      } else {
        cells.push(((r * 31 + c * 17 + seed) % 7) < 3);
      }
    }
  }

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-32 h-32 rounded-lg bg-white p-2 border border-[#C9DDE9]" aria-label="QR Code พร้อมเพย์">
      {cells.map((filled, idx) =>
        filled ? (
          <rect
            key={idx}
            x={idx % size}
            y={Math.floor(idx / size)}
            width="0.95"
            height="0.95"
            fill="#2E221B"
            rx="0.1"
          />
        ) : null
      )}
    </svg>
  );
}

export function CheckoutModal({
  open,
  user,
  token,
  items,
  products,
  storeInfo,
  promoCode,
  promoDiscount,
  onClose,
  onOrderSuccess,
}: CheckoutModalProps) {
  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingPostalCode, setShippingPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qr_promptpay');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && user) {
      setShippingName(user.name || '');
      setShippingPhone(user.phone || '');
      setShippingAddress(user.address || '');
      setShippingPostalCode('');
      setPaymentReference('');
      setPaymentNote('');
      setError(null);
      setConfirmedOrder(null);
    }
  }, [open, user]);

  if (!open || !user) return null;

  const detailed = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return product ? { item, product } : null;
    })
    .filter(Boolean) as { item: CartItem; product: Product }[];

  const subtotal = detailed.reduce((sum, { item, product }) => sum + product.price * item.quantity, 0);
  const threshold = storeInfo?.freeShippingThreshold || 1500;
  const baseShipping = storeInfo?.shippingFee || 60;
  const discountAmount = Math.min(promoDiscount, subtotal);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const shippingFee = afterDiscount >= threshold ? 0 : baseShipping;
  const total = afterDiscount + shippingFee;

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const order = await apiRequest<Order>('/api/orders', {
        method: 'POST',
        token,
        body: {
          items,
          promotionCode: promoCode || undefined,
          shippingName,
          shippingPhone,
          shippingAddress,
          shippingPostalCode,
          paymentMethod,
          paymentReference: paymentReference.trim() || undefined,
          paymentNote: paymentNote.trim() || undefined,
        },
      });
      setConfirmedOrder(order);
      onOrderSuccess(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถยืนยันคำสั่งซื้อได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E221B]/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ยืนยันการสั่งซื้อ"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl border border-[#E6DDD0] shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-[#E6DDD0] flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="text-lg font-semibold text-[#2E221B]">
            {confirmedOrder ? 'ยืนยันคำสั่งซื้อสำเร็จ' : 'ข้อมูลจัดส่งและการชำระเงิน'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E5E54] hover:bg-[#F3EDE3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-8 text-center max-w-lg mx-auto space-y-5">
            <CheckCircle2 className="w-14 h-14 text-[#4A7B9D] mx-auto" />
            <div>
              <p className="text-xs text-[#6E5E54] mb-1">เลขที่คำสั่งซื้อ</p>
              <p className="text-2xl font-semibold text-[#5C4033] tabular-nums">
                #{confirmedOrder.orderNumber}
              </p>
            </div>
            <p className="text-sm text-[#54463D] leading-relaxed">
              ขอบคุณที่สั่งซื้อสินค้ากับซันซัน ระบบได้บันทึกคำสั่งซื้อของคุณเรียบร้อยแล้ว คุณสามารถตรวจสอบสถานะและแจ้งหลักฐานการโอนเงินได้ในหน้าประวัติการสั่งซื้อ
            </p>
            <div className="text-left bg-[#FAF8F4] border border-[#E6DDD0] rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6E5E54]">ผู้รับสินค้า</span>
                <span className="font-medium text-[#2E221B]">{confirmedOrder.shippingName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E5E54]">ช่องทางชำระเงิน</span>
                <span className="font-medium text-[#2E221B]">
                  {PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E6DDD0]">
                <span className="text-[#6E5E54]">ยอดชำระสุทธิ</span>
                <span className="font-semibold text-[#5C4033] tabular-nums">
                  {formatTHB(confirmedOrder.total)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] transition-colors"
            >
              ตกลง
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12">
            {/* Form Column */}
            <div className="lg:col-span-7 p-6 space-y-6">
              {error && (
                <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#E8C5C5] text-xs text-[#9C3D3D]">
                  {error}
                </div>
              )}

              {/* Shipping info */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#2E221B]">1. ที่อยู่จัดส่งสินค้า</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#6E5E54] mb-1">ชื่อ-นามสกุลผู้รับ *</label>
                    <input
                      type="text"
                      required
                      value={shippingName}
                      onChange={(e) => setShippingName(e.target.value)}
                      className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#6E5E54] mb-1">เบอร์โทรศัพท์ *</label>
                    <input
                      type="tel"
                      required
                      value={shippingPhone}
                      onChange={(e) => setShippingPhone(e.target.value)}
                      placeholder="08X-XXX-XXXX"
                      className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ที่อยู่จัดส่ง *</label>
                  <textarea
                    required
                    rows={3}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="บ้านเลขที่ ซอย ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด"
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none resize-none"
                  />
                </div>
                <div className="max-w-[180px]">
                  <label className="block text-xs text-[#6E5E54] mb-1">รหัสไปรษณีย์ *</label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    pattern="\d{5}"
                    value={shippingPostalCode}
                    onChange={(e) => setShippingPostalCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
                    placeholder="50200"
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2.5 text-sm tabular-nums focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                  />
                </div>
              </div>

              {/* Payment method */}
              <div className="space-y-3 pt-4 border-t border-[#F0EAE0]">
                <h3 className="text-sm font-semibold text-[#2E221B]">2. ช่องทางการชำระเงิน</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'qr_promptpay' as const, label: 'QR พร้อมเพย์', icon: QrCode },
                    { id: 'bank_transfer' as const, label: 'โอนผ่านธนาคาร', icon: Building2 },
                    { id: 'cod' as const, label: 'เก็บเงินปลายทาง', icon: Banknote },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl border text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#5C4033] bg-[#F3EDE3] text-[#2E221B]'
                            : 'border-[#E6DDD0] bg-white text-[#6E5E54] hover:border-[#B9A38E]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="whitespace-nowrap">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'qr_promptpay' && (
                  <div className="p-4 rounded-xl bg-[#EBF3F8] border border-[#C9DDE9] flex flex-col sm:flex-row items-center gap-4">
                    <PromptPayQrGraphic value={`${storeInfo?.promptPayId || '0812345678'}-${total}`} />
                    <div className="text-xs text-[#2E221B] space-y-1.5 flex-1">
                      <p className="font-semibold">สแกนชำระเงินผ่าน PromptPay</p>
                      <p className="text-[#54463D]">
                        หมายเลขพร้อมเพย์:{' '}
                        <strong className="tabular-nums">{storeInfo?.promptPayId || '081-234-5678'}</strong>
                      </p>
                      <p className="text-[#54463D]">
                        ชื่อบัญชี: {storeInfo?.bankInfo.accountName || 'บจก. ซันซัน วินเทอร์ สโตร์'}
                      </p>
                      <p className="text-sm font-semibold text-[#5C4033] tabular-nums">
                        ยอดโอน {formatTHB(total)}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyText(storeInfo?.promptPayId || '081-234-5678')}
                        className="inline-flex items-center gap-1 text-[#38617D] hover:underline pt-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copied ? 'คัดลอกแล้ว' : 'คัดลอกหมายเลขพร้อมเพย์'}
                      </button>
                    </div>
                  </div>
                )}

                {paymentMethod === 'bank_transfer' && (
                  <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6DDD0] text-xs text-[#2E221B] space-y-1.5">
                    <p className="font-semibold">{storeInfo?.bankInfo.bankName}</p>
                    <p className="text-[#54463D]">ชื่อบัญชี: {storeInfo?.bankInfo.accountName}</p>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-[#5C4033] tabular-nums">
                        {storeInfo?.bankInfo.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(storeInfo?.bankInfo.accountNumber || '')}
                        className="inline-flex items-center gap-1 text-[#38617D] hover:underline"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copied ? 'คัดลอกแล้ว' : 'คัดลอกเลขบัญชี'}
                      </button>
                    </div>
                  </div>
                )}

                {paymentMethod !== 'cod' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs text-[#6E5E54] mb-1">
                        เลขอ้างอิงสลิป (กรอกภายหลังได้)
                      </label>
                      <input
                        type="text"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="เช่น TR-20261227-01"
                        className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#6E5E54] mb-1">หมายเหตุถึงร้าน</label>
                      <input
                        type="text"
                        value={paymentNote}
                        onChange={(e) => setPaymentNote(e.target.value)}
                        placeholder="เวลาที่โอน หรือหมายเหตุจัดส่ง"
                        className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Order Summary Column */}
            <div className="lg:col-span-5 p-6 bg-[#FAF8F4] border-t lg:border-t-0 lg:border-l border-[#E6DDD0] flex flex-col">
              <h3 className="text-sm font-semibold text-[#2E221B] mb-4">สรุปคำสั่งซื้อ</h3>
              <div className="space-y-3 mb-6 max-h-60 overflow-y-auto pr-1">
                {detailed.map(({ item, product }) => (
                  <div
                    key={`${item.productId}-${item.color}-${item.size}`}
                    className="flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#2E221B] truncate">{product.name}</p>
                      <p className="text-[#6E5E54]">
                        {item.color} · {item.size} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-medium text-[#5C4033] tabular-nums shrink-0">
                      {formatTHB(product.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-auto space-y-2 pt-4 border-t border-[#E6DDD0] text-sm">
                <div className="flex justify-between text-[#6E5E54]">
                  <span>ยอดรวมสินค้า</span>
                  <span className="tabular-nums">{formatTHB(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#38617D]">
                    <span>ส่วนลด ({promoCode})</span>
                    <span className="tabular-nums">-{formatTHB(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6E5E54]">
                  <span>ค่าจัดส่ง</span>
                  <span className="tabular-nums">{shippingFee === 0 ? 'ฟรี' : formatTHB(shippingFee)}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#E6DDD0] text-base font-semibold text-[#2E221B]">
                  <span>ยอดชำระสุทธิ</span>
                  <span className="tabular-nums text-[#5C4033]">{formatTHB(total)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || detailed.length === 0}
                className="w-full h-12 mt-5 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] disabled:bg-[#C7BBAF] transition-colors"
              >
                {submitting ? 'กำลังบันทึกคำสั่งซื้อ...' : 'ยืนยันคำสั่งซื้อ'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
