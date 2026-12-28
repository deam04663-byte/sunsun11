import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, LogOut, Package, UserCheck } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  formatTHB,
  type Order,
  type PublicUser,
} from '../types';
import { apiRequest } from '../lib/api';

interface MemberAccountViewProps {
  user: PublicUser;
  token: string;
  onBack: () => void;
  onLogout: () => void;
  onProfileUpdated: (user: PublicUser) => void;
}

export function MemberAccountView({
  user,
  token,
  onBack,
  onLogout,
  onProfileUpdated,
}: MemberAccountViewProps) {
  const [tab, setTab] = useState<'orders' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [paymentRefs, setPaymentRefs] = useState<Record<string, string>>({});
  const [savingRefId, setSavingRefId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address);
  const [savingProfile, setSavingProfile] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const data = await apiRequest<Order[]>('/api/orders/mine', { token });
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติคำสั่งซื้อได้');
    } finally {
      setLoadingOrders(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    setError(null);
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/auth/me', {
        method: 'PATCH',
        token,
        body: { name, phone, address },
      });
      onProfileUpdated(res.user);
      setFeedback('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitPaymentRef = async (orderId: string) => {
    const ref = (paymentRefs[orderId] || '').trim();
    if (!ref) return;
    setSavingRefId(orderId);
    setError(null);
    setFeedback(null);
    try {
      const updated = await apiRequest<Order>(`/api/orders/${orderId}/payment-ref`, {
        method: 'PATCH',
        token,
        body: { paymentReference: ref },
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setPaymentRefs((prev) => ({ ...prev, [orderId]: '' }));
      setFeedback('ส่งเลขอ้างอิงการชำระเงินเรียบร้อยแล้ว ทางร้านจะตรวจสอบโดยเร็ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถแจ้งชำระเงินได้');
    } finally {
      setSavingRefId(null);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-[70vh]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DDD0]">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5E54] hover:text-[#5C4033] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            กลับหน้าร้านซันซัน
          </button>
          <h1 className="text-2xl font-semibold text-[#2E221B]">บัญชีสมาชิกของฉัน</h1>
          <p className="text-sm text-[#6E5E54]">
            {user.name} · {user.email}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E6DDD0] bg-white text-sm font-medium text-[#5C4033] hover:bg-[#F3EDE3] transition-colors self-start"
        >
          <LogOut className="w-4 h-4" />
          ออกจากระบบ
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mt-6 mb-6 p-1 bg-[#F3EDE3] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
            tab === 'orders' ? 'bg-white text-[#2E221B] shadow-sm' : 'text-[#6E5E54] hover:text-[#2E221B]'
          }`}
        >
          <Package className="w-4 h-4" />
          ประวัติคำสั่งซื้อ ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
            tab === 'profile' ? 'bg-white text-[#2E221B] shadow-sm' : 'text-[#6E5E54] hover:text-[#2E221B]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          แก้ไขข้อมูลส่วนตัว
        </button>
      </div>

      {feedback && (
        <div className="mb-5 p-3 rounded-lg bg-[#EBF3F8] border border-[#C9DDE9] text-sm text-[#2E221B]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="mb-5 p-3 rounded-lg bg-[#FDF2F2] border border-[#E8C5C5] text-sm text-[#9C3D3D]">
          {error}
        </div>
      )}

      {tab === 'orders' ? (
        loadingOrders ? (
          <p className="text-sm text-[#6E5E54] py-12 text-center">กำลังโหลดข้อมูลคำสั่งซื้อ...</p>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-12 text-center">
            <Package className="w-10 h-10 text-[#C7BBAF] mx-auto mb-3 stroke-[1.3]" />
            <p className="text-base font-medium text-[#2E221B] mb-1">ยังไม่มีประวัติการสั่งซื้อ</p>
            <p className="text-sm text-[#6E5E54]">เริ่มเลือกชมเสื้อกันหนาวคอลเลกชันล่าสุดได้เลย</p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div key={order.id} className="bg-white border border-[#E6DDD0] rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F0EAE0]">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-[#2E221B] tabular-nums">
                      #{order.orderNumber}
                    </span>
                    <span className="text-[#B9A38E]">·</span>
                    <span className="text-[#6E5E54] tabular-nums">
                      {new Date(order.createdAt).toLocaleDateString('th-TH', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded ${
                      order.status === 'delivered'
                        ? 'bg-[#EAF3EC] text-[#2B603A]'
                        : order.status === 'shipping' || order.status === 'paid'
                        ? 'bg-[#EBF3F8] text-[#38617D]'
                        : order.status === 'cancelled'
                        ? 'bg-[#FDF2F2] text-[#9C3D3D]'
                        : 'bg-[#F3EDE3] text-[#5C4033]'
                    }`}
                  >
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>

                {/* Line items */}
                <div className="space-y-2.5">
                  {order.items.map((item, i) => (
                    <div key={`${item.productId}-${i}`} className="flex justify-between gap-4 text-sm">
                      <div className="min-w-0">
                        <p className="text-[#2E221B] font-medium truncate">{item.name}</p>
                        <p className="text-xs text-[#6E5E54]">
                          สี {item.color} · ขนาด {item.size} · จำนวน {item.quantity}
                        </p>
                      </div>
                      <span className="tabular-nums text-[#5C4033] shrink-0">
                        {formatTHB(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#F0EAE0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#6E5E54]">
                  <div>
                    <p>
                      จัดส่ง: {order.shippingName} ({order.shippingPhone})
                    </p>
                    <p>
                      {order.shippingAddress} {order.shippingPostalCode}
                    </p>
                    <p className="mt-1">
                      ช่องทางชำระ: {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                      {order.paymentReference ? ` · อ้างอิง ${order.paymentReference}` : ''}
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-xs text-[#6E5E54]">ยอดสุทธิ</p>
                    <p className="text-lg font-semibold text-[#5C4033] tabular-nums">
                      {formatTHB(order.total)}
                    </p>
                  </div>
                </div>

                {order.status === 'pending_payment' && order.paymentMethod !== 'cod' && (
                  <div className="pt-3 border-t border-[#F0EAE0] flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={paymentRefs[order.id] || ''}
                      onChange={(e) =>
                        setPaymentRefs((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder={
                        order.paymentReference
                          ? 'อัปเดตเลขอ้างอิงสลิปใหม่...'
                          : 'แจ้งเลขอ้างอิงการโอนเงิน / PromptPay...'
                      }
                      className="flex-1 rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={savingRefId === order.id}
                      onClick={() => handleSubmitPaymentRef(order.id)}
                      className="px-4 py-2 rounded-lg bg-[#5C4033] text-white text-xs font-medium hover:bg-[#493227] disabled:opacity-50 whitespace-nowrap"
                    >
                      {savingRefId === order.id ? 'กำลังบันทึก...' : 'แจ้งชำระเงิน'}
                    </button>
                  </div>
                )}

                {/* Status timeline */}
                <div className="pt-3 border-t border-[#F0EAE0] space-y-1.5">
                  <p className="text-[11px] font-medium text-[#6E5E54]">ประวัติสถานะ</p>
                  {order.statusHistory.map((h, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-[#54463D]">
                      <span className="tabular-nums text-[#8C7B70] shrink-0">
                        {new Date(h.at).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong>{ORDER_STATUS_LABELS[h.status]}</strong> — {h.note}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#E6DDD0] rounded-xl p-6 max-w-xl space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[#2E221B] mb-1">อีเมล (ไม่สามารถเปลี่ยนได้)</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#F3EDE3]/60 px-3.5 py-2.5 text-sm text-[#6E5E54]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2E221B] mb-1">ชื่อ-นามสกุล</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2E221B] mb-1">เบอร์โทรศัพท์</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2E221B] mb-1">ที่อยู่จัดส่งเริ่มต้น</label>
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-2.5 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] disabled:bg-[#C7BBAF] transition-colors"
          >
            {savingProfile ? 'กำลังบันทึก...' : 'บันทึกข้อมูลส่วนตัว'}
          </button>
        </form>
      )}
    </main>
  );
}
