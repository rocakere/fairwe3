import type { Metadata } from 'next';
import './globals.css';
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
      <body className="min-h-screen flex flex-col">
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