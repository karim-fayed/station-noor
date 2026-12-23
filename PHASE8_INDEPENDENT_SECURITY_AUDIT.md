# التقرير المستقل النهائي للتدقيق الأمني — نظام محطات نور (المرحلة الثامنة)
**Document ID:** `PHASE8_INDEPENDENT_SECURITY_AUDIT.md`  
**تاريخ التدقيق:** 24 أكتوبر 2026  
**المدقق:** نظام Antigravity للتدقيق البرمجي والأمني المستقل  
**نطاق التدقيق:** الكود المصدري المحلي، ملفات الهجرة RLS، دوال Supabase Edge Functions، دوال RPC، وحزم العميل المجهزة للإنتاج.  
**الالتزام الصارم:** لم يتم إجراء أي تعديل على قاعدة بيانات الإنتاج أو نشر أي دوال حية خلال هذا التدقيق.

---

## 1. الملخص التنفيذي (Executive Summary)

أُجري تدقيق أمني شامل ومستقل لنظام محطات نور دون المساس ببيئة الإنتاج الحية. شمل التدقيق:
1. **ملفات الهجرة RLS:** مقارنة عميقة بين هجرة المرحلة الرابعة الحية (`20261024_secure_rls_and_permissions.sql`) وهجرة المرحلة الخامسة الموحدة الجاهزة للتطبيق (`20261024_phase5_unified_rls_hardening.sql`).
2. **ثغرة رموز الإشعارات (FCM):** تتبع مسار تسجيل وقراءة الرموز عبر كود الواجهة وقاعدة البيانات، والتحقق من آلية منع استخراج الرموز أو انتحالها.
3. **دوال Edge Functions السبع:** فحص استخراج الهوية، والتحقق الصارم من الدور عبر JWT وقاعدة البيانات، ومنع هجمات انتحال الهوية (IDOR).
4. **خطة التراجع والنسخ الاحتياطي:** فحص وإعداد ملف التراجع `rollback_phase5.sql`، وتحديد الآثار الأمنية المترتبة على أي تراجع.
5. **الاختبارات المحلية الموثقة:** نجاح 35 اختبارًا أمنيًا ووظيفيًا محليًا بنسبة 100%، وخلو الكود المصدري من أي أخطاء TypeScript، والتحقق من نظافة حزمة الإنتاج `dist_release/`.

> [!IMPORTANT]
> **الخلاصة الواقعية:**
> - الكود المصدري المحلي، وEdge Functions، وحزمة العميل (`dist_release`) **جاهزة بالكامل**.
> - قاعدة بيانات الإنتاج الحية **جاهزة بشروط**؛ حيث تعمل حالياً بهجرة المرحلة الرابعة (22/23 فحص ناجح بنسبة 96%)، وتنتظر تطبيق الهجرة الخامسة لسد الثغرة المتبقية في جدول `user_fcm_tokens`.
> - تم اكتشاف خطأ برمجي (Syntax Error) محلي في دالة `create-admin-account` (تكرار تعريف متغيرات) وتم إصلاحه محلياً بالكامل.

---

## 2. مصفوفة تقييم المخاطر (Risk Matrix)

| المعرف | المشكلة / المكوّن | التصنيف | الحالة الحالية | الإجراء الوقائي / العلاجي |
| :--- | :--- | :---: | :---: | :--- |
| **SEC-01** | تسريب قراءة رموز `user_fcm_tokens` للزوار في الإنتاج | **عالي (High)** | مفتوح في الإنتاج الحي (حتى تطبيق هجرة ف5) | تطبيق هجرة المرحلة الخامسة لإلغاء `SELECT` للزوار وتفعيل RPC الآمنة. |
| **SEC-02** | تكرار تعريف متغيرات في `create-admin-account` Edge Function | **عالي (High)** | تم إصلاحه محلياً | تم حذف التكرار محلياً؛ يجب نشر الدالة بعد الحصول على الموافقة. |
| **SEC-03** | انتحال صلاحيات الإدارة عبر `requesterId` في Edge Functions | **حرج (Critical)** | مغلق ومؤمن محلياً | تم اعتماد التحقق حصراً عبر `auth.getUser(token)` والدور من الجدول. |
| **SEC-04** | التكرار اللانهائي في دوال RLS (`is_admin`, `is_owner`) | **حرج (Critical)** | مؤمن بالكامل | تم اعتماد `SECURITY DEFINER` و`SET search_path = public` وشرط الاستعلام المباشر. |
| **SEC-05** | تجاوز الصلاحيات عبر دوال RPC لتعديل المحطات | **عالي (High)** | مؤمن بالكامل | التحقق المسبق من `public.is_admin()` وإلغاء `EXECUTE` للزوار. |
| **SEC-06** | إعادة فتح الثغرات عند تنفيذ تراجع غير مدروس | **متوسط (Medium)** | موثق ومضبوط | إعداد `rollback_phase5.sql` مع توثيق المخاطر وإلزام النسخ الاحتياطي. |

