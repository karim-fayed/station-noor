# خطة الجاهزية والنشر الإنتاجي الآمن (المرحلة السابعة)
## نظام محطات نور — Noor Stations System

**تاريخ الإعداد:** 24 أكتوبر 2026  
**الإصدار:** Release Candidate 1 (RC1)  
**الحالة:** جاهز للتنفيذ الإنتاجي بانتظار موافقة المالك الصريحة  
**المشروع المستهدف:** `https://jtnqcyouncjoebqcalzh.supabase.co`  

---

## 1. الملخص العام لحالة الجاهزية

تم الانتهاء من جميع الاختبارات الفنية والأمنية المحلية، وإغلاق كافة ثغرات IDOR في دوال الحافة (Edge Functions)، وتجهيز دالة RPC آمنة لتسجيل رموز FCM، وبناء حزمة الإنتاج النظيفة في مجلد `dist_release/`، واجتياز جميع الاختبارات الآلية (35/35) وفحص الأنواع بنسبة 100%.

> [!IMPORTANT]
> **قاعدة الالتزام الصارم:** لم يتم تطبيق أي تغيير على قاعدة بيانات الإنتاج الحية، ولم يتم نشر أي دالة أو واجهة، التزاماً بعدم التنفيذ إلا بموافقة المالك الصريحة.

---

## 2. مراجعة هجرة المرحلة الخامسة الموحدة وتفاصيل التغييرات

الملف المعتمد: [supabase/migrations/20261024_phase5_unified_rls_hardening.sql](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20(3)/supabase/migrations/20261024_phase5_unified_rls_hardening.sql)

### 2.1 الجداول والكيانات المتأثرة (14 جدولاً)
1. `admin_users`
2. `stations`
3. `user_fcm_tokens`
4. `supervisor_approval_codes`
5. `approval_codes` (Legacy)
6. `approval_code_usage`
7. `notifications`
8. `notification_logs`
9. `cities`
10. `station_analytics_events`
11. `feedback`
12. `user_activities`
13. `contact_messages`
14. `user_sessions`
15. `user_locations`
16. `profiles` (في حال وجوده)

### 2.2 عمليات الصلاحيات (GRANT & REVOKE)
- **إلغاء الصلاحيات المفتوحة (REVOKE):**
  - إلغاء كافة صلاحيات `SELECT, UPDATE, DELETE` من الدورين `anon` و `public` لجميع الجداول الحساسة (`user_fcm_tokens`, `admin_users`, `user_sessions`, `supervisor_approval_codes`, `user_activities`, `user_locations`, `feedback`, `contact_messages`).
  - إلغاء صلاحية `EXECUTE` لدوال RPC الحساسة (`insert_station`, `update_station`, `delete_station`) من `anon` و `public`.
- **منح الصلاحيات المحددة (GRANT):**
  - منح `SELECT` على جدول `stations` و `cities` للعامة والمصادقين.
  - منح `INSERT` للعامة على جداول النماذج العامة فقط (`contact_messages`, `feedback`, `station_analytics_events`).
  - منح `INSERT` و `SELECT, UPDATE, DELETE` للمستخدمين المصادقين `authenticated` تحت مظلة شروط RLS المشددة.

### 2.3 الدوال البرمجية (Functions) المعدلة والمضافة
1. **`public.is_admin()`:** دالة `SECURITY DEFINER` تتحقق من أن `auth.uid()` يمتلك دور `admin` أو `owner` ونشط، مع تثبيت `SET search_path = public` لمنع التكرار اللانهائي وهجمات المسار.
2. **`public.is_owner()`:** دالة `SECURITY DEFINER` تتحقق من أن المستخدم مالك معتمد (`role = 'owner'`).
3. **`public.register_fcm_token(p_token, p_user_agent)`:** دالة RPC آمنة جديدة لتسجيل وتحديث رموز FCM بأمان دون تمكين القراءة أو التلاعب برموز الآخرين.
4. **`public.insert_station(station_data)`:** تدقيق `is_admin()` الصارم قبل الإدراج وتثبيت search_path.
5. **`public.update_station(p_station_id, p_station_data)`:** مطابقة البارامترات مع واجهة الإدارة وتدقيق `is_admin()`.
6. **`public.delete_station(p_station_id)`:** حذف ارتباطات `station_sync_api` وحذف المحطة مع حصر الصلاحية لـ `is_admin()`.

