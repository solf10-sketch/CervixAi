'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { authApi } from '../../lib/api';
import { getToken, clearToken } from '../../lib/session';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: '📊' },
  { href: '/patients', label: 'Pacientes', icon: '👤' },
  { href: '/exams', label: 'Exames', icon: '🔬' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!getToken()) router.replace('/login');
  }, []);

  const handleLogout = async () => {
    try { await authApi.logout(); } catch { /* ignora erros de rede no logout */ }
    clearToken();
    router.replace('/login');
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="w-64 bg-[#1e3a5f] text-white flex flex-col flex-shrink-0">
        {/* Logo */}
        <div className="px-6 py-8 border-b border-blue-800">
          <h1 className="text-2xl font-extrabold tracking-tight">CervixAI</h1>
          <p className="text-blue-300 text-xs mt-1">Triagem Cervical com IA</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-6 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-blue-100 hover:bg-blue-800 hover:text-white'
                }`}
              >
                <span className="text-base">{icon}</span>
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Logout + disclaimer */}
        <div className="px-4 py-4 border-t border-blue-800 space-y-3">
          <button
            onClick={handleLogout}
            className="w-full text-left flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-blue-200 hover:bg-blue-800 hover:text-white transition-colors"
          >
            <span>🚪</span> Sair
          </button>
          <p className="text-xs text-blue-400 leading-relaxed">
            Ferramenta auxiliar de triagem. Não substitui avaliação clínica.
            CFM / Lei 13.787/2018
          </p>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
