import { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { PublicUser } from '../../types';
import { SunsunLogoMark } from '../BrandMark';

interface AdminAuthScreenProps {
  onSuccess: (token: string, user: PublicUser) => void;
  onBackToStore: () => void;
}

interface BootstrapStatus {
  envConfigured: boolean;
  hasAdmin: boolean;
  needsSetup: boolean;
}

export function AdminAuthScreen({ onSuccess, onBackToStore }: AdminAuthScreenProps) {
  const [status, setStatus] = useState<BootstrapStatus | null>(null);
  const [name, setName] = useState('เจ้าของร้านซันซัน');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<BootstrapStatus>('/api/admin/bootstrap-status')
      .then((res) => setStatus(res))
      .catch(() => setStatus({ envConfigured: false, hasAdmin: true, needsSetup: false }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (status?.needsSetup) {
      if (password !== confirmPassword) {
        setError('รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน');
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiRequest<{ token: string; user: PublicUser }>('/api/admin/auth/setup', {
          method: 'POST',
          body: { name: name.trim(), email: email.trim(), password },
        });
        onSuccess(res.token, res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ไม่สามารถตั้งค่าบัญชีผู้ดูแลร้านได้');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: PublicUser }>('/api/admin/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บัญชีหรือรหัสผ่านผู้ดูแลร้านไม่ถูกต้อง');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3EDE3]/60 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6DDD0] shadow-xl p-7 sm:p-8">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5E54] hover:text-[#5C4033] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          กลับหน้าร้านซันซัน
        </button>

        <div className="flex items-center gap-3 mb-5">
          <SunsunLogoMark className="w-9 h-9" />
          <div>
            <h1 className="text-xl font-semibold text-[#2E221B]">
              {status?.needsSetup ? 'ตั้งค่าบัญชีผู้ดูแลร้านครั้งแรก' : 'เข้าสู่ระบบผู้ดูแลร้าน'}
            </h1>
            <p className="text-xs text-[#6E5E54]">ระบบหลังบ้านร้านซันซัน (Sunsun Admin)</p>
          </div>
        </div>

        {status?.needsSetup ? (
          <div className="mb-5 p-3.5 rounded-xl bg-[#EBF3F8] border border-[#C9DDE9] text-xs text-[#2E221B] leading-relaxed flex gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#4A7B9D] shrink-0 mt-0.5" />
            <span>
              ยังไม่ได้ตั้งค่าบัญชีผู้ดูแลร้านในระบบ กรุณากำหนดอีเมลและรหัสผ่านสำหรับเจ้าของร้าน (อย่างน้อย 8 ตัวอักษร) ระบบจะเข้ารหัสรหัสผ่านและล็อกหน้าตั้งค่านี้ทันทีหลังสร้างสำเร็จ
            </span>
          </div>
        ) : (
          <p className="mb-5 text-xs text-[#6E5E54] leading-relaxed">
            หน้านี้แยกจากระบบสมาชิกทั่วไปสำหรับเจ้าของร้านและผู้ดูแลระบบที่ได้รับอนุญาตเท่านั้น
          </p>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[#FDF2F2] border border-[#E8C5C5] text-xs text-[#9C3D3D]">
            {error}
          </div>
        )}

        {status === null ? (
          <p className="text-sm text-[#6E5E54] py-8 text-center">กำลังตรวจสอบสถานะระบบ...</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {status.needsSetup && (
              <div>
                <label className="block text-xs font-medium text-[#2E221B] mb-1">ชื่อผู้ดูแลร้าน</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#2E221B] mb-1">อีเมลผู้ดูแลร้าน</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@sunsun-winter.example"
                className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2E221B] mb-1">รหัสผ่าน</label>
              <input
                type="password"
                required
                minLength={status.needsSetup ? 8 : 1}
                autoComplete={status.needsSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={status.needsSetup ? 'อย่างน้อย 8 ตัวอักษร' : 'กรอกรหัสผ่านผู้ดูแลร้าน'}
                className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
              />
            </div>

            {status.needsSetup && (
              <div>
                <label className="block text-xs font-medium text-[#2E221B] mb-1">ยืนยันรหัสผ่าน</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#4A7B9D] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-[#2E221B] text-white text-sm font-medium hover:bg-[#433329] disabled:bg-[#9E8E82] transition-colors"
            >
              {submitting
                ? 'กำลังตรวจสอบ...'
                : status.needsSetup
                ? 'สร้างบัญชีผู้ดูแลร้านและเข้าสู่ระบบ'
                : 'เข้าสู่ระบบหลังบ้าน'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
