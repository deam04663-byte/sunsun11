import { Lock, Mail, MapPin, Phone, Clock } from 'lucide-react';
import type { Category, StoreInfo } from '../types';
import { SunsunLogoMark } from './BrandMark';

interface StoreFooterProps {
  storeInfo: StoreInfo | null;
  categories: Category[];
  onSelectCategory: (categoryId: string) => void;
  onNavigateAdmin: () => void;
  onNavigateAccount: () => void;
}

export function StoreFooter({
  storeInfo,
  categories,
  onSelectCategory,
  onNavigateAdmin,
  onNavigateAccount,
}: StoreFooterProps) {
  return (
    <footer id="contact" className="bg-[#2E221B] text-[#F3EDE3] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand Info */}
        <div className="md:col-span-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <SunsunLogoMark className="w-8 h-8" />
            <div>
              <p className="text-xl font-semibold text-white leading-tight">
                {storeInfo?.brandName || 'ซันซัน'}
              </p>
              <p className="font-display text-sm tracking-wide text-[#C9DDE9]">
                {storeInfo?.englishName || 'Sunsun'} Winter Atelier
              </p>
            </div>
          </div>
          <p className="text-sm text-[#D7CCC2] leading-relaxed max-w-sm">
            {storeInfo?.tagline ||
              'คัดสรรเสื้อกันหนาวคุณภาพดี โทนสีขาว ครีม น้ำตาล และฟ้าอ่อน ให้สัมผัสอบอุ่นและสวมใส่สบายในทุกฤดูกาล'}
          </p>
        </div>

        {/* Categories */}
        <div className="md:col-span-2 space-y-3">
          <h3 className="text-sm font-semibold text-white">หมวดหมู่สินค้า</h3>
          <ul className="space-y-2 text-sm text-[#D7CCC2]">
            {categories.map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="hover:text-white transition-colors"
                >
                  {cat.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact */}
        <div className="md:col-span-4 space-y-3">
          <h3 className="text-sm font-semibold text-white">ติดต่อร้านซันซัน</h3>
          <ul className="space-y-2.5 text-sm text-[#D7CCC2]">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#A8C9DF]" />
              <span>{storeInfo?.contact.address || '88/12 ถนนนิมมานเหมินท์ เชียงใหม่ 50200'}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 shrink-0 text-[#A8C9DF]" />
              <span className="tabular-nums">{storeInfo?.contact.phone || '02-480-1924'}</span>
              <span className="text-[#9E8E82]">·</span>
              <span>LINE: {storeInfo?.contact.lineId || '@sunsun.winter'}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 shrink-0 text-[#A8C9DF]" />
              <span>{storeInfo?.contact.email || 'hello@sunsun-winter.example'}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 shrink-0 text-[#A8C9DF]" />
              <span>{storeInfo?.contact.hours || 'จันทร์ – อาทิตย์ · 09:00 – 20:00 น.'}</span>
            </li>
          </ul>
        </div>

        {/* Member & Admin links */}
        <div className="md:col-span-2 space-y-3">
          <h3 className="text-sm font-semibold text-white">บริการลูกค้า</h3>
          <ul className="space-y-2 text-sm text-[#D7CCC2]">
            <li>
              <button type="button" onClick={onNavigateAccount} className="hover:text-white transition-colors">
                บัญชีสมาชิกและคำสั่งซื้อ
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onSelectCategory('all')} className="hover:text-white transition-colors">
                สินค้าทั้งหมด
              </button>
            </li>
            <li className="pt-2 border-t border-[#4A3B31]">
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="inline-flex items-center gap-1.5 text-xs text-[#C9DDE9] hover:text-white transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                สำหรับผู้ดูแลร้าน
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#4A3B31]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#BFAEA2]">
          <p>© {new Date().getFullYear()} ซันซัน (Sunsun Winter Store) สงวนลิขสิทธิ์</p>
          <p>จัดส่งทั่วประเทศไทย · ส่งฟรีเมื่อซื้อครบ ฿{(storeInfo?.freeShippingThreshold || 1500).toLocaleString('th-TH')}</p>
        </div>
      </div>
    </footer>
  );
}
