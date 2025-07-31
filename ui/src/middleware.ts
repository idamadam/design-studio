import { clerkMiddleware } from '@clerk/nextjs/server'

// Temporarily disable auth protection for testing
export default clerkMiddleware()

export const config = {
  matcher: [
    '/((?!.*\\..*|_next).*)',
    '/(api|trpc)(.*)',
  ],
}