# ADR-013: User Scoping and Admin Masquerade

## Status
Accepted

## Context
Design Studio needed to evolve from a single-user prototype gallery to a multi-user system where each user has private prototype spaces, while still allowing administrators to debug user issues and conduct user testing sessions.

## Decision
We implement user scoping to provide private prototype spaces for each user, along with an admin masquerade feature for debugging and user testing sessions.

## Features

### User Scoping
- **Private Spaces**: Each authenticated user sees only their own prototypes
- **Automatic Assignment**: New prototypes are automatically assigned to the creating user
- **Database Migration**: Existing prototypes are migrated to admin ownership during first startup

### Admin Masquerade
- **User Switching**: Admins can view any user's prototype space via dropdown
- **Visual Indicators**: Clear UI showing when masquerading is active
- **Persistent Sessions**: Masquerade state survives page reloads and navigation
- **Easy Return**: One-click return to admin's own view

## Configuration

### Environment Variables

Add to `backend/.env`:

```bash
# Admin Configuration
# Comma-separated list of Clerk user IDs who can masquerade as other users
ADMIN_USER_IDS=user_abc123,user_xyz789
```

### Finding Your Clerk User ID

1. Sign in to your application
2. Open browser developer tools → Console
3. Look for authentication logs that show your user ID
4. Or check the Clerk dashboard for your user ID

## Usage

### For Admins

1. **Masquerade Dropdown**: Appears automatically in the header for admin users
2. **Select User**: Click dropdown to see all users with prototypes
3. **Switch Views**: Click on any user to view their prototype space
4. **Visual Feedback**: UI shows "Viewing as [user_id]" when active
5. **Return**: Click "Return to your view" to switch back

### For Regular Users

- Users see only their own prototypes automatically
- No configuration or special setup required
- Complete privacy - other users cannot access their prototypes

## Technical Architecture

### Backend Components

#### Auth Middleware (`auth-middleware.ts`)
- Detects admin users from `ADMIN_USER_IDS` environment variable
- Handles `?as_user=` query parameter for masquerading
- Sets `effectiveUserId` for database queries
- Provides `isAdmin` and `isMasquerading` flags

#### Database Schema
- `user_id` column added to `prototypes` table
- Automatic migration populates existing prototypes with admin user ID
- Performance index on `user_id` column

#### API Endpoints
- All prototype endpoints filter by `effectiveUserId`
- `/api/admin/users` endpoint for masquerade dropdown (admin-only)
- WebSocket handlers include user_id for prototype creation

### Frontend Components

#### MasqueradeDropdown Component
- Auto-detects admin status by calling admin API
- Lists all users with their prototype count and last activity
- Manages localStorage persistence for masquerade state
- Provides visual feedback and user selection interface

#### API Client Integration
- Automatically adds `?as_user=` parameter to API calls when masquerading
- Persists masquerade state in localStorage
- Restores state on page load

#### State Management
- `MasqueradeProvider` context for application-wide state
- Automatic page refresh when switching users
- Synchronization between components and API client

## Security Considerations

### Admin Authentication
- Admin check happens server-side in auth middleware
- Frontend discovers admin status by attempting admin API calls
- No admin user IDs exposed to client-side code

### Masquerade Restrictions
- Only users in `ADMIN_USER_IDS` can masquerade
- All masquerade requests logged for audit trail
- Clear visual indicators prevent accidental actions
- Read-only access recommended for initial implementation

### Data Isolation
- Complete separation between user prototype spaces
- Database queries automatically scoped by user
- No cross-user data leakage possible

## Development Workflow

### Adding New Admins
1. Get the user's Clerk user ID
2. Add to `ADMIN_USER_IDS` in backend environment
3. Restart backend server
4. Admin dropdown will appear for that user

### Debugging User Issues
1. Use masquerade dropdown to switch to user's view
2. See exactly what they see in their prototype space
3. Test prototype modifications as that user
4. Return to your own view when finished

### Database Migration
The system automatically handles database migration:
- Adds `user_id` column if it doesn't exist
- Assigns existing prototypes to first admin user
- Creates performance index on user_id
- No manual intervention required

## API Reference

### Admin Endpoints

#### GET /api/admin/users
Returns list of users with prototype data for masquerade dropdown.

**Auth**: Admin only  
**Response**:
```json
[
  {
    "user_id": "user_abc123",
    "prototype_count": 5,
    "last_activity": "2024-01-15T10:30:00Z"
  }
]
```

#### Masquerade Parameter
All protected endpoints accept `?as_user={user_id}` parameter for admin masquerading.

**Example**: `GET /api/prototypes?as_user=user_abc123`

### Database Schema

```sql
-- Prototypes table with user scoping
CREATE TABLE prototypes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  user_id TEXT,  -- Added for user scoping
  current_version_id TEXT,
  version_count INTEGER DEFAULT 0,
  version_ids TEXT DEFAULT '[]',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (current_version_id) REFERENCES prototype_files(id)
);

-- Performance index
CREATE INDEX idx_prototypes_user ON prototypes(user_id);
```

## Troubleshooting

### Masquerade Not Working
1. Check `ADMIN_USER_IDS` contains your exact Clerk user ID
2. Verify backend server restarted after environment change
3. Check browser console for authentication errors
4. Confirm user you're masquerading as has created prototypes

### Page Flashing on Masquerade
- This is normal behavior - page refreshes to load new user context
- Masquerade state is restored automatically after refresh

### Admin Dropdown Not Appearing
1. Verify you're listed in `ADMIN_USER_IDS`
2. Check backend logs for admin authentication
3. Ensure `/api/admin/users` endpoint is accessible
4. Clear browser cache and reload

## Future Enhancements

### Organization-Based Sharing
- `organizations` table for team-based access
- `user_organizations` junction table
- `prototype_visibility` enum: private, organization, public

### Enhanced Admin Features
- Prototype modification as other users
- Bulk user management
- Advanced audit logging
- User impersonation notifications

### Read-Only Masquerade
- Prevent accidental modifications while masquerading
- "View Only" mode indicator
- Confirmation dialogs for destructive actions

## Migration Guide

If upgrading from a version without user scoping:

1. **Backup Database**: Always backup `prototypes.db` before upgrading
2. **Set Admin ID**: Add your Clerk user ID to `ADMIN_USER_IDS`
3. **Start Backend**: Migration runs automatically on first startup
4. **Verify Migration**: Check that existing prototypes are accessible
5. **Test Masquerade**: Ensure admin dropdown appears and functions

The migration is designed to be seamless and backward-compatible.