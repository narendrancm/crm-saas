import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { decryptSession } from '@/lib/session';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Read session cookie
  const sessionToken = request.cookies.get('session')?.value;
  const session = sessionToken ? await decryptSession(sessionToken) : null;

  // Protect /dashboard routes
  if (pathname.startsWith('/dashboard')) {
    if (!session) {
      const url = new URL('/login', request.url);
      return NextResponse.redirect(url);
    }
  }

  // Redirect logged-in users away from /login, /signup, /invite
  if (pathname === '/login' || pathname === '/signup') {
    if (session) {
      const url = new URL('/dashboard', request.url);
      return NextResponse.redirect(url);
    }
  }

  // If user lands on root "/", redirect to dashboard if logged in, else login
  if (pathname === '/') {
    if (session) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    } else {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes, optional: if you have public webhooks like Stripe, exclude them!)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api/webhooks|_next/static|_next/image|favicon.ico).*)',
  ],
};
