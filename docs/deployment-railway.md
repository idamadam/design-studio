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

# Database Persistence (NEW - Phase 2)
DB_PATH=/data/prototypes.db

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

## Database Persistence (Phase 2)

### Overview

Design Studio now includes persistent SQLite database storage for Railway deployments. This ensures that:

- ✅ Prototype data survives deployment restarts
- ✅ LLM run tracking data is preserved
- ✅ Version history is maintained across deployments
- ✅ Zero data loss during Railway service updates

### Volume Configuration

Railway volumes are configured through the dashboard UI, not in railway.json files:

**Environment Variable Setup:**
```bash
DB_PATH=/data/prototypes.db
```

**Note:** Volume mount paths are managed through Railway's service settings dashboard rather than configuration files. The railway.json handles build/deploy settings only.

### Volume Setup in Railway Dashboard

1. **Navigate to your backend service** in Railway dashboard
2. **Go to Settings → Volumes**
3. **Click "Attach Volume"**
4. **Configure volume settings:**
   - Mount Path: `/data`
   - Size: 0.5GB (Free/Trial), 5GB (Hobby), or larger based on usage
5. **Add environment variable:**
   - Variable: `DB_PATH`
   - Value: `/data/prototypes.db`
6. **Deploy the service** - Railway will automatically mount the volume

**Important:** Railway automatically provides `RAILWAY_VOLUME_MOUNT_PATH` environment variable, but we use `DB_PATH` for explicit configuration.

### Database Migration

The system automatically:
- Creates the `/data` directory if it doesn't exist
- Initializes the SQLite database with all required schemas
- Migrates any existing data (if upgrading from local deployment)

### Backup Strategy

**Automatic Protection:**
- Railway volumes are automatically backed up
- Database schema includes automatic versioning
- All prototype modifications create new versions (no data overwrites)

**Manual Backup (Optional):**
```bash
# Use Railway CLI to access your service
railway shell -s backend

# Create backup
cp /data/prototypes.db /data/prototypes-backup-$(date +%Y%m%d).db
```

### Monitoring Database Health

**Check database path in logs:**
```
📂 Using database path: /data/prototypes.db
```

**Analytics command (via Railway shell):**
```bash
railway run -s backend npm run analytics
```

### Development vs Production Paths

**Local Development:**
- Uses `prototypes.db` in project root
- No volume configuration needed

**Railway Production:**
- Uses `/data/prototypes.db` (persistent volume)
- Configured via `DB_PATH` environment variable

### Volume Size Guidelines

**Free/Trial (0.5GB):**
- Suitable for personal projects
- ~1000 prototypes with full history

**Hobby (5GB):**
- Recommended for teams
- ~10,000 prototypes with analytics

**Pro (50GB):**
- Enterprise usage
- Unlimited practical storage

### Troubleshooting Persistence

**Issue: Database not persisting**
1. Verify `DB_PATH` environment variable is set
2. Check volume is properly mounted in Railway dashboard
3. Ensure `/data` directory has write permissions

**Issue: "Cannot open database because the directory does not exist"**
- This is resolved automatically by the new directory creation logic
- If persisting, check Railway volume configuration

**Issue: Performance degradation**
1. Monitor volume size usage
2. Consider upgrading volume size
3. Use analytics to identify high-usage patterns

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
- [ ] Database volume is properly secured via Railway's volume system
- [ ] `DB_PATH` environment variable points to volume mount path
- [ ] No sensitive prototype data is logged in application logs

## Support

If issues persist after following this guide:
1. Check Railway status page
2. Review deployment logs in Railway dashboard
3. Verify all environment variables are correctly set
4. Check Clerk dashboard for authentication issues