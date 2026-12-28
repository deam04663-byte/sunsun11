import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { z } from 'zod';
import { loadDb, saveDb, sanitizeUser, type StoredUser } from './server/db.ts';
import {
  csvCell,
  generateId,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isEnvAdminConfigured,
  isValidImageSrc,
  safeEqualString,
  verifyPassword,
} from './server/security.ts';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type AdminDashboardStats,
  type CartItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type Promotion,
  type PublicUser,
  type UserRole,
} from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface AuthedRequest extends Request {
  authUser?: PublicUser;
  authRole?: UserRole;
  authTokenHash?: string;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Minimal security headers compatible with AI Studio iframe embedding
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function issueSession(userId: string, role: UserRole): string {
  const db = loadDb();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);

  // Prune expired sessions
  db.sessions = db.sessions.filter((s) => Date.parse(s.expiresAt) > now.getTime());
  db.sessions.push({
    tokenHash,
    userId,
    role,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  });
  saveDb(db);
  return token;
}

function getEnvAdminUser(): PublicUser {
  const now = new Date().toISOString();
  return {
    id: 'usr_env_admin',
    name: 'เจ้าของร้านซันซัน',
    email: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    phone: '-',
    role: 'admin',
    address: '',
    createdAt: now,
    updatedAt: now,
  };
}

function resolveSession(req: AuthedRequest): { user: PublicUser; role: UserRole; tokenHash: string } | null {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken || rawToken.length < 16) return null;

  const tokenHash = hashSessionToken(rawToken);
  const db = loadDb();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) {
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    saveDb(db);
    return null;
  }

  if (session.userId === 'usr_env_admin' && isEnvAdminConfigured()) {
    return { user: getEnvAdminUser(), role: 'admin', tokenHash };
  }

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { user: sanitizeUser(user), role: user.role, tokenHash };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
    return;
  }
  req.authUser = resolved.user;
  req.authRole = resolved.role;
  req.authTokenHash = resolved.tokenHash;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบผู้ดูแลร้านก่อนเข้าถึงข้อมูล' });
    return;
  }
  if (resolved.role !== 'admin') {
    res.status(403).json({ error: 'คุณไม่มีสิทธิ์เข้าถึงระบบหลังบ้านผู้ดูแลร้าน' });
    return;
  }
  req.authUser = resolved.user;
  req.authRole = resolved.role;
  req.authTokenHash = resolved.tokenHash;
  next();
}

