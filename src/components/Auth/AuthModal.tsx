import React, { useState } from 'react';
import { User } from '../../types';
import { loginUser, registerUser } from '../../services/api';
import { FileText, Lock, Mail, Building2, LogIn, UserPlus, AlertCircle } from 'lucide-react';

interface AuthModalProps {
  onSuccess: (user: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password.trim()) {
      setErrorMsg('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }

    if (isRegister && !companyName.trim()) {
      setErrorMsg('กรุณากรอกชื่อบริษัท/ร้านค้า');
      return;
    }

    setIsLoading(true);

    try {
      let user: User;
      if (isRegister) {
        user = await registerUser(email, password, companyName);
      } else {
        user = await loginUser(email, password);
      }
      onSuccess(user);
    } catch (err: any) {
      setErrorMsg(err.message || 'การเข้าสู่ระบบล้มเหลว');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 text-center space-y-2">
          <div className="w-12 h-12 bg-blue-600 rounded-xl mx-auto flex items-center justify-center text-white shadow-md">
            <FileText className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold tracking-tight">ระบบเอกสารธุรกิจไทย</h2>
          <p className="text-xs text-slate-400">
            {isRegister ? 'ลงทะเบียนสร้างบัญชีผู้ใช้งานใหม่' : 'เข้าสู่ระบบเพื่อจัดการเอกสารของคุณ'}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อบริษัท / ชื่อร้านค้า <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="เช่น บริษัท มีเดีย แอ็ดวานซ์ พรินท์ จำกัด"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              อีเมลผู้ใช้งาน (Email) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="demo@example.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รหัสผ่าน (Password) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold text-sm rounded-xl shadow-md transition flex items-center justify-center space-x-2 mt-2"
          >
            {isRegister ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>{isLoading ? 'กำลังดำเนินการ...' : isRegister ? 'ลงทะเบียนสร้างบัญชี' : 'เข้าสู่ระบบ'}</span>
          </button>

          {/* Toggle Register/Login */}
          <div className="text-center pt-2 text-xs text-slate-500">
            {isRegister ? (
              <p>
                มีบัญชีอยู่แล้ว?{' '}
                <button
                  type="button"
                  onClick={() => { setIsRegister(false); setErrorMsg(''); }}
                  className="font-bold text-blue-600 hover:underline"
                >
                  เข้าสู่ระบบที่นี่
                </button>
              </p>
            ) : (
              <p>
                ยังไม่มีบัญชีผู้ใช้งาน?{' '}
                <button
                  type="button"
                  onClick={() => { setIsRegister(true); setErrorMsg(''); }}
                  className="font-bold text-blue-600 hover:underline"
                >
                  สมัครสมาชิกใหม่ที่นี่
                </button>
              </p>
            )}
          </div>

          {/* Demo account hint */}
          <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 space-y-1">
            <span className="font-bold text-slate-800 block">บัญชีทดสอบด่วน (Demo Account):</span>
            <p>อีเมล: <code className="bg-slate-200 px-1 rounded font-mono">demo@example.com</code></p>
            <p>รหัสผ่าน: <code className="bg-slate-200 px-1 rounded font-mono">123456</code></p>
          </div>
        </form>
      </div>
    </div>
  );
};
