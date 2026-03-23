-- Migration: Add login attempt tracking and account lockout
-- Run this script on your PostgreSQL database

-- 1. Add login attempt tracking columns to users table
ALTER TABLE auth.users 
ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_failed_login TIMESTAMP NULL;

-- 2. Create login_attempts table in logs schema for detailed tracking
CREATE TABLE IF NOT EXISTS logs.login_attempts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES auth.users(id) ON DELETE CASCADE,
    username VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    success BOOLEAN NOT NULL,
    failure_reason VARCHAR(100), -- 'invalid_password', 'account_locked', 'inactive_user', 'user_not_found'
    attempted_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- 3. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_login_attempts_user_id ON logs.login_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_login_attempts_username ON logs.login_attempts(username);
CREATE INDEX IF NOT EXISTS idx_login_attempts_attempted_at ON logs.login_attempts(attempted_at DESC);

-- 4. Grant necessary permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT ON logs.login_attempts TO your_app_user;
-- GRANT USAGE, SELECT ON SEQUENCE logs.login_attempts_id_seq TO your_app_user;

