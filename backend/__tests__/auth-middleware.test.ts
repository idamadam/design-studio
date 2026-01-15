import { requireAuth, logAuthAttempts } from '../auth-middleware'
import { verifyToken } from '@clerk/backend'
import { createMockRequest, createMockResponse } from './utils/test-factories'
import { mockEnvVars } from './utils/test-helpers'

// Mock Clerk's backend
jest.mock('@clerk/backend')
const mockedVerifyToken = verifyToken as jest.MockedFunction<typeof verifyToken>

describe('Auth Middleware', () => {
  let mockNext: jest.Mock

  beforeEach(() => {
    mockNext = jest.fn()
    jest.clearAllMocks()
    // Silence console during tests
    jest.spyOn(console, 'log').mockImplementation()
    jest.spyOn(console, 'warn').mockImplementation()
    jest.spyOn(console, 'error').mockImplementation()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('requireAuth', () => {
    mockEnvVars({ CLERK_SECRET_KEY: 'test-secret-key' })

    describe('Authorization Header Validation', () => {
      it('should reject requests without Authorization header', async () => {
        const req = createMockRequest()
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Authentication required',
          message: 'Missing or invalid Authorization header. Expected format: Bearer <token>'
        })
        expect(mockNext).not.toHaveBeenCalled()
      })

      it('should reject requests with invalid Authorization format', async () => {
        const req = createMockRequest({
          headers: { authorization: 'InvalidFormat token123' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Authentication required',
          message: 'Missing or invalid Authorization header. Expected format: Bearer <token>'
        })
      })

      it('should reject requests with Bearer but no token', async () => {
        const req = createMockRequest({
          headers: { authorization: 'Bearer ' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Authentication required',
          message: 'No token provided in Authorization header'
        })
      })
    })

    describe('Environment Configuration', () => {
      it('should return 500 when CLERK_SECRET_KEY is not configured', async () => {
        // Temporarily remove the environment variable
        const originalEnv = process.env.CLERK_SECRET_KEY
        delete process.env.CLERK_SECRET_KEY

        const req = createMockRequest({
          headers: { authorization: 'Bearer valid-token' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(500)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Server configuration error',
          message: 'Authentication service not properly configured'
        })

        // Restore environment variable
        process.env.CLERK_SECRET_KEY = originalEnv
      })
    })

    describe('Token Verification', () => {
      beforeEach(() => {
        process.env.CLERK_SECRET_KEY = 'test-secret-key'
      })

      it('should successfully authenticate valid token', async () => {
        const mockPayload = {
          __raw: 'raw-token',
          iss: 'clerk-issuer',
          sub: 'user_123',
          sid: 'session_456',
          org_id: 'org_789',
          nbf: Date.now() / 1000,
          exp: (Date.now() + 3600000) / 1000,
          iat: Date.now() / 1000,
        }
        mockedVerifyToken.mockResolvedValue(mockPayload as any)

        const req = createMockRequest({
          headers: { authorization: 'Bearer valid-token' },
          method: 'GET',
          path: '/api/test'
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(mockedVerifyToken).toHaveBeenCalledWith('valid-token', {
          secretKey: 'test-secret-key'
        })
        expect(req.auth).toEqual({
          userId: 'user_123',
          sessionId: 'session_456',
          orgId: 'org_789',
          effectiveUserId: 'user_123',
          isAdmin: false,
          isMasquerading: false
        })
        expect(mockNext).toHaveBeenCalled()
        expect(res.status).not.toHaveBeenCalled()
      })

      it('should reject token without valid user ID', async () => {
        const mockPayload = {
          __raw: 'raw-token',
          iss: 'clerk-issuer',
          sid: 'session_456',
          nbf: Date.now() / 1000,
          exp: (Date.now() + 3600000) / 1000,
          iat: Date.now() / 1000,
        } // Missing sub (userId)
        mockedVerifyToken.mockResolvedValue(mockPayload as any)

        const req = createMockRequest({
          headers: { authorization: 'Bearer invalid-token' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Invalid token',
          message: 'Token does not contain valid user identification'
        })
        expect(mockNext).not.toHaveBeenCalled()
      })
    })

    describe('Token Error Handling', () => {
      beforeEach(() => {
        process.env.CLERK_SECRET_KEY = 'test-secret-key'
      })

      it('should handle expired token error', async () => {
        const expiredError = new Error('Token is expired')
        mockedVerifyToken.mockRejectedValue(expiredError)

        const req = createMockRequest({
          headers: { authorization: 'Bearer expired-token' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Token expired',
          message: 'Your session has expired. Please sign in again.'
        })
      })

      it('should handle invalid token error', async () => {
        const invalidError = new Error('Token is invalid')
        mockedVerifyToken.mockRejectedValue(invalidError)

        const req = createMockRequest({
          headers: { authorization: 'Bearer invalid-token' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Invalid token',
          message: 'Invalid authentication token provided.'
        })
      })

      it('should handle generic token validation errors', async () => {
        const genericError = new Error('Some other token error')
        mockedVerifyToken.mockRejectedValue(genericError)

        const req = createMockRequest({
          headers: { authorization: 'Bearer problem-token' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Authentication failed',
          message: 'Token validation failed. Please sign in again.'
        })
      })

      it('should handle unexpected middleware errors', async () => {
        // Mock verifyToken to reject with error
        mockedVerifyToken.mockRejectedValue(new Error('Service unavailable'))

        const req = createMockRequest({
          headers: { authorization: 'Bearer token' }
        })
        const res = createMockResponse()

        await requireAuth(req, res, mockNext)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.json).toHaveBeenCalledWith({
          error: 'Authentication failed',
          message: 'Token validation failed. Please sign in again.'
        })
      })
    })
  })

  describe('logAuthAttempts', () => {
    it('should log authentication attempts with present auth header', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation()

      const req = createMockRequest({
        method: 'POST',
        path: '/api/test',
        headers: { authorization: 'Bearer token123' },
        get: jest.fn((header) => header === 'Origin' ? 'https://example.com' : undefined),
        ip: '192.168.1.1'
      })
      const res = createMockResponse()

      logAuthAttempts(req, res, mockNext)

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Auth attempt: POST /api/test - Auth: present - Origin: https://example.com - IP: 192.168.1.1')
      )
      expect(mockNext).toHaveBeenCalled()

      consoleSpy.mockRestore()
    })

    it('should log authentication attempts with missing auth header', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation()

      const req = createMockRequest({
        method: 'GET',
        path: '/api/public',
        get: jest.fn(() => undefined),
        ip: '127.0.0.1'
      })
      const res = createMockResponse()

      logAuthAttempts(req, res, mockNext)

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Auth attempt: GET /api/public - Auth: missing - Origin: no-origin - IP: 127.0.0.1')
      )
      expect(mockNext).toHaveBeenCalled()

      consoleSpy.mockRestore()
    })

    it('should handle request without IP address', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation()

      const req = createMockRequest({
        method: 'PUT',
        path: '/api/update',
        headers: { authorization: 'Basic invalid' },
        get: jest.fn(() => 'https://app.example.com'),
        ip: undefined as any
      })
      const res = createMockResponse()

      logAuthAttempts(req, res, mockNext)

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Auth attempt: PUT /api/update - Auth: missing - Origin: https://app.example.com - IP: undefined')
      )

      consoleSpy.mockRestore()
    })
  })
})