import React, { useState } from 'react';
import { Lock, Mail, AlertCircle, ArrowRight } from 'lucide-react';
import { useVillaStore } from '../store/useVillaStore';

export const LoginScreen: React.FC = () => {
  const login = useVillaStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const ok = login(email, password);
    if (!ok) {
      setError('Hatalı e-posta veya şifre. Lütfen bilgilerinizi kontrol edin.');
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center bg-slate-950 overflow-hidden px-4">
      {/* Subtle architectural ambient gradient */}
      <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

      <div className="glass-panel relative z-10 w-full max-w-md rounded-2xl p-8">
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-14 h-14 rounded-xl overflow-hidden border border-white/10 shadow-md shadow-sky-500/10 bg-[#08101c] shrink-0">
            <img
              src="/logo.png"
              alt="Akıllı Müstakil Villa 3D"
              className="w-full h-full object-cover scale-[1.2]"
            />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white tracking-tight">
              Akıllı Müstakil Villa 3D
            </h1>
            <p className="text-xs text-slate-400">
              Otomasyon ve Güvenlik Kontrol Merkezi
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              E-posta Adresi
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@villa.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/75 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400/60 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Şifre
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/75 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400/60 transition"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-sky-500/20"
          >
            <span>Sisteme Giriş Yap</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 text-[11px] text-slate-500 flex items-center justify-between">
          <span>3D Dijital İkiz v1.0</span>
          <span>Firebase RTDB Senkron</span>
        </div>
      </div>

      <div className="relative z-10 mt-5 text-center text-xs text-slate-400/70 space-y-1">
        <p>Geliştirici: Mehmet Demir &nbsp;|&nbsp; Öğrenci No: 2522029040</p>
        <p>Kontrol ve Otomasyon Teknolojisi &nbsp;•&nbsp; Araştırma Yöntemleri ve Teknikleri Projesi</p>
      </div>
    </div>
  );
};
