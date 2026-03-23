-- Migration: Add password expiry tracking and notifications
-- Run this script on your PostgreSQL database

-- 1. Add password_updated_at column to users table
ALTER TABLE auth.users 
ADD COLUMN IF NOT EXISTS password_updated_at TIMESTAMP DEFAULT NOW();

-- 2. Update existing users to have password_updated_at set to created_at or NOW()
UPDATE auth.users 
SET password_updated_at = COALESCE(created_at, NOW())
WHERE password_updated_at IS NULL;

-- 3. Create trigger function to update password_updated_at when password changes
CREATE OR REPLACE FUNCTION auth.update_password_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.password != OLD.password THEN
        NEW.password_updated_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Create trigger
DROP TRIGGER IF EXISTS trigger_update_password_timestamp ON auth.users;
CREATE TRIGGER trigger_update_password_timestamp
    BEFORE UPDATE ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION auth.update_password_timestamp();

-- 5. Create notifications table in logs schema
CREATE SCHEMA IF NOT EXISTS logs;

CREATE TABLE IF NOT EXISTS logs.notifications (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    type VARCHAR(50) DEFAULT 'password_expired',
    created_at TIMESTAMP DEFAULT NOW()
);

-- 6. Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON logs.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON logs.notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON logs.notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON logs.notifications(created_at DESC);

-- 7. Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE ON logs.notifications TO your_app_user;
-- GRANT USAGE, SELECT ON SEQUENCE logs.notifications_id_seq TO your_app_user;

