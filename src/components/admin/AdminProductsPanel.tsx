import { useState } from 'react';
import { Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatTHB, type Category, type Product } from '../../types';
import { SafeImage } from '../BrandMark';

const STUDIO_IMAGES = [
  { label: 'ฮู้ดครีม', url: '/src/assets/images/product_hoodie_cream_1798423091204.jpg' },
  { label: 'ไหมพรมโกโก้', url: '/src/assets/images/product_knit_brown_1798423088090.jpg' },
  { label: 'โค้ทคาเมล', url: '/src/assets/images/product_coat_camel_1798423091438.jpg' },
  { label: 'แจ็กเก็ตฟ้าไอซ์', url: '/src/assets/images/product_jacket_lightblue_1798423092956.jpg' },
  { label: 'คาร์ดิแกนฟ้าอ่อน', url: '/src/assets/images/product_cardigan_blue_1798423092990.jpg' },
  { label: 'คอลเลกชันโค้ทครีม', url: '/src/assets/images/hero_winter_collection_1798423089565.jpg' },
];

interface AdminProductsPanelProps {
  token: string;
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

interface ProductFormState {
  sku: string;
  name: string;
  categoryId: string;
  price: string;
  compareAtPrice: string;
  description: string;
  material: string;
  care: string;
  imageUrl: string;
  colorsText: string;
  sizesText: string;
  stock: string;
  featured: boolean;
  bestseller: boolean;
  isNew: boolean;
  active: boolean;
}

const DEFAULT_FORM: ProductFormState = {
  sku: '',
  name: '',
  categoryId: '',
  price: '',
  compareAtPrice: '',
  description: '',
  material: '',
  care: '',
  imageUrl: STUDIO_IMAGES[0].url,
  colorsText: 'ครีมนม:#F2EBE0, น้ำตาลโกโก้:#6E4C3B',
  sizesText: 'S, M, L, XL',
  stock: '10',
  featured: true,
  bestseller: false,
  isNew: true,
  active: true,
};

function parseColors(text: string): { name: string; hex: string }[] {
  const parts = text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const parsed = parts.map((p) => {
    const [name, hex] = p.split(':').map((x) => x.trim());
    const validHex = /^#[0-9a-fA-F]{6}$/.test(hex || '') ? hex : '#E6DDD0';
    return { name: name || 'มาตรฐาน', hex: validHex };
  });
  return parsed.length > 0 ? parsed : [{ name: 'ครีม', hex: '#F2EBE0' }];
}

export function AdminProductsPanel({
  token,
  products,
  categories,
  onRefresh,
  notify,
}: AdminProductsPanelProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...DEFAULT_FORM, categoryId: categories[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      sku: p.sku,
      name: p.name,
      categoryId: p.categoryId,
      price: String(p.price),
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
      description: p.description,
      material: p.material,
      care: p.care,
      imageUrl: p.imageUrl,
      colorsText: p.colors.map((c) => `${c.name}:${c.hex}`).join(', '),
      sizesText: p.sizes.join(', '),
      stock: String(p.stock),
      featured: p.featured,
      bestseller: p.bestseller,
      isNew: p.isNew,
      active: p.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        sku: form.sku.trim(),
        name: form.name.trim(),
        categoryId: form.categoryId,
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        description: form.description.trim(),
        material: form.material.trim(),
        care: form.care.trim(),
        imageUrl: form.imageUrl.trim(),
        colors: parseColors(form.colorsText),
        sizes: form.sizesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        stock: Math.max(0, Math.floor(Number(form.stock) || 0)),
        featured: form.featured,
        bestseller: form.bestseller,
        isNew: form.isNew,
        active: form.active,
      };
      if (editing) {
        await apiRequest(`/api/admin/products/${editing.id}`, {
          method: 'PATCH',
          token,
          body: payload,
        });
        notify('แก้ไขรายละเอียดสินค้าเรียบร้อยแล้ว');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          token,
          body: payload,
        });
        notify('เพิ่มสินค้าใหม่เรียบร้อยแล้ว');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถบันทึกสินค้าได้', true);
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustStock = async (product: Product, delta: number) => {
    try {
      await apiRequest(`/api/admin/products/${product.id}/stock`, {
        method: 'PATCH',
        token,
        body: { delta },
      });
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถปรับจำนวนสต็อกได้', true);
    }
  };

