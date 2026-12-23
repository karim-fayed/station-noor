# التقرير الأمني النهائي الشامل قبل النشر الإنتاجي — نظام محطات نور
**Document ID:** `FINAL_PRE_DEPLOYMENT_SECURITY_AUDIT.md`  
**تاريخ المراجعة:** 24 أكتوبر 2026  
**الجهة المدققة:** نظام Antigravity للتدقيق الأمني المتقدم المستقل  
**نطاق التدقيق:** الكود المصدري المحلي، ملفات هجرات Supabase RLS، دوال Edge Functions السبع، تكامل العميل وFCM، خطة التراجع، وحزمة الإنتاج.  
**الالتزام الصارم:** فحص مكتبي وبرمجي آمن دون تنفيذ أي تغيير على بيئة الإنتاج أو نشر أي ملفات حية.

---

## 1. الملخص التنفيذي (Executive Summary)

تم إنجاز المراجعة الأمنية النهائية الشاملة لمشروع محطات نور بهدف التحقق من خلو النظام من أي ثغرات حرجة قبل اتخاذ قرار النشر الإنتاجي.

### ملخص نتائج التدقيق:
1. **قاعدة بيانات الإنتاج الحية (Live DB):** تعمل حاليًا بهجرة المرحلة الرابعة (`20261024_secure_rls_and_permissions.sql`) بنسبة أمان تبلغ **96% (22/23 فحص ناجح)**. الفجوة المتبقية الوحيدة هي فتح جدول `user_fcm_tokens` للقراءة العامة للزوار (`anon SELECT`).
2. **هجرة المرحلة الخامسة الموحدة (`20261024_phase5_unified_rls_hardening.sql`):** تغلق ثغرة FCM نهائيًا، وتحكم السيطرة على 14 جدولاً ودوال RPC الحساسة، وجاهزة للتطبيق دون أي تعارضات معمارية.
3. **دوال Edge Functions السبع:** محصنة ومؤمنة بالكامل محلياً؛ حيث تم إخضاع جميع العمليات للتحقق من جلسة JWT الصالحة ومطابقة الدور في جدول `admin_users`، مع منع أي اعتماد على `requesterId` أو معرّفات ممررة من المتصفح (القضاء على ثغرات IDOR)، وحماية مفتاح `service_role`، وإصلاح خطأ تكرار تعريف المتغيرات في دالة `create-admin-account`.
4. **تكامل العميل مع FCM:** كود العميل في `src/services/notificationService.ts` يستدعي دالة RPC الآمنة `register_fcm_token` التي تسجل الرموز بصفة `RETURNS VOID` وتمنع قراءة أو تعداد رموز الأجهزة الأخرى.
5. **جاهزية الاختبارات وحزمة الإنتاج:** اجتياز **44 / 44** اختبارًا آليًا محليًا بنسبة **100%**، وخلو الكود من أي خطأ في فحص الأنواع (`npx tsc --noEmit` -> 0 errors)، ونظافة حزمة الإنتاج `dist_release/` من أي أسرار أو مفاتيح خدمة.

---

## 2. جدول المشكلات المؤكدة والمخاطر المصنفة (Confirmed Issues & Risk Matrix)