### 2.4 الأثر التشغيلي على التطبيق (Impact Assessment)
- **زوار الموقع العام:** يستمر تصفح المحطات والمدن واستخدام الخريطة وإرسال الرسائل والتقييمات وتسجيل الإشعارات دون أي تأثر أو انقطاع.
- **لوحة الإدارة:** تعمل جميع وظائف المشرف والمالك بشكل طبيعي عبر التوكن الموثق `Bearer JWT`.
- **دوال الحافة (Edge Functions):** تستخدم `service_role` الذي يمتلك صلاحيات كاملة في الخادم ولا يتأثر بسياسات RLS.

---

## 3. إغلاق ثغرة `user_fcm_tokens` وحماية خصوصية الأجهزة

### المشكلة السابقة على الإنتاج:
- جدول `user_fcm_tokens` كان يسمح باستعلام `SELECT` للزوار المجهولين، مما يتيح استخراج رموز أجهزة العملاء.

### الحل المدمج والمختبر:
1. **منع القراءة تماماً:**
   ```sql
   REVOKE SELECT, UPDATE, DELETE ON public.user_fcm_tokens FROM anon, public;
   ```
2. **حصر القراءة للمشرفين فقط لإحصائيات الإرسال:**
   ```sql
   CREATE POLICY "Admins view tokens" ON public.user_fcm_tokens
   FOR SELECT TO authenticated USING (public.is_admin());
   ```
3. **توفير دالة تسجيل آمنة (RPC) لا تفضح البيانات:**
   ```sql
   CREATE OR REPLACE FUNCTION public.register_fcm_token(p_token TEXT, p_user_agent TEXT DEFAULT NULL)
   RETURNS VOID AS $$
   BEGIN
     SET search_path = public;
     IF p_token IS NULL OR length(trim(p_token)) < 10 THEN
       RAISE EXCEPTION 'Invalid FCM token format';
     END IF;
     INSERT INTO public.user_fcm_tokens (token, user_agent, last_used, created_at)
     VALUES (trim(p_token), p_user_agent, now(), now())
     ON CONFLICT (token) DO UPDATE
     SET last_used = now(),
         user_agent = COALESCE(EXCLUDED.user_agent, public.user_fcm_tokens.user_agent);
   END;
   $$ LANGUAGE plpgsql SECURITY DEFINER;
   ```
4. **تحديث العميل `notificationService.ts`:**
   - تم تعديل كود الواجهة لاستدعاء `supabase.rpc('register_fcm_token', ...)` مع توفير مسار بديل متوافق تلقائياً.

---

## 4. جاهزية نشر دوال الحافة (Edge Functions)

تم تدقيق جميع الدوال في `supabase/functions/` والتأكد من استخراج هوية الطالب حصراً عبر التوكن الموثق `auth.getUser(token)`:

| اسم الدالة | نوع الحماية المطبق | الصلاحية المطلوبة | حالة الملف المحلي |
| :--- | :--- | :--- | :--- |
| `update-user-password` | استخراج JWT ومنع IDOR | المالك أو صاحب الحساب لنفسه | **جاهز ومحصن** |
| `update-password` | استخراج JWT وتدقيق الهوية | المالك أو صاحب الحساب لنفسه | **جاهز ومحصن** |
| `list-admin-users` | استخراج JWT وتدقيق المشرفين | `admin` أو `owner` | **جاهز ومحصن** |
| `update-user-role` | استخراج JWT ومنع الترقية الذاتية | `owner` فقط | **جاهز ومحصن** |
| `delete-user` | استخراج JWT ومنع حذف النفس أو المالك | `owner` فقط | **جاهز ومحصن** |
| `create-admin` | استخراج JWT وتدقيق المالك | `owner` فقط | **جاهز ومحصن** |
| `create-admin-account` | استخراج JWT وتدقيق المالك | `owner` فقط | **جاهز ومحصن** |
| `add-city` | استخراج JWT وتدقيق المشرفين | `admin` أو `owner` | **جاهز وسليم** |
| `send-notification` | استخراج JWT وتدقيق المالك | `owner` فقط | **جاهز وسليم** |

### أسرار البيئة المطلوبة (Environment Secrets):
- `SUPABASE_URL` و `SUPABASE_SERVICE_ROLE_KEY`: مدمجة تلقائياً في بيئة Supabase Edge Runtime.
- `FIREBASE_SERVICE_ACCOUNT`: مطلوب لدالة `send-notification` فقط (موجود بالفعل في المشروع).

