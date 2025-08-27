import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

// Define protected routes that require authentication
const isProtectedRoute = createRouteMatcher([
  '/studio(.*)',  // Protect the studio route
  '/prototype(.*)',
  '/api/prototype(.*)',
  '/api/feedback(.*)',
  '/api/prototype-bundle(.*)',
])

// Define public routes that don't require authentication
const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/health',
  '/share(.*)',
  '/api/public(.*)',
])

export default clerkMiddleware(async (auth, req) => {
  try {
    // Skip authentication for public routes
    if (isPublicRoute(req)) {
      // Check if authenticated user is on homepage
      const { userId } = await auth()
      if (userId && req.nextUrl.pathname === '/') {
        return NextResponse.redirect(new URL('/studio', req.url))
      }
      return NextResponse.next()
    }
    
    // Protect routes that require authentication
    if (isProtectedRoute(req)) {
      await auth.protect()
    }
    
    return NextResponse.next()
  } catch (error) {
    console.error('Middleware error:', error)
    // Return a proper response on error instead of throwing
    return NextResponse.next()
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}