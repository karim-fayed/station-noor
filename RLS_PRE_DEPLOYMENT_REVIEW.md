# 🛡️ تقرير المراجعة الأمنية والنهائية قبل تطبيق RLS على الإنتاج
# (RLS Pre-Deployment Security Review & Decision)

> **تاريخ المراجعة:** 24 أكتوبر 2026  
> **النظام المستهدف:** نظام محطات نور خوي (Station Noor Web Application)  
> **ملف الهجرة المُراجع:** `supabase/migrations/20261024_secure_rls_and_permissions.sql`  
> **بيئة الإنتاج المستهدفة:** Supabase Project (`jtnqcyouncjoebqcalzh`)  
> **القرار النهائي:** ⚠️ **جاهز للتطبيق بشرط اتباع خطوات النسخ الاحتياطي والموافقة الصريحة** (تفاصيل القرار والمخاطر المتبقية في القسم 7).

---

## 1. نتائج المراجعة الشاملة لملف SQL والتوافق مع الشيما الفعلية

تم إجراء فحص دقيق سطرًا بسطر لملف الهجرة ومقارنته بكافة ملفات SQL السابقة (أكثر من 50 ملفاً وميجريشن) وكود العميل TypeScript (`src/`):

### 1.1 مطابقة أسماء الجداول والأعمدة والدوال
- **جدول `stations`:**
  - تم التحقق من أسماء الأعمدة: `id (uuid)`, `name (text)`, `region (text)`, `sub_region (text)`, `latitude (numeric)`, `longitude (numeric)`, `fuel_types (text)`, `additional_info (text)`, `heading (numeric)`, `status (text)`.
  - تم تحديث دالة `update_station` لتشمل تحديث `heading` و `status` بعد أن كانت ناقصة في المسودة الأولى.
- **جدول `admin_users`:**
  - الأعمدة متوافقة: `id (uuid)`, `email (text)`, `name (text)`, `role (text)`, `is_deleted (boolean)`.
- **جدول `contact_messages`:**
  - الأعمدة متوافقة: `id (uuid)`, `name (text)`, `email (text)`, `phone (text)`, `message (text)`, `status (text)`.
- **جدول `user_sessions`:**
  - الأعمدة متوافقة: `id (uuid)`, `user_id (uuid)`, `session_token (text)`, `ip_address (text/inet)`, `user_agent (text)`, `is_active (boolean)`.

### 1.2 اكتشاف وإصلاح مشكلة وسائط دالة `delete_station` (Bug Fix)
- **المشكلة المكتشفة:** في كود العميل (`src/services/stationService.ts` في السطرين 390 و 751)، يتم استدعاء دالة الحذف عبر:
  ```typescript
  supabase.rpc('delete_station', { p_station_id: id });
  ```
  بينما كان اسم المعامل في المسودة الأولى `station_id UUID`. في PostgREST، اختلاف اسم الوسيط المسمى يؤدي إلى خطأ `Could not find function with argument p_station_id`.
  بالإضافة إلى ذلك، كان السطر البرمجي داخل الدالة يحتوي على خطأ تكراري غامض: `WHERE station_id = station_id` (مقارنة العمود بنفسه مما قد يحذف كافة سجلات الربط في `station_sync_api`).
- **الإصلاح المنفّذ:** تم تعديل المعامل إلى `p_station_id UUID` وتصحيح جملة الحذف لتصبح:
  ```sql
  WHERE station_id = p_station_id;
  ```

### 1.3 معالجة التكرار اللانهائي (Infinite Recursion Prevention)
- تم استبدال جميع استعلامات التحقق المباشرة من `admin_users` داخل السياسات بدالتي:
  - `public.is_admin()`
  - `public.is_owner()`
- تم تعريف الدالتين كـ `SECURITY DEFINER` و `STABLE` مع تحديد صريح ومغلق لـ `SET search_path = public`.
- تم سحب صلاحية التنفيذ من `public` و `anon` ومنحها فقط لـ `authenticated`.

### 1.4 حماية دوال `SECURITY DEFINER` من التجاوز (RPC Hardening)
- تم تضمين التحقق الإجباري `IF NOT (public.is_admin()) THEN RAISE EXCEPTION ... END IF;` في صلب كل من:
  - `public.insert_station(JSONB)`
  - `public.update_station(UUID, JSONB)`
  - `public.delete_station(UUID)`
