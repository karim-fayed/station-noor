# تقرير تشخيص مشاكل تسجيل الدخول

تاريخ التقرير: ٨‏/٢‏/١٤٤٧ هـ ٤:٥٠:٠٣ م
البيئة: تطوير

## user_mapping_check
**الحالة:** error
**الرسالة:** لا توجد مستخدمين نشطين في جدول admin_users

---

## manual_fixes_suggested
**الحالة:** success
**الرسالة:** تم اقتراح 3 إصلاح يدوي
**التفاصيل:**
```json
{
  "suggestions": [
    {
      "title": "إنشاء مستخدم في نظام المصادقة",
      "description": "انتقل إلى Supabase Dashboard > Authentication > Users وأضف المستخدمين المفقودين",
      "priority": "high",
      "steps": [
        "1. افتح Supabase Dashboard",
        "2. انتقل إلى Authentication > Users",
        "3. اضغط \"Add User\"",
        "4. أدخل البريد الإلكتروني وكلمة المرور",
        "5. تأكد من تأكيد البريد الإلكتروني"
      ]
    },
    {
      "title": "التحقق من سياسات RLS",
      "description": "تأكد من أن سياسات Row Level Security لا تمنع الوصول",
      "priority": "medium",
      "steps": [
        "1. انتقل إلى Supabase Dashboard > SQL Editor",
        "2. نفذ: SELECT * FROM admin_users WHERE is_deleted = false;",
        "3. تأكد من ظهور المستخدمين",
        "4. إذا لم تظهر، فقد تحتاج لتعديل سياسات RLS"
      ]
    },
    {
      "title": "فحص متغيرات البيئة",
      "description": "تأكد من صحة إعدادات Supabase",
      "priority": "low",
      "steps": [
        "1. تحقق من ملف .env",
        "2. تأكد من VITE_SUPABASE_URL",
        "3. تأكد من VITE_SUPABASE_ANON_KEY",
        "4. أعد تشغيل التطبيق بعد أي تغيير"
      ]
    }
  ]
}
```

---

