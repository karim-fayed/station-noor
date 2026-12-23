-- Add missing columns to feedback table
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS user_agent TEXT;
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS environment TEXT;

-- Update comments
COMMENT ON COLUMN feedback.user_agent IS 'متصفح المستخدم';
COMMENT ON COLUMN feedback.environment IS 'بيئة التشغيل (إنتاج/تطوير)';
