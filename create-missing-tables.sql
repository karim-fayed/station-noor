-- إنشاء الجداول والدوال المفقودة في Supabase

-- 1. إنشاء جدول users (إذا لم يكن موجوداً)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    role TEXT DEFAULT 'user',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. إنشاء دالة execute_sql
CREATE OR REPLACE FUNCTION public.execute_sql(sql_query TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result JSON;
BEGIN
    -- تنفيذ الاستعلام وإرجاع النتيجة
    EXECUTE sql_query INTO result;
    RETURN result;
EXCEPTION
    WHEN OTHERS THEN
        RETURN json_build_object('error', SQLERRM);
END;
$$;

-- 3. إنشاء دالة direct_update_station_function
CREATE OR REPLACE FUNCTION public.direct_update_station_function(
    station_id INTEGER,
    station_data JSON
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result JSON;
BEGIN
    -- تحديث بيانات المحطة
    UPDATE public.stations 
    SET 
        name_ar = COALESCE((station_data->>'name_ar')::TEXT, name_ar),
        name_en = COALESCE((station_data->>'name_en')::TEXT, name_en),
        updated_at = NOW()
    WHERE id = station_id;
    
    -- إرجاع النتيجة
    SELECT json_build_object(
        'success', true,
        'message', 'Station updated successfully',
        'station_id', station_id
    ) INTO result;
    
    RETURN result;
EXCEPTION
    WHEN OTHERS THEN
        RETURN json_build_object(
            'success', false,
            'error', SQLERRM
        );
END;
$$;

-- 4. تعيين الصلاحيات
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sql TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.direct_update_station_function TO anon, authenticated;

-- 5. إنشاء RLS policies للجدول users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile" ON public.users
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON public.users
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" ON public.users
    FOR INSERT WITH CHECK (auth.uid() = id);
