import { withAuth } from 'next-auth/middleware';

export default withAuth({
  callbacks: {
    authorized: ({ token, req }) => {
      if (req.nextUrl.pathname.startsWith('/admin')) return token?.role === 'ADMIN';
      return !!token;
    },
  },
  pages: { signIn: '/login' },
});

export const config = {
  matcher: ['/profile/:path*', '/admin/:path*'],
};