function computePromotionDiscount(
  promo: Promotion,
  subtotal: number
): { valid: boolean; reason?: string; discount: number } {
  if (!promo.active) {
    return { valid: false, reason: 'โค้ดส่วนลดนี้ปิดใช้งานแล้ว', discount: 0 };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (promo.startDate && today < promo.startDate) {
    return { valid: false, reason: 'โค้ดส่วนลดนี้ยังไม่ถึงช่วงเวลาที่ใช้งานได้', discount: 0 };
  }
  if (promo.endDate && today > promo.endDate) {
    return { valid: false, reason: 'โค้ดส่วนลดนี้หมดอายุแล้ว', discount: 0 };
  }
  if (promo.usageLimit > 0 && promo.usedCount >= promo.usageLimit) {
    return { valid: false, reason: 'โค้ดส่วนลดนี้ถูกใช้ครบจำนวนสิทธิ์แล้ว', discount: 0 };
  }
  if (subtotal < promo.minSpend) {
    return {
      valid: false,
      reason: `ยอดสั่งซื้อขั้นต่ำ ฿${promo.minSpend.toLocaleString('th-TH')} เพื่อใช้โค้ดนี้`,
      discount: 0,
    };
  }
  let discount =
    promo.discountType === 'percent'
      ? Math.round((subtotal * promo.discountValue) / 100)
      : Math.round(promo.discountValue);

  if (promo.discountType === 'percent' && promo.maxDiscount && promo.maxDiscount > 0) {
    discount = Math.min(discount, promo.maxDiscount);
  }
  discount = Math.min(discount, subtotal);
  return { valid: true, discount: Math.max(0, discount) };
}

function getMemberCart(userId: string): CartItem[] {
  const db = loadDb();
  const cart = db.carts.find((c) => c.userId === userId);
  if (!cart) return [];
  // Keep only items whose products are still active and valid
  return cart.items.filter((item) => db.products.some((p) => p.id === item.productId && p.active));
}

function validateAndSanitizeCart(items: CartItem[]): CartItem[] {
  const db = loadDb();
  const merged = new Map<string, CartItem>();
  for (const raw of items) {
    const product = db.products.find((p) => p.id === raw.productId && p.active);
    if (!product || product.stock <= 0) continue;
    const qty = Math.max(1, Math.min(Math.floor(Number(raw.quantity) || 1), product.stock));
    const color = String(raw.color || product.colors[0]?.name || 'มาตรฐาน').slice(0, 60);
    const size = String(raw.size || product.sizes[0] || 'M').slice(0, 20);
    const key = `${product.id}__${color}__${size}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity = Math.min(existing.quantity + qty, product.stock);
    } else {
      merged.set(key, { productId: product.id, color, size, quantity: qty });
    }
  }
  return Array.from(merged.values());
}

// ---------------------------------------------------------------------------
// Zod Validation Schemas
// ---------------------------------------------------------------------------

const registerSchema = z.object({
  name: z.string().trim().min(2, 'กรุณากรอกชื่อ-นามสกุล').max(120),
  email: z.string().trim().email('รูปแบบอีเมลไม่ถูกต้อง').max(160),
  phone: z.string().trim().min(8, 'กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง').max(30),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร').max(128),
  address: z.string().trim().max(500).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('รูปแบบอีเมลไม่ถูกต้อง').max(160),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน').max(128),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'กรุณากรอกชื่อ-นามสกุล').max(120),
  phone: z.string().trim().min(8, 'กรุณากรอกเบอร์โทรศัพท์').max(30),
  address: z.string().trim().max(500).default(''),
});

const cartItemSchema = z.object({
  productId: z.string().min(1).max(80),
  color: z.string().min(1).max(60),
  size: z.string().min(1).max(20),
  quantity: z.number().int().min(1).max(99),
});

const createOrderSchema = z.object({
  items: z.array(cartItemSchema).min(1, 'ไม่มีสินค้าในตะกร้า').max(50),
  promotionCode: z.string().trim().max(40).optional(),
  shippingName: z.string().trim().min(2, 'กรุณากรอกชื่อผู้รับ').max(120),
  shippingPhone: z.string().trim().min(8, 'กรุณากรอกเบอร์โทรศัพท์ผู้รับ').max(30),
  shippingAddress: z.string().trim().min(8, 'กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน').max(500),
  shippingPostalCode: z.string().trim().regex(/^\d{5}$/, 'กรุณากรอกรหัสไปรษณีย์ 5 หลัก'),
  paymentMethod: z.enum(['bank_transfer', 'qr_promptpay', 'cod']),
  paymentReference: z.string().trim().max(100).optional(),
  paymentNote: z.string().trim().max(240).optional(),
});

const productSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(160),
  categoryId: z.string().trim().min(1).max(80),
  price: z.number().finite().min(1).max(1000000),
  compareAtPrice: z.number().finite().min(0).max(1000000).optional().nullable(),
  description: z.string().trim().min(4).max(2000),
  material: z.string().trim().max(300).default(''),
  care: z.string().trim().max(300).default(''),
  imageUrl: z.string().trim().min(1).max(600),
  colors: z
    .array(z.object({ name: z.string().trim().min(1).max(50), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/) }))
    .min(1)
    .max(10),
  sizes: z.array(z.string().trim().min(1).max(16)).min(1).max(10),
  stock: z.number().int().min(0).max(100000),
  featured: z.boolean().default(false),
  bestseller: z.boolean().default(false),
  isNew: z.boolean().default(false),
  active: z.boolean().default(true),
});

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/i, 'Slug ใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข และขีดกลาง'),
  description: z.string().trim().max(300).default(''),
  sortOrder: z.number().int().min(0).max(999).default(1),
});

const promotionSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/, 'โค้ดใช้ได้เฉพาะ A-Z, 0-9, _ และ -'),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).default(''),
  discountType: z.enum(['percent', 'fixed']),
  discountValue: z.number().finite().min(1).max(100000),
  minSpend: z.number().finite().min(0).max(1000000).default(0),
  maxDiscount: z.number().finite().min(0).max(1000000).optional().nullable(),
  usageLimit: z.number().int().min(0).max(1000000).default(0),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  active: z.boolean().default(true),
});

const adminMemberCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(8).max(30),
  password: z.string().min(6).max(128),
  address: z.string().trim().max(500).default(''),
});

const adminMemberUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(30),
  address: z.string().trim().max(500).default(''),
  newPassword: z.string().min(6).max(128).optional().or(z.literal('')),
});

function handleZodError(res: Response, parsed: { error: z.ZodError }): void {
  const first = parsed.error.issues[0];
  res.status(400).json({ error: first?.message || 'ข้อมูลที่กรอกไม่ถูกต้อง' });
}

// ---------------------------------------------------------------------------
// Public Storefront Routes
// ---------------------------------------------------------------------------

app.get('/api/store', (_req, res) => {
  const db = loadDb();
  res.json(db.storeInfo);
});

app.get('/api/categories', (_req, res) => {
  const db = loadDb();
  const sorted = [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  res.json(sorted);
});

app.get('/api/products', (req, res) => {
  const db = loadDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const categoryId = String(req.query.categoryId || '').trim();
  const tag = String(req.query.tag || '').trim();
  const sort = String(req.query.sort || 'featured').trim();

  let list = db.products.filter((p) => p.active);

  if (categoryId && categoryId !== 'all') {
    list = list.filter((p) => p.categoryId === categoryId);
  }
  if (tag === 'featured') {
    list = list.filter((p) => p.featured);
  } else if (tag === 'bestseller') {
    list = list.filter((p) => p.bestseller);
  } else if (tag === 'new') {
    list = list.filter((p) => p.isNew);
  }
  if (q) {
    list = list.filter((p) => {
      const cat = db.categories.find((c) => c.id === p.categoryId);
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (cat?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }

  if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
  else if (sort === 'newest') list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  else list.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestseller) - Number(a.bestseller));

  res.json(list);
});

app.get('/api/products/:id', (req, res) => {
  const db = loadDb();
  const product = db.products.find((p) => p.id === req.params.id && p.active);
  if (!product) {
    res.status(404).json({ error: 'ไม่พบสินค้าที่ต้องการ' });
    return;
  }
  res.json(product);
});

app.get('/api/promotions', (_req, res) => {
  const db = loadDb();
  const today = new Date().toISOString().slice(0, 10);
  const activePromos = db.promotions.filter((p) => p.active && (!p.endDate || p.endDate >= today));
  res.json(activePromos);
});

app.post('/api/promotions/validate', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal || 0);
  if (!code) {
    res.status(400).json({ error: 'กรุณากรอกโค้ดส่วนลด' });
    return;
  }
  const db = loadDb();
  const promo = db.promotions.find((p) => p.code.toUpperCase() === code);
  if (!promo) {
    res.status(404).json({ error: 'ไม่พบโค้ดส่วนลดนี้ในระบบ' });
    return;
  }
  const check = computePromotionDiscount(promo, subtotal);
  if (!check.valid) {
    res.status(400).json({ error: check.reason || 'ไม่สามารถใช้โค้ดส่วนลดนี้ได้' });
    return;
  }
  res.json({
    code: promo.code,
    title: promo.title,
    discountAmount: check.discount,
  });
});

// ---------------------------------------------------------------------------
// Member Authentication Routes
// ---------------------------------------------------------------------------

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบหรือใช้อีเมลอื่น' });
    return;
  }
  if (isEnvAdminConfigured() && safeEqualString(email, (process.env.ADMIN_EMAIL || '').trim().toLowerCase())) {
    res.status(409).json({ error: 'อีเมลนี้ไม่สามารถสมัครเป็นสมาชิกทั่วไปได้' });
    return;
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(parsed.data.password);
  const newUser: StoredUser = {
    id: generateId('usr'),
    name: parsed.data.name,
    email,
    phone: parsed.data.phone,
    role: 'member',
    address: parsed.data.address || '',
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(newUser);
  saveDb(db);

  const token = issueSession(newUser.id, 'member');
  res.status(201).json({
    token,
    user: sanitizeUser(newUser),
    cart: [],
  });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === email && u.role === 'member');
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    return;
  }

  const token = issueSession(user.id, 'member');
  res.json({
    token,
    user: sanitizeUser(user),
    cart: getMemberCart(user.id),
  });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  const resolved = resolveSession(req);
  if (resolved) {
    const db = loadDb();
    db.sessions = db.sessions.filter((s) => s.tokenHash !== resolved.tokenHash);
    saveDb(db);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  res.json({
    user,
    cart: user.role === 'member' ? getMemberCart(user.id) : [],
  });
});

app.patch('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  if (req.authUser!.id === 'usr_env_admin') {
    res.status(400).json({ error: 'ไม่สามารถแก้ไขข้อมูลบัญชีผู้ดูแลระบบจาก Environment ได้' });
    return;
  }
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id);
  if (!user) {
    res.status(404).json({ error: 'ไม่พบข้อมูลผู้ใช้' });
    return;
  }

  user.name = parsed.data.name;
  user.phone = parsed.data.phone;
  user.address = parsed.data.address;
  user.updatedAt = new Date().toISOString();
  saveDb(db);

  res.json({ user: sanitizeUser(user) });
});

// ---------------------------------------------------------------------------
// Dedicated Admin Auth & One-Time First-Run Setup
// ---------------------------------------------------------------------------

app.get('/api/admin/bootstrap-status', (_req, res) => {
  const db = loadDb();
  const envConfigured = isEnvAdminConfigured();
  const hasDbAdmin = db.users.some((u) => u.role === 'admin');
  res.json({
    envConfigured,
    hasAdmin: envConfigured || hasDbAdmin,
    needsSetup: !envConfigured && !hasDbAdmin && !db.meta.adminClaimed,
  });
});

app.post('/api/admin/auth/setup', (req, res) => {
  const db = loadDb();
  const envConfigured = isEnvAdminConfigured();
  const hasDbAdmin = db.users.some((u) => u.role === 'admin');
  if (envConfigured || hasDbAdmin || db.meta.adminClaimed) {
    res.status(403).json({ error: 'ระบบได้ตั้งค่าบัญชีผู้ดูแลร้านเรียบร้อยแล้ว กรุณาเข้าสู่ระบบตามปกติ' });
    return;
  }

  const parsed = z
    .object({
      name: z.string().trim().min(2, 'กรุณากรอกชื่อผู้ดูแลร้าน').max(120),
      email: z.string().trim().email('รูปแบบอีเมลไม่ถูกต้อง').max(160),
      password: z.string().min(8, 'รหัสผ่านผู้ดูแลร้านควรมีอย่างน้อย 8 ตัวอักษร').max(128),
    })
    .safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'อีเมลนี้ถูกใช้เป็นบัญชีสมาชิกแล้ว กรุณาใช้อีเมลสำหรับผู้ดูแลร้านโดยเฉพาะ' });
    return;
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(parsed.data.password);
  const adminUser: StoredUser = {
    id: generateId('adm'),
    name: parsed.data.name,
    email,
    phone: '-',
    role: 'admin',
    address: '',
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(adminUser);
  db.meta.adminClaimed = true;
  saveDb(db);

  const token = issueSession(adminUser.id, 'admin');
  res.status(201).json({
    token,
    user: sanitizeUser(adminUser),
  });
});

app.post('/api/admin/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  // 1) Check env-configured admin credentials first (overrides DB claim)
  if (isEnvAdminConfigured()) {
    const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD || '';
    if (safeEqualString(email, envEmail) && safeEqualString(password, envPassword)) {
      const adminUser = getEnvAdminUser();
      const token = issueSession(adminUser.id, 'admin');
      res.json({ token, user: adminUser });
      return;
    }
    res.status(401).json({ error: 'บัญชีหรือรหัสผ่านผู้ดูแลร้านไม่ถูกต้อง' });
    return;
  }

  // 2) Check DB-claimed admin account
  const db = loadDb();
  const admin = db.users.find((u) => u.email.toLowerCase() === email && u.role === 'admin');
  if (!admin || !verifyPassword(password, admin.passwordHash, admin.passwordSalt)) {
    res.status(401).json({ error: 'บัญชีหรือรหัสผ่านผู้ดูแลร้านไม่ถูกต้อง' });
    return;
  }

  const token = issueSession(admin.id, 'admin');
  res.json({ token, user: sanitizeUser(admin) });
});

// ---------------------------------------------------------------------------
// Member Cart & Order Routes
// ---------------------------------------------------------------------------

app.get('/api/cart', requireAuth, (req: AuthedRequest, res) => {
  res.json(getMemberCart(req.authUser!.id));
});

app.put('/api/cart', requireAuth, (req: AuthedRequest, res) => {
  const parsed = z.object({ items: z.array(cartItemSchema).max(50) }).safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const sanitized = validateAndSanitizeCart(parsed.data.items);
  const db = loadDb();
  const existing = db.carts.find((c) => c.userId === req.authUser!.id);
  const now = new Date().toISOString();
  if (existing) {
    existing.items = sanitized;
    existing.updatedAt = now;
  } else {
    db.carts.push({ userId: req.authUser!.id, items: sanitized, updatedAt: now });
  }
  saveDb(db);
  res.json(sanitized);
});

app.post('/api/cart/merge', requireAuth, (req: AuthedRequest, res) => {
  const parsed = z.object({ items: z.array(cartItemSchema).max(50) }).safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const current = getMemberCart(req.authUser!.id);
  const merged = validateAndSanitizeCart([...current, ...parsed.data.items]);

  const db = loadDb();
  const existing = db.carts.find((c) => c.userId === req.authUser!.id);
  const now = new Date().toISOString();
  if (existing) {
    existing.items = merged;
    existing.updatedAt = now;
  } else {
    db.carts.push({ userId: req.authUser!.id, items: merged, updatedAt: now });
  }
  saveDb(db);
  res.json(merged);
});

app.get('/api/orders/mine', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const orders = db.orders
    .filter((o) => o.userId === req.authUser!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(orders);
});

app.post('/api/orders', requireAuth, (req: AuthedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const user = req.authUser!;

  // Recompute items, prices, and validate stock strictly on the server
  const orderItems: OrderItem[] = [];
  let subtotal = 0;

  for (const item of parsed.data.items) {
    const product = db.products.find((p) => p.id === item.productId && p.active);
    if (!product) {
      res.status(400).json({ error: 'มีสินค้าบางรายการไม่พร้อมจำหน่ายแล้ว' });
      return;
    }
    if (product.stock < item.quantity) {
      res.status(400).json({
        error: `สินค้า "${product.name}" คงเหลือเพียง ${product.stock} ชิ้น`,
      });
      return;
    }
    const lineTotal = product.price * item.quantity;
    subtotal += lineTotal;
    orderItems.push({
      productId: product.id,
      name: product.name,
      sku: product.sku,
      imageUrl: product.imageUrl,
      color: item.color,
      size: item.size,
      unitPrice: product.price,
      quantity: item.quantity,
      lineTotal,
    });
  }

  // Validate promotion code server-side
  let discountAmount = 0;
  let appliedPromo: Promotion | undefined;
  const promoCode = (parsed.data.promotionCode || '').trim().toUpperCase();
  if (promoCode) {
    appliedPromo = db.promotions.find((p) => p.code.toUpperCase() === promoCode);
    if (!appliedPromo) {
      res.status(400).json({ error: 'ไม่พบโค้ดส่วนลดที่ระบุ' });
      return;
    }
    const check = computePromotionDiscount(appliedPromo, subtotal);
    if (!check.valid) {
      res.status(400).json({ error: check.reason || 'โค้ดส่วนลดไม่สามารถใช้งานได้' });
      return;
    }
    discountAmount = check.discount;
  }

  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const shippingFee =
    afterDiscount >= db.storeInfo.freeShippingThreshold ? 0 : db.storeInfo.shippingFee;
  const total = afterDiscount + shippingFee;

  // Atomically deduct product stock and increment promotion count
  for (const line of orderItems) {
    const prod = db.products.find((p) => p.id === line.productId);
    if (prod) prod.stock = Math.max(0, prod.stock - line.quantity);
  }
  if (appliedPromo) {
    appliedPromo.usedCount += 1;
  }

  const now = new Date().toISOString();
  const orderNumber = `SS26${String(db.orderSeq).padStart(4, '0')}`;
  db.orderSeq += 1;

  const newOrder: Order = {
    id: generateId('ord'),
    orderNumber,
    userId: user.id,
    customerName: user.name,
    customerEmail: user.email,
    items: orderItems,
    subtotal,
    discountAmount,
    shippingFee,
    total,
    promotionCode: appliedPromo?.code,
    shippingName: parsed.data.shippingName,
    shippingPhone: parsed.data.shippingPhone,
    shippingAddress: parsed.data.shippingAddress,
    shippingPostalCode: parsed.data.shippingPostalCode,
    paymentMethod: parsed.data.paymentMethod as PaymentMethod,
    paymentReference: parsed.data.paymentReference || undefined,
    paymentNote: parsed.data.paymentNote || undefined,
    status: 'pending_payment',
    statusHistory: [
      {
        status: 'pending_payment',
        note:
          parsed.data.paymentMethod === 'cod'
            ? 'สร้างคำสั่งซื้อ (เก็บเงินปลายทาง)'
            : 'สร้างคำสั่งซื้อ รอตรวจสอบการชำระเงิน',
        at: now,
        by: user.name,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  db.orders.push(newOrder);

  // Clear member's database cart
  const cartIdx = db.carts.findIndex((c) => c.userId === user.id);
  if (cartIdx >= 0) db.carts[cartIdx].items = [];

  saveDb(db);
  res.status(201).json(newOrder);
});

app.patch('/api/orders/:id/payment-ref', requireAuth, (req: AuthedRequest, res) => {
  const ref = String(req.body?.paymentReference || '').trim().slice(0, 100);
  const note = String(req.body?.paymentNote || '').trim().slice(0, 240);
  if (!ref) {
    res.status(400).json({ error: 'กรุณากรอกเลขอ้างอิงการชำระเงิน' });
    return;
  }

  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id && o.userId === req.authUser!.id);
  if (!order) {
    res.status(404).json({ error: 'ไม่พบคำสั่งซื้อ' });
    return;
  }
  if (order.status !== 'pending_payment') {
    res.status(400).json({ error: 'คำสั่งซื้อนี้ไม่สามารถแจ้งชำระเงินเพิ่มเติมได้' });
    return;
  }

  order.paymentReference = ref;
  if (note) order.paymentNote = note;
  order.updatedAt = new Date().toISOString();
  order.statusHistory.push({
    status: 'pending_payment',
    note: `ลูกค้าแจ้งชำระเงิน (เลขอ้างอิง: ${ref})`,
    at: order.updatedAt,
    by: req.authUser!.name,
  });
  saveDb(db);
  res.json(order);
});

// ---------------------------------------------------------------------------
// Admin Protected Routes
// ---------------------------------------------------------------------------

app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
  const db = loadDb();
  const nonCancelled = db.orders.filter((o) => o.status !== 'cancelled');
  const paidOrDone = db.orders.filter((o) => ['paid', 'shipping', 'delivered'].includes(o.status));

  const totalRevenue = nonCancelled.reduce((sum, o) => sum + o.total, 0);
  const paidRevenue = paidOrDone.reduce((sum, o) => sum + o.total, 0);
  const pendingOrders = db.orders.filter((o) => o.status === 'pending_payment').length;
  const totalMembers = db.users.filter((u) => u.role === 'member').length;
  const totalProducts = db.products.length;
  const lowStockProducts = db.products.filter((p) => p.stock <= 5).sort((a, b) => a.stock - b.stock);

  // Monthly sales aggregation
  const monthNames = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const monthMap = new Map<string, { label: string; revenue: number; orders: number }>();
  for (const order of nonCancelled) {
    const key = order.createdAt.slice(0, 7);
    const mIdx = Number(key.slice(5, 7)) - 1;
    const label = `${monthNames[mIdx] || key} ${key.slice(2, 4)}`;
    const existing = monthMap.get(key) || { label, revenue: 0, orders: 0 };
    existing.revenue += order.total;
    existing.orders += 1;
    monthMap.set(key, existing);
  }
  const monthlySales = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);

  // Sales by category
  const catMap = new Map<string, { name: string; revenue: number; units: number }>();
  for (const cat of db.categories) {
    catMap.set(cat.id, { name: cat.name, revenue: 0, units: 0 });
  }
  const prodStats = new Map<string, { productId: string; name: string; sku: string; units: number; revenue: number }>();
  for (const order of nonCancelled) {
    for (const item of order.items) {
      const prod = db.products.find((p) => p.id === item.productId);
      if (prod) {
        const entry = catMap.get(prod.categoryId);
        if (entry) {
          entry.revenue += item.lineTotal;
          entry.units += item.quantity;
        }
      }
      const pEntry = prodStats.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        sku: item.sku,
        units: 0,
        revenue: 0,
      };
      pEntry.units += item.quantity;
      pEntry.revenue += item.lineTotal;
      prodStats.set(item.productId, pEntry);
    }
  }

  const statuses: OrderStatus[] = ['pending_payment', 'paid', 'shipping', 'delivered', 'cancelled'];
  const ordersByStatus = statuses.map((status) => ({
    status,
    label: ORDER_STATUS_LABELS[status],
    count: db.orders.filter((o) => o.status === status).length,
  }));

  const stats: AdminDashboardStats = {
    totalRevenue,
    paidRevenue,
    totalOrders: db.orders.length,
    pendingOrders,
    totalMembers,
    totalProducts,
    lowStockCount: lowStockProducts.length,
    monthlySales,
    salesByCategory: Array.from(catMap.values()),
    ordersByStatus,
    topProducts: Array.from(prodStats.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
    recentOrders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    lowStockProducts,
  };

  res.json(stats);
});

// Members CRUD
app.get('/api/admin/members', requireAdmin, (req, res) => {
  const db = loadDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  let list = db.users.filter((u) => u.role === 'member');
  if (q) {
    list = list.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
    );
  }
  const result = list
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((u) => ({
      ...sanitizeUser(u),
      orderCount: db.orders.filter((o) => o.userId === u.id).length,
      totalSpent: db.orders
        .filter((o) => o.userId === u.id && o.status !== 'cancelled')
        .reduce((s, o) => s + o.total, 0),
    }));
  res.json(result);
});

app.post('/api/admin/members', requireAdmin, (req, res) => {
  const parsed = adminMemberCreateSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'อีเมลนี้มีอยู่ในระบบแล้ว' });
    return;
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(parsed.data.password);
  const newUser: StoredUser = {
    id: generateId('usr'),
    name: parsed.data.name,
    email,
    phone: parsed.data.phone,
    role: 'member',
    address: parsed.data.address,
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(newUser);
  saveDb(db);
  res.status(201).json(sanitizeUser(newUser));
});

app.patch('/api/admin/members/:id', requireAdmin, (req, res) => {
  const parsed = adminMemberUpdateSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.params.id && u.role === 'member');
  if (!user) {
    res.status(404).json({ error: 'ไม่พบข้อมูลสมาชิก' });
    return;
  }

  user.name = parsed.data.name;
  user.phone = parsed.data.phone;
  user.address = parsed.data.address;
  if (parsed.data.newPassword) {
    const { hash, salt } = hashPassword(parsed.data.newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    // Invalidate existing sessions after password reset
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
  }
  user.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json(sanitizeUser(user));
});

app.delete('/api/admin/members/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id && u.role === 'member');
  if (idx < 0) {
    res.status(404).json({ error: 'ไม่พบข้อมูลสมาชิก' });
    return;
  }
  const [removed] = db.users.splice(idx, 1);
  db.sessions = db.sessions.filter((s) => s.userId !== removed.id);
  db.carts = db.carts.filter((c) => c.userId !== removed.id);
  saveDb(db);
  res.json({ ok: true });
});

// Products CRUD
app.get('/api/admin/products', requireAdmin, (_req, res) => {
  const db = loadDb();
  res.json([...db.products].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);
  if (!isValidImageSrc(parsed.data.imageUrl)) {
    res.status(400).json({ error: 'ลิงก์รูปภาพไม่ถูกต้อง (รองรับเฉพาะ https://, http:// หรือ /src/assets/)' });
    return;
  }

  const db = loadDb();
  if (!db.categories.some((c) => c.id === parsed.data.categoryId)) {
    res.status(400).json({ error: 'ไม่พบหมวดหมู่สินค้าที่เลือก' });
    return;
  }

  const now = new Date().toISOString();
  const product = {
    id: generateId('prd'),
    ...parsed.data,
    compareAtPrice: parsed.data.compareAtPrice || undefined,
    createdAt: now,
    updatedAt: now,
  };
  db.products.push(product);
  saveDb(db);
  res.status(201).json(product);
});

app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);
  if (!isValidImageSrc(parsed.data.imageUrl)) {
    res.status(400).json({ error: 'ลิงก์รูปภาพไม่ถูกต้อง' });
    return;
  }

  const db = loadDb();
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'ไม่พบสินค้า' });
    return;
  }
  if (!db.categories.some((c) => c.id === parsed.data.categoryId)) {
    res.status(400).json({ error: 'ไม่พบหมวดหมู่สินค้าที่เลือก' });
    return;
  }

  const updated = {
    ...db.products[idx],
    ...parsed.data,
    compareAtPrice: parsed.data.compareAtPrice || undefined,
    updatedAt: new Date().toISOString(),
  };
  db.products[idx] = updated;
  saveDb(db);
  res.json(updated);
});

app.patch('/api/admin/products/:id/stock', requireAdmin, (req, res) => {
  const db = loadDb();
  const prod = db.products.find((p) => p.id === req.params.id);
  if (!prod) {
    res.status(404).json({ error: 'ไม่พบสินค้า' });
    return;
  }

  if (typeof req.body?.stock === 'number') {
    prod.stock = Math.max(0, Math.min(100000, Math.floor(req.body.stock)));
  } else if (typeof req.body?.delta === 'number') {
    prod.stock = Math.max(0, Math.min(100000, prod.stock + Math.floor(req.body.delta)));
  } else {
    res.status(400).json({ error: 'กรุณาระบุจำนวนสินค้าคงเหลือ' });
    return;
  }
  prod.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json(prod);
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'ไม่พบสินค้า' });
    return;
  }
  db.products.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

// Categories CRUD
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  if (db.categories.some((c) => c.slug.toLowerCase() === parsed.data.slug.toLowerCase())) {
    res.status(409).json({ error: 'Slug หมวดหมู่นี้ถูกใช้งานแล้ว' });
    return;
  }
  const cat = {
    id: generateId('cat'),
    ...parsed.data,
    slug: parsed.data.slug.toLowerCase(),
    createdAt: new Date().toISOString(),
  };
  db.categories.push(cat);
  saveDb(db);
  res.status(201).json(cat);
});

app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const cat = db.categories.find((c) => c.id === req.params.id);
  if (!cat) {
    res.status(404).json({ error: 'ไม่พบหมวดหมู่สินค้า' });
    return;
  }
  if (
    db.categories.some(
      (c) => c.id !== cat.id && c.slug.toLowerCase() === parsed.data.slug.toLowerCase()
    )
  ) {
    res.status(409).json({ error: 'Slug หมวดหมู่นี้ถูกใช้งานแล้ว' });
    return;
  }
  cat.name = parsed.data.name;
  cat.slug = parsed.data.slug.toLowerCase();
  cat.description = parsed.data.description;
  cat.sortOrder = parsed.data.sortOrder;
  saveDb(db);
  res.json(cat);
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  if (db.products.some((p) => p.categoryId === req.params.id)) {
    res.status(400).json({ error: 'ไม่สามารถลบหมวดหมู่ที่มีสินค้าผูกอยู่ได้ กรุณาย้ายหรือลบสินค้าก่อน' });
    return;
  }
  const idx = db.categories.findIndex((c) => c.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'ไม่พบหมวดหมู่สินค้า' });
    return;
  }
  db.categories.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

// Promotions CRUD
app.get('/api/admin/promotions', requireAdmin, (_req, res) => {
  const db = loadDb();
  res.json([...db.promotions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

app.post('/api/admin/promotions', requireAdmin, (req, res) => {
  const parsed = promotionSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const code = parsed.data.code.toUpperCase();
  if (db.promotions.some((p) => p.code.toUpperCase() === code)) {
    res.status(409).json({ error: 'โค้ดโปรโมชั่นนี้มีอยู่ในระบบแล้ว' });
    return;
  }
  if (parsed.data.discountType === 'percent' && parsed.data.discountValue > 90) {
    res.status(400).json({ error: 'ส่วนลดแบบเปอร์เซ็นต์ต้องไม่เกิน 90%' });
    return;
  }

  const promo: Promotion = {
    id: generateId('prm'),
    ...parsed.data,
    code,
    maxDiscount: parsed.data.maxDiscount || undefined,
    usedCount: 0,
    createdAt: new Date().toISOString(),
  };
  db.promotions.push(promo);
  saveDb(db);
  res.status(201).json(promo);
});

app.patch('/api/admin/promotions/:id', requireAdmin, (req, res) => {
  const parsed = promotionSchema.safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const idx = db.promotions.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'ไม่พบโปรโมชั่น' });
    return;
  }
  const code = parsed.data.code.toUpperCase();
  if (db.promotions.some((p) => p.id !== req.params.id && p.code.toUpperCase() === code)) {
    res.status(409).json({ error: 'โค้ดโปรโมชั่นนี้มีอยู่ในระบบแล้ว' });
    return;
  }
  if (parsed.data.discountType === 'percent' && parsed.data.discountValue > 90) {
    res.status(400).json({ error: 'ส่วนลดแบบเปอร์เซ็นต์ต้องไม่เกิน 90%' });
    return;
  }

  const updated: Promotion = {
    ...db.promotions[idx],
    ...parsed.data,
    code,
    maxDiscount: parsed.data.maxDiscount || undefined,
  };
  db.promotions[idx] = updated;
  saveDb(db);
  res.json(updated);
});

app.delete('/api/admin/promotions/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const idx = db.promotions.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'ไม่พบโปรโมชั่น' });
    return;
  }
  db.promotions.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

// Orders Management
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const db = loadDb();
  const status = String(req.query.status || '').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  let list = [...db.orders];
  if (status && status !== 'all') {
    list = list.filter((o) => o.status === status);
  }
  if (q) {
    list = list.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.shippingName.toLowerCase().includes(q) ||
        o.shippingPhone.toLowerCase().includes(q) ||
        (o.paymentReference || '').toLowerCase().includes(q)
    );
  }
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(list);
});

app.patch('/api/admin/orders/:id/status', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      status: z.enum(['pending_payment', 'paid', 'shipping', 'delivered', 'cancelled']),
      note: z.string().trim().max(240).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return handleZodError(res, parsed);

  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'ไม่พบคำสั่งซื้อ' });
    return;
  }

  const prevStatus = order.status;
  const nextStatus = parsed.data.status;

  // Restore stock when transitioning into cancelled; deduct if re-opening
  if (prevStatus !== 'cancelled' && nextStatus === 'cancelled') {
    for (const item of order.items) {
      const prod = db.products.find((p) => p.id === item.productId);
      if (prod) prod.stock += item.quantity;
    }
  } else if (prevStatus === 'cancelled' && nextStatus !== 'cancelled') {
    for (const item of order.items) {
      const prod = db.products.find((p) => p.id === item.productId);
      if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
    }
  }

  const now = new Date().toISOString();
  order.status = nextStatus;
  order.updatedAt = now;
  order.statusHistory.push({
    status: nextStatus,
    note: parsed.data.note || `เปลี่ยนสถานะเป็น ${ORDER_STATUS_LABELS[nextStatus]}`,
    at: now,
    by: req.authUser!.name,
  });
  saveDb(db);
  res.json(order);
});

// Sales Report CSV Export
app.get('/api/admin/reports/export', requireAdmin, (_req, res) => {
  const db = loadDb();
  const headers = [
    'เลขที่คำสั่งซื้อ',
    'วันที่สั่งซื้อ',
    'ชื่อลูกค้า',
    'อีเมล',
    'ยอดสินค้า',
    'ส่วนลด',
    'ค่าจัดส่ง',
    'ยอดสุทธิ',
    'โค้ดส่วนลด',
    'ช่องทางชำระเงิน',
    'เลขอ้างอิงชำระเงิน',
    'สถานะ',
  ];
  const rows = db.orders
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((o) =>
      [
        o.orderNumber,
        o.createdAt.slice(0, 10),
        o.shippingName,
        o.customerEmail,
        o.subtotal,
        o.discountAmount,
        o.shippingFee,
        o.total,
        o.promotionCode || '-',
        PAYMENT_METHOD_LABELS[o.paymentMethod],
        o.paymentReference || '-',
        ORDER_STATUS_LABELS[o.status],
      ]
        .map(csvCell)
        .join(',')
    );
  const csv = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sunsun-sales-report.csv"');
  res.send(csv);
});

// 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'ไม่พบ API ที่ร้องขอ' });
});

// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Server error:', err.message);
  res.status(500).json({ error: 'เกิดข้อผิดพลาดภายในระบบ' });
});

// ---------------------------------------------------------------------------
// Frontend Serving (Vite Dev Middleware or Built dist/)
// ---------------------------------------------------------------------------

async function startServer() {
  // Initialize & seed database on startup
  loadDb();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sunsun Winter Store running on http://localhost:${PORT}`);
  });
}

startServer();
