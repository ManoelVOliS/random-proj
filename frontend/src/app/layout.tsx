import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'random-proj — Roleta de Projetos Aleatórios',
  description: 'Um projeto aleatório por dia. Veja até onde você chega dentro do tempo.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
