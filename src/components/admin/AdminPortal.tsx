import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Download,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, downloadAdminCsv } from '../../lib/api';
import {
  ORDER_STATUS_LABELS,
  formatTHB,
  type AdminDashboardStats,
  type Category,
  type Order,
  type Product,
  type Promotion,
  type PublicUser,
} from '../../types';
import { SunsunLogoMark } from '../BrandMark';
import { AdminAuthScreen } from './AdminAuthScreen';
import { AdminProductsPanel } from './AdminProductsPanel';
import {
  AdminCategoriesPanel,
  AdminMembersPanel,
  AdminOrdersPanel,
  AdminPromotionsPanel,
  type AdminMemberRow,
} from './AdminManagementPanels';

type AdminTab = 'dashboard' | 'orders' | 'products' | 'categories' | 'promotions' | 'members' | 'reports';

interface AdminPortalProps {
  adminToken: string | null;
  adminUser: PublicUser | null;
  onAdminLogin: (token: string, user: PublicUser) => void;
  onAdminLogout: () => void;
  onBackToStore: () => void;
  onStoreDataChanged: () => Promise<void>;
}

export function AdminPortal({
  adminToken,
  adminUser,
  onAdminLogin,
  onAdminLogout,
  onBackToStore,
  onStoreDataChanged,
}: AdminPortalProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [members, setMembers] = useState<AdminMemberRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const notify = useCallback((text: string, isError?: boolean) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    try {
      const [s, p, c, pr, o, m] = await Promise.all([
        apiRequest<AdminDashboardStats>('/api/admin/dashboard', { token: adminToken }),
        apiRequest<Product[]>('/api/admin/products', { token: adminToken }),
        apiRequest<Category[]>('/api/categories'),
        apiRequest<Promotion[]>('/api/admin/promotions', { token: adminToken }),
        apiRequest<Order[]>('/api/admin/orders', { token: adminToken }),
        apiRequest<AdminMemberRow[]>('/api/admin/members', { token: adminToken }),
      ]);
      setStats(s);
      setProducts(p);
      setCategories(c);
      setPromotions(pr);
      setOrders(o);
      setMembers(m);
      await onStoreDataChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบหลังบ้านได้', true);
    } finally {
      setLoading(false);
    }
  }, [adminToken, notify, onStoreDataChanged]);

  useEffect(() => {
    if (adminToken && adminUser?.role === 'admin') {
      refreshAll();
    }
  }, [adminToken, adminUser, refreshAll]);

  if (!adminToken || !adminUser || adminUser.role !== 'admin') {
    return <AdminAuthScreen onSuccess={onAdminLogin} onBackToStore={onBackToStore} />;
  }

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'ภาพรวมร้านค้า', icon: LayoutDashboard },
    { id: 'orders', label: 'คำสั่งซื้อ & ชำระเงิน', icon: ShoppingCart },
    { id: 'products', label: 'สินค้า & สต็อก', icon: Package },
    { id: 'categories', label: 'หมวดหมู่สินค้า', icon: FolderKanban },
    { id: 'promotions', label: 'โปรโมชั่น & โค้ด', icon: Tag },
    { id: 'members', label: 'จัดการสมาชิก', icon: Users },
    { id: 'reports', label: 'รายงานยอดขาย', icon: BarChart3 },
  ];

  const handleExport = async () => {
    try {
      await downloadAdminCsv(adminToken);
      notify('ดาวน์โหลดไฟล์รายงานยอดขาย CSV เรียบร้อยแล้ว');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดรายงานได้', true);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-[#E6DDD0] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#E6DDD0] flex items-center gap-2.5">
          <SunsunLogoMark className="w-8 h-8" />
          <div>
            <p className="text-base font-semibold text-[#2E221B] leading-tight">ซันซัน Admin</p>
            <p className="text-[11px] text-[#6E5E54] truncate max-w-[150px]">{adminUser.email}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#F3EDE3] text-[#5C4033]'
                    : 'text-[#6E5E54] hover:bg-[#FAF8F4] hover:text-[#2E221B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E6DDD0] space-y-1">
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#6E5E54] hover:bg-[#FAF8F4]"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับไปหน้าร้านค้า
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#9C3D3D] hover:bg-[#FDF2F2]"
          >
            <LogOut className="w-4 h-4" />
            ออกจากระบบ Admin
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-[#E6DDD0] px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SunsunLogoMark className="w-7 h-7" />
          <span className="font-semibold text-[#2E221B]">ซันซัน Admin</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="p-2 rounded-lg text-[#5C4033] hover:bg-[#F3EDE3]"
        >
          {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileNavOpen && (
        <div className="lg:hidden bg-white border-b border-[#E6DDD0] p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium ${
                  tab === item.id ? 'bg-[#F3EDE3] text-[#5C4033]' : 'text-[#6E5E54]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#F0EAE0] flex gap-2">
            <button onClick={onBackToStore} className="flex-1 py-2 text-xs text-[#5C4033] border border-[#E6DDD0] rounded-lg">
              หน้าร้านค้า
            </button>
            <button onClick={onAdminLogout} className="flex-1 py-2 text-xs text-[#9C3D3D] border border-[#E8C5C5] rounded-lg">
              ออกจากระบบ
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-[#2E221B]">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-[#6E5E54] mt-0.5">
              ข้อมูลเชื่อมโยงกับฐานข้อมูลหน้าร้านซันซันแบบเรียลไทม์
            </p>
          </div>
          {tab === 'reports' && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5C4033] text-white text-xs font-medium hover:bg-[#493227]"
            >
              <Download className="w-4 h-4" />
              ดาวน์โหลดรายงาน CSV
            </button>
          )}
        </div>

        {toast && (
          <div
            className={`p-3 rounded-lg text-sm border ${
              toast.isError
                ? 'bg-[#FDF2F2] border-[#E8C5C5] text-[#9C3D3D]'
                : 'bg-[#EBF3F8] border-[#C9DDE9] text-[#2E221B]'
            }`}
          >
            {toast.text}
          </div>
        )}

        {loading && !stats ? (
          <p className="text-sm text-[#6E5E54] py-16 text-center">กำลังโหลดข้อมูลหลังบ้าน...</p>
        ) : (
          <>
            {tab === 'dashboard' && stats && (
              <div className="space-y-6">
                {/* KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'ยอดขายรวมทั้งหมด',
                      value: formatTHB(stats.totalRevenue),
                      sub: `ชำระแล้ว ${formatTHB(stats.paidRevenue)}`,
                    },
                    {
                      label: 'คำสั่งซื้อทั้งหมด',
                      value: `${stats.totalOrders}`,
                      sub: `รอชำระเงิน ${stats.pendingOrders} รายการ`,
                    },
                    {
                      label: 'จำนวนสมาชิก',
                      value: `${stats.totalMembers}`,
                      sub: 'บัญชีสมาชิกที่ลงทะเบียน',
                    },
                    {
                      label: 'จำนวนสินค้า',
                      value: `${stats.totalProducts}`,
                      sub: `ใกล้หมดสต็อก ${stats.lowStockCount} รายการ`,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="bg-white border border-[#E6DDD0] rounded-xl p-5"
                    >
                      <p className="text-xs text-[#6E5E54] mb-1.5">{kpi.label}</p>
                      <p className="text-2xl font-semibold text-[#5C4033] tabular-nums">{kpi.value}</p>
                      <p className="text-[11px] text-[#8C7B70] mt-1 tabular-nums">{kpi.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Monthly Sales Chart + Low Stock */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 bg-white border border-[#E6DDD0] rounded-xl p-5">
                    <h2 className="text-sm font-semibold text-[#2E221B] mb-4">ยอดขายรายเดือน (บาท)</h2>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.monthlySales}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EAE2D6" vertical={false} />
                          <XAxis dataKey="label" tick={{ fill: '#6E5E54', fontSize: 12 }} />
                          <YAxis tick={{ fill: '#6E5E54', fontSize: 12 }} />
                          <Tooltip
                            formatter={(val) => [formatTHB(Number(val)), 'ยอดขาย']}
                            contentStyle={{
                              borderRadius: 10,
                              borderColor: '#E6DDD0',
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="revenue" fill="#5C4033" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-4 bg-white border border-[#E6DDD0] rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <AlertTriangle className="w-4 h-4 text-[#9C6234]" />
                      <h2 className="text-sm font-semibold text-[#2E221B]">สินค้าใกล้หมดสต็อก</h2>
                    </div>
                    {stats.lowStockProducts.length === 0 ? (
                      <p className="text-xs text-[#6E5E54]">สินค้าทุกรายการมีสต็อกเพียงพอ</p>
                    ) : (
                      <ul className="space-y-3">
                        {stats.lowStockProducts.map((p) => (
                          <li
                            key={p.id}
                            className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F0EAE0] last:border-0 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#2E221B] truncate">{p.name}</p>
                              <p className="text-[#8C7B70] tabular-nums">{p.sku}</p>
                            </div>
                            <span className="font-semibold text-[#9C3D3D] tabular-nums shrink-0">
                              เหลือ {p.stock}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Recent Orders */}
                <div className="bg-white border border-[#E6DDD0] rounded-xl overflow-x-auto">
                  <div className="px-5 py-4 border-b border-[#F0EAE0] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#2E221B]">คำสั่งซื้อล่าสุด</h2>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs font-medium text-[#38617D] hover:underline"
                    >
                      ดูทั้งหมด
                    </button>
                  </div>
                  <table className="w-full text-sm min-w-[600px]">
                    <thead className="bg-[#FAF8F4] text-xs text-[#6E5E54]">
                      <tr>
                        <th className="text-left font-medium px-5 py-2.5">เลขที่</th>
                        <th className="text-left font-medium px-5 py-2.5">ลูกค้า</th>
                        <th className="text-left font-medium px-5 py-2.5">สถานะ</th>
                        <th className="text-right font-medium px-5 py-2.5">ยอดสุทธิ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EAE0]">
                      {stats.recentOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-5 py-3 font-medium tabular-nums">#{o.orderNumber}</td>
                          <td className="px-5 py-3 text-[#54463D]">{o.shippingName}</td>
                          <td className="px-5 py-3 text-xs text-[#38617D] font-medium">
                            {ORDER_STATUS_LABELS[o.status]}
                          </td>
                          <td className="px-5 py-3 text-right font-medium text-[#5C4033] tabular-nums">
                            {formatTHB(o.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'orders' && (
              <AdminOrdersPanel token={adminToken} orders={orders} onRefresh={refreshAll} notify={notify} />
            )}

            {tab === 'products' && (
              <AdminProductsPanel
                token={adminToken}
                products={products}
                categories={categories}
                onRefresh={refreshAll}
                notify={notify}
              />
            )}

            {tab === 'categories' && (
              <AdminCategoriesPanel
                token={adminToken}
                categories={categories}
                products={products}
                onRefresh={refreshAll}
                notify={notify}
              />
            )}

            {tab === 'promotions' && (
              <AdminPromotionsPanel
                token={adminToken}
                promotions={promotions}
                onRefresh={refreshAll}
                notify={notify}
              />
            )}

            {tab === 'members' && (
              <AdminMembersPanel
                token={adminToken}
                members={members}
                onRefresh={refreshAll}
                notify={notify}
              />
            )}

            {tab === 'reports' && stats && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 bg-white border border-[#E6DDD0] rounded-xl p-5">
                    <h2 className="text-sm font-semibold text-[#2E221B] mb-4">ยอดขายแยกตามหมวดหมู่สินค้า</h2>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.salesByCategory}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EAE2D6" vertical={false} />
                          <XAxis dataKey="name" tick={{ fill: '#6E5E54', fontSize: 12 }} />
                          <YAxis tick={{ fill: '#6E5E54', fontSize: 12 }} />
                          <Tooltip
                            formatter={(val) => [formatTHB(Number(val)), 'ยอดขาย']}
                            contentStyle={{ borderRadius: 10, borderColor: '#E6DDD0', fontSize: 12 }}
                          />
                          <Bar dataKey="revenue" fill="#4A7B9D" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-white border border-[#E6DDD0] rounded-xl p-5">
                    <h2 className="text-sm font-semibold text-[#2E221B] mb-4">สรุปสถานะคำสั่งซื้อ</h2>
                    <div className="space-y-3">
                      {stats.ordersByStatus.map((row) => (
                        <div
                          key={row.status}
                          className="flex items-center justify-between pb-2.5 border-b border-[#F0EAE0] last:border-0 text-sm"
                        >
                          <span className="text-[#54463D]">{row.label}</span>
                          <span className="font-semibold text-[#2E221B] tabular-nums">{row.count} รายการ</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-[#E6DDD0] rounded-xl overflow-x-auto">
                  <div className="px-5 py-4 border-b border-[#F0EAE0]">
                    <h2 className="text-sm font-semibold text-[#2E221B]">สินค้าขายดีตามยอดขาย</h2>
                  </div>
                  <table className="w-full text-sm min-w-[540px]">
                    <thead className="bg-[#FAF8F4] text-xs text-[#6E5E54]">
                      <tr>
                        <th className="text-left font-medium px-5 py-2.5">สินค้า</th>
                        <th className="text-left font-medium px-5 py-2.5">SKU</th>
                        <th className="text-center font-medium px-5 py-2.5">ขายได้ (ชิ้น)</th>
                        <th className="text-right font-medium px-5 py-2.5">ยอดขายรวม</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EAE0]">
                      {stats.topProducts.map((tp) => (
                        <tr key={tp.productId}>
                          <td className="px-5 py-3 font-medium text-[#2E221B]">{tp.name}</td>
                          <td className="px-5 py-3 text-xs text-[#6E5E54] tabular-nums">{tp.sku}</td>
                          <td className="px-5 py-3 text-center tabular-nums">{tp.units}</td>
                          <td className="px-5 py-3 text-right font-semibold text-[#5C4033] tabular-nums">
                            {formatTHB(tp.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