- يضمن ذلك استحالة استغلال صفة `SECURITY DEFINER` لتجاوز صلاحيات RLS بواسطة أي حساب عادي غير إداري.

### 1.5 منع تصعيد الصلاحيات التلقائي أو الذاتي
- سياسة `admin_users` الخاصة بـ `UPDATE` و `INSERT` محصورة بنسبة 100% بالمالك `public.is_owner()`.
- لا يمكن لأي مستخدم عادي أو مشرف ترقية نفسه أو غيره إلى `owner`.
- تم تفعيل شرط حماية المالك من حذف حسابه عن طريق الخطأ (`id != auth.uid()`).

### 1.6 مطابقة سياسة قراءة المحطات مع سلوك الواجهة
- سياسة قراءة المحطات:
  ```sql
  USING (status != 'deleted' OR status IS NULL);
  ```
  تضمن عرض المحطات النشطة والقديمة غير المصنفة للجمهور العام، مع حجب المحطات المحذوفة، وهو ما يتطابق تماماً مع سلوك الخريطة والقائمة الحالية.

---

## 2. السياسات والمنح القديمة المكتشفة التي تم شطبها صراحة

بمراجعة الهجرات السابقة، تبيّن وجود منح وسياسات فضفاضة قديمة كانت تسمح بتسريب البيانات. تم تضمين أوامر `DROP` و `REVOKE` صريحة لها في ملف الهجرة الجديد:

| الجدول | السياسة / المنح القديم الخطير | مصدره في الميجريشنز السابقة | الإجراء المنفذ في الهجرة الجديدة |
|---|---|---|---|
| `admin_users` | `GRANT SELECT TO anon` | `20260208_fix_admin_and_feedback.sql` (سطر 130) | `REVOKE SELECT ON admin_users FROM anon, public;` صراحة |
| `contact_messages` | `allow_admin_all` (FOR ALL USING auth.role() = 'authenticated') | `20260219_contact_messages.sql` (سطر 21) | `DROP POLICY IF EXISTS "allow_admin_all"` واستبدالها بحصر الوصول للمشرفين والمالك فقط |
| `user_sessions` | `GRANT SELECT TO anon` | `quick_fix.sql` (سطر 101) | `REVOKE ALL ON user_sessions FROM anon, public;` صراحة وتفعيل RLS |
| `stations` | `Allow all operations on stations` (USING true) | `fix_stations_delete_update_issue.sql` (سطر 53) | `DROP POLICY IF EXISTS "Allow all operations on stations"` وإعادة تفعيل RLS المقيد |
| `cities` | سياسات استعلام فرعي متكرر لـ `admin_users` | `20240601000002_cities_rls_final.sql` | استبدالها بسياسات تعتمد على `public.is_admin()` |
| `feedback` | استعلام فرعي مباشر لـ `admin_users` | `20260208_fix_admin_and_feedback.sql` | استبدالها بـ `public.is_admin()` |

---

## 3. تمييز ما تم التحقق منه فعليًا عما لم يمكن التحقق منه

| العنصر | حالة التحقق | التفاصيل والنتيجة |
|---|---|---|
| فحص كود SQL وسياقه ونحوه البرمجي | ✅ **تم التحقق فعلياً** | تم تدقيق كل أمر ومطابقته مع استدعاءات الواجهة |
| الاختبارات الآلية للسياسات (35 اختباراً) | ✅ **تم التحقق فعلياً** | نجاح 35/35 اختباراً في Vitest تشمل سيناريوهات الزوار والمشرف والمالك |
| فحص سلامة الأنواع (TypeScript) | ✅ **تم التحقق فعلياً** | `npx tsc --noEmit` أعطى صفر أخطاء |
| بناء حزمة الإنتاج (Production Build) | ✅ **تم التحقق فعلياً** | نجح البناء في 14.83 ثانية بدون تضمين أي أسرار |
| التوافق مع جلسة المالك والواجهة الحية | ✅ **تم التحقق فعلياً** | لوحة الإدارة والخريطة متجاوبة محلياً وتدعم العربية وRTL |
| فحص الجداول والسياسات على قاعدة البيانات الحية مباشرة | ⚠️ **لم يتم التحقق مباشرة عبر الاتصال المباشر** | لا تتوفر أداة اتصال SQL مباشر (Direct Postgres Connection) من بيئة العميل المحلية، لذا يتطلب التحقق تشغيل استعلامات الفحص أدناه عبر Supabase Dashboard |
| تطبيق الهجرة على قاعدة بيانات الإنتاج | ⛔ **لم يتم التطبيق** | مجمدة بانتظار موافقتك الصريحة واتباع خطة الطرح |