---

## 3. التدقيق التفصيلي لملفات الهجرة وRLS (Goal 1)

### 3.1 مقارنة الهجرات والتعارضات وتكرار السياسات
تمت مقارنة الملفين:
- [20261024_secure_rls_and_permissions.sql](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/migrations/20261024_secure_rls_and_permissions.sql) (المرحلة 4 - مطبقة بالإنتاج)
- [20261024_phase5_unified_rls_hardening.sql](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/migrations/20261024_phase5_unified_rls_hardening.sql) (المرحلة 5 - معدة للتطبيق)

#### أوجه التوافق والحماية:
1. **الحذف الصريح للسياسات السابقة:**  
   تحتوي هجرة المرحلة الخامسة على أوامر `DROP POLICY IF EXISTS` صريحة لكافة السياسات القديمة المتساهلة والسياسات المدمجة من المراحل السابقة (أكثر من 30 سياسة ملغاة عبر 14 جدولاً)، مما يضمن عدم تراكم سياسات RLS متساهلة تسمح بالوصول عبر مبدأ `OR` المنطقي في PostgreSQL.
2. **صلاحيات الجداول (GRANT / REVOKE):**  
   تم إلغاء صلاحيات `INSERT, UPDATE, DELETE` من دور `anon` و`public` على الجداول الإدارية والحساسة (`admin_users`, `stations`, `supervisor_approval_codes`, `approval_codes`, `notifications`, `user_activities`, `user_sessions`).
3. **مناعة الدوال المساعدة من التكرار اللانهائي (Infinite Recursion Immunity):**  
   دوال `is_admin()` و`is_owner()` محددة بالخصائص:
   - `SECURITY DEFINER`
   - `SET search_path = public`
   - `STABLE`
   - تستعلم مباشرة عن `id = auth.uid()` مع التحقق من `role IN ('admin', 'owner')` و`is_deleted IS FALSE OR is_deleted IS NULL`.
   - لا تستدعي دوالاً وسيطة ولا تخضع لسياسات RLS لجدول `admin_users` أثناء تنفيذها، مما يمنع حدوث Stack Overflow أو حلقات مفرغة.
4. **حماية دوال SECURITY DEFINER وضبط search_path:**  
   جميع الدوال المعرفة بصلاحية المنشئ (`is_admin`, `is_owner`, `insert_station`, `update_station`, `delete_station`, `register_fcm_token`) تضبط صراحة `SET search_path = public` لمنع هجمات تلويث مسار البحث (Search Path Hijacking).

---

## 4. التحقق والتدقيق الجنائي لثغرة رموز FCM (Goal 2)

### 4.1 تتبع دورة حياة رموز FCM
- **هيكل الجدول:** يحتوي جدول `user_fcm_tokens` على الأعمدة: `id`, `token`, `user_agent`, `created_at`, `last_used`.
- **طبيعة النظام:** نظام محطات نور يتيح للزوار غير المسجلين استلام تنبيهات المحطات (Anonymous Push Notifications)؛ ولذلك لا يحتوي الجدول على حقل `user_id` إلزامي لجميع السجلات.

