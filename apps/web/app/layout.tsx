import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CervixAI — Dashboard',
  description: 'Sistema de Triagem Cervical com Inteligência Artificial',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
