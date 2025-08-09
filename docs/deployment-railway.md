# Railway Deployment Guide

This guide covers deploying Design Studio to Railway, including solutions for common production issues.

## Prerequisites

- Railway account with project created
- Clerk account with production keys
- GitHub repository connected to Railway

## Environment Variables

### Frontend (UI) Service

Required environment variables for the frontend:

```bash
# Clerk Authentication (Required)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...

# Clerk URLs
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/studio
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/studio

# Backend API URL
NEXT_PUBLIC_API_URL=https://your-backend.railway.app
BACKEND_API_URL=https://your-backend.railway.app

# Railway defaults (set automatically)
NODE_ENV=production
PORT=8080
```

### Backend Service

Required environment variables for the backend:

```bash
# Clerk Authentication
CLERK_SECRET_KEY=sk_live_...

# CORS Configuration
ALLOWED_ORIGINS=https://your-frontend.railway.app

# Claude API (if using)
ANTHROPIC_API_KEY=sk-ant-...

# Railway defaults (set automatically)
NODE_ENV=production
PORT=8080
```

## Configuration Files

Both services include `railway.json` configuration files that specify:

- Build commands
- Start commands
- Health check endpoints
- Restart policies

These files are already configured in the repository.

## Common Issues & Solutions

### Issue 1: Clerk Middleware Error in Production

**Error:** `Clerk: auth() was called but Clerk can't detect usage of clerkMiddleware()`

**Solution:** The middleware has been updated to:
- Include proper error handling
- Define explicit public routes
- Return NextResponse objects correctly
- Add try-catch blocks for production resilience

### Issue 2: Container Restart Loops

**Error:** Containers receiving SIGTERM and restarting

**Solution:** 
- Added health check endpoints (`/api/health` for frontend, `/health` for backend)
- Configured proper restart policies in `railway.json`
- Added graceful shutdown handlers for SIGTERM

### Issue 3: CORS Issues

**Solution:** Configure `ALLOWED_ORIGINS` environment variable in backend to include your frontend URL.

## Deployment Steps

1. **Push to GitHub**
   ```bash
   git add .
   git commit -m "Add Railway deployment configuration"
   git push origin main
   ```

2. **Configure Railway Services**
   - Create two services: one for frontend, one for backend
   - Connect each to the appropriate directory (`/ui` and `/backend`)
   - Add environment variables as listed above

3. **Deploy**
   - Railway will automatically deploy when you push to GitHub
   - Monitor logs for any startup issues
   - Check health endpoints to verify services are running

## Monitoring

### Health Checks

- Frontend: `https://your-frontend.railway.app/api/health`
- Backend: `https://your-backend.railway.app/health`

### Logs

Use Railway's log viewer or CLI:
```bash
railway logs -s frontend
railway logs -s backend
```

## Troubleshooting

### Build Failures

1. Check that all dependencies are in `package.json` (not just devDependencies)
2. Ensure build command matches package.json scripts
3. Verify Node.js version compatibility

### Runtime Errors

1. Check all environment variables are set correctly
2. Verify Clerk keys are for production (pk_live_*, sk_live_*)
3. Ensure database migrations have run (if applicable)
4. Check CORS configuration matches your domain

### Performance Issues

1. Enable caching headers for static assets
2. Consider using Railway's edge network
3. Monitor memory usage and scale if needed

## Security Checklist

- [ ] All sensitive keys are in environment variables, not code
- [ ] CORS is configured to only allow your frontend domain
- [ ] Clerk authentication is properly configured
- [ ] Health check endpoints don't expose sensitive data
- [ ] Production error messages don't leak implementation details

## Support

If issues persist after following this guide:
1. Check Railway status page
2. Review deployment logs in Railway dashboard
3. Verify all environment variables are correctly set
4. Check Clerk dashboard for authentication issues