  const handleDelete = async (product: Product) => {
    try {
      await apiRequest(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
        token,
      });
      notify(`ลบสินค้า "${product.name}" แล้ว`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถลบสินค้าได้', true);
    }
  };

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
  });

  const catName = (id: string) => categories.find((c) => c.id === id)?.name || '-';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อสินค้า หรือรหัส SKU..."
          className="w-full sm:max-w-xs rounded-lg border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#4A7B9D] focus:outline-none"
        />
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          เพิ่มสินค้าใหม่
        </button>
      </div>

      <div className="bg-white border border-[#E6DDD0] rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[780px]">
          <thead className="bg-[#FAF8F4] border-b border-[#E6DDD0] text-xs text-[#6E5E54]">
            <tr>
              <th className="text-left font-medium px-4 py-3">สินค้า</th>
              <th className="text-left font-medium px-4 py-3">หมวดหมู่</th>
              <th className="text-right font-medium px-4 py-3">ราคา</th>
              <th className="text-center font-medium px-4 py-3">คงเหลือ</th>
              <th className="text-left font-medium px-4 py-3">สถานะ</th>
              <th className="text-right font-medium px-4 py-3">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE0]">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-[#FAF8F4]/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <SafeImage
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-12 h-10 rounded-lg object-cover bg-[#F3EDE3] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-[#2E221B] truncate max-w-[230px]">{p.name}</p>
                      <p className="text-xs text-[#8C7B70] tabular-nums">{p.sku}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-[#54463D]">{catName(p.categoryId)}</td>
                <td className="px-4 py-3 text-right font-medium text-[#5C4033] tabular-nums">
                  {formatTHB(p.price)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      aria-label="ลดสต็อก"
                      disabled={p.stock <= 0}
                      onClick={() => handleAdjustStock(p, -1)}
                      className="w-7 h-7 rounded border border-[#E6DDD0] flex items-center justify-center hover:bg-[#F3EDE3] disabled:opacity-40"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span
                      className={`w-10 text-center font-medium tabular-nums ${
                        p.stock <= 5 ? 'text-[#9C3D3D]' : 'text-[#2E221B]'
                      }`}
                    >
                      {p.stock}
                    </span>
                    <button
                      type="button"
                      aria-label="เพิ่มสต็อก"
                      onClick={() => handleAdjustStock(p, 1)}
                      className="w-7 h-7 rounded border border-[#E6DDD0] flex items-center justify-center hover:bg-[#F3EDE3]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <span
                    className={`font-medium ${
                      p.active ? 'text-[#2B603A]' : 'text-[#8C7B70]'
                    }`}
                  >
                    {p.active ? 'เปิดขาย' : 'ซ่อนสินค้า'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    aria-label="แก้ไขสินค้า"
                    className="p-1.5 rounded-lg text-[#5C4033] hover:bg-[#F3EDE3] mr-1"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    aria-label="ลบสินค้า"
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

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E221B]/50"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E6DDD0] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#2E221B]">
                {editing ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F3EDE3]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">รหัส SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="SS-KN-007"
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#6E5E54] mb-1">ชื่อสินค้า *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs text-[#6E5E54] mb-1">หมวดหมู่ *</label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-2.5 py-2 focus:bg-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ราคา (บาท) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 tabular-nums focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ราคาเต็ม (ก่อนลด)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.compareAtPrice}
                    onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 tabular-nums focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">คงเหลือ (ชิ้น) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 tabular-nums focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#6E5E54] mb-1">รายละเอียดสินค้า *</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 focus:bg-white focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">สี (ชื่อ:#HEX คั่นด้วยลูกน้ำ)</label>
                  <input
                    value={form.colorsText}
                    onChange={(e) => setForm({ ...form, colorsText: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">ขนาด (คั่นด้วยลูกน้ำ)</label>
                  <input
                    value={form.sizesText}
                    onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">เนื้อผ้า / วัสดุ</label>
                  <input
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6E5E54] mb-1">คำแนะนำการดูแล</label>
                  <input
                    value={form.care}
                    onChange={(e) => setForm({ ...form, care: e.target.value })}
                    className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#6E5E54] mb-1.5">รูปภาพสินค้า (URL หรือเลือกจากคลังสตูดิโอ)</label>
                <input
                  required
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3 py-2 text-xs mb-2 focus:bg-white focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {STUDIO_IMAGES.map((img) => (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => setForm({ ...form, imageUrl: img.url })}
                      className={`px-2.5 py-1 text-[11px] rounded border ${
                        form.imageUrl === img.url
                          ? 'border-[#5C4033] bg-[#F3EDE3] text-[#2E221B]'
                          : 'border-[#E6DDD0] text-[#6E5E54]'
                      }`}
                    >
                      {img.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#2E221B]">
                {[
                  { key: 'featured' as const, label: 'สินค้าแนะนำ' },
                  { key: 'bestseller' as const, label: 'สินค้าขายดี' },
                  { key: 'isNew' as const, label: 'สินค้าใหม่' },
                  { key: 'active' as const, label: 'เปิดจำหน่าย' },
                ].map((flag) => (
                  <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form[flag.key]}
                      onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                      className="accent-[#5C4033]"
                    />
                    {flag.label}
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-[#F0EAE0]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E6DDD0] text-xs font-medium text-[#6E5E54] hover:bg-[#FAF8F4]"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#5C4033] text-white text-xs font-medium hover:bg-[#493227] disabled:opacity-50"
                >
                  {saving ? 'กำลังบันทึก...' : 'บันทึกสินค้า'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
