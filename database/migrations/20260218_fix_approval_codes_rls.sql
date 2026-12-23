-- ====================================================================
-- FIX: APPROVAL CODE RLS POLICIES (2026-02-18)
-- ====================================================================
-- Resolve 403 Forbidden error when admins try to create approval codes.
-- This script allows both 'owner' and 'admin' roles to manage codes.

-- 1. Drop old restrictive policies
DROP POLICY IF EXISTS "Allow owners and admins to view approval codes" ON public.supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to create approval codes" ON public.supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to update approval codes" ON public.supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to delete approval codes" ON public.supervisor_approval_codes;
DROP POLICY IF EXISTS "Allow owners to manage approval codes" ON public.supervisor_approval_codes;

-- 2. Create updated policies for 'owner' AND 'admin'

-- Policy for viewing codes
CREATE POLICY "Allow owners and admins to view approval codes" ON public.supervisor_approval_codes
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.admin_users
            WHERE public.admin_users.id = auth.uid()
            AND public.admin_users.role IN ('owner', 'admin')
            AND public.admin_users.is_deleted = false
        )
    );

-- Policy for creating codes
CREATE POLICY "Allow owners and admins to create approval codes" ON public.supervisor_approval_codes
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_users
            WHERE public.admin_users.id = auth.uid()
            AND public.admin_users.role IN ('owner', 'admin')
            AND public.admin_users.is_deleted = false
        )
    );

-- Policy for updating codes
CREATE POLICY "Allow owners and admins to update approval codes" ON public.supervisor_approval_codes
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.admin_users
            WHERE public.admin_users.id = auth.uid()
            AND public.admin_users.role IN ('owner', 'admin')
            AND public.admin_users.is_deleted = false
        )
    );

-- Policy for deleting codes
CREATE POLICY "Allow owners and admins to delete approval codes" ON public.supervisor_approval_codes
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.admin_users
            WHERE public.admin_users.id = auth.uid()
            AND public.admin_users.role IN ('owner', 'admin')
            AND public.admin_users.is_deleted = false
        )
    );

-- 3. Ensure permissions are granted
GRANT ALL ON public.supervisor_approval_codes TO authenticated;

-- 4. Verification message
SELECT 'RLS policies updated successfully. Both owners and admins can now manage approval codes.' as result;
