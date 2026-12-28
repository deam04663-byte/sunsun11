import { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  formatTHB,
  type Category,
  type Order,
  type OrderStatus,
  type Product,
  type Promotion,
  type PublicUser,
} from '../../types';

// ---------------------------------------------------------------------------
// Categories Panel
// ---------------------------------------------------------------------------

export function AdminCategoriesPanel({
  token,
  categories,
  products,
  onRefresh,
  notify,
}: {
  token: string;
  categories: Category[];
  products: Product[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('1');

  const reset = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setSortOrder(String(categories.length + 1));
  };

  const handleEdit = (c: Category) => {
    setEditing(c);
    setName(c.name);
    setSlug(c.slug);
    setDescription(c.description);
    setSortOrder(String(c.sortOrder));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body = { name, slug, description, sortOrder: Number(sortOrder) || 1 };
      if (editing) {
        await apiRequest(`/api/admin/categories/${editing.id}`, { method: 'PATCH', token, body });
        notify('อัปเดตหมวดหมู่แล้ว');
      } else {
        await apiRequest('/api/admin/categories', { method: 'POST', token, body });
        notify('เพิ่มหมวดหมู่ใหม่แล้ว');
      }
      reset();
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถบันทึกหมวดหมู่ได้', true);
    }
  };

  const handleDelete = async (c: Category) => {
    try {
      await apiRequest(`/api/admin/categories/${c.id}`, { method: 'DELETE', token });
      notify(`ลบหมวดหมู่ "${c.name}" แล้ว`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถลบหมวดหมู่ได้', true);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white border border-[#E6DDD0] rounded-xl p-5 space-y-3 h-fit"
      >
        <h3 className="text-sm font-semibold text-[#2E221B]">
          {editing ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่ใหม่'}
        </h3>
        <div>
          <label className="block text-xs text-[#6E5E54] mb-1">ชื่อหมวดหมู่ *</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="เช่น ผ้าพันคอและหมวก"
            className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-sm focus:bg-white focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="block text-xs text-[#6E5E54] mb-1">Slug (อังกฤษ) *</label>
            <input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="scarves"
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-sm focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#6E5E54] mb-1">ลำดับ</label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-sm tabular-nums focus:bg-white focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-[#6E5E54] mb-1">คำอธิบาย</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-sm focus:bg-white focus:outline-none resize-none"
          />
        </div>
        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 py-2 rounded-lg bg-[#5C4033] text-white text-xs font-medium hover:bg-[#493227]"
          >
            {editing ? 'บันทึกการแก้ไข' : 'เพิ่มหมวดหมู่'}
          </button>
          {editing && (
            <button
              type="button"
              onClick={reset}
              className="px-3 py-2 rounded-lg border border-[#E6DDD0] text-xs text-[#6E5E54]"
            >
              ยกเลิก
            </button>
          )}
        </div>
      </form>

      <div className="lg:col-span-8 bg-white border border-[#E6DDD0] rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAF8F4] border-b border-[#E6DDD0] text-xs text-[#6E5E54]">
            <tr>
              <th className="text-left font-medium px-4 py-3">ชื่อหมวดหมู่</th>
              <th className="text-left font-medium px-4 py-3">Slug</th>
              <th className="text-center font-medium px-4 py-3">จำนวนสินค้า</th>
              <th className="text-right font-medium px-4 py-3">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE0]">
            {categories.map((c) => {
              const count = products.filter((p) => p.categoryId === c.id).length;
              return (
                <tr key={c.id} className="hover:bg-[#FAF8F4]/60">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#2E221B]">{c.name}</p>
                    <p className="text-xs text-[#6E5E54] line-clamp-1">{c.description}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#6E5E54]">{c.slug}</td>
                  <td className="px-4 py-3 text-center tabular-nums">{count}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleEdit(c)}
                      className="p-1.5 rounded-lg text-[#5C4033] hover:bg-[#F3EDE3] mr-1"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      className="p-1.5 rounded-lg text-[#9C3D3D] hover:bg-[#FDF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Promotions Panel
// ---------------------------------------------------------------------------

export function AdminPromotionsPanel({
  token,
  promotions,
  onRefresh,
  notify,
}: {
  token: string;
  promotions: Promotion[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minSpend, setMinSpend] = useState('1000');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [usageLimit, setUsageLimit] = useState('100');
  const [startDate, setStartDate] = useState('2026-12-01');
  const [endDate, setEndDate] = useState('2027-03-31');
  const [active, setActive] = useState(true);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setTitle('');
    setDescription('');
    setDiscountType('percent');
    setDiscountValue('10');
    setMinSpend('1000');
    setMaxDiscount('');
    setUsageLimit('100');
    setStartDate('2026-12-01');
    setEndDate('2027-03-31');
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (p: Promotion) => {
    setEditing(p);
    setCode(p.code);
    setTitle(p.title);
    setDescription(p.description);
    setDiscountType(p.discountType);
    setDiscountValue(String(p.discountValue));
    setMinSpend(String(p.minSpend));
    setMaxDiscount(p.maxDiscount ? String(p.maxDiscount) : '');
    setUsageLimit(String(p.usageLimit));
    setStartDate(p.startDate);
    setEndDate(p.endDate);
    setActive(p.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body = {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue),
        minSpend: Number(minSpend) || 0,
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        usageLimit: Math.floor(Number(usageLimit) || 0),
        startDate,
        endDate,
        active,
      };
      if (editing) {
        await apiRequest(`/api/admin/promotions/${editing.id}`, { method: 'PATCH', token, body });
        notify('แก้ไขโปรโมชั่นแล้ว');
      } else {
        await apiRequest('/api/admin/promotions', { method: 'POST', token, body });
        notify('เพิ่มโปรโมชั่นใหม่แล้ว');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถบันทึกโปรโมชั่นได้', true);
    }
  };

  const handleDelete = async (p: Promotion) => {
    try {
      await apiRequest(`/api/admin/promotions/${p.id}`, { method: 'DELETE', token });
      notify(`ลบโค้ด ${p.code} แล้ว`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถลบโปรโมชั่นได้', true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227]"
        >
          <Plus className="w-4 h-4" />
          เพิ่มโค้ดโปรโมชั่น
        </button>
      </div>

      <div className="bg-white border border-[#E6DDD0] rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[740px]">
          <thead className="bg-[#FAF8F4] border-b border-[#E6DDD0] text-xs text-[#6E5E54]">
            <tr>
              <th className="text-left font-medium px-4 py-3">โค้ด / โปรโมชั่น</th>
              <th className="text-left font-medium px-4 py-3">ส่วนลด</th>
              <th className="text-right font-medium px-4 py-3">ขั้นต่ำ</th>
              <th className="text-center font-medium px-4 py-3">ใช้ไปแล้ว</th>
              <th className="text-left font-medium px-4 py-3">ช่วงเวลา</th>
              <th className="text-left font-medium px-4 py-3">สถานะ</th>
              <th className="text-right font-medium px-4 py-3">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE0]">
            {promotions.map((p) => (
              <tr key={p.id} className="hover:bg-[#FAF8F4]/60">
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#5C4033]">{p.code}</p>
                  <p className="text-xs text-[#6E5E54]">{p.title}</p>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {p.discountType === 'percent' ? `ลด ${p.discountValue}%` : `ลด ${formatTHB(p.discountValue)}`}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatTHB(p.minSpend)}</td>
                <td className="px-4 py-3 text-center tabular-nums">
                  {p.usedCount} / {p.usageLimit || 'ไม่จำกัด'}
                </td>
                <td className="px-4 py-3 text-xs text-[#6E5E54] tabular-nums">
                  {p.startDate} – {p.endDate}
                </td>
                <td className="px-4 py-3 text-xs font-medium">
                  <span className={p.active ? 'text-[#2B603A]' : 'text-[#8C7B70]'}>
                    {p.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="p-1.5 rounded-lg text-[#5C4033] hover:bg-[#F3EDE3] mr-1"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    className="p-1.5 rounded-lg text-[#9C3D3D] hover:bg-[#FDF2F2]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E221B]/50"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-[#E6DDD0] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#2E221B]">
                {editing ? 'แก้ไขโปรโมชั่น' : 'เพิ่มโค้ดโปรโมชั่น'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-[#F3EDE3]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">โค้ดส่วนลด *</label>
                  <input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="WINTER20"
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ชื่อโปรโมชั่น *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#6E5E54] mb-1">รายละเอียด</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ประเภท</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-2 py-2"
                  >
                    <option value="percent">เปอร์เซ็นต์ (%)</option>
                    <option value="fixed">จำนวนเงิน (฿)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">มูลค่าส่วนลด</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-2.5 py-2 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ขั้นต่ำ (฿)</label>
                  <input
                    type="number"
                    min={0}
                    value={minSpend}
                    onChange={(e) => setMinSpend(e.target.value)}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-2.5 py-2 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">จำกัดสิทธิ์</label>
                  <input
                    type="number"
                    min={0}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-2.5 py-2 tabular-nums"
                  />
                </div>
              </div>
              {discountType === 'percent' && (
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ส่วนลดสูงสุด (บาท, เว้นว่างได้)</label>
                  <input
                    type="number"
                    min={0}
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(e.target.value)}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 tabular-nums"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">วันที่เริ่ม</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">วันที่สิ้นสุด</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 tabular-nums"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#5C4033]"
                />
                เปิดใช้งานโปรโมชั่นนี้
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#F0EAE0]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E6DDD0] text-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#5C4033] text-white text-xs font-medium hover:bg-[#493227]"
                >
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Orders & Payments Panel
// ---------------------------------------------------------------------------

export function AdminOrdersPanel({
  token,
  orders,
  onRefresh,
  notify,
}: {
  token: string;
  orders: Order[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.shippingName.toLowerCase().includes(q) ||
      o.customerEmail.toLowerCase().includes(q) ||
      (o.paymentReference || '').toLowerCase().includes(q)
    );
  });

  const updateStatus = async (orderId: string, status: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      notify(`เปลี่ยนสถานะคำสั่งซื้อเป็น "${ORDER_STATUS_LABELS[status]}" แล้ว`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะได้', true);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาเลขที่คำสั่งซื้อ, ชื่อลูกค้า, เลขอ้างอิง..."
          className="w-full sm:max-w-sm rounded-lg border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#4A7B9D] focus:outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#E6DDD0] bg-white px-3 py-2 text-sm focus:outline-none"
        >
          <option value="all">ทุกสถานะ</option>
          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E6DDD0] rounded-xl p-10 text-center text-sm text-[#6E5E54]">
            ไม่พบคำสั่งซื้อตามเงื่อนไขที่เลือก
          </div>
        ) : (
          filtered.map((o) => (
            <div key={o.id} className="bg-white border border-[#E6DDD0] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F0EAE0]">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-[#2E221B] tabular-nums">#{o.orderNumber}</span>
                    <span className="text-[#B9A38E]">·</span>
                    <span className="text-[#54463D]">{o.shippingName}</span>
                    <span className="text-[#B9A38E]">·</span>
                    <span className="text-xs text-[#6E5E54] tabular-nums">
                      {new Date(o.createdAt).toLocaleDateString('th-TH', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-[#6E5E54]">
                    {PAYMENT_METHOD_LABELS[o.paymentMethod]}
                    {o.paymentReference ? ` · อ้างอิง: ${o.paymentReference}` : ' · ยังไม่ระบุเลขอ้างอิง'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-base font-semibold text-[#5C4033] tabular-nums">
                    {formatTHB(o.total)}
                  </span>
                  <select
                    disabled={updatingId === o.id}
                    value={o.status}
                    onChange={(e) => updateStatus(o.id, e.target.value as OrderStatus)}
                    className="rounded-lg border border-[#C9DDE9] bg-[#EBF3F8] px-3 py-1.5 text-xs font-medium text-[#2E221B] focus:outline-none"
                  >
                    {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
                <div className="md:col-span-7 space-y-1">
                  {o.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2 text-[#2E221B]">
                      <span>
                        {item.name} ({item.color}/{item.size}) × {item.quantity}
                      </span>
                      <span className="tabular-nums text-[#6E5E54]">{formatTHB(item.lineTotal)}</span>
                    </div>
                  ))}
                  {o.discountAmount > 0 && (
                    <p className="text-[#38617D]">
                      ใช้โค้ด {o.promotionCode} ลด -{formatTHB(o.discountAmount)}
                    </p>
                  )}
                </div>
                <div className="md:col-span-5 text-[#6E5E54] space-y-1">
                  <p className="font-medium text-[#2E221B]">ที่อยู่จัดส่ง</p>
                  <p>
                    {o.shippingAddress} {o.shippingPostalCode}
                  </p>
                  <p className="tabular-nums">โทร {o.shippingPhone}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Members Panel
// ---------------------------------------------------------------------------

export type AdminMemberRow = PublicUser & { orderCount: number; totalSpent: number };

export function AdminMembersPanel({
  token,
  members,
  onRefresh,
  notify,
}: {
  token: string;
  members: AdminMemberRow[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMemberRow | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setPassword('');
    setModalOpen(true);
  };

  const openEdit = (m: AdminMemberRow) => {
    setEditing(m);
    setName(m.name);
    setEmail(m.email);
    setPhone(m.phone);
    setAddress(m.address);
    setPassword('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/api/admin/members/${editing.id}`, {
          method: 'PATCH',
          token,
          body: { name, phone, address, newPassword: password },
        });
        notify('อัปเดตข้อมูลสมาชิกแล้ว');
      } else {
        await apiRequest('/api/admin/members', {
          method: 'POST',
          token,
          body: { name, email, phone, address, password },
        });
        notify('เพิ่มสมาชิกใหม่แล้ว');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสมาชิกได้', true);
    }
  };

  const handleDelete = async (m: AdminMemberRow) => {
    try {
      await apiRequest(`/api/admin/members/${m.id}`, { method: 'DELETE', token });
      notify(`ลบบัญชีสมาชิก "${m.name}" แล้ว`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถลบสมาชิกได้', true);
    }
  };

  const filtered = members.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อ อีเมล หรือเบอร์โทรสมาชิก..."
          className="w-full sm:max-w-xs rounded-lg border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#4A7B9D] focus:outline-none"
        />
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227]"
        >
          <Plus className="w-4 h-4" />
          เพิ่มสมาชิกใหม่
        </button>
      </div>

      <div className="bg-white border border-[#E6DDD0] rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-[#FAF8F4] border-b border-[#E6DDD0] text-xs text-[#6E5E54]">
            <tr>
              <th className="text-left font-medium px-4 py-3">ชื่อสมาชิก</th>
              <th className="text-left font-medium px-4 py-3">อีเมล</th>
              <th className="text-left font-medium px-4 py-3">เบอร์โทร</th>
              <th className="text-center font-medium px-4 py-3">คำสั่งซื้อ</th>
              <th className="text-right font-medium px-4 py-3">ยอดสะสม</th>
              <th className="text-right font-medium px-4 py-3">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE0]">
            {filtered.map((m) => (
              <tr key={m.id} className="hover:bg-[#FAF8F4]/60">
                <td className="px-4 py-3 font-medium text-[#2E221B]">{m.name}</td>
                <td className="px-4 py-3 text-xs text-[#6E5E54]">{m.email}</td>
                <td className="px-4 py-3 text-xs text-[#54463D] tabular-nums">{m.phone}</td>
                <td className="px-4 py-3 text-center tabular-nums">{m.orderCount}</td>
                <td className="px-4 py-3 text-right font-medium text-[#5C4033] tabular-nums">
                  {formatTHB(m.totalSpent)}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEdit(m)}
                    className="p-1.5 rounded-lg text-[#5C4033] hover:bg-[#F3EDE3] mr-1"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(m)}
                    className="p-1.5 rounded-lg text-[#9C3D3D] hover:bg-[#FDF2F2]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E221B]/50"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-[#E6DDD0] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#2E221B]">
                {editing ? 'แก้ไขข้อมูลสมาชิก' : 'เพิ่มสมาชิกใหม่'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-[#F3EDE3]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-[#6E5E54] mb-1">ชื่อ-นามสกุล *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6E5E54] mb-1">อีเมล *</label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editing)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6E5E54] mb-1">เบอร์โทรศัพท์ *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6E5E54] mb-1">ที่อยู่</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6E5E54] mb-1">
                  {editing ? 'ตั้งรหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)' : 'รหัสผ่าน *'}
                </label>
                <input
                  type="password"
                  required={!editing}
                  minLength={editing ? 0 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#F0EAE0]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E6DDD0] text-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#5C4033] text-white text-xs font-medium hover:bg-[#493227]"
                >
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
