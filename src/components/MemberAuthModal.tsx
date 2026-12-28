import { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { CartItem, PublicUser } from '../types';
import { SunsunLogoMark } from './BrandMark';

interface MemberAuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  hintMessage?: string | null;
  onClose: () => void;
  onSuccess: (token: string, user: PublicUser, cart: CartItem[]) => void;
}

export function MemberAuthModal({
  open,
  initialMode = 'login',
  hintMessage,
  onClose,
  onSuccess,
}: MemberAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), phone: phone.trim(), password };
      const res = await apiRequest<{ token: string; user: PublicUser; cart: CartItem[] }>(endpoint, {
        method: 'POST',
        body,
      });
      onSuccess(res.token, res.user, res.cart || []);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถดำเนินการได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2E221B]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'login' ? 'เข้าสู่ระบบสมาชิก' : 'สมัครสมาชิก'}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white rounded-2xl border border-[#E6DDD0] shadow-2xl p-6 sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่าง"
          className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center text-[#6E5E54] hover:bg-[#F3EDE3]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <SunsunLogoMark className="w-8 h-8" />
          <div>
            <h2 className="text-xl font-semibold text-[#2E221B]">
              {mode === 'login' ? 'เข้าสู่ระบบสมาชิก' : 'สมัครสมาชิกซันซัน'}
            </h2>
            <p className="text-xs text-[#6E5E54]">สำหรับลูกค้าเพื่อสั่งซื้อสินค้าและติดตามพัสดุ</p>
          </div>
        </div>

        {/* Segmented mode switch */}
        <div className="grid grid-cols-2 p-1 rounded-lg bg-[#F3EDE3] mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              mode === 'login' ? 'bg-white text-[#2E221B] shadow-sm' : 'text-[#6E5E54]'
            }`}
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              mode === 'register' ? 'bg-white text-[#2E221B] shadow-sm' : 'text-[#6E5E54]'
            }`}
          >
            สมัครสมาชิก
          </button>
        </div>

        {hintMessage && (
          <div className="mb-4 p-3 rounded-lg bg-[#EBF3F8] border border-[#C9DDE9] text-xs text-[#2E221B]">
            {hintMessage}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[#FDF2F2] border border-[#E8C5C5] text-xs text-[#9C3D3D]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#2E221B] mb-1">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="กรอกชื่อ-นามสกุล"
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
                  placeholder="08X-XXX-XXXX"
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#2E221B] mb-1">อีเมล</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2E221B] mb-1">รหัสผ่าน</label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 6 : 1}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'อย่างน้อย 6 ตัวอักษร' : 'กรอกรหัสผ่าน'}
              className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 mt-2 rounded-lg bg-[#5C4033] text-white text-sm font-medium hover:bg-[#493227] disabled:bg-[#C7BBAF] transition-colors"
          >
            {submitting
              ? 'กำลังดำเนินการ...'
              : mode === 'login'
              ? 'เข้าสู่ระบบ'
              : 'สมัครสมาชิก'}
          </button>
        </form>
      </div>
    </div>
  );
}
