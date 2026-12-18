import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Webhook and Static Asset Bypass
  if (pathname.startsWith('/api/webhooks/') || pathname.startsWith('/_next/') || pathname.includes('/favicon.ico') || pathname === '/sw.js' || pathname === '/offline.html' || pathname === '/manifest.webmanifest') {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    url,
    key,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  try {
    const { data: { user } } = await supabase.auth.getUser();

    // 2. Enforce Password Change Protocol
    if (user?.app_metadata?.must_change_password) {
        const isChangePasswordPage = pathname === '/change-password';
        const isResetPasswordPage = pathname === '/reset-password';
        const isForgotPasswordPage = pathname === '/forgot-password';
        const isChangePasswordApi = pathname === '/api/auth/change-password';
        const isAuthCallback = pathname.startsWith('/auth/');
        const isSignOut = pathname === '/signin' || pathname === '/';

        // Do not redirect for authorized recovery routes or the reset interface itself
        if (!isChangePasswordPage && !isResetPasswordPage && !isForgotPasswordPage && !isChangePasswordApi && !isAuthCallback && !isSignOut) {
            return NextResponse.redirect(new URL('/change-password', request.url));
        }
    }
  } catch (e) {
    console.error('[MIDDLEWARE_AUTH_REFRESH_ERROR]', e);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
