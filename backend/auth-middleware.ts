import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '@clerk/backend';

// Extend Request interface to include auth context
declare module 'express-serve-static-core' {
  interface Request {
    auth?: {
      userId: string;
      sessionId: string;
      orgId?: string;
      isAdmin: boolean;
      effectiveUserId: string;
      isMasquerading: boolean;
    };
  }
}

/**
 * Authentication middleware that validates Clerk JWT tokens
 * Extracts token from Authorization header and validates it
 */
export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ 
        error: 'Authentication required',
        message: 'Missing or invalid Authorization header. Expected format: Bearer <token>'
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    if (!token) {
      res.status(401).json({ 
        error: 'Authentication required',
        message: 'No token provided in Authorization header'
      });
      return;
    }

    // Verify the token with Clerk
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) {
      console.error('🚨 CLERK_SECRET_KEY not configured in environment variables');
      res.status(500).json({ 
        error: 'Server configuration error',
        message: 'Authentication service not properly configured'
      });
      return;
    }

    try {
      // Verify the JWT token using Clerk's backend
      const payload = await verifyToken(token, {
        secretKey,
      });

      // Extract user information from the verified token
      const userId = payload.sub;
      const sessionId = payload.sid;
      const orgId = payload.org_id;

      if (!userId) {
        res.status(401).json({ 
          error: 'Invalid token',
          message: 'Token does not contain valid user identification'
        });
        return;
      }

      // Check if user is admin based on environment variable
      const adminUserIds = process.env.ADMIN_USER_IDS?.split(',') || [];
      const isAdmin = adminUserIds.includes(userId);
      
      // Handle admin masquerading
      const masqueradeUserId = req.query.as_user as string;
      const isMasquerading = !!(isAdmin && masqueradeUserId && masqueradeUserId !== userId);
      const effectiveUserId = isMasquerading ? masqueradeUserId : userId;
      
      // Debug logging for masquerade
      if (masqueradeUserId) {
        console.log(`🎭 Auth middleware - masquerade request: ${masqueradeUserId}, isAdmin: ${isAdmin}, isMasquerading: ${isMasquerading}`);
      }

      // Add auth context to request for use in route handlers
      req.auth = {
        userId,
        sessionId,
        orgId,
        isAdmin,
        effectiveUserId,
        isMasquerading,
      };

      // Log successful authentication (for debugging)
      const timestamp = new Date().toISOString();
      const masqueradeInfo = isMasquerading ? ` (masquerading as ${masqueradeUserId})` : '';
      console.log(`✅ [${timestamp}] Authenticated user: ${userId}${masqueradeInfo} - ${req.method} ${req.path}`);

      next();
    } catch (tokenError: unknown) {
      const errorMessage = tokenError instanceof Error ? tokenError.message : 'Unknown error';
      console.warn(`🔒 Token verification failed:`, errorMessage);
      
      // Handle specific token validation errors
      if (errorMessage?.includes('expired')) {
        res.status(401).json({ 
          error: 'Token expired',
          message: 'Your session has expired. Please sign in again.'
        });
        return;
      }
      
      if (errorMessage?.includes('invalid')) {
        res.status(401).json({ 
          error: 'Invalid token',
          message: 'Invalid authentication token provided.'
        });
        return;
      }

      // Generic token validation failure
      res.status(401).json({ 
        error: 'Authentication failed',
        message: 'Token validation failed. Please sign in again.'
      });
      return;
    }

  } catch (error: unknown) {
    console.error('🚨 Authentication middleware error:', error);
    res.status(500).json({ 
      error: 'Authentication service error',
      message: 'Internal authentication service error'
    });
    return;
  }
};

/**
 * Optional middleware to log authentication attempts for security monitoring
 */
export const logAuthAttempts = (req: Request, _res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  const authHeader = req.headers.authorization;
  const hasAuth = authHeader && authHeader.startsWith('Bearer ');
  const origin = req.get('Origin') || 'no-origin';
  
  console.log(`🔍 [${timestamp}] Auth attempt: ${req.method} ${req.path} - Auth: ${hasAuth ? 'present' : 'missing'} - Origin: ${origin} - IP: ${req.ip}`);
  
  next();
};