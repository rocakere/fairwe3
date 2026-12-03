import type { Metadata } from 'next';
import './globals.css';
// 全站深色覆盖层，必须排在 globals.css 之后（同层覆盖，后加载者生效）
import './theme-dark.css';
import { SolanaProvider } from '@/components/solana-provider';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import HtmlLang from '@/components/html-lang';
export const metadata: Metadata = {
  title: 'FLP Backers | Solana Fair Launch Token Standard',
  description: 'One-click deploy Solana tokens with buy/sell tax, auto-burn and holder dividends. Jito Bundle anti-MEV launch.',
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="theme-dark min-h-screen flex flex-col">
        <HtmlLang />
        <SolanaProvider>
          <Navbar />
          <main className="flex-grow">
            {children}
          </main>
          <Footer />
        </SolanaProvider>
      </body>
    </html>
  );
}
