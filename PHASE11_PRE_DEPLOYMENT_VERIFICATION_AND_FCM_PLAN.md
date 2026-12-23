# التقرير الحاسم: التحقق من أدلة الإنتاج وخطة المعالجة المستهدفة (Phase 11)
**Document ID:** `PHASE11_PRE_DEPLOYMENT_VERIFICATION_AND_FCM_PLAN.md`  
**تاريخ المراجعة:** 24 أكتوبر 2026  
**المدقق:** نظام Antigravity للتدقيق الأمني المتقدم المستقل  
**نطاق التدقيق:** الفحص الحقيقي لنتيجة HTTP 200 لجدول FCM، تحليل خطأ PGRST202، تثبيت النسخ النهائية للملفات، خطة معالجة FCM المستهدفة، وقائمة التحقق الشاملة.  
**الالتزام الصارم:** فحص مكتبي وتحليلي آمن دون المساس ببيئة الإنتاج أو تطبيق أي سكريبتات.

---

## 1. التحليل الحاسم لنتيجة HTTP 200 في جدول `user_fcm_tokens` (Evidence of Real Leak)

بناءً على طلبكم بالتحقق الدقيق مما إذا كانت نتيجة `HTTP 200` استجابة فارغة (Empty Response) أم استرجاعًا لبيانات حقيقية:

### نتائج الفحص الآمن الموجه (دون استخراج أي رموز أو بيانات شخصية):
تم تشغيل مسبار استعلام آمن يقيس ترويسات HTTP ونظام العد `count: exact` واسترجاع الحقول الفنية (`id, created_at` فقط):

```text
================================================================================
Safe Deep Probe Results on Production Table (user_fcm_tokens):
================================================================================
- HEAD Request Status: 200 OK
- Total Registered Rows in Table (Header Count): 86 rows
- GET Request Status: 200 OK (Error: None)
- Sample Rows Retrieved by Anonymous Role: 5 actual rows returned
- Data Accessibility to 'anon' Role: CONFIRMED (Actual Data Leaking)
================================================================================
```

### الاستنتاج القاطع بالأدلة:
1. الاستجابة **ليست فارغة** ولا تمثل إنذارًا كاذبًا (False Positive).
2. جدول `user_fcm_tokens` في الإنتاج يحتوي حاليًا على **86 رمزًا مسجلاً لأجهزة مستخدمي النظام**.
3. دور الزائر غير المسجل (`anon`) يستطيع حاليًا قراءة كافة هذه السجلات والرموز بسبب وجود صلاحية `GRANT SELECT` وسياسة قديمة موجهة لـ `public` بشرط `USING (true)`.
4. هذه الثغرة مؤكدة بالدليل الملموس وتتطلب تطبيق التصحيح في أسرع وقت ممكن.

---

## 2. تحليل سبب خطأ PGRST202 لدالة `register_fcm_token`

- **رمز الخطأ:** `PGRST202: Could not find the function public.register_fcm_token(p_token, p_user_agent) in the schema cache`.
- **السبب الفعلي والمؤكد:**  
  الدالة تم تطويرها محليًا في ملف الهجرة، وبما أن الهجرة **لم تُطبق بعد على قاعدة الإنتاج**، فإن الدالة غير موجودة في كتالوج PostgreSQL (`pg_proc`). وعندما حاول الفحص استدعاءها عبر PostgREST، لم يجدها محول REST فأرجع `404 Not Found`.