| المعرف | المشكلة المؤكدة | الموقع ورقم السطر | التصنيف | الأثر الأمني | الحالة والإصلاح المطلوب |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **VULN-01** | سماح الإنتاج الحي بقراءة رموز أجهزة المستخدمين للزوار | [scripts/verify-live-rls.cjs:231-236](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/scripts/verify-live-rls.cjs#L231-L236) | **عالي (High)** | إمكانية استخراج رموز Push Tokens المسجلة واستغلالها في إرسال إشعارات غير مرغوبة عبر منصات خارجية. | **محلولة في هجرة ف5**؛ يتطلب تطبيق الهجرة بالإنتاج لإلغاء `SELECT` للزوار. |
| **VULN-02** | تكرار تعريف متغيرات في دالة الحافة الإدارية | [create-admin-account/index.ts:89-110](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/create-admin-account/index.ts#L89-L110) | **متوسط (Medium)** | خطأ نحوي (SyntaxError في Deno) يؤدي لفشل تشغيل الدالة عند استدعائها. | **تم إصلاحه محلياً بالكامل**؛ يجب نشر الدالة المحدثة مع باقي الدوال. |
| **VULN-03** | مخاطر تراجع المرحلة الخامسة | [rollback_phase5.sql:24-34](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/rollback_phase5.sql#L24-L34) | **متوسط (Medium)** | التراجع يعيد تطبيق السياسات القديمة مما يعيد فتح ثغرة قراءة رموز FCM للزوار. | **موثق بملاحظة تحذيرية**؛ لا يُنفذ التراجع إلا للضرورة القصوى مع الاعتماد أولاً على النسخ الاحتياطي. |
| **VULN-04** | هجمات انتحال الصلاحيات (IDOR) في دوال الإدارة | دوال الحافة السبع | **حرج (Critical)** | تعديل كلمات المرور أو حذف الحسابات بمجرد تزوير `requesterId` في جسم الطلب JSON. | **مؤمنة 100% محلياً**؛ تم اعتماد الهوية حصراً من JWT والدور من جدول `admin_users`. |

---

## 3. التدقيق التفصيلي لملف هجرة المرحلة الخامسة (Migration Hardening Audit)

الملف المفحوص: [supabase/migrations/20261024_phase5_unified_rls_hardening.sql](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/migrations/20261024_phase5_unified_rls_hardening.sql)

### 3.1 معالجة التعارضات وحذف السياسات القديمة
- يحتوي الملف على حذف صريح لأكثر من 30 سياسة RLS متساهلة أو متكررة عبر أوامر `DROP POLICY IF EXISTS`.
- يمنع ذلك محرك PostgreSQL من الجمع المنطقي (`OR`) بين سياسة متشددة وسياسة قديمة متساهلة، مما يضمن نفاذ السياسة المشددة حصريًا.

### 3.2 سلامة صلاحيات الجداول (GRANT / REVOKE)
1. **جدول `admin_users`:**  
   `REVOKE ALL ON public.admin_users FROM anon, public;`  
   `GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users TO authenticated;`  
   الزوار محظورون تمامًا من قراءة أو كتابة أي بيانات إدارية.
2. **جدول `user_fcm_tokens`:**  
   `REVOKE SELECT, UPDATE, DELETE ON public.user_fcm_tokens FROM anon, public;`  
   `GRANT INSERT ON public.user_fcm_tokens TO anon, authenticated;`  
   الزائر يملك فقط صلاحية الإدخال المباشر أو استدعاء دالة التسجيل، ومحظور من قراءة أي صفوف.
3. **الجداول الإدارية والحساسة:**  
   (`supervisor_approval_codes`, `approval_codes`, `approval_code_usage`, `notifications`, `notification_logs`, `user_activities`, `user_sessions`)  
   ملغاة تمامًا عن دور `anon` ومحصورة بالمصادقين وفق أدوارهم.

### 3.3 مناعة دوال الدور من التكرار اللانهائي (Infinite Recursion Immunity)
- الدالتان `public.is_admin()` و`public.is_owner()` محددتان بالخصائص:
  - `SECURITY DEFINER`
  - `SET search_path = public`
  - `STABLE`
  - تستعلمان مباشرة عن السجل: `WHERE id = auth.uid() AND role IN ('admin', 'owner') AND (is_deleted IS FALSE OR is_deleted IS NULL)`.
  - لا تخضعان لسياسات RLS لجدول `admin_users` أثناء تنفيذهما، مما يمنع حدوث حلقات استدعاء لا نهائية (Call-Stack Exhaustion).

### 3.4 تحصين دوال الـ RPC الإدارية
- الدوال `insert_station`, `update_station`, `delete_station`:
  - تفرض صراحة في بداية جسمها: `IF NOT (public.is_admin()) THEN RAISE EXCEPTION 'Access Denied...'; END IF;`.
  - تلغي صلاحية التنفيذ من الزوار: `REVOKE EXECUTE ON FUNCTION ... FROM PUBLIC, anon;`.
  - تمنح التنفيذ حصرياً للمصادقين: `GRANT EXECUTE ... TO authenticated;`.
  - تثبت مسار البحث: `SET search_path = public;`.

---

## 4. تدقيق دوال Supabase Edge Functions السبع (Edge Functions Audit)

تمت مراجعة الكود البرمجي لجميع الدوال في مسار `supabase/functions/`:

### 4.1 تفاصيل فحص الدوال السبع:
1. [update-user-password/index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/update-user-password/index.ts):
   - استخراج JWT من ترويسة `Authorization: Bearer <token>`.
   - التحقق من جلسة المستخدم عبر `supabaseClient.auth.getUser(token)`.
   - جلب الدور الفعلي من جدول `admin_users`.
   - **قاعدة الصلاحية:** يُسمح للمالك (`owner`) بتغيير كلمات مرور أي حساب، أو للمستخدم بتغيير كلمة مرور حسابه الشخصي فقط (`callerId === cleanUserId`).
2. [update-password/index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/update-password/index.ts):
   - مطابقة متطابقة مع دالة تحديث كلمة المرور أعلاه، واستبعاد أي `requesterId` غير موثوق.
3. [list-admin-users/index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/list-admin-users/index.ts):
   - التحقق من الـ JWT واستخراج المستخدم.
   - التحقق من أن دور المستدعي هو `admin` أو `owner`؛ وإرجاع `403 Forbidden` لأي مستخدم آخر.
4. [update-user-role/index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/update-user-role/index.ts):
   - التحقق من الـ JWT؛ حصر صلاحية تغيير الأدوار بدور `owner` حصراً.
   - فرض قيد الأمان: الحد الأقصى لعدد المالكين في النظام لا يتجاوز مالكين اثنين (`currentOwnerCount < 2`).
5. [delete-user/index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/delete-user/index.ts):
   - حصر صلاحية الحذف بالمالك (`owner`).
   - منع الانتحار الحسابي: `if (cleanUserId === callerUser.id) throw new Error("You cannot delete your own account");`.
   - تأشير الحساب كملغي `is_deleted = true` في `admin_users` ثم حذفه من `auth.users`.
6. [create-admin/index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/create-admin/index.ts):
   - التحقق من الـ JWT؛ حصر إنشاء المسؤولين بالمالك (`owner`).
7. [create-admin-account/index.ts](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/supabase/functions/create-admin-account/index.ts):
   - التحقق من الـ JWT وحصر الصلاحية بالمالك (`owner`).
   - **الإصلاح البرمجي:** تم حذف تكرار تعريف متغيرات `const supabaseUrl` و`const supabase` الذي كان يسبب خطأ وقت التشغيل.

### 4.2 حماية مفتاح `service_role`:
- المفتاح يُستخرج حصراً داخل بيئة Deno الخادومية المشفرة عبر `Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")`.
- لا يُرسل المفتاح إلى المتصفح أو يُضمن في أي استجابة HTTP أو حزمة إنتاج (`dist_release`).

---

## 5. مراجعة دالة `register_fcm_token` وتوافق العميل (FCM & Client Integration)

### 5.1 تعريف الدالة في قاعدة البيانات:
```sql
CREATE OR REPLACE FUNCTION public.register_fcm_token(
  p_token TEXT,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 10 THEN
    RAISE EXCEPTION 'Invalid FCM token format';
  END IF;

  INSERT INTO public.user_fcm_tokens (token, user_agent, last_used, created_at)
  VALUES (trim(p_token), p_user_agent, now(), now())
  ON CONFLICT (token) DO UPDATE
  SET last_used = now(),
      user_agent = COALESCE(EXCLUDED.user_agent, public.user_fcm_tokens.user_agent);
END;
$$;
```

### 5.2 توافق كود العميل:
في [src/services/notificationService.ts:38-46](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/src/services/notificationService.ts#L38-L46):
```typescript
const { error: rpcError } = await supabase.rpc('register_fcm_token', {
    p_token: tokenStr,
    p_user_agent: userAgent
});
if (!rpcError) {
    console.log('✅ FCM token registered securely via RPC');
    return true;
}
```
- تطابق تام بين أسماء المعاملات (`p_token`, `p_user_agent`) وأنواعها.
- إرجاع القيمة كـ `VOID` يمنع تسريب معرفات الصفوف أو أي رموز أخرى للعميل.
- الزائر غير قادر على قراءة الجدول أو تعداد الرموز.

---

## 6. مراجعة ملف التراجع وتحديد المخاطر (Rollback Plan Audit)

الملف المفحوص: [rollback_phase5.sql](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/rollback_phase5.sql)

### 6.1 محتوى التراجع:
1. إلغاء دالة `register_fcm_token(TEXT, TEXT)`.
2. إلغاء سياسات RLS الموحدة للجداول الثمانية المضافة في المرحلة الخامسة.
3. استعادة الصلاحيات كما كانت عليه في نهاية المرحلة الرابعة.

### 6.2 المخاطر الأمنية للتراجع:
> [!CAUTION]
> تنفيذ ملف التراجع يعيد فتح جدول `user_fcm_tokens` ليصبح قابلاً للقراءة من قبل الزوار (`anon SELECT`).  
> **التوصية:** لا يجوز تنفيذ التراجع إلا في حال حدوث عطل تشغيلي حرج يمنع الزوار من تصفح الموقع، ويجب أخذ نسخة احتياطية فورية قبل أي خطوة لتفضيل الاستعادة من الـ Snapshot على التراجع اليدوي.

---

## 7. خطة النشر وأوامر التنفيذ المقترحة بالترتيب الآمن (Execution Plan)

> [!IMPORTANT]
> **شرط التنفيذ:** هذه الأوامر معدة وجاهزة للتنفيذ التسلسلي فور صدور موافقتكم الصريحة.

```mermaid
flowchart TD
    A[1. أخذ نسخة احتياطية Snapshot / Dump] --> B[2. تطبيق هجرة المرحلة الخامسة SQL]
    B --> C[3. نشر دوال Edge Functions السبع]
    C --> D[4. تشغيل التحقق البعدي الآلي 23/23]
    D -->|نجاح 100%| E[5. تحديث ونشر ملفات الموقع الحي]
    D -->|فشل أي فحص| F[6. استعادة النسخة الاحتياطية الفورية]
```

### الخطوة 1: النسخ الاحتياطي الإلزامي (Backup)
**الخيار أ (عبر واجهة Supabase Dashboard - موصى به):**
1. الدخول إلى لوحة تحكم مشروع Supabase (`jtnqcyouncjoebqcalzh`).
2. التوجه إلى: **Database -> Backups -> Scheduled backups / Point-in-time Recovery**.
3. أخذ نقطة حفظ يدوية أو تنزيل Backup فوري.

**الخيار ب (عبر Supabase CLI محلياً):**
```bash
supabase db dump --project-ref jtnqcyouncjoebqcalzh -f backup_pre_phase5_$(date +%Y%m%d).sql
```

### الخطوة 2: تطبيق هجرة المرحلة الخامسة (Apply RLS Migration)
1. فتح **SQL Editor** في Supabase Dashboard.
2. نسخ ولصق كامل محتوى الملف المحلي:
   `supabase/migrations/20261024_phase5_unified_rls_hardening.sql`
3. الضغط على زر **RUN** ومراقبة رسالة النجاح: `Success. No rows returned`.

### الخطوة 3: نشر دوال Edge Functions السبع المحدثة
تنفيذ الأوامر التالية عبر Supabase CLI:
```bash
npx supabase functions deploy update-user-password --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy update-password --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy list-admin-users --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy update-user-role --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy delete-user --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy create-admin --project-ref jtnqcyouncjoebqcalzh
npx supabase functions deploy create-admin-account --project-ref jtnqcyouncjoebqcalzh
```

### الخطوة 4: التحقق اللاحق الآلي (Post-Deployment Verification)
تشغيل سكريبت الفحص الآمن:
```bash
node scripts/verify-live-rls.cjs
```
**معيار النجاح:** اجتياز **23 / 23 فحص بنسبة 100%**، والتأكد من تحول فحص `user_fcm_tokens` إلى `Denied / 0 rows leaked`.

### الخطوة 5: نشر ملفات الموقع للإنتاج (Frontend Deployment)
نشر محتويات مجلد `dist_release/` الجاهز إلى خادم الإنتاج.

---

## 8. مراجعة الاختبارات وحزمة الإنتاج (Tests & Build Verification)

1. **الاختبارات الآلية المحلية (`npm run test`):**
   - نجاح **44 / 44** اختبارًا موزعة على 6 ملفات اختبار:
     - `authSecurity.test.ts` (9 اختبارات مصادقة وأدوار).
     - `fcmSecurityValidation.test.ts` (9 اختبارات أمان وتكامل FCM).
     - `rlsPolicyVerification.test.ts` (13 اختبار سياسات RLS ومصفوفة الصلاحيات).
     - `sanitizerAndValidation.test.ts` (5 اختبارات تنقية المدخلات والحقن).
     - `i18nAndRtl.test.ts` (5 اختبارات لغة وواجهة).
     - `duplicateStationCheck.test.ts` (3 اختبارات تطابق ومنع تكرار المحطات).
2. **فحص الأنواع (`npx tsc --noEmit`):**
   - 0 أخطاء (Code 0). خلو تام من أي تعارضات في TypeScript.
3. **فحص حزمة الإنتاج (`dist_release`):**
   - تم التحقق من خلو الحزمة من أي ذكر لمفاتيح `service_role` أو أسرار النظام.
   - البناء محسن ومعالج لمشكلة بطء التحميل عبر التخزين المؤقت المحلي SWR ومكتبات React المقسمة.

---

## 9. القرار الأمني النهائي (Final Decision)

| المكوّن | القرار | الملاحظات والجاهزية |
| :--- | :---: | :--- |
| **ملف هجرة المرحلة الخامسة** | **جاهز للتطبيق (READY)** | معاملة موحدة، خالية من التعارضات، وتغلق ثغرة FCM. |
| **دوال الحافة السبع المحدثة** | **جاهز للتطبيق (READY)** | تحقق تام من JWT، إزالة ثغرات IDOR، وتصحيح الكود البرمجي. |
| **كود العميل وحزمة الإنتاج (`dist_release`)** | **جاهز للتطبيق (READY)** | مبنية ومختبرة محلياً وخالية من الأسرار. |
| **قاعدة بيانات الإنتاج الحية** | **جاهزة بشروط (CONDITIONALLY READY)** | تنتظر فقط تطبيق الهجرة لنقل نسبة الأمان من 96% إلى 100%. |

> **الخلاصة:** كافة الملفات والإصلاحات البرمجية جاهزة ومختبرة محليًا بنجاح تام، ولم يُنفذ أي إجراء إنتاجي، ونحن بانتظار موافقتكم الصريحة وتوجيهكم للبدء في خطوات النشر.
