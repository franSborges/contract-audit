import type { Metadata } from 'next';
import '@fontsource-variable/dm-sans';
import './globals.css';
import { SessionGate } from '../components/session';

export const metadata: Metadata = {
  title: 'Contract Audit · Auditoria contratual',
  description: 'Análise de divergências entre medições, contratos e faturas.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const demo = process.env.NODE_ENV === 'development' && process.env.CONTRACT_DEMO === '1';
  return (
    <html lang="pt-BR">
      <body><SessionGate demo={demo}>{children}</SessionGate></body>
    </html>
  );
}
