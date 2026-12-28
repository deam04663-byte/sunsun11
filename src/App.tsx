import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Search, Snowflake, Sparkles, Truck, ShieldCheck } from 'lucide-react';
import { apiRequest } from './lib/api';
import {
  formatTHB,
  type CartItem,
  type Category,
  type Order,
  type Product,
  type Promotion,
  type PublicUser,
  type StoreInfo,
} from './types';
import { SafeImage } from './components/BrandMark';
import { StoreHeader } from './components/StoreHeader';
import { StoreFooter } from './components/StoreFooter';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { MemberAuthModal } from './components/MemberAuthModal';
import { MemberAccountView } from './components/MemberAccountView';
import { AdminPortal } from './components/admin/AdminPortal';

type RouteView = 'home' | 'account' | 'admin';
type TagFilter = 'all' | 'featured' | 'bestseller' | 'new';

const HERO_BANNER_SRC = '/src/assets/images/hero_winter_collection_1798423089565.jpg';

function readRouteFromHash(): RouteView {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('/admin')) return 'admin';
  if (hash.startsWith('/account')) return 'account';
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => readRouteFromHash());

  // Storefront data from unified server DB
  const [storeInfo, setStoreInfo] = useState<StoreInfo | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);

  // Separate Auth Sessions kept strictly in React memory
  const [memberToken, setMemberToken] = useState<string | null>(null);
  const [memberUser, setMemberUser] = useState<PublicUser | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<PublicUser | null>(null);

  // Shopping state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoTitle, setPromoTitle] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Filter & UI state
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<TagFilter>('all');
  const [sortBy, setSortBy] = useState<string>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPromoBanner, setShowPromoBanner] = useState(true);

  // Modals / Drawers
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authHint, setAuthHint] = useState<string | null>(null);
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const navigate = useCallback((next: RouteView) => {
    const hash = next === 'home' ? '#/' : next === 'account' ? '#/account' : '#/admin';
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const loadStoreData = useCallback(async () => {
    try {
      const [info, cats, prods, promos] = await Promise.all([
        apiRequest<StoreInfo>('/api/store'),
        apiRequest<Category[]>('/api/categories'),
        apiRequest<Product[]>('/api/products'),
        apiRequest<Promotion[]>('/api/promotions'),
      ]);
      setStoreInfo(info);
      setCategories(cats);
      setProducts(prods);
      setPromotions(promos);
    } catch {
      // Keep UI graceful if request fails momentarily
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  // Persist member cart edits to backend database
  const syncMemberCart = useCallback(
    async (nextCart: CartItem[]) => {
      if (!memberToken) return;
      try {
        await apiRequest<CartItem[]>('/api/cart', {
          method: 'PUT',
          token: memberToken,
          body: { items: nextCart },
        });
      } catch {
        // Ignore transient sync error
      }
    },
    [memberToken]
  );

  // Filtered products
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => p.active);
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categoryId === selectedCategory);
    }
    if (tagFilter === 'featured') list = list.filter((p) => p.featured);
    else if (tagFilter === 'bestseller') list = list.filter((p) => p.bestseller);
    else if (tagFilter === 'new') list = list.filter((p) => p.isNew);
    if (q) {
      list = list.filter((p) => {
        const catName = categories.find((c) => c.id === p.categoryId)?.name || '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          catName.toLowerCase().includes(q)
        );
      });
    }
    const copy = [...list];
    if (sortBy === 'price_asc') copy.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') copy.sort((a, b) => b.price - a.price);
    else if (sortBy === 'newest') copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else copy.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestseller) - Number(a.bestseller));
    return copy;
  }, [products, categories, selectedCategory, tagFilter, searchQuery, sortBy]);

  const cartCount = useMemo(() => cart.reduce((s, item) => s + item.quantity, 0), [cart]);

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const p = products.find((prod) => prod.id === item.productId);
        return sum + (p ? p.price * item.quantity : 0);
      }, 0),
    [cart, products]
  );

  // Re-validate active promo if cart subtotal changes
  useEffect(() => {
    if (!promoCode) return;
    if (cartSubtotal <= 0) {
      setPromoCode('');
      setPromoDiscount(0);
      setPromoTitle(null);
      setPromoError(null);
      return;
    }
    apiRequest<{ code: string; title: string; discountAmount: number }>('/api/promotions/validate', {
      method: 'POST',
      body: { code: promoCode, subtotal: cartSubtotal },
    })
      .then((res) => {
        setPromoDiscount(res.discountAmount);
        setPromoTitle(res.title);
        setPromoError(null);
      })
      .catch((err) => {
        setPromoDiscount(0);
        setPromoTitle(null);
        setPromoError(err instanceof Error ? err.message : 'ไม่สามารถใช้โค้ดส่วนลดได้');
      });
  }, [cartSubtotal, promoCode]);

  const handleAddToCart = (product: Product, color: string, size: string, qty: number, openDrawer = true) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.color === color && i.size === size
      );
      let next: CartItem[];
      if (idx >= 0) {
        next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(product.stock, next[idx].quantity + qty),
        };
      } else {
        next = [...prev, { productId: product.id, color, size, quantity: Math.min(product.stock, qty) }];
      }
      syncMemberCart(next);
      return next;
    });
    setActiveProduct(null);
    if (openDrawer) setCartOpen(true);
    showToast(`เพิ่ม "${product.name}" ลงตะกร้าแล้ว`);
  };

  const handleQuickAdd = (product: Product) => {
    handleAddToCart(
      product,
      product.colors[0]?.name || 'มาตรฐาน',
      product.sizes[0] || 'M',
      1,
      true
    );
  };

  const handleBuyNow = (product: Product, color: string, size: string, qty: number) => {
    handleAddToCart(product, color, size, qty, false);
    if (!memberUser || !memberToken) {
      setAuthHint('กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนดำเนินการสั่งซื้อสินค้า');
      setPendingCheckoutAfterAuth(true);
      setAuthModalOpen(true);
    } else {
      setCheckoutOpen(true);
    }
  };

  const handleUpdateCartQty = (productId: string, color: string, size: string, nextQty: number) => {
    setCart((prev) => {
      let next: CartItem[];
      if (nextQty <= 0) {
        next = prev.filter((i) => !(i.productId === productId && i.color === color && i.size === size));
      } else {
        next = prev.map((i) =>
          i.productId === productId && i.color === color && i.size === size
            ? { ...i, quantity: nextQty }
            : i
        );
      }
      syncMemberCart(next);
      return next;
    });
  };

  const handleRemoveCartItem = (productId: string, color: string, size: string) => {
    handleUpdateCartQty(productId, color, size, 0);
  };

  const handleApplyPromo = async (code: string) => {
    setPromoError(null);
    try {
      const res = await apiRequest<{ code: string; title: string; discountAmount: number }>(
        '/api/promotions/validate',
        { method: 'POST', body: { code, subtotal: cartSubtotal } }
      );
      setPromoCode(res.code);
      setPromoTitle(res.title);
      setPromoDiscount(res.discountAmount);
      showToast(`ใช้โค้ดส่วนลด ${res.code} สำเร็จ`);
    } catch (err) {
      setPromoCode('');
      setPromoTitle(null);
      setPromoDiscount(0);
      setPromoError(err instanceof Error ? err.message : 'โค้ดส่วนลดไม่ถูกต้อง');
    }
  };

  const handleClearPromo = () => {
    setPromoCode('');
    setPromoTitle(null);
    setPromoDiscount(0);
    setPromoError(null);
  };

  const handleOpenCheckout = () => {
    setCartOpen(false);
    if (!memberUser || !memberToken) {
      setAuthHint('กรุณาเข้าสู่ระบบหรือสมัครสมาชิกเพื่อดำเนินการสั่งซื้อสินค้าจริง');
      setPendingCheckoutAfterAuth(true);
      setAuthModalOpen(true);
      return;
    }
    setCheckoutOpen(true);
  };

  const handleMemberAuthSuccess = async (token: string, user: PublicUser) => {
    setMemberToken(token);
    setMemberUser(user);
    setAuthModalOpen(false);
    setAuthHint(null);

    // Merge any guest cart items into the database-backed member cart
    try {
      const merged = await apiRequest<CartItem[]>('/api/cart/merge', {
        method: 'POST',
        token,
        body: { items: cart },
      });
      setCart(merged);
    } catch {
      // Keep local cart if merge fails
    }

    showToast(`ยินดีต้อนรับคุณ ${user.name}`);
    if (pendingCheckoutAfterAuth) {
      setPendingCheckoutAfterAuth(false);
      setCheckoutOpen(true);
    }
  };

  const handleMemberLogout = async () => {
    if (memberToken) {
      apiRequest('/api/auth/logout', { method: 'POST', token: memberToken }).catch(() => {});
    }
    setMemberToken(null);
    setMemberUser(null);
    setCart([]);
    handleClearPromo();
    navigate('home');
    showToast('ออกจากระบบเรียบร้อยแล้ว');
  };

  const handleAdminLogin = (token: string, user: PublicUser) => {
    setAdminToken(token);
    setAdminUser(user);
  };

  const handleAdminLogout = async () => {
    if (adminToken) {
      apiRequest('/api/auth/logout', { method: 'POST', token: adminToken }).catch(() => {});
    }
    setAdminToken(null);
    setAdminUser(null);
    navigate('home');
  };

  const handleOrderSuccess = async (_order: Order) => {
    setCart([]);
    handleClearPromo();
    await loadStoreData();
  };

  const scrollToSection = (sectionId: string) => {
    if (route !== 'home') {
      navigate('home');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectCategoryFromFooter = (categoryId: string) => {
    setSelectedCategory(categoryId);
    setTagFilter('all');
    scrollToSection('catalog');
  };

  const handleCopyPromoCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setPromoCode(code);
    showToast(`คัดลอกโค้ด ${code} แล้ว`);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const getCategoryName = (categoryId: string) =>
    categories.find((c) => c.id === categoryId)?.name || 'เสื้อกันหนาว';

  // Dedicated Admin Portal Route
  if (route === 'admin') {
    return (
      <AdminPortal
        adminToken={adminToken}
        adminUser={adminUser}
        onAdminLogin={handleAdminLogin}
        onAdminLogout={handleAdminLogout}
        onBackToStore={() => navigate('home')}
        onStoreDataChanged={loadStoreData}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#2E221B]">
      <StoreHeader
        user={memberUser}
        cartCount={cartCount}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={() => scrollToSection('catalog')}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => {
          setAuthHint(null);
          setPendingCheckoutAfterAuth(false);
          setAuthModalOpen(true);
        }}
        onNavigateHome={() => navigate('home')}
        onNavigateSection={scrollToSection}
        onNavigateAccount={() => {
          if (memberUser) navigate('account');
          else setAuthModalOpen(true);
        }}
        showPromoBanner={showPromoBanner}
        onDismissBanner={() => setShowPromoBanner(false)}
        bannerText={`Winter Collection 2026 · ส่งฟรีเมื่อซื้อครบ ${formatTHB(storeInfo?.freeShippingThreshold || 1500)} · ใช้โค้ด WINTER15 ลดสูงสุด 15%`}
      />

      {route === 'account' && memberUser && memberToken ? (
        <MemberAccountView
          user={memberUser}
          token={memberToken}
          onBack={() => navigate('home')}
          onLogout={handleMemberLogout}
          onProfileUpdated={setMemberUser}
        />
      ) : (
        <main className="flex-1">
          {/* 1. Storefront Hero Banner */}
          <section className="relative bg-[#F3EDE3] overflow-hidden border-b border-[#E6DDD0]">
            <div className="max-w-7xl mx-auto relative min-h-[460px] lg:min-h-[560px] flex items-center">
              {/* Background photography positioned cleanly */}
              <div className="absolute inset-0">
                <SafeImage
                  src={HERO_BANNER_SRC}
                  alt="คอลเลกชันเสื้อกันหนาวซันซัน Winter Collection"
                  className="w-full h-full object-cover object-[72%_28%]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#FAF8F4]/95 via-[#FAF8F4]/80 to-[#FAF8F4]/10 md:via-[#FAF8F4]/55" />
              </div>

              {/* Hero Copy */}
              <div className="relative z-10 px-4 sm:px-6 lg:px-8 py-16 max-w-xl">
                <p className="font-display text-lg sm:text-xl italic text-[#4A7B9D] mb-2">
                  Winter Collection 2026
                </p>
                <h1 className="text-3xl sm:text-5xl font-semibold text-[#2E221B] leading-[1.18] tracking-tight mb-4 [text-wrap:balance]">
                  ความอบอุ่นที่นุ่มนวล จากซันซันสำหรับฤดูหนาวนี้
                </h1>
                <p className="text-sm sm:text-base text-[#54463D] leading-relaxed mb-7 max-w-md">
                  คัดสรรเสื้อฮู้ด เสื้อไหมพรม เสื้อโค้ทผ้าวูล และเสื้อแจ็กเก็ตโทนสีขาว ครีม น้ำตาล และฟ้าอ่อน ให้คุณสวมใส่สบายในทุกอากาศหนาว
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection('catalog')}
                    className="h-12 px-6 inline-flex items-center gap-2 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] transition-colors whitespace-nowrap"
                  >
                    เลือกชมสินค้า
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('promotions')}
                    className="h-12 px-5 rounded-lg border border-[#5C4033]/35 bg-white/80 backdrop-blur-xs text-[#5C4033] text-sm font-medium hover:bg-white transition-colors whitespace-nowrap"
                  >
                    ดูโปรโมชั่นพิเศษ
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Featured Collection / Catalog Grid */}
          <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-medium text-[#4A7B9D] mb-1">คอลเลกชันประจำฤดูกาล</p>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#2E221B]">
                  เลือกซื้อเสื้อกันหนาวทั้งหมด
                </h2>
              </div>

              {/* Search & Sort Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="w-4 h-4 text-[#8C7B70] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาชื่อสินค้า..."
                    className="w-full sm:w-52 pl-9 pr-3 py-2 rounded-lg border border-[#E6DDD0] bg-white text-sm text-[#2E221B] placeholder:text-[#9A8B81] focus:border-[#4A7B9D] focus:outline-none"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="เรียงลำดับสินค้า"
                  className="py-2 px-3 rounded-lg border border-[#E6DDD0] bg-white text-sm text-[#2E221B] focus:border-[#4A7B9D] focus:outline-none"
                >
                  <option value="featured">แนะนำ</option>
                  <option value="newest">สินค้าใหม่ล่าสุด</option>
                  <option value="price_asc">ราคาต่ำ – สูง</option>
                  <option value="price_desc">ราคาสูง – ต่ำ</option>
                </select>
              </div>
            </div>

            {/* Category & Tag Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E6DDD0]">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    selectedCategory === 'all'
                      ? 'bg-[#5C4033] text-white'
                      : 'bg-white border border-[#E6DDD0] text-[#54463D] hover:bg-[#F3EDE3]'
                  }`}
                >
                  ทั้งหมด
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      selectedCategory === cat.id
                        ? 'bg-[#5C4033] text-white'
                        : 'bg-white border border-[#E6DDD0] text-[#54463D] hover:bg-[#F3EDE3]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* Segmented Collection Tag */}
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3EDE3] self-start sm:self-auto">
                {[
                  { id: 'all' as const, label: 'ทุกรุ่น' },
                  { id: 'featured' as const, label: 'แนะนำ' },
                  { id: 'bestseller' as const, label: 'ขายดี' },
                  { id: 'new' as const, label: 'มาใหม่' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTagFilter(t.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      tagFilter === t.id
                        ? 'bg-white text-[#2E221B] shadow-sm'
                        : 'text-[#6E5E54] hover:text-[#2E221B]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingStore ? (
              <div className="py-20 text-center text-sm text-[#6E5E54]">กำลังโหลดรายการสินค้า...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-16 text-center bg-white rounded-xl border border-[#E6DDD0]">
                <p className="text-base font-medium text-[#2E221B] mb-1">ไม่พบสินค้าที่ตรงกับคำค้นหา</p>
                <p className="text-sm text-[#6E5E54] mb-4">ลองเปลี่ยนคำค้นหาหรือเลือกดูหมวดหมู่ทั้งหมด</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                    setTagFilter('all');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#5C4033] text-white text-xs font-medium hover:bg-[#493227]"
                >
                  แสดงสินค้าทั้งหมด
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categoryName={getCategoryName(product.categoryId)}
                    onViewDetail={setActiveProduct}
                    onQuickAdd={handleQuickAdd}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 3. Store Promotions Section */}
          <section id="promotions" className="bg-[#EBF3F8] border-y border-[#C9DDE9] py-14">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="mb-8">
                <p className="text-xs font-medium text-[#38617D] mb-1">สิทธิพิเศษประจำฤดูหนาว</p>
                <h2 className="text-2xl font-semibold text-[#2E221B]">โปรโมชั่นและโค้ดส่วนลด</h2>
              </div>

              {promotions.length === 0 ? (
                <p className="text-sm text-[#54463D]">ขณะนี้ยังไม่มีโค้ดส่วนลดที่เปิดใช้งาน</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {promotions.map((promo) => (
                    <div
                      key={promo.id}
                      className="bg-white rounded-xl border border-[#C9DDE9] p-6 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-[#4A7B9D] font-medium mb-1">
                          {promo.discountType === 'percent'
                            ? `ส่วนลด ${promo.discountValue}%`
                            : `ส่วนลด ${formatTHB(promo.discountValue)}`}
                        </p>
                        <h3 className="text-base font-semibold text-[#2E221B] mb-1">{promo.title}</h3>
                        <p className="text-xs text-[#6E5E54] leading-relaxed">{promo.description}</p>
                      </div>

                      <div className="pt-4 border-t border-[#F0EAE0] flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-[#8C7B70]">โค้ดส่วนลด</p>
                          <p className="text-sm font-semibold text-[#5C4033] tracking-wide">
                            {promo.code}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyPromoCode(promo.code)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9DDE9] bg-[#EBF3F8] text-xs font-medium text-[#38617D] hover:bg-[#DDEBF3] transition-colors whitespace-nowrap"
                        >
                          {copiedCode === promo.code ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              คัดลอกแล้ว
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              คัดลอกโค้ด
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 4. About / Story & Promises */}
          <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="bg-white rounded-2xl border border-[#E6DDD0] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-medium text-[#4A7B9D]">เกี่ยวกับแบรนด์ซันซัน</p>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#2E221B] leading-snug">
                  ออกแบบเพื่อความอบอุ่นที่สวมใส่ได้ทุกวัน
                </h2>
                <p className="text-sm text-[#54463D] leading-relaxed">
                  ซันซัน (Sunsun) เชื่อว่าเสื้อกันหนาวที่ดีต้องให้ความอบอุ่นสบายตัวโดยไม่เทอะทะ เราเลือกใช้ผ้าคอตตอนฟลีซ เมอริโนวูล และฉนวนกันหนาวน้ำหนักเบา คุมโทนสีขาว ครีม น้ำตาล และฟ้าอ่อน ที่จับคู่กันได้อย่างลงตัวในทุกทริปหน้าหนาว
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {[
                  {
                    icon: Snowflake,
                    title: 'กันหนาวได้จริง',
                    desc: 'คัดสรรเส้นใยที่กักเก็บความอุ่นและระบายอากาศได้ดี ไม่อึดอัดตลอดวัน',
                  },
                  {
                    icon: Sparkles,
                    title: 'งานตัดเย็บประณีต',
                    desc: 'ตรวจสอบคุณภาพตะเข็บ กระดุม และซับในทุกชิ้นก่อนส่งถึงมือลูกค้า',
                  },
                  {
                    icon: Truck,
                    title: 'จัดส่งทั่วประเทศ',
                    desc: `ส่งฟรีเมื่อสั่งซื้อครบ ${formatTHB(storeInfo?.freeShippingThreshold || 1500)} พร้อมเลขติดตามพัสดุ`,
                  },
                  {
                    icon: ShieldCheck,
                    title: 'ช้อปได้อย่างมั่นใจ',
                    desc: 'เปลี่ยนขนาดสินค้าได้ภายใน 7 วันหลังได้รับพัสดุในสภาพสมบูรณ์',
                  },
                ].map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div key={feat.title} className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-lg bg-[#F3EDE3] text-[#5C4033] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 stroke-[1.6]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#2E221B] mb-1">{feat.title}</h3>
                        <p className="text-xs text-[#6E5E54] leading-relaxed">{feat.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </main>
      )}

      <StoreFooter
        storeInfo={storeInfo}
        categories={categories}
        onSelectCategory={handleSelectCategoryFromFooter}
        onNavigateAdmin={() => navigate('admin')}
        onNavigateAccount={() => {
          if (memberUser) navigate('account');
          else setAuthModalOpen(true);
        }}
      />

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={activeProduct}
        categoryName={activeProduct ? getCategoryName(activeProduct.categoryId) : ''}
        onClose={() => setActiveProduct(null)}
        onAddToCart={(p, c, s, q) => handleAddToCart(p, c, s, q, true)}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        storeInfo={storeInfo}
        promoCode={promoCode}
        promoDiscount={promoDiscount}
        promoTitle={promoTitle}
        promoError={promoError}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onApplyPromo={handleApplyPromo}
        onClearPromo={handleClearPromo}
        onCheckout={handleOpenCheckout}
      />

      <MemberAuthModal
        open={authModalOpen}
        hintMessage={authHint}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingCheckoutAfterAuth(false);
          setAuthHint(null);
        }}
        onSuccess={handleMemberAuthSuccess}
      />

      <CheckoutModal
        open={checkoutOpen}
        user={memberUser}
        token={memberToken}
        items={cart}
        products={products}
        storeInfo={storeInfo}
        promoCode={promoCode}
        promoDiscount={promoDiscount}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={handleOrderSuccess}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#2E221B] text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
