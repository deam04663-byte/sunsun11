export type UserRole = 'member' | 'admin';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  address: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt: string;
}

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  price: number;
  compareAtPrice?: number;
  description: string;
  material: string;
  care: string;
  imageUrl: string;
  colors: ProductColor[];
  sizes: string[];
  stock: number;
  featured: boolean;
  bestseller: boolean;
  isNew: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Promotion {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minSpend: number;
  maxDiscount?: number;
  usageLimit: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  active: boolean;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  color: string;
  size: string;
  quantity: number;
}

export type OrderStatus = 'pending_payment' | 'paid' | 'shipping' | 'delivered' | 'cancelled';

export type PaymentMethod = 'bank_transfer' | 'qr_promptpay' | 'cod';

export interface OrderItem {
  productId: string;
  name: string;
  sku: string;
  imageUrl: string;
  color: string;
  size: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusEntry {
  status: OrderStatus;
  note: string;
  at: string;
  by: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  promotionCode?: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingPostalCode: string;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  paymentNote?: string;
  status: OrderStatus;
  statusHistory: OrderStatusEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreInfo {
  brandName: string;
  englishName: string;
  tagline: string;
  freeShippingThreshold: number;
  shippingFee: number;
  bankInfo: {
    bankName: string;
    accountName: string;
    accountNumber: string;
  };
  promptPayId: string;
  contact: {
    phone: string;
    email: string;
    lineId: string;
    address: string;
    hours: string;
  };
}

export interface AdminDashboardStats {
  totalRevenue: number;
  paidRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  totalMembers: number;
  totalProducts: number;
  lowStockCount: number;
  monthlySales: { label: string; revenue: number; orders: number }[];
  salesByCategory: { name: string; revenue: number; units: number }[];
  ordersByStatus: { status: OrderStatus; label: string; count: number }[];
  topProducts: { productId: string; name: string; sku: string; units: number; revenue: number }[];
  recentOrders: Order[];
  lowStockProducts: Product[];
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'รอชำระเงิน',
  paid: 'ชำระเงินแล้ว',
  shipping: 'กำลังจัดส่ง',
  delivered: 'จัดส่งสำเร็จ',
  cancelled: 'ยกเลิก',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: 'โอนเงินผ่านธนาคาร',
  qr_promptpay: 'QR Payment (พร้อมเพย์)',
  cod: 'เก็บเงินปลายทาง',
};

export function formatTHB(amount: number): string {
  return `฿${Number(amount || 0).toLocaleString('th-TH', { maximumFractionDigits: 0 })}`;
}

export function isSafeImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
