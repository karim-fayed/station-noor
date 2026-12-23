-- ====================================================================
-- APPROVAL CODE TRACKING & VALIDATION (2026-02-18)
-- ====================================================================

-- 1. Add action_type to existing codes table
ALTER TABLE public.supervisor_approval_codes 
ADD COLUMN IF NOT EXISTS action_type TEXT DEFAULT 'ANY',
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- 2. Create usage history table
CREATE TABLE IF NOT EXISTS public.approval_code_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_id UUID REFERENCES public.supervisor_approval_codes(id),
    approval_code TEXT NOT NULL,
    action_type TEXT NOT NULL,
    user_id UUID NOT NULL,
    success BOOLEAN NOT NULL,
    error_message TEXT,
    metadata JSONB DEFAULT '{}',
    used_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Enable RLS on usage table
ALTER TABLE public.approval_code_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners and Admins can view usage history" 
ON public.approval_code_usage FOR SELECT 
TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM admin_users 
        WHERE id = auth.uid() 
        AND role IN ('owner', 'admin')
    )
);

-- 4. Robust RPC for validating and consuming codes with tracking
CREATE OR REPLACE FUNCTION public.validate_and_use_approval_code_v2(
    p_code TEXT,
    p_action_type TEXT,
    p_user_id UUID,
    p_supervisor_id UUID DEFAULT NULL
)
RETURNS TABLE (
    success BOOLEAN,
    message TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_code_record RECORD;
    v_error_msg TEXT;
BEGIN
    -- 1. Find the code
    SELECT * INTO v_code_record
    FROM supervisor_approval_codes
    WHERE code = p_code
      AND is_active = true
      AND (p_supervisor_id IS NULL OR supervisor_id = p_supervisor_id)
    FOR UPDATE; -- Lock for consistency

    -- 2. Validate
    IF NOT FOUND THEN
        v_error_msg := 'رقم الاعتماد غير موجود أو غير نشط';
    ELSIF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < now() THEN
        v_error_msg := 'رقم الاعتماد منتهي الصلاحية';
    ELSIF v_code_record.action_type != 'ANY' AND v_code_record.action_type != p_action_type THEN
        v_error_msg := 'رقم الاعتماد غير مخصص لهذا الإجراء (المطلوب: ' || p_action_type || ')';
    ELSIF v_code_record.used_count >= v_code_record.max_uses THEN
        v_error_msg := 'تم استنفاد عدد مرات استخدام هذا الرقم';
    ELSIF v_code_record.authorized_user_id IS NOT NULL AND v_code_record.authorized_user_id != p_user_id THEN
        v_error_msg := 'أنت غير مخول باستخدام هذا الرقم';
    END IF;

    -- 3. Log attempt
    INSERT INTO approval_code_usage (
        code_id, 
        approval_code, 
        action_type, 
        user_id, 
        success, 
        error_message
    ) VALUES (
        COALESCE(v_code_record.id, NULL),
        p_code,
        p_action_type,
        p_user_id,
        (v_error_msg IS NULL),
        v_error_msg
    );

    -- 4. Update if success
    IF v_error_msg IS NULL THEN
        UPDATE supervisor_approval_codes
        SET used_count = used_count + 1,
            updated_at = now()
        WHERE id = v_code_record.id;
        
        RETURN QUERY SELECT true, 'تم قبول رقم الاعتماد بنجاح'::TEXT;
    ELSE
        RETURN QUERY SELECT false, v_error_msg;
    END IF;
END;
$$;