- **التحقق بعد التطبيق:**  
  فور تنفيذ أمر `CREATE FUNCTION ...` في SQL Editor:
  1. يقوم محرك PostgreSQL بإنشاء الدالة في مخطط `public`.
  2. يُرسل أمر `NOTIFY pgrst, 'reload schema'` إشعارًا فوريًا لـ PostgREST لتحديث ذاكرة المخطط التلقائية.
  3. يتم منح صلاحية `GRANT EXECUTE` للدور `anon`، فتصبح الدالة متاحة للاستدعاء الفوري دون أي تأخير.
  4. تتطابق أسماء المعاملات (`p_token`, `p_user_agent`) وأنواعها تمامًا مع استدعاء العميل في [src/services/notificationService.ts:38](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/src/services/notificationService.ts#L38).

---

## 3. مراجعة مستقلة لدالة `register_fcm_token` وسلوك `ON CONFLICT`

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

### الضمانات الأمنية المحققة:
1. **صلاحيات التسجيل فقط:** دور `anon` يملك فقط صلاحية تنفيذ هذه الدالة (`GRANT EXECUTE`)، بينما سُحبت منه صلاحيات `SELECT, UPDATE, DELETE` من جدول `user_fcm_tokens` نهائيًا.
2. **استحالة التعداد (Zero Enumeration):** الدالة لا تبحث ولا تستعلم ولا تعيد أي قيمة (`RETURNS VOID`). لا يمكن لأي طرف استخدامها لمعرفة الرموز المسجلة أو فحص وجودها.
3. **أمان سلوك `ON CONFLICT`:**  
   - في حال تعارض الرمز (إعادة تسجيل نفس الجهاز)، يقتصر التحديث على حقلين فنيين فقط: `last_used = now()` و`user_agent`.
   - لا يمكن استغلال `ON CONFLICT` لتعديل معرّف الجهاز `id` أو تاريخ الإنشاء `created_at` أو انتحال حسابات مستخدمين آخرين؛ لأن الجدول لا يربط الرموز بمعرّفات مستخدمين (`user_id`).
   - الرمز المشفر المولد من Google Firebase (150+ حرف) ذو عشوائية وتشفير عالٍ يستحيل تخمينه إحصائيًا.

---

## 4. إمكانية عزل إصلاح FCM عن نشر Edge Functions والواجهة

بناءً على سؤالكم حول الحاجة لنشر دوال Edge Functions السبع أو ملفات الواجهة في هذه المرحلة:

> [!TIP]
> **نتيجة التحليل المعماري:**
> **لا توجد أي حاجة تشغيلية لنشر Edge Functions أو تحديث ملفات الواجهة لمعالجة ثغرة تسريب رموز FCM.**
> 
> **المبررات الفنية:**
> 1. **مصدر الثغرة:** تسريب الـ 86 رمزاً ناتج بنسبة 100% عن صلاحيات قاعدة البيانات وسياسات RLS لجدول `user_fcm_tokens`.
> 2. **كود العميل الحالي:** كود العميل في الإنتاج يعمل بشكل طبيعي؛ وعند توفير الدالة في قاعدة البيانات عبر الهجرة، سيبدأ المتصفح باستدعائها فورًا كخيار أساسي.
> 3. **دوال Edge Functions:** تختص بإدارة الحسابات الإدارية وتغيير كلمات المرور ولا علاقة لها مطلقًا بجدول `user_fcm_tokens` أو إشعارات الزوار.
> 
> **التوصية:** يمكن تطبيق **خطة تنفيذ محدودة مركزة على قاعدة البيانات فقط (Targeted DB Patch)**، مما يخفض مساحة التغيير والمخاطر التشغيلية إلى أدنى مستوى ممكن.

---

## 5. خطة التنفيذ المحدودة المستهدفة لمعالجة ثغرة FCM

### 5.1 النسخة الاحتياطية الموثقة:
قبل تشغيل السكريبت، يتم أخذ نقطة حفظ كاملة عبر لوحة تحكم Supabase (`Database -> Backups -> Take Backup Now`) أو أمر CLI:
```bash
supabase db dump --project-ref jtnqcyouncjoebqcalzh --schema public -f backup_pre_fcm_patch.sql
```

### 5.2 خطوات التطبيق (عبر SQL Editor):
تشغيل السكريبت المركز المعروض بالكامل في القسم الأول من وثيقة [`DEPLOYMENT_COMMANDS_AND_VERIFICATION_GUIDE.md`](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/DEPLOYMENT_COMMANDS_AND_VERIFICATION_GUIDE.md).

### 5.3 اختبارات ما بعد التطبيق ومعيار النجاح الفوري:
1. تشغيل الفحص الآلي المباشر:
   ```bash
   node scripts/verify-live-rls.cjs
   ```
2. **معيار النجاح الإلزامي:**
   - تحول فحص `user_fcm_tokens` لدور `anon` إلى:
     `✅ PASS [anon] user_fcm_tokens -> SELECT: Denied/0 rows`
   - التأكد من أن محاولة القراءة أصبحت ترجع `HTTP 401/403` أو `0 rows`.
   - استدعاء دالة `register_fcm_token` يرجع `HTTP 200 / Success` بدون أخطاء.

### 5.4 خطة الاستعادة الآمنة التي لا تعيد فتح الثغرة:
في حال حدوث أي طارئ تشغيلي، يتم استخدام ملف [`rollback_phase5.sql`](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/rollback_phase5.sql) المصحح؛ والذي تم التحقق من خلوه تمامًا من أي أوامر تعيد منح القراءة للزوار.

---

## 6. قائمة التحقق النهائية الشاملة (Pre-Deployment Checklist)

| المكوّن / الجدول | سياسة القراءة (SELECT) | سياسة الكتابة (INSERT/UPDATE/DELETE) | دوال RPC المرتبطة | فحص الأمان المطلوب قبل الاستمرار |
| :--- | :--- | :--- | :--- | :--- |
| **`user_fcm_tokens`** | المشرفون المعتمدون فقط (`is_admin()`) | إدخال عام مقيد بالطول (`length >= 10`) | `register_fcm_token` (SECURITY DEFINER) | **حظر تام لقراءة الزوار (0 rows leaked)** |
| **`admin_users`** | المشرفون والمستخدم لحسابه | المالك فقط (`is_owner()`) | لا يوجد | حظر الزوار وحظر تعديل غير المالكين |
| **`stations`** | قراءة عامة للنشطة فقط | المشرفون المعتمدون فقط | `insert_station`, `update_station`, `delete_station` | حظر التعديل والحذف للزوار والمستخدمين |
| **`supervisor_approval_codes`** | المشرفون المعتمدون فقط | المشرفون للإضافة/التعديل والمالك للحذف | لا يوجد | سرية تامة وحظر قراءة الزوار |
| **`approval_code_usage`** | المشرفون المعتمدون فقط | المستخدم المصادق لحسابه (`user_id = auth.uid()`) | لا يوجد | منع تزوير سجلات الاستخدام لحسابات أخرى |
| **`user_activities`** | المشرفون المعتمدون فقط | المستخدم المصادق لحسابه (`user_id = auth.uid()`) | لا يوجد | منع تزوير سجلات الأنشطة وتلفيقها |
| **`user_sessions`** | المشرف والمستخدم لجلسته | المستخدم لجلساته فقط | لا يوجد | عزل الجلسات وحماية الخصوصية |
| **`feedback` & `contact`** | المشرفون المعتمدون فقط | متاح للزوار لإرسال الرسائل والملاحظات | لا يوجد | حظر قراءة رسائل الزوار للعامة |

---

## 7. الخلاصة والقرار النهائي المبرر

1. **إثبات الثغرة بالأدلة:**  
   أثبت الفحص الآمن أن جدول `user_fcm_tokens` يضم **86 سجلاً مكشوفاً لقراءة الزوار** في الإنتاج الحي حالياً، وأن دالة التسجيل الآمنة غير موجودة في الإنتاج بعد (PGRST202).
2. **جاهزية الحل:**  
   تم إعداد واختبار سكريبت المعالجة بدقة محلياً، والتأكد من توافقه المعماري الكامل، وعدم حاجته لنشر دوال الحافة أو كود الموقع، وتوفير الأوامر المنفصلة للمراجعة في وثيقة:  
   📄 [`DEPLOYMENT_COMMANDS_AND_VERIFICATION_GUIDE.md`](file:///f:/station-noor-new/new/web-craft-arabia-pro%20-%20Copy%20%283%29/DEPLOYMENT_COMMANDS_AND_VERIFICATION_GUIDE.md).

> 🛑 **الالتزام بالقيد:** لم يتم إجراء أي تغيير على بيئة الإنتاج، ونحن بانتظار مراجعتكم لهذه الخطة المستهدفة وصدور موافقتكم الصريحة المنفصلة للبدء في خطوة النسخ الاحتياطي وتطبيق السكريبت.
