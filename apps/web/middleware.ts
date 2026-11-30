import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';
import { LOCALE_COOKIE_NAME, isValidLocale } from './i18n';

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split('/')[1];

  // Only apply cookie-based redirection on unprefixed entry paths (e.g. /, /frame, /card).
  // Explicit locale URLs (e.g. /en/frame, /zh/frame) are never redirected so SEO and URL sharing stay intact.
  if (!isValidLocale(firstSegment)) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
    if (isValidLocale(cookieLocale)) {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = pathname === '/' ? `/${cookieLocale}` : `/${cookieLocale}${pathname}`;
      const response = NextResponse.redirect(targetUrl, 307);
      response.headers.set('Vary', 'Cookie');
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    }

    const response = intlMiddleware(request);
    response.headers.append('Vary', 'Cookie');
    return response;
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: [
    // Skip all internal paths (_next, _vercel, api, serwist) and any static file with an extension (e.g. sw.js, icons, fonts)
    '/((?!_next|_vercel|api|serwist|version|~offline|.*\\..*).*)',
  ],
};
