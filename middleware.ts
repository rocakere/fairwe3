import { NextResponse, type NextRequest } from 'next/server';

/**
 * English is the default and lives at the root (`/`); Chinese lives under `/zh`.
 * No cookie and no redirect on the root: every visitor lands on English unless they
 * explicitly navigate to /zh (navbar language switch).
 *
 * Legacy `/en/*` URLs (from before the flip) are permanently redirected to the root
 * equivalent so old shares / bookmarks keep working.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/en' || pathname.startsWith('/en/')) {
    const url = req.nextUrl.clone();
    url.pathname = pathname === '/en' ? '/' : pathname.slice(3);
    return NextResponse.redirect(url, 308);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/en', '/en/:path*'],
};