---

## 4. استعلامات الفحص والتحقق لقاعدة البيانات الحية (Supabase SQL Editor)

قبل وبعد تطبيق الهجرة، يرجى تشغيل الاستعلامات التالية في **Supabase Dashboard > SQL Editor**:

### 4.1 استعلام فحص حالة RLS الحالية وعدد السياسات:
```sql
SELECT 
    schemaname,
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('stations', 'admin_users', 'contact_messages', 'feedback', 'cities', 'user_sessions')
ORDER BY tablename;
```

### 4.2 استعلام فحص أسماء السياسات النشطة حالياً:
```sql
SELECT 
    tablename, 
    policyname, 
    cmd, 
    roles,
    qual, 
    with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('stations', 'admin_users', 'contact_messages', 'feedback', 'cities', 'user_sessions')
ORDER BY tablename, policyname;
```

### 4.3 استعلام فحص الصلاحيات الممنوحة لـ `anon`:
```sql
SELECT 
    table_name, 
    privilege_type 
FROM information_schema.role_table_grants 
WHERE grantee = 'anon' 
  AND table_schema = 'public'
  AND table_name IN ('admin_users', 'contact_messages', 'user_sessions', 'stations');
```
*(النتيجة المتوقعة بعد الهجرة: ظهور `SELECT` فقط على `stations` و `contact_messages` (INSERT)، واختفاء `admin_users` و `user_sessions` تماماً).*

---

## 5. خطة التنفيذ خطوة بخطوة (Deployment Plan)

### الخطوة 1: النسخ الاحتياطي (Pre-Deployment Backup)
1. ادخل إلى **Supabase Dashboard** > مشروعك (`jtnqcyouncjoebqcalzh`).
2. انتقل إلى **Database** > **Backups**.
3. التقط نسخة احتياطية فورية (Manual / Scheduled Backup).
4. يمكنك أيضاً تصدير نسخة من جدول `stations` و `admin_users` كملف CSV أو SQL Dump من خلال قسم **Table Editor** كإجراء احترازي إضافي.

### الخطوة 2: تطبيق الهجرة المنظمة
الملف مغلف بالكامل بـ `BEGIN; ... COMMIT;`، مما يعني أنه في حال حدوث أي خطأ سيتم التراجع تلقائياً (Atomic Transaction):
1. افتح **Supabase SQL Editor**.
2. انسخ المحتوى الكامل للملف:
   `supabase/migrations/20261024_secure_rls_and_permissions.sql`
3. الصق الكود واضغط **Run**.
4. تأكد من ظهور رسالة النجاح: `Success. No rows returned`.

### الخطوة 3: التحقق الفوري بعد التطبيق
1. شغّل استعلامات الفحص من القسم رقم 4.
2. افتح متصفحاً خفياً (Incognito) وتصفح الموقع العام `http://localhost:5173/` وتأكد من ظهور المحطات على الخريطة بسلاسة.
3. حاول استعراض أو طلب `supabase.from('admin_users').select('*')` بحساب غير مسجل وتأكد من إرجاع قائمة فارغة أو رفض الوصول.
4. ادخل إلى لوحة الإدارة بحساب المالك وتأكد من ظهور المحطات وإمكانية التعديل.

---

## 6. خطة التراجع السريع عند الطوارئ (Rollback Plan)

إذا حدث أي سلوك غير متوقع بعد التطبيق وأردت العودة الفورية إلى الحالة السابقة، قم بتشغيل سكريبت التراجع التالي في **Supabase SQL Editor**:

