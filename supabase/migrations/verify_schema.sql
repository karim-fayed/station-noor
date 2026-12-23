-- التحقق من وجود الجداول المطلوبة
SELECT 
  table_name,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = t.table_name) as column_count
FROM information_schema.tables t
WHERE table_schema = 'public' 
AND table_name IN ('user_fcm_tokens', 'notifications', 'notification_logs')
ORDER BY table_name;

-- التحقق من الأعمدة في كل جدول
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name IN ('user_fcm_tokens', 'notifications', 'notification_logs')
ORDER BY table_name, ordinal_position;

-- التحقق من RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename IN ('user_fcm_tokens', 'notifications', 'notification_logs')
ORDER BY tablename, policyname;

-- التحقق من الـ indexes
SELECT 
  tablename, 
  indexname, 
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename IN ('user_fcm_tokens', 'notifications', 'notification_logs')
ORDER BY tablename, indexname;
