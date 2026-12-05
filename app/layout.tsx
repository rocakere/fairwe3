import type { Metadata, Viewport } from 'next';
import './globals.css';
// 全站深色覆盖层，必须排在 globals.css 之后（同层覆盖，后加载者生效）
import './theme-dark.css';
import { SolanaProvider } from '@/components/solana-provider';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import HtmlLang from '@/components/html-lang';
import { OG_IMAGE_EN, SITE_NAME, SITE_URL } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'FAIR — Fair Launch Protocol on Solana',
    template: '%s',
  },
  description:
    'FAIR is a fair-launch protocol on Solana. Fixed 1,000,000,000 supply, no pre-mine, mint and freeze authority revoked, liquidity locked permanently — every launch is verifiable on-chain.',
  applicationName: SITE_NAME,
  keywords: [
    'FAIR',
    'fair launch',
    'Solana',
    'token launch',
    'Meteora DBC',
    'bonding curve',
    'Token-2022',
    'LP locked',
  ],
  authors: [{ name: 'FAIR Protocol', url: SITE_URL }],
  creator: 'FAIR Protocol',
  publisher: 'FAIR Protocol',
  category: 'finance',
  alternates: {
    canonical: '/',
    languages: { 'en-US': '/', 'zh-CN': '/zh', 'x-default': '/' },
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: 'FAIR — Fair Launch Protocol on Solana',
    description:
      'Fixed 1B supply, no pre-mine, authorities revoked, LP locked forever. Fair launches on Solana, verified on-chain.',
    url: '/',
    locale: 'en_US',
    alternateLocale: ['zh_CN'],
    images: [{ url: OG_IMAGE_EN, width: 1200, height: 630, alt: 'FAIR — Fair Launch Protocol on Solana' }],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@fairbackers',
    creator: '@fairbackers',
    title: 'FAIR — Fair Launch Protocol on Solana',
    description:
      'Fixed 1B supply, no pre-mine, authorities revoked, LP locked forever. Fair launches on Solana, verified on-chain.',
    images: [OG_IMAGE_EN],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  icons: {
    icon: [{ url: '/favicon.ico' }],
    shortcut: ['/favicon.ico'],
    apple: [{ url: '/logo.png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#08080d',
  colorScheme: 'dark',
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
