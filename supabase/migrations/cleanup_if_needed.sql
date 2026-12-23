-- حذف الجداول والـ policies الموجودة (إذا لزم الأمر)
-- استخدم هذا فقط إذا كنت تريد البدء من جديد

-- حذف الـ policies أولاً
DROP POLICY IF EXISTS "Anyone can insert tokens" ON user_fcm_tokens;
DROP POLICY IF EXISTS "Anyone can update their own token" ON user_fcm_tokens;
DROP POLICY IF EXISTS "Admins can view all tokens" ON user_fcm_tokens;
DROP POLICY IF EXISTS "Admins can insert notifications" ON notifications;
DROP POLICY IF EXISTS "Admins can view notifications" ON notifications;
DROP POLICY IF EXISTS "Admins can update notifications" ON notifications;
DROP POLICY IF EXISTS "Admins can manage logs" ON notification_logs;

-- حذف الجداول (بترتيب عكسي بسبب foreign keys)
DROP TABLE IF EXISTS notification_logs CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS user_fcm_tokens CASCADE;

-- حذف الـ function
DROP FUNCTION IF EXISTS cleanup_old_fcm_tokens();

-- الآن يمكنك تنفيذ create_notifications_tables.sql من جديد
