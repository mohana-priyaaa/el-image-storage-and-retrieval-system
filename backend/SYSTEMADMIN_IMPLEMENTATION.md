# SystemAdmin Role Implementation

## Overview
A new `systemadmin` role has been added to the system with the following characteristics:
- **Fixed Password**: `TataPowerQRDSAdmin#@2025` (hardcoded in backend)
- **Visibility**: Hidden from superadmin and all other users
- **Access**: Same dashboard and permissions as superadmin
- **Special Privilege**: Can view all users including superadmins

## Database Setup

### Automatic Setup (Recommended)
The systemadmin role and user are automatically created when the backend starts via the `ensure_roles_and_superadmin()` function in `app/core/config.py`. No manual SQL is required.

### Manual SQL Setup (Optional)
If you need to manually add the role and user, use the queries in `add_systemadmin.sql`. However, note that:
- The password hash in the SQL file is a placeholder
- The backend will automatically update the password hash to match the fixed password on startup
- It's recommended to let the backend handle the creation automatically

## Backend Changes

### 1. Configuration (`app/core/config.py`)
- Added `SYSTEMADMIN_PASSWORD` constant with fixed password
- Updated `ensure_roles_and_superadmin()` to create systemadmin role and user
- Ensures password always matches the fixed password on startup

### 2. Authentication (`app/routers/auth.py`)
- Special handling for systemadmin login: validates against fixed password
- Automatically updates password hash if it doesn't match the fixed password

### 3. Security (`app/core/security.py`)
- Updated `get_current_superadmin()` to allow both `superadmin` and `systemadmin` roles
- Systemadmin has the same access as superadmin for all protected endpoints

### 4. User Management (`app/routers/usermanagement.py`)
- **`get_all_users()`**: Systemadmin sees all users including superadmins; superadmin cannot see systemadmin
- **`get_users_for_status_management()`**: Systemadmin sees all users; superadmin cannot see systemadmin or superadmin users
- **`get_all_roles()`**: Systemadmin role is hidden from non-systemadmin users
- **`get_role_capabilities()`**: Systemadmin role capabilities only visible to systemadmin users
- **`get_user()`**: Systemadmin can view any user; non-systemadmin users cannot view systemadmin users
- **`create_user()`**: Superadmin cannot create systemadmin users
- **`update_user()`**: Superadmin cannot update systemadmin users or assign systemadmin role
- **`toggle_user_status()`**: Superadmin cannot modify systemadmin user status
- **`change_password()`**: Systemadmin password cannot be changed (it's fixed)
- **`delete_user()`**: Systemadmin account cannot be deleted

## Frontend Changes

### 1. Routing (`src/App.jsx`)
- Updated `ProtectedRoute` to allow systemadmin for all superadmin routes
- Updated `PublicRoute` to redirect systemadmin to admin dashboard
- All admin routes now accessible to both superadmin and systemadmin

### 2. Sidebar (`src/components/Sidebar.jsx`)
- Updated to show admin menu for systemadmin users
- Systemadmin sees the same menu items as superadmin

### 3. Header (`src/components/Header.jsx`)
- Shows "Admin" badge for systemadmin users
- Shows notification bell for systemadmin users

### 4. Auth Store (`src/stores/authStore.js`)
- Updated `isSuperAdmin()` to return true for systemadmin role

### 5. Other Pages
- `UserReports.jsx`: Updated to recognize systemadmin as admin
- `UserDashboard.jsx`: Updated to recognize systemadmin as admin

## Login Credentials

**Username**: `systemadmin`  
**Password**: `TataPowerQRDSAdmin#@2025`

## Key Features

1. **Hidden from SuperAdmin**: 
   - Systemadmin user does not appear in user listings for superadmin
   - Systemadmin role is not visible in role listings for superadmin
   - Superadmin cannot create, update, or delete systemadmin users

2. **Full Admin Access**:
   - Systemadmin can access all admin dashboard features
   - Systemadmin has the same permissions as superadmin
   - Systemadmin can view all users including superadmins

3. **Fixed Password**:
   - Password is hardcoded in the backend
   - Password cannot be changed through the UI
   - Password is automatically validated and updated on login

4. **Automatic Setup**:
   - Role and user are created automatically on backend startup
   - Password hash is automatically synchronized with the fixed password

## Testing

1. **Login as systemadmin**:
   - Username: `systemadmin`
   - Password: `TataPowerQRDSAdmin#@2025`
   - Should redirect to admin dashboard

2. **Verify visibility**:
   - Login as superadmin and verify systemadmin user is not visible
   - Login as systemadmin and verify all users (including superadmins) are visible

3. **Verify access**:
   - Systemadmin should have access to all admin routes
   - Systemadmin should see the same sidebar menu as superadmin

4. **Verify restrictions**:
   - Superadmin should not be able to create/update/delete systemadmin users
   - Systemadmin password should not be changeable through the UI

## Security Notes

- The systemadmin password is hardcoded in the source code
- Consider this when sharing or deploying the codebase
- The password is stored as a bcrypt hash in the database
- The password is validated against the fixed value on every login
- Systemadmin account cannot be deleted or deactivated by superadmin

