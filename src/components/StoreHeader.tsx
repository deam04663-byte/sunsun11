import { useState } from 'react';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import type { PublicUser } from '../types';
import { SunsunLogoMark } from './BrandMark';

interface StoreHeaderProps {
  user: PublicUser | null;
  cartCount: number;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  onNavigateHome: () => void;
  onNavigateSection: (sectionId: string) => void;
  onNavigateAccount: () => void;
  showPromoBanner: boolean;
  onDismissBanner: () => void;
  bannerText: string;
}

export function StoreHeader({
  user,
  cartCount,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onOpenCart,
  onOpenAuth,
  onNavigateHome,
  onNavigateSection,
  onNavigateAccount,
  showPromoBanner,
  onDismissBanner,
  bannerText,
}: StoreHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'หน้าหลัก', action: onNavigateHome },
    { label: 'สินค้า', action: () => onNavigateSection('catalog') },
    { label: 'โปรโมชั่น', action: () => onNavigateSection('promotions') },
    { label: 'เกี่ยวกับเรา', action: () => onNavigateSection('about') },
    { label: 'ติดต่อเรา', action: () => onNavigateSection('contact') },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
    setSearchOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E6DDD0]">
      {showPromoBanner && (
        <div className="bg-[#EBF3F8] border-b border-[#C9DDE9] text-[#2E221B] h-9 px-4 flex items-center justify-center relative text-xs">
          <p className="truncate pr-7 text-center font-medium">{bannerText}</p>
          <button
            type="button"
            onClick={onDismissBanner}
            aria-label="ปิดแถบประกาศ"
            className="absolute right-3 p-1 text-[#4A7B9D] hover:text-[#2E221B] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Zone Top Bar Contract */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={onNavigateHome}
          className="flex items-center gap-2.5 text-[#2E221B] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
        >
          <SunsunLogoMark className="w-7 h-7 shrink-0" />
          <span className="text-xl font-semibold tracking-tight">ซันซัน</span>
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6E5E54]" aria-label="เมนูหลัก">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className="hover:text-[#5C4033] transition-colors whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-0 after:h-[1.5px] after:bg-[#5C4033] hover:after:w-full after:transition-all"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Essential commerce actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="ค้นหาสินค้า"
            className="h-10 w-10 flex items-center justify-center rounded-lg text-[#5C4033] hover:bg-[#F3EDE3] transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={user ? onNavigateAccount : onOpenAuth}
            className="h-10 px-3 flex items-center gap-2 rounded-lg text-sm font-medium text-[#5C4033] hover:bg-[#F3EDE3] transition-colors whitespace-nowrap shrink-0"
          >
            <User className="w-[18px] h-[18px] shrink-0" />
            <span className="hidden sm:inline max-w-[110px] truncate">
              {user ? user.name.split(' ')[0] : 'เข้าสู่ระบบ'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`ตะกร้าสินค้า ${cartCount} รายการ`}
            className="h-10 px-3 flex items-center gap-2 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-[17px] h-[17px] shrink-0" />
            <span className="tabular-nums">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="เปิดเมนู"
            className="md:hidden h-10 w-10 flex items-center justify-center rounded-lg text-[#5C4033] hover:bg-[#F3EDE3] transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E6DDD0] bg-[#FAF8F4]">
          <form onSubmit={handleSubmit} className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2">
            <Search className="w-4 h-4 text-[#6E5E54] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหาเสื้อฮู้ด, เสื้อไหมพรม, เสื้อโค้ท, แจ็กเก็ต..."
              autoFocus
              className="flex-1 bg-white border border-[#E6DDD0] rounded-lg px-3.5 py-2 text-sm text-[#2E221B] placeholder:text-[#9A8B81] focus:border-[#4A7B9D] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#5C4033] text-white text-sm font-medium rounded-lg hover:bg-[#493227] transition-colors whitespace-nowrap shrink-0"
            >
              ค้นหา
            </button>
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="px-3 py-2 text-xs text-[#6E5E54] hover:text-[#2E221B] whitespace-nowrap"
              >
                ล้าง
              </button>
            )}
          </form>
        </div>
      )}

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <nav className="md:hidden border-t border-[#E6DDD0] bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                item.action();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#2E221B] hover:bg-[#F3EDE3] transition-colors"
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
