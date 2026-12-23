# دليل أوامر التنفيذ المقترحة وخطة التحقق للمراجعة فقط (للمراجعة — لا يُنفّذ حاليًا)
**Document ID:** `DEPLOYMENT_COMMANDS_AND_VERIFICATION_GUIDE.md`  
**الغرض:** تقديم أوامر التنفيذ خطوة بخطوة، مع توضيح الأثر المباشر لكل أمر وطريقة التحقق ومعيار النجاح الصارم.  
**تنبيه صارم:** هذه الوثيقة للمراجعة والتدقيق فقط، ولا يُنفذ أي أمر منها إلا بعد موافقة صريحة منفصلة من مالك النظام.

---

## 1. الخيار (أ): خطة التنفيذ المحدودة المركزة على ثغرة FCM فقط (Targeted FCM Hardening)
*يوصى بهذا الخيار كخطوة أولى إذا رغب المالك في إغلاق ثغرة الـ 86 رمزاً فورياً بأقل مساحة تغيير وبنسبة مخاطرة 0%.*

### الخطوة 1.1: أخذ نقطة حفظ احتياطية فورية (Pre-Patch Backup)
- **الأمر (عبر Supabase CLI):**
  ```bash
  supabase db dump --project-ref jtnqcyouncjoebqcalzh --schema public -f backup_pre_fcm_patch_$(date +%Y%m%d_%H%M%S).sql
  ```
- **أو عبر Supabase Dashboard:**
  الدخول إلى: `Database -> Backups -> Point-in-time Recovery / Scheduled Backups` والضغط على `Create Backup`.
- **الأثر:** حفظ الحالة الحالية للبيانات والمخطط كاملة لضمان القدرة على الاسترجاع بنسبة 100%.
- **طريقة التحقق:** التأكد من اكتمال تنزيل الملف وحجمه (غير صفري) أو ظهور نقطة الحفظ في اللوحة.

### الخطوة 1.2: تطبيق سكريبت تصحيح FCM عبر SQL Editor
- **الأمر (في SQL Editor بلوحة Supabase):**
  ```sql
  BEGIN;

  -- 1. التأكد من وجود الدالتين المساعدتين
  CREATE OR REPLACE FUNCTION public.is_admin()
  RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE id = auth.uid() AND role IN ('admin', 'owner') AND (is_deleted IS FALSE OR is_deleted IS NULL)
    );
  $$;
  REVOKE EXECUTE ON FUNCTION public.is_admin() FROM public, anon;
  GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

  -- 2. تحصين جدول user_fcm_tokens
  ALTER TABLE public.user_fcm_tokens ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.user_fcm_tokens FROM anon, public;
  GRANT INSERT ON public.user_fcm_tokens TO anon, authenticated;
  GRANT SELECT, UPDATE, DELETE ON public.user_fcm_tokens TO authenticated;

  DROP POLICY IF EXISTS "Anyone can insert tokens" ON public.user_fcm_tokens;
  DROP POLICY IF EXISTS "Anyone can update their own token" ON public.user_fcm_tokens;
  DROP POLICY IF EXISTS "Admins can view all tokens" ON public.user_fcm_tokens;
  DROP POLICY IF EXISTS "Public insert tokens" ON public.user_fcm_tokens;
  DROP POLICY IF EXISTS "Admins view tokens" ON public.user_fcm_tokens;
  DROP POLICY IF EXISTS "Admins manage tokens" ON public.user_fcm_tokens;
  DROP POLICY IF EXISTS "Admins delete tokens" ON public.user_fcm_tokens;

  CREATE POLICY "Public insert tokens" ON public.user_fcm_tokens FOR INSERT TO public
  WITH CHECK (token IS NOT NULL AND length(trim(token)) >= 10);

  CREATE POLICY "Admins view tokens" ON public.user_fcm_tokens FOR SELECT TO authenticated
  USING (public.is_admin());

  CREATE POLICY "Admins manage tokens" ON public.user_fcm_tokens FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

  CREATE POLICY "Admins delete tokens" ON public.user_fcm_tokens FOR DELETE TO authenticated
  USING (public.is_admin());

  -- 3. إنشاء دالة تسجيل الرمز الآمنة
  CREATE OR REPLACE FUNCTION public.register_fcm_token(
    p_token TEXT,
    p_user_agent TEXT DEFAULT NULL
  )
  RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

  REVOKE EXECUTE ON FUNCTION public.register_fcm_token(TEXT, TEXT) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.register_fcm_token(TEXT, TEXT) TO anon, authenticated;

  -- 4. إشعار PostgREST بتحديث ذاكرة المخطط فورياً
  NOTIFY pgrst, 'reload schema';

  COMMIT;
  ```
