import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/webhooks/')) {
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

    // Enforce Password Change
    if (user?.user_metadata?.must_change_password) {
        const isChangePasswordPage = pathname === '/change-password';
        const isAuthCallback = pathname.startsWith('/auth/');
        const isApiCall = pathname.startsWith('/api/');
        
        // Allow the user to visit the change password page, auth callbacks, or API routes
        // Everything else redirects to /change-password
        if (!isChangePasswordPage && !isAuthCallback && !isApiCall) {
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
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
