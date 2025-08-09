import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

// Define protected routes that require authentication
const isProtectedRoute = createRouteMatcher([
  '/studio(.*)',  // Protect the studio route
  '/prototype(.*)',
  '/api/prototype(.*)',
  '/api/feedback(.*)',
  '/api/prototype-bundle(.*)',
])

export default clerkMiddleware(async (auth, req) => {
  const { userId } = await auth()
  
  // Redirect authenticated users from homepage to studio
  if (userId && req.nextUrl.pathname === '/') {
    return Response.redirect(new URL('/studio', req.url))
  }
  
  // Protect routes that require authentication
  if (isProtectedRoute(req)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    // Skip all static files and Next.js internals, but match pages and APIs
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|js|css|map)$).*)',
    // Match API routes
    '/(api|trpc)(.*)',
  ],
}