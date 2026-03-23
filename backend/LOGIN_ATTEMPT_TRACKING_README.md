# Login Attempt Tracking and Account Lockout Implementation

## Overview
This implementation adds login attempt tracking and automatic account lockout after 3 failed login attempts. The account is disabled using the existing `is_active` column.

## What Was Implemented

### 1. Database Changes
- **Migration File**: `migrations/add_login_attempts_tracking.sql`
  - Adds `failed_login_attempts` (INTEGER, default 0) to `auth.users`
  - Adds `last_failed_login` (TIMESTAMP, nullable) to `auth.users`
  - Creates `logs.login_attempts` table for detailed tracking
  - Creates indexes for performance

### 2. Models
- **Updated `app/models/user.py`**:
  - Added `failed_login_attempts` field
  - Added `last_failed_login` field
  - Added relationship to `LoginAttempt` model

- **Created `app/models/login_attempt.py`**:
  - New model for tracking all login attempts (successful and failed)
  - Stores username, IP address, user agent, success status, and failure reason

### 3. Configuration
- **Updated `app/core/config.py`**:
  - Added `MAX_LOGIN_ATTEMPTS` setting (default: 3, configurable via `MAX_LOGIN_ATTEMPTS` env var)

### 4. Services
- **Created `app/services/login_attempt_service.py`**:
  - `reset_failed_attempts()`: Resets counter on successful login
  - `increment_failed_attempts()`: Increments counter and disables account if threshold reached
  - `log_login_attempt()`: Logs all login attempts to database

### 5. Authentication Router
- **Updated `app/routers/auth.py`**:
  - Tracks all login attempts (successful and failed)
  - Increments failed attempt counter on invalid password
  - Disables account (`is_active = False`) after 3 failed attempts
  - Shows remaining attempts to user
  - Resets counter on successful login
  - Logs all attempts with IP address and user agent

### 6. User Management Router
- **Updated `app/routers/usermanagement.py`**:
  - Updated `UserOut` schema to include `failed_login_attempts` and `last_failed_login`
  - Updated `toggle_user_status()` to reset failed attempts when unlocking account
  - Updated `create_user()` to initialize `failed_login_attempts = 0`

### 7. Configuration Updates
- **Updated `app/core/config.py`**:
  - Initialize `failed_login_attempts = 0` for default users (superadmin, systemadmin)

## How It Works

1. **Failed Login Attempts**:
   - Each failed login increments `failed_login_attempts`
   - Updates `last_failed_login` timestamp
   - User sees remaining attempts: "Invalid credentials. X attempt(s) remaining."

2. **Account Lockout**:
   - After 3 failed attempts, `is_active` is set to `False`
   - User cannot login until admin unlocks the account
   - Error message: "Account has been disabled due to multiple failed login attempts. Please contact administrator."

3. **Successful Login**:
   - Resets `failed_login_attempts` to 0
   - Clears `last_failed_login`
   - Updates `last_login` timestamp

4. **Account Unlock**:
   - Admin can unlock using existing toggle status endpoint
   - When activating, if account was locked due to failed attempts, counter is reset

5. **Logging**:
   - All login attempts are logged to `logs.login_attempts` table
   - Includes: username, user_id, IP address, user agent, success status, failure reason, timestamp

## Next Steps

### 1. Run Database Migration
Execute the SQL migration file on your PostgreSQL database:

```bash
psql -U your_username -d your_database -f migrations/add_login_attempts_tracking.sql
```

Or connect to your database and run the SQL commands manually.

### 2. Environment Variables (Optional)
Add to your `.env` file if you want to customize:

```env
MAX_LOGIN_ATTEMPTS=3
```

Default is 3 if not specified.

### 3. Test the Implementation

**Test Cases:**
1. ✅ Try 3 incorrect passwords → account should be disabled
2. ✅ Try to login with disabled account → should show lockout message
3. ✅ Login with correct password → should reset counter
4. ✅ Admin unlocks account → counter should reset
5. ✅ Check `logs.login_attempts` table for logged attempts

## API Behavior

### Login Endpoint (`POST /login`)

**Success Response:**
```json
{
  "access_token": "...",
  "token_type": "bearer"
}
```

**Failed Attempt (1-2 attempts remaining):**
```json
{
  "detail": "Invalid credentials. 2 attempt(s) remaining."
}
```

**Failed Attempt (3rd attempt - account locked):**
```json
{
  "detail": "Account has been disabled due to multiple failed login attempts. Please contact administrator."
}
```

**Locked Account Attempt:**
```json
{
  "detail": "Account has been disabled due to multiple failed login attempts. Please contact administrator."
}
```

## Database Schema

### `auth.users` (new columns)
- `failed_login_attempts` INTEGER DEFAULT 0
- `last_failed_login` TIMESTAMP NULL

### `logs.login_attempts` (new table)
- `id` SERIAL PRIMARY KEY
- `user_id` INTEGER (nullable, for non-existent users)
- `username` VARCHAR(255) NOT NULL
- `ip_address` VARCHAR(45)
- `user_agent` TEXT
- `success` BOOLEAN NOT NULL
- `failure_reason` VARCHAR(100) ('invalid_password', 'account_locked', 'inactive_user', 'user_not_found')
- `attempted_at` TIMESTAMP DEFAULT NOW()

## Notes

- Uses existing `is_active` column for account lockout (no separate lockout flag)
- Systemadmin special password handling is preserved
- All login attempts are logged for security auditing
- Admin can unlock accounts using existing toggle status endpoint
- Failed attempts counter resets on successful login or manual unlock