- **الأثر المباشر:**
  1. إغلاق ثغرة قراءة رموز الأجهزة للزوار نهائياً وبأثر فوري.
  2. منع دور `anon` من استرجاع أي صفوف عبر استعلامات `SELECT`.
  3. تفعيل الدالة الآمنة `register_fcm_token` وتحديث كاش PostgREST.
- **طريقة التحقق:** ظهور رسالة النجاح في SQL Editor (`Success. No rows returned`).

### الخطوة 1.3: التحقق الآلي بعد التطبيق (Post-Patch Verification)
- **الأمر:**
  ```bash
  node scripts/verify-live-rls.cjs
  ```
- **معيار النجاح:**
  تحول نتيجة فحص `user_fcm_tokens` من `HTTP 200 / Leaked` إلى:
  `✅ PASS [anon] user_fcm_tokens -> SELECT: Denied/0 rows`
  ووصول الفحوصات الحية إلى **23 / 23 بنسبة 100%**.

---

## 2. الخيار (ب): خطة التنفيذ الشاملة للمرحلة الخامسة (Full Phase 5 Hardening)
*تشمل كافة الجداول الـ 14 ودوال المحطات والأنشطة وحماية الانتحال.*

### الخطوة 2.1: النسخ الاحتياطي الكامل
نفس الخطوة 1.1 أعلاه.

### الخطوة 2.2: تطبيق هجرة المرحلة الخامسة الكاملة المصححة
- **الملف للتنفيذ:** `supabase/migrations/20261024_phase5_unified_rls_hardening.sql`
- **طريقة التنفيذ:** نسخه وتشغيله عبر SQL Editor في لوحة Supabase.
- **الأثر:**
  1. تحصين 14 جدولاً وإلغاء صلاحيات الزوار غير المصرحة.
  2. منع انتحال الهوية وتزوير الأنشطة في `user_activities` و`approval_code_usage` و`user_locations`.
  3. استبدال `GRANT ALL` بـ `GRANT SELECT, INSERT, UPDATE, DELETE`.
  4. تحصين دوال المحطات الثلاث وإلغاء تنفيذها من الزوار.
- **طريقة التحقق:** إتمام المعاملة بنجاح مع ظهور `COMMIT`.

### الخطوة 2.3: نشر دوال Edge Functions السبع المحدثة (اختياري / منفصل)
- **الأوامر:**
  ```bash
  npx supabase functions deploy update-user-password --project-ref jtnqcyouncjoebqcalzh
  npx supabase functions deploy update-password --project-ref jtnqcyouncjoebqcalzh
  npx supabase functions deploy list-admin-users --project-ref jtnqcyouncjoebqcalzh
  npx supabase functions deploy update-user-role --project-ref jtnqcyouncjoebqcalzh
  npx supabase functions deploy delete-user --project-ref jtnqcyouncjoebqcalzh
  npx supabase functions deploy create-admin --project-ref jtnqcyouncjoebqcalzh
  npx supabase functions deploy create-admin-account --project-ref jtnqcyouncjoebqcalzh
  ```
- **الأثر:** تفعيل التحقق الموثوق عبر JWT واستبعاد معرّفات الطلب وتصحيح كود دالة إنشاء الحساب الإداري.
- **طريقة التحقق:** نجاح النشر وظهور رسالة `Deployed Function ...`.

---

## 3. خطة الاستعادة والطوارئ الآمنة (Secure Rollback Procedure)
*في حال حدوث أي طارئ تشغيلي غير متوقع.*

### الخيار الأول المفضل (الاستعادة الفورية من الـ Snapshot):
- التوجه إلى Supabase Dashboard -> Database -> Backups.
- اختيار نقطة الحفظ المأخوذة قبل التطبيق والضغط على `Restore`.
- **الأثر:** إعادة بيئة قاعدة البيانات تمامًا لما كانت عليه قبل ثوانٍ من التطبيق.

### الخيار الثاني (عبر سكريبت التراجع المصحح):
- تشغيل ملف `rollback_phase5.sql` عبر SQL Editor.
- **الضمان الأمني المعتمد:** تم تحصين ملف التراجع بحيث **لا يعيد منح صلاحيات القراءة العامة لجدول رموز FCM**، مما يمنع إعادة فتح الثغرة أثناء التراجع.