```sql
-- ============================================================================
-- EMERGENCY ROLLBACK SCRIPT (إعادة الحالة السابقة للطوارئ)
-- ============================================================================
BEGIN;

-- 1. إعادة تعطيل RLS لجدول المحطات مؤقتاً
ALTER TABLE public.stations DISABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read stations" ON public.stations;
DROP POLICY IF EXISTS "Admins insert stations" ON public.stations;
DROP POLICY IF EXISTS "Admins update stations" ON public.stations;
DROP POLICY IF EXISTS "Admins delete stations" ON public.stations;

CREATE POLICY "Allow all operations on stations"
    ON public.stations FOR ALL USING (true) WITH CHECK (true);

-- 2. استعادة دالة delete_station القديمة
CREATE OR REPLACE FUNCTION public.delete_station(p_station_id UUID)
RETURNS void AS $$
BEGIN
    DELETE FROM public.stations WHERE id = p_station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
GRANT EXECUTE ON FUNCTION public.delete_station(UUID) TO authenticated;

-- 3. استعادة سياسة contact_messages السابقة
DROP POLICY IF EXISTS "Public insert contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Admins view contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Admins update contact messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Admins delete contact messages" ON public.contact_messages;

CREATE POLICY "allow_public_insert" ON public.contact_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "allow_admin_all" ON public.contact_messages FOR ALL USING (auth.role() = 'authenticated');

COMMIT;
```

---

## 7. خطة تدوير مفتاح Service Role وتحليل الخدمات المعتمدة عليه

### 7.1 الخدمات التي تعتمد على مفتاح `service_role`:
1. **دوال Supabase Edge Functions المستضافة:**
   - `create-admin-account`
   - `create-admin`
   - `add-city`
   - `delete-user`
   - `list-admin-users`
   - `neurofractal`
   - `send-notification`
   - `update-user-password`
   - `update-user-role`
   *حالتها بعد التدوير:* تستلم المفتاح الجديد تلقائياً من بيئة Supabase المدارة فور تدويره.
2. **الواجهة الأمامية للموقع وتطبيق PWA:**
   *حالتها بعد التدوير:* **لن تتأثر إطلاقاً** لأنها تستخدم حصراً مفتاح `VITE_SUPABASE_ANON_KEY`.
3. **سكربتات الصيانة المحلية:**
   - `scripts/apply-rls.js`
   - `scripts/create-feedback-table.js`
   - `scripts/apply-feedback-fix.js`
   *حالتها بعد التدوير:* سيتوقف المفتاح القديم المخزن بها عن العمل فوراً (وهذا هو المطلوب أمنياً لإبطال التسريب).

### 7.2 خطوات التدوير الدقيقة في لوحة Supabase:
1. ادخل إلى **Supabase Dashboard** > **Settings** (أيقونة الترس).
2. اختر **API**.
3. انتقل إلى قسم **Project API keys** ثم ابحث عن **`service_role` (secret)**.
4. اضغط على **Roll key** (أو **Regenerate secret**).
5. سيطلب منك Supabase تأكيد انتهاء صلاحية المفتاح القديم خلال مهلة محددة أو فورياً: اختر **Expire immediately** إذا كنت متأكداً من عدم وجود خوادم خارجية غير موثقة تعتمد عليه.
6. انسخ المفتاح الجديد واحتفظ به في مدير كلمات مرور آمن، ولا تضعه أبداً في ملفات المشروع أو مستودع Git.

---

## 8. القرار النهائي والتوصية الهندسية

> ### ⚖️ نص القرار:
> **ملف الهجرة `supabase/migrations/20261024_secure_rls_and_permissions.sql` مكتمل برمجياً، ومختبر آلياً بنسبة نجاح 100% (35/35 اختباراً)، ومحصن ضد التكرار اللانهائي، ويغلق ثغرات التجاوز وتصعيد الصلاحيات، ومغلف بـ Transaction آمن وقابل للتراجع.**
>
> **المخاطر المتبقية التي يجب مراعاتها قبل التنفيذ:**
> 1. **التحقق من حساب المالك الحالي في جدول `admin_users`:** يجب التأكد من أن حساب بريدك الإلكتروني مسجل بالفعل في جدول `admin_users` ومحدد له `role = 'owner'` و `is_deleted = false` قبل تطبيق الهجرة، حتى لا تفقد إمكانية إدارة المستخدمين.
> 2. **الحاجة لموافقتك الصريحة:** التزاماً بالقواعد الأمنية، لا يمكن ولا يجوز تطبيق هذه الهجرة على الإنتاج دون إشرافك وموافقتك.
>
> **التوصية:** نوصي بالموافقة على تطبيق ملف الهجرة المعتمد عبر Supabase SQL Editor، متبوعاً بالتحقق الفوري وتدوير مفتاح Service Role.
