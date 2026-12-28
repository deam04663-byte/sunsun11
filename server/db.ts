import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CartItem,
  Category,
  Order,
  Product,
  Promotion,
  PublicUser,
  StoreInfo,
  UserRole,
} from '../src/types.ts';
import { hashPassword } from './security.ts';

export interface StoredUser extends PublicUser {
  passwordHash: string;
  passwordSalt: string;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
}

export interface StoredCart {
  userId: string;
  items: CartItem[];
  updatedAt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  categories: Category[];
  products: Product[];
  promotions: Promotion[];
  carts: StoredCart[];
  orders: Order[];
  orderSeq: number;
  storeInfo: StoreInfo;
  meta: {
    version: number;
    adminClaimed: boolean;
    updatedAt: string;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'sunsun-store.json');

const SEED_STORE_INFO: StoreInfo = {
  brandName: 'ซันซัน',
  englishName: 'Sunsun',
  tagline: 'ความอบอุ่นที่เรียบง่ายสำหรับทุกวันในฤดูหนาว',
  freeShippingThreshold: 1500,
  shippingFee: 60,
  bankInfo: {
    bankName: 'ธนาคารกสิกรไทย (KBank)',
    accountName: 'บจก. ซันซัน วินเทอร์ สโตร์',
    accountNumber: '124-8-90342-1',
  },
  promptPayId: '081-234-5678',
  contact: {
    phone: '02-480-1924',
    email: 'hello@sunsun-winter.example',
    lineId: '@sunsun.winter',
    address: '88/12 ถนนนิมมานเหมินท์ ตำบลสุเทพ อำเภอเมือง จังหวัดเชียงใหม่ 50200',
    hours: 'จันทร์ – อาทิตย์ · 09:00 – 20:00 น.',
  },
};

function createSeedDatabase(): DatabaseSchema {
  const now = new Date('2026-12-20T09:00:00.000Z').toISOString();

  const catHoodie = 'cat_hoodie';
  const catKnit = 'cat_knit';
  const catCoat = 'cat_coat';
  const catJacket = 'cat_jacket';

  const categories: Category[] = [
    {
      id: catHoodie,
      slug: 'hoodie',
      name: 'เสื้อฮู้ด',
      description: 'เสื้อฮู้ดผ้าคอตตอนฟลีซเนื้อหนา นุ่มอุ่น สวมใส่สบายทุกวัน',
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: catKnit,
      slug: 'knitwear',
      name: 'เสื้อไหมพรม',
      description: 'ไหมพรมถักลายประณีตและคาร์ดิแกนโมแฮร์เนื้อละมุน',
      sortOrder: 2,
      createdAt: now,
    },
    {
      id: catCoat,
      slug: 'coat',
      name: 'เสื้อโค้ท',
      description: 'โอเวอร์โค้ทผ้าวูลทรงคลาสสิก กันลมหนาวได้ดีเยี่ยม',
      sortOrder: 3,
      createdAt: now,
    },
    {
      id: catJacket,
      slug: 'jacket',
      name: 'เสื้อแจ็กเก็ต',
      description: 'แจ็กเก็ตบุนวมน้ำหนักเบา กันลมและละอองน้ำได้ลงตัว',
      sortOrder: 4,
      createdAt: now,
    },
  ];

  const products: Product[] = [
    {
      id: 'prd_hoodie_cream',
      sku: 'SS-HD-001',
      name: 'เสื้อฮู้ดฟลีซโอเวอร์ไซส์ สีครีม',
      categoryId: catHoodie,
      price: 1190,
      compareAtPrice: 1450,
      description:
        'เสื้อฮู้ดคอตตอนออร์แกนิกบุฟลีซด้านในหนานุ่ม 420 แกรม ตัดเย็บทรงโอเวอร์ไซส์กำลังดี พร้อมเชือกดึงสีเบจอบอุ่น เหมาะสำหรับอากาศ 12–22°C',
      material: 'Cotton 80% · Recycled Polyester Fleece 20% (420 GSM)',
      care: 'ซักเครื่องโหมดถนอมผ้าด้วยน้ำเย็น ตากในที่ร่ม หลีกเลี่ยงการอบร้อนจัด',
      imageUrl: '/src/assets/images/product_hoodie_cream_1798423091204.jpg',
      colors: [
        { name: 'ครีมนม', hex: '#F2EBE0' },
        { name: 'น้ำตาลโอ๊ต', hex: '#B9A38E' },
        { name: 'ฟ้าหมอก', hex: '#C6D9E6' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      stock: 28,
      featured: true,
      bestseller: true,
      isNew: false,
      active: true,
      createdAt: '2026-11-10T08:00:00.000Z',
      updatedAt: now,
    },
    {
      id: 'prd_knit_cocoa',
      sku: 'SS-KN-002',
      name: 'เสื้อไหมพรมถักลายเคเบิล สีโกโก้',
      categoryId: catKnit,
      price: 1490,
      compareAtPrice: 1790,
      description:
        'สเวตเตอร์ไหมพรมถักลายเคเบิลหนาพิเศษ ให้มิติสวยคลาสสิก สัมผัสนุ่มไม่ระคายผิว โทนสีน้ำตาลโกโก้แมตช์ง่ายกับกางเกงยีนส์หรือผ้าวูล',
      material: 'Merino Wool Blend 60% · Soft Acrylic 40%',
      care: 'ซักมือด้วยน้ำยาซักผ้าสำหรับขนสัตว์ บีบน้ำเบาๆ แล้วตากแนวนอน',
      imageUrl: '/src/assets/images/product_knit_brown_1798423088090.jpg',
      colors: [
        { name: 'โกโก้', hex: '#6E4C3B' },
        { name: 'ครีมวานิลลา', hex: '#EEE6D8' },
        { name: 'น้ำตาลเข้ม', hex: '#463127' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      stock: 19,
      featured: true,
      bestseller: true,
      isNew: true,
      active: true,
      createdAt: '2026-11-18T08:00:00.000Z',
      updatedAt: now,
    },
    {
      id: 'prd_coat_camel',
      sku: 'SS-CT-003',
      name: 'เสื้อโค้ทวูลกระดุมสองแถว สีคาเมล',
      categoryId: catCoat,
      price: 3490,
      compareAtPrice: 4200,
      description:
        'โอเวอร์โค้ทผ้าวูลทรงเทเลอร์กระดุมเขาสัตว์สองแถว บุซับในซาตินเต็มตัวช่วยกักเก็บความอบอุ่นได้ดีเยี่ยม เหมาะสำหรับทริปต่างประเทศหรืออากาศหนาว 0–15°C',
      material: 'Australian Wool 75% · Cashmere 10% · Polyamide 15%',
      care: 'แนะนำซักแห้งเท่านั้น แขวนด้วยไม้แขวนทรงกว้างเพื่อรักษารูปทรงไหล่',
      imageUrl: '/src/assets/images/product_coat_camel_1798423091438.jpg',
      colors: [
        { name: 'คาเมล', hex: '#9E734E' },
        { name: 'ครีมงาช้าง', hex: '#E8E0D4' },
        { name: 'เอสเปรสโซ', hex: '#3B2C24' },
      ],
      sizes: ['S', 'M', 'L'],
      stock: 12,
      featured: true,
      bestseller: true,
      isNew: false,
      active: true,
      createdAt: '2026-11-05T08:00:00.000Z',
      updatedAt: now,
    },
    {
      id: 'prd_jacket_frost',
      sku: 'SS-JK-004',
      name: 'เสื้อแจ็กเก็ตดาวน์พัฟเฟอร์ สีฟ้าไอซ์',
      categoryId: catJacket,
      price: 2590,
      compareAtPrice: 2990,
      description:
        'แจ็กเก็ตบุนวมกันลมสีฟ้าอ่อนเนื้อแมตต์ คอตั้งปกป้องลมหนาว เคลือบผิวกันละอองน้ำและหิมะเบาๆ น้ำหนักเบาแต่ให้ความอุ่นระดับ -5 ถึง 10°C',
      material: 'Matte Nylon Shell · Thermal Down Alternative Fill',
      care: 'ซักเครื่องในถุงถนอมผ้าโหมดอ่อนโยน ตากในที่อากาศถ่ายเท',
      imageUrl: '/src/assets/images/product_jacket_lightblue_1798423092956.jpg',
      colors: [
        { name: 'ฟ้าไอซ์', hex: '#BED5E4' },
        { name: 'ขาวหิมะ', hex: '#F3F2EE' },
        { name: 'น้ำตาลม็อคค่า', hex: '#7C6252' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      stock: 4,
      featured: true,
      bestseller: false,
      isNew: true,
      active: true,
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: now,
    },
    {
      id: 'prd_cardigan_sky',
      sku: 'SS-KN-005',
      name: 'คาร์ดิแกนไหมพรมโมแฮร์ สีฟ้าอ่อน',
      categoryId: catKnit,
      price: 1690,
      description:
        'คาร์ดิแกนเนื้อขนโมแฮร์นุ่มฟูแต่งกระดุมลายกระสีน้ำตาล ให้ลุคละมุนอบอุ่น สามารถใส่เดี่ยวหรือสวมทับเสื้อเชิ้ตและเดรสได้อย่างลงตัว',
      material: 'Brushed Mohair 35% · Wool 25% · Nylon 40%',
      care: 'ซักมือด้วยน้ำเย็น ห้ามบิด ตากราบบนผ้าขนหนูแห้ง',
      imageUrl: '/src/assets/images/product_cardigan_blue_1798423092990.jpg',
      colors: [
        { name: 'ฟ้าพาวเดอร์', hex: '#9FC0D8' },
        { name: 'ครีมน้ำนม', hex: '#EFE8DB' },
      ],
      sizes: ['S', 'M', 'L'],
      stock: 15,
      featured: true,
      bestseller: false,
      isNew: true,
      active: true,
      createdAt: '2026-12-08T08:00:00.000Z',
      updatedAt: now,
    },
    {
      id: 'prd_coat_winter_set',
      sku: 'SS-CT-006',
      name: 'โค้ทวูลทรงยาว สีครีมมินิมอล (รุ่นพิเศษ)',
      categoryId: catCoat,
      price: 3890,
      compareAtPrice: 4590,
      description:
        'โค้ทวูลยาวระดับเข่าสีครีมนวลดีไซน์เรียบหรู สวมทับไหมพรมหนาได้ไม่อึดอัด ตัดเย็บประณีตพร้อมกระเป๋าข้างลึกกันหนาว ผลิตจำนวนจำกัดประจำฤดูกาล',
      material: 'Fine Virgin Wool 80% · Cashmere 20%',
      care: 'ซักแห้งเท่านั้น เก็บในถุงคลุมผ้าฝ้ายระบายอากาศ',
      imageUrl: '/src/assets/images/hero_winter_collection_1798423089565.jpg',
      colors: [
        { name: 'ครีมอบอุ่น', hex: '#EAE2D6' },
        { name: 'น้ำตาลเอิร์ธ', hex: '#684F3F' },
      ],
      sizes: ['S', 'M', 'L'],
      stock: 3,
      featured: false,
      bestseller: true,
      isNew: true,
      active: true,
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: now,
    },
  ];

  const promotions: Promotion[] = [
    {
      id: 'prm_winter15',
      code: 'WINTER15',
      title: 'ต้อนรับลมหนาว ลด 15%',
      description: 'รับส่วนลด 15% เมื่อช้อปเสื้อกันหนาวครบ ฿2,000 สูงสุด ฿600',
      discountType: 'percent',
      discountValue: 15,
      minSpend: 2000,
      maxDiscount: 600,
      usageLimit: 200,
      usedCount: 28,
      startDate: '2026-11-01',
      endDate: '2027-02-28',
      active: true,
      createdAt: now,
    },
    {
      id: 'prm_sunsun200',
      code: 'SUNSUN200',
      title: 'โค้ดส่วนลดพิเศษ ฿200',
      description: 'ลดทันที ฿200 เมื่อสั่งซื้อขั้นต่ำ ฿1,500 ทุกหมวดหมู่สินค้า',
      discountType: 'fixed',
      discountValue: 200,
      minSpend: 1500,
      usageLimit: 150,
      usedCount: 19,
      startDate: '2026-11-15',
      endDate: '2027-03-31',
      active: true,
      createdAt: now,
    },
    {
      id: 'prm_first10',
      code: 'COZY10',
      title: 'สมาชิกซันซัน ลด 10%',
      description: 'ลด 10% เมื่อมียอดสั่งซื้อครบ ฿1,000 ไม่มีขั้นต่ำจำนวนชิ้น',
      discountType: 'percent',
      discountValue: 10,
      minSpend: 1000,
      maxDiscount: 400,
      usageLimit: 500,
      usedCount: 41,
      startDate: '2026-10-01',
      endDate: '2027-04-30',
      active: true,
      createdAt: now,
    },
  ];

  // Seeded sample members use random unusable passwords (not hardcoded credentials)
  const makeSampleMember = (id: string, name: string, email: string, phone: string, address: string, createdAt: string): StoredUser => {
    const { hash, salt } = hashPassword(crypto.randomBytes(24).toString('hex'));
    return {
      id,
      name,
      email,
      phone,
      role: 'member',
      address,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt,
      updatedAt: createdAt,
    };
  };

  const users: StoredUser[] = [
    makeSampleMember(
      'usr_sample_1',
      'พิมพ์ชนก วัฒนา',
      'pimchanok.sample@sunsun.local',
      '081-452-8891',
      '45/8 ซอยสุขุมวิท 55 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ 10110',
      '2026-10-14T10:15:00.000Z'
    ),
    makeSampleMember(
      'usr_sample_2',
      'ณัฐพงศ์ ศรีเจริญ',
      'nattapong.sample@sunsun.local',
      '089-720-3345',
      '128 ถนนห้วยแก้ว ตำบลช้างเผือก อำเภอเมือง เชียงใหม่ 50300',
      '2026-11-02T14:20:00.000Z'
    ),
    makeSampleMember(
      'usr_sample_3',
      'กนกวรรณ ธนากุล',
      'kanokwan.sample@sunsun.local',
      '086-901-6712',
      '92 ถนนมิตรภาพ ตำบลในเมือง อำเภอเมือง ขอนแก่น 40000',
      '2026-11-26T09:40:00.000Z'
    ),
  ];

  const orders: Order[] = [
    {
      id: 'ord_seed_1',
      orderNumber: 'SS261001',
      userId: 'usr_sample_1',
      customerName: 'พิมพ์ชนก วัฒนา',
      customerEmail: 'pimchanok.sample@sunsun.local',
      items: [
        {
          productId: 'prd_coat_camel',
          name: 'เสื้อโค้ทวูลกระดุมสองแถว สีคาเมล',
          sku: 'SS-CT-003',
          imageUrl: '/src/assets/images/product_coat_camel_1798423091438.jpg',
          color: 'คาเมล',
          size: 'M',
          unitPrice: 3490,
          quantity: 1,
          lineTotal: 3490,
        },
        {
          productId: 'prd_knit_cocoa',
          name: 'เสื้อไหมพรมถักลายเคเบิล สีโกโก้',
          sku: 'SS-KN-002',
          imageUrl: '/src/assets/images/product_knit_brown_1798423088090.jpg',
          color: 'โกโก้',
          size: 'M',
          unitPrice: 1490,
          quantity: 1,
          lineTotal: 1490,
        },
      ],
      subtotal: 4980,
      discountAmount: 600,
      shippingFee: 0,
      total: 4380,
      promotionCode: 'WINTER15',
      shippingName: 'พิมพ์ชนก วัฒนา',
      shippingPhone: '081-452-8891',
      shippingAddress: '45/8 ซอยสุขุมวิท 55 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ',
      shippingPostalCode: '10110',
      paymentMethod: 'qr_promptpay',
      paymentReference: 'PP-20261028-4419',
      paymentNote: 'ชำระผ่าน PromptPay เรียบร้อย',
      status: 'delivered',
      statusHistory: [
        { status: 'pending_payment', note: 'สร้างคำสั่งซื้อ', at: '2026-10-28T09:10:00.000Z', by: 'ระบบ' },
        { status: 'paid', note: 'ตรวจสอบยอดชำระแล้ว', at: '2026-10-28T09:45:00.000Z', by: 'ผู้ดูแลร้าน' },
        { status: 'shipping', note: 'จัดส่งผ่าน Kerry Express', at: '2026-10-29T10:00:00.000Z', by: 'ผู้ดูแลร้าน' },
        { status: 'delivered', note: 'ลูกค้ารับสินค้าแล้ว', at: '2026-10-31T15:30:00.000Z', by: 'ผู้ดูแลร้าน' },
      ],
      createdAt: '2026-10-28T09:10:00.000Z',
      updatedAt: '2026-10-31T15:30:00.000Z',
    },
    {
      id: 'ord_seed_2',
      orderNumber: 'SS261102',
      userId: 'usr_sample_2',
      customerName: 'ณัฐพงศ์ ศรีเจริญ',
      customerEmail: 'nattapong.sample@sunsun.local',
      items: [
        {
          productId: 'prd_hoodie_cream',
          name: 'เสื้อฮู้ดฟลีซโอเวอร์ไซส์ สีครีม',
          sku: 'SS-HD-001',
          imageUrl: '/src/assets/images/product_hoodie_cream_1798423091204.jpg',
          color: 'ครีมนม',
          size: 'L',
          unitPrice: 1190,
          quantity: 2,
          lineTotal: 2380,
        },
        {
          productId: 'prd_jacket_frost',
          name: 'เสื้อแจ็กเก็ตดาวน์พัฟเฟอร์ สีฟ้าไอซ์',
          sku: 'SS-JK-004',
          imageUrl: '/src/assets/images/product_jacket_lightblue_1798423092956.jpg',
          color: 'ฟ้าไอซ์',
          size: 'L',
          unitPrice: 2590,
          quantity: 1,
          lineTotal: 2590,
        },
      ],
      subtotal: 4970,
      discountAmount: 200,
      shippingFee: 0,
      total: 4770,
      promotionCode: 'SUNSUN200',
      shippingName: 'ณัฐพงศ์ ศรีเจริญ',
      shippingPhone: '089-720-3345',
      shippingAddress: '128 ถนนห้วยแก้ว ตำบลช้างเผือก อำเภอเมือง เชียงใหม่',
      shippingPostalCode: '50300',
      paymentMethod: 'bank_transfer',
      paymentReference: 'KB-20261119-8812',
      paymentNote: 'โอนเงินผ่าน KBank',
      status: 'delivered',
      statusHistory: [
        { status: 'pending_payment', note: 'สร้างคำสั่งซื้อ', at: '2026-11-19T11:20:00.000Z', by: 'ระบบ' },
        { status: 'paid', note: 'ยืนยันการโอนเงิน', at: '2026-11-19T12:05:00.000Z', by: 'ผู้ดูแลร้าน' },
        { status: 'delivered', note: 'จัดส่งสำเร็จ', at: '2026-11-21T16:40:00.000Z', by: 'ผู้ดูแลร้าน' },
      ],
      createdAt: '2026-11-19T11:20:00.000Z',
      updatedAt: '2026-11-21T16:40:00.000Z',
    },
    {
      id: 'ord_seed_3',
      orderNumber: 'SS261203',
      userId: 'usr_sample_3',
      customerName: 'กนกวรรณ ธนากุล',
      customerEmail: 'kanokwan.sample@sunsun.local',
      items: [
        {
          productId: 'prd_cardigan_sky',
          name: 'คาร์ดิแกนไหมพรมโมแฮร์ สีฟ้าอ่อน',
          sku: 'SS-KN-005',
          imageUrl: '/src/assets/images/product_cardigan_blue_1798423092990.jpg',
          color: 'ฟ้าพาวเดอร์',
          size: 'S',
          unitPrice: 1690,
          quantity: 1,
          lineTotal: 1690,
        },
        {
          productId: 'prd_coat_winter_set',
          name: 'โค้ทวูลทรงยาว สีครีมมินิมอล (รุ่นพิเศษ)',
          sku: 'SS-CT-006',
          imageUrl: '/src/assets/images/hero_winter_collection_1798423089565.jpg',
          color: 'ครีมอบอุ่น',
          size: 'S',
          unitPrice: 3890,
          quantity: 1,
          lineTotal: 3890,
        },
      ],
      subtotal: 5580,
      discountAmount: 400,
      shippingFee: 0,
      total: 5180,
      promotionCode: 'COZY10',
      shippingName: 'กนกวรรณ ธนากุล',
      shippingPhone: '086-901-6712',
      shippingAddress: '92 ถนนมิตรภาพ ตำบลในเมือง อำเภอเมือง ขอนแก่น',
      shippingPostalCode: '40000',
      paymentMethod: 'qr_promptpay',
      paymentReference: 'PP-20261215-9910',
      status: 'shipping',
      statusHistory: [
        { status: 'pending_payment', note: 'สร้างคำสั่งซื้อ', at: '2026-12-15T08:05:00.000Z', by: 'ระบบ' },
        { status: 'paid', note: 'ชำระเงินสำเร็จ', at: '2026-12-15T08:30:00.000Z', by: 'ผู้ดูแลร้าน' },
        { status: 'shipping', note: 'กำลังนำส่งพัสดุ', at: '2026-12-16T09:15:00.000Z', by: 'ผู้ดูแลร้าน' },
      ],
      createdAt: '2026-12-15T08:05:00.000Z',
      updatedAt: '2026-12-16T09:15:00.000Z',
    },
    {
      id: 'ord_seed_4',
      orderNumber: 'SS261204',
      userId: 'usr_sample_1',
      customerName: 'พิมพ์ชนก วัฒนา',
      customerEmail: 'pimchanok.sample@sunsun.local',
      items: [
        {
          productId: 'prd_hoodie_cream',
          name: 'เสื้อฮู้ดฟลีซโอเวอร์ไซส์ สีครีม',
          sku: 'SS-HD-001',
          imageUrl: '/src/assets/images/product_hoodie_cream_1798423091204.jpg',
          color: 'ฟ้าหมอก',
          size: 'M',
          unitPrice: 1190,
          quantity: 1,
          lineTotal: 1190,
        },
      ],
      subtotal: 1190,
      discountAmount: 0,
      shippingFee: 60,
      total: 1250,
      shippingName: 'พิมพ์ชนก วัฒนา',
      shippingPhone: '081-452-8891',
      shippingAddress: '45/8 ซอยสุขุมวิท 55 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ',
      shippingPostalCode: '10110',
      paymentMethod: 'bank_transfer',
      status: 'pending_payment',
      statusHistory: [
        { status: 'pending_payment', note: 'รอการแจ้งโอนเงินจากลูกค้า', at: '2026-12-24T13:10:00.000Z', by: 'ระบบ' },
      ],
      createdAt: '2026-12-24T13:10:00.000Z',
      updatedAt: '2026-12-24T13:10:00.000Z',
    },
  ];

  return {
    users,
    sessions: [],
    categories,
    products,
    promotions,
    carts: [],
    orders,
    orderSeq: 1205,
    storeInfo: SEED_STORE_INFO,
    meta: {
      version: 1,
      adminClaimed: false,
      updatedAt: now,
    },
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.users)) {
        // Prune expired sessions on load
        const now = Date.now();
        parsed.sessions = (parsed.sessions || []).filter((s) => Date.parse(s.expiresAt) > now);
        cachedDb = parsed;
        return cachedDb;
      }
    } catch (err) {
      console.error('Failed to read DB file, recreating:', err);
    }
  }
  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDir();
  db.meta.updatedAt = new Date().toISOString();
  const tmpFile = `${DB_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  cachedDb = db;
}

export function sanitizeUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    address: user.address,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