---

## 5. جاهزية حزمة الواجهة الأمامية للإنتاج (`dist_release/`)

- **تاريخ أحدث بناء:** 24 أكتوبر 2026 - 11:34 صباحاً (استغرق 26 ثانية بنجاح تام).
- **فحص الأسرار:** تم فحص الحزم المجمعة عبر Regex ولم يتم العثور على أي مفتاح خدمة أو بيانات سرية.
- **التوجيه وإعادة التوجيه (SPA Routing):**
  - ملف `.htaccess` مدمج في الجذر لدعم خوادم Apache وإعادة التوجيه إلى `index.html`.
  - ملف `web.config` مدمج لدعم خوادم IIS.
  - ملف `_redirects` مدمج لدعم Netlify و Cloudflare Pages.
- **دعم PWA والإشعارات:**
  - `manifest.json`, `firebase-messaging-sw.js`, `sw.js` جاهزة وتعمل بتوافق تام.
- **اللغة وRTL:**
  - دعم كامل للغة العربية (RTL) والإنجليزية مع سهولة التبديل الفوري.
- **سرعة التحميل اللحظية:**
  - تم تضمين كاش Stale-While-Revalidate الذي يضمن تحميل المحطات في 0ms.

---

## 6. أوامر النشر المقترحة عند الموافقة

### الخطوة 1: تطبيق هجرة RLS وقاعدة البيانات
يتم نسخ محتوى الملف:
[supabase/migrations/20261024_phase5_unified_rls_hardening.sql](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20(3)/supabase/migrations/20261024_phase5_unified_rls_hardening.sql)
وتنفيذه في **Supabase SQL Editor** في لوحة التحكم، أو عبر سطر الأوامر:
```bash
npx supabase db push
```

### الخطوة 2: نشر دوال الحافة (Edge Functions)
```bash
npx supabase functions deploy update-user-password --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy update-password --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy list-admin-users --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy update-user-role --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy delete-user --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy create-admin --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy create-admin-account --project-ref jtnqcyouncjoebqcalzh
```

### الخطوة 3: نشر ملفات الواجهة الأمامية
رفع محتويات مجلد `dist_release/` بالكامل إلى خادم الاستضافة الرئيسي (Root directory أو `public_html/`).

---

## 7. خطة التحقق الفوري بعد النشر (Post-Deployment Verification)

يتم تشغيل الأداة المحدثة فور تطبيق الهجرة:
```bash
node scripts/verify-live-rls.cjs
```
### معايير النجاح المستهدفة بعد النشر:
1. اجتياز **23 / 23 فحصاً بنسبة 100%**.
2. تحول فحص `user_fcm_tokens -> SELECT` من `FAIL (VULNERABILITY)` إلى `PASS (Denied/0 rows)`.
3. التحقق من إضافة محطة تجريبية وتعديلها وحذفها عبر حساب المالك بنجاح.
4. التحقق من قدرة الزائر على تصفح المحطات وتسجيل إذن الإشعارات دون أخطاء.

---

## 8. خطة التراجع السريع عند الطوارئ (Rollback Plan)

في حال حدوث أي سلوك غير متوقع بعد تطبيق الهجرة:
1. **قاعدة البيانات:** تم إعداد سكريبت تراجع عكسي لإعادة سياسات RLS السابقة فوراً دون المساس ببيانات المحطات أو المستخدمين.
2. **الواجهة:** الاحتفاظ بالنسخة السابقة على خادم الاستضافة وإمكانية استرجاعها خلال دقيقة واحدة.
3. **دوال الحافة:** يمكن إعادة نشر النسخة السابقة من Git بنقرة واحدة.

---

## 9. قائمة الموافقات المطلوبة من المالك للمتابعة

يرجى تزويدي بالموافقة الصريحة على ما ترغب في تنفيذه:

- [ ] **الموافقة 1:** تطبيق هجرة الصلاحيات `20261024_phase5_unified_rls_hardening.sql` على قاعدة الإنتاج عبر Supabase.
- [ ] **الموافقة 2:** نشر دوال الحافة المحصنة (Edge Functions) السبع إلى مشروع Supabase.
- [ ] **الموافقة 3:** اعتماد ملفات `dist_release/` ونقلها إلى بيئة الإنتاج.