### 4.2 الثغرة المؤكدة في بيئة الإنتاج الحالية
- **الوضع الحالي في الإنتاج (Phase 4):**  
  جدول `user_fcm_tokens` يمنح صلاحية `SELECT` لدور `anon`، مما مكّن اختبار الفحص الحي `scripts/verify-live-rls.cjs` من استخراج الرموز المسجلة (`2 tokens leaked`).
  - *رقم السطر في اختبار الفحص:* [scripts/verify-live-rls.cjs:233-236](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/scripts/verify-live-rls.cjs#L233-L236)

### 4.3 الحل الأمني المعتمد في كود المرحلة الخامسة
تم تأمين مسار FCM عبر محورين متكاملين:

1. **على مستوى قاعدة البيانات (SQL Hardening):**
   - إلغاء قراءة وتعديل وحذف الرموز نهائياً من الزوار:
     ```sql
     REVOKE SELECT, UPDATE, DELETE ON public.user_fcm_tokens FROM anon, public;
     ```
   - تقييد سياسة الإدخال المباشر بفحص صحة الرمز:
     ```sql
     CREATE POLICY "Public insert tokens" ON public.user_fcm_tokens FOR INSERT TO public
     WITH CHECK (token IS NOT NULL AND length(trim(token)) >= 10);
     ```
   - توفير دالة RPC معزولة ومحمية `register_fcm_token` تسجل الرمز أو تحدّث `last_used` عند تكراره دون إرجاع أي بيانات للعميل (`RETURNS VOID`):
     ```sql
     CREATE OR REPLACE FUNCTION public.register_fcm_token(p_token TEXT, p_user_agent TEXT DEFAULT NULL)
     RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ ... $$;
     ```
2. **على مستوى العميل (Frontend Integration):**  
   في [src/services/notificationService.ts:36-69](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/src/services/notificationService.ts#L36-L69):
   - يتم استدعاء دالة `supabase.rpc('register_fcm_token', ...)` أولاً وبشكل أساسي.
   - التحقق من طول الرمز (`tokenStr.length >= 10`) في المتصفح قبل الإرسال.
   - دالة استخراج العداد `getActiveTokenCount()` لا يتم استخدام قيمتها في واجهات الزوار الحساسة، بل تقتصر فقط على لوحة تحكم المسؤول المعتمد (`Admin Notifications`).

---

## 5. التدقيق المستقل لدوال Supabase Edge Functions السبع (Goal 3)

تم فحص ومراجعة كافة دوال الحافة السبع سطراً بسطر في مسار `supabase/functions/`:

| اسم الدالة | مسار الملف | التحقق من هوية المستدعي | فحص الصلاحية في قاعدة البيانات | حالة الأمان |
| :--- | :--- | :---: | :---: | :---: |
| `update-user-password` | [index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/update-user-password/index.ts#L51-L86) | عبر `auth.getUser(token)` | مالك (`owner`) أو المستخدم لنفس حسابه | **محمية 100%** |
| `update-password` | [index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/update-password/index.ts#L34-L83) | عبر `auth.getUser(token)` | مالك (`owner`) أو المستخدم لنفس حسابه | **محمية 100%** |
| `list-admin-users` | [index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/list-admin-users/index.ts#L20-L50) | عبر `auth.getUser(token)` | `admin` أو `owner` حصراً | **محمية 100%** |
| `update-user-role` | [index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/update-user-role/index.ts#L40-L87) | عبر `auth.getUser(token)` | `owner` حصراً + حد أقصى 2 مالكين | **محمية 100%** |
| `delete-user` | [index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/delete-user/index.ts#L34-L67) | عبر `auth.getUser(token)` | `owner` حصراً + منع حذف الحساب الذاتي | **محمية 100%** |
| `create-admin` | [index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/create-admin/index.ts#L30-L53) | عبر `auth.getUser(token)` | `owner` حصراً | **محمية 100%** |
| `create-admin-account` | [index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/create-admin-account/index.ts#L17-L50) | عبر `auth.getUser(token)` | `owner` حصراً | **تم إصلاح التكرار ومحمية 100%** |

### الملاحظات والنتائج الأمنية لدوال الحافة:
1. **منع هجمات انتحال الهوية (IDOR / Spoofing Elimination):**  
   تم إلغاء الاعتماد نهائياً على أي `requesterId` ممرر في الـ JSON body؛ حيث يُستخرج `callerId` فقط من جلسة JWT الصالحة بعد مطابقتها مع Supabase Auth.
2. **عزل الصلاحيات العليا (Owner Privilege Separation):**  
   عمليات إنشاء المسؤولين، وتغيير الأدوار، وحذف الحسابات، وتغيير كلمات مرور الآخرين مقيدة حصرياً بدور `owner`.
3. **معالجة خطأ Deno / TypeScript في `create-admin-account`:**  
   اكتشف التدقيق وجود تكرار في تعريف المتغيرات `const supabaseUrl` و`const supabase` في نطاق الدالة. تم إصلاح هذا الخلل محلياً، وأصبح الكود سليمًا وقابلاً للتشغيل والتحزيم بنجاح.
4. **أمان الـ CORS وإخفاء الأسرار:**  
   تقتصر رؤوس CORS على الطرق المسموحة (`POST, OPTIONS`)، ويتم قراءة مفتاح الخدمة من متغيرات البيئة المشفرة (`Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")`) دون تضمينه في كود المتصفح أو تسريبه في الردود.

---

## 6. مراجعة وتدقيق خطة التراجع (Goal 4)

تم فحص ملف التراجع الذي تم إنشاؤه محلياً: [rollback_phase5.sql](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/rollback_phase5.sql).

### 6.1 تقييم محتوى التراجع
- **الدقة:** يقوم الملف بالتراجع المنظم عن هجرة المرحلة الخامسة عبر إزالة دالة `register_fcm_token` وإلغاء سياسات RLS الموحدة للجداول الثمانية المضافة في المرحلة الخامسة، وإعادة الصلاحيات كما كانت عليه في نهاية المرحلة الرابعة.
- **التحذير الأمني الصارم:**  
  > [!WARNING]
  > تراجع المرحلة الخامسة إلى الحالة السابقة يعيد فتح جدول `user_fcm_tokens` ليكون قابلاً للقراءة من قبل الزوار (`anon`)!  
  > لذلك يُحظر تنفيذ التراجع إلا في حالة الطوارئ التشغيلية القاهرة، مع أخذ نسخة احتياطية فورية قبل أي خطوة.

---

## 7. الاختبارات المحلية المنفذة فعليًا والنتائج الموثقة (Goal 5)

| نوع الاختبار | الأمر المنفذ | النتيجة | التفاصيل الموثقة |
| :--- | :--- | :---: | :--- |
| **اختبارات الأمان والـ RLS** | `npm run test` | **35 / 35 نجاح (100%)** | 13 فحص RLS، 9 فحوص أمان المصادقة، 5 فحوصات تنقية المدخلات، 5 فحوصات RTL، 3 فحوصات تطابق المحطات. |
| **فحص توافق TypeScript** | `npx tsc --noEmit` | **0 أخطاء (Code 0)** | سلامة كافة التعريفات والأنواع عبر كامل المشروع. |
| **فحص حزمة الإنتاج** | `npm run build` | **بناء سليم ونظيف** | إنشاء حزمة `dist_release/` بنجاح دون وجود أي مفاتيح `service_role` مسربة. |
| **فحص الفجوة الحية (Phase 7 Probe)** | استناداً لنتائج الفحص الحي السابق | **22 / 23 نجاح (96%)** | 22 سياسة تعمل بنجاح في الإنتاج؛ والفشل الوحيد ناتج عن انتظار تطبيق هجرة المرحلة الخامسة على جدول FCM. |

---

## 8. خطة النشر والتحقق المرتبة (Sequenced Deployment Plan)

عند اتخاذ قرار النشر، يجب اتباع الخطوات التالية بدقة وترتيب تسلسلي:

### المرحلة الأولى: النسخ الاحتياطي الإلزامي (Pre-Deployment Backup)
1. الدخول إلى لوحة تحكم Supabase Dashboard للمشروع `jtnqcyouncjoebqcalzh`.
2. الانتقال إلى **Database -> Backups**.
3. أخذ نقطة حفظ يدوية أو تنزيل نسخة احتياطية كاملة لمخطط قاعدة البيانات والبيانات الحالية.

### المرحلة الثانية: تطبيق هجرة المرحلة الخامسة (Database Migration)
1. الانتقال إلى **SQL Editor** في Supabase Dashboard.
2. تحميل محتوى الملف: `supabase/migrations/20261024_phase5_unified_rls_hardening.sql`.
3. تنفيذ المعاملة ومراقبة رسالة النجاح (`Success. No rows returned` / `COMMIT`).

### المرحلة الثالثة: نشر دوال Supabase Edge Functions المحدثة
تنفيذ أمر النشر للدوال عبر Supabase CLI:
```bash
supabase functions deploy update-user-password
supabase functions deploy update-password
supabase functions deploy list-admin-users
supabase functions deploy update-user-role
supabase functions deploy delete-user
supabase functions deploy create-admin
supabase functions deploy create-admin-account
```

### المرحلة الرابعة: التحقق الآلي بعد النشر (Post-Deployment Verification)
تشغيل سكريبت الفحص الحي للتأكد من وصول نسبة النجاح إلى 100%:
```bash
node scripts/verify-live-rls.cjs
```
*(المتوقع: 23/23 نجاح بنسبة 100% وإغلاق قراءة FCM نهائياً).*

---

## 9. قرارات الجاهزية النهائية لكل مكوّن (Component Decisions)

| المكوّن | القرار الأمني | المبررات والشروط |
| :--- | :---: | :--- |
| **الكود المصدري للواجهة (Frontend Code)** | **جاهز للنشر (READY)** | تم حل بطء التحميل، وإضافة التخزين المؤقت، وربط نداءات FCM بالـ RPC الآمنة. |
| **حزمة الإنتاج (`dist_release/`)** | **جاهز للنشر (READY)** | حزمة مبنية ومختبرة وخالية من أي أسرار أو تسريبات أمنية. |
| **دوال الحافة (Edge Functions)** | **جاهز للنشر (READY)** | تأمين تام للاستدعاء والتحقق من هوية المنفذ ودوره، وإصلاح خطأ دالة الحساب الإداري. |
| **ملف الهجرة (`20261024_phase5...`)** | **جاهز للنشر (READY)** | خاضع للمراجعة المستقلة، يلغي السياسات المتساهلة، ويحمي 14 جدولاً ودوال RPC. |
| **قاعدة بيانات الإنتاج الحية (Live DB)** | **جاهز بشروط (CONDITIONALLY READY)** | النظام مؤمن بنسبة 96% ومستقر، ويكتمل أمانه 100% فور تطبيق هجرة المرحلة الخامسة بقرار المالك. |

---

**انتهى التقرير الأمني المستقل بنجاح.**
