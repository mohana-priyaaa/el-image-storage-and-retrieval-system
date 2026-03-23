# Password Age Expiry + Superadmin Notification Feature

## Overview

This feature automatically tracks password age and notifies superadmin users when passwords expire. The system runs a daily check at midnight to identify users with expired passwords and creates notifications for the superadmin.

## Database Changes

### Migration Script

Run the migration script to add the necessary database structures:

```bash
psql -U your_user -d your_database -f migrations/add_password_expiry.sql
```

This script:
1. Adds `password_updated_at` column to `auth.users` table
2. Creates a trigger to automatically update `password_updated_at` when password changes
3. Creates `logs.notifications` table for storing notifications
4. Creates necessary indexes for performance

### Schema Changes

**Users Table (`auth.users`):**
- Added: `password_updated_at TIMESTAMP DEFAULT NOW()`

**Notifications Table (`logs.notifications`):**
- `id SERIAL PRIMARY KEY`
- `user_id INT NOT NULL REFERENCES auth.users(id)`
- `message TEXT NOT NULL`
- `is_read BOOLEAN DEFAULT FALSE`
- `type VARCHAR(50) DEFAULT 'password_expired'`
- `created_at TIMESTAMP DEFAULT NOW()`

## Backend Implementation

### Configuration

Add to your `.env` file:
```env
PASSWORD_EXPIRY_DAYS=90
```

For testing (expires after 1 day):
```env
PASSWORD_EXPIRY_DAYS=1
```

### Scheduled Job

The password expiry check runs daily at midnight (00:00) using APScheduler:
- Job ID: `password_expiry_check`
- Trigger: CronTrigger (hour=0, minute=0)
- Function: `check_password_expiry()` in `scheduler_service.py`

The job:
1. Finds all users with passwords older than `PASSWORD_EXPIRY_DAYS`
2. Excludes `systemadmin` users (they have fixed passwords)
3. Creates notifications for superadmin (user_id = 1 or username = 'superadmin')
4. Avoids duplicate notifications (checks for existing unread notifications)

### API Endpoints

#### GET /api/notifications
Returns all unread notifications for the current superadmin user.

**Response:**
```json
[
  {
    "id": 1,
    "user_id": 1,
    "message": "User 'john' (ID: 5) has an expired password. Password was last updated 95 days ago (expires after 90 days).",
    "is_read": false,
    "type": "password_expired",
    "created_at": "2025-01-20T00:00:00"
  }
]
```

#### PUT /api/notifications/{id}/read
Marks a notification as read.

**Response:**
```json
{
  "id": 1,
  "user_id": 1,
  "message": "...",
  "is_read": true,
  "type": "password_expired",
  "created_at": "2025-01-20T00:00:00"
}
```

### Password Update Logic

When a password is changed:
1. The password hash is updated
2. `password_updated_at` is automatically set to `NOW()` via database trigger
3. The change is logged in audit logs

## Frontend Implementation

### Notification Store

The frontend uses `notificationStore.js` to:
- Fetch notifications from the backend API
- Poll for new notifications every 30 seconds
- Mark notifications as read
- Display unread count badge

### Header Component

The notification bell in the header:
- Only visible to superadmin and systemadmin users
- Shows unread count badge
- Displays dropdown with all unread notifications
- Allows marking individual notifications as read
- "Mark all read" button available

## Testing

### Manual Testing

1. **Set expiry to 1 day for testing:**
   ```env
   PASSWORD_EXPIRY_DAYS=1
   ```

2. **Manually trigger the check:**
   - Wait for midnight, OR
   - Temporarily modify the scheduler to run immediately

3. **Verify notifications:**
   - Login as superadmin
   - Check notification bell in header
   - Verify expired password notifications appear

### Database Testing

```sql
-- Check users with expired passwords
SELECT u.id, u.username, u.password_updated_at, 
       EXTRACT(DAY FROM NOW() - u.password_updated_at) as days_old
FROM auth.users u
WHERE u.password_updated_at < NOW() - INTERVAL '90 days'
  AND u.is_active = true;

-- Check notifications
SELECT * FROM logs.notifications 
WHERE is_read = false 
ORDER BY created_at DESC;
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PASSWORD_EXPIRY_DAYS` | 90 | Number of days before password expires |

## Files Modified/Created

### Backend
- `migrations/add_password_expiry.sql` - Database migration
- `app/models/notification.py` - Notification model
- `app/models/user.py` - Added `password_updated_at` field
- `app/routers/notifications.py` - Notification API endpoints
- `app/services/scheduler_service.py` - Password expiry check job
- `app/core/config.py` - Added `PASSWORD_EXPIRY_DAYS` setting
- `app/routers/usermanagement.py` - Updated password change logic
- `app/main.py` - Added notifications router

### Frontend
- `src/stores/notificationStore.js` - Notification store
- `src/components/Header.jsx` - Updated to use new notification store

## Notes

- Systemadmin users are excluded from password expiry checks (they have fixed passwords)
- Notifications are only created for superadmin user
- The trigger automatically updates `password_updated_at` when password changes
- Notifications are not duplicated - existing unread notifications prevent duplicates
- The scheduled job runs daily at midnight in the server's timezone

