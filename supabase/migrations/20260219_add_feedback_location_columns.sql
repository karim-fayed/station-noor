-- Add location metadata columns to feedback table
DO $$ 
BEGIN 
    -- ip_address
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'feedback' AND COLUMN_NAME = 'ip_address') THEN
        ALTER TABLE public.feedback ADD COLUMN ip_address TEXT;
    END IF;

    -- city
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'feedback' AND COLUMN_NAME = 'city') THEN
        ALTER TABLE public.feedback ADD COLUMN city TEXT;
    END IF;

    -- region
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'feedback' AND COLUMN_NAME = 'region') THEN
        ALTER TABLE public.feedback ADD COLUMN region TEXT;
    END IF;

    -- country
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'feedback' AND COLUMN_NAME = 'country') THEN
        ALTER TABLE public.feedback ADD COLUMN country TEXT;
    END IF;

    -- device_info
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'feedback' AND COLUMN_NAME = 'device_info') THEN
        ALTER TABLE public.feedback ADD COLUMN device_info JSONB;
    END IF;
END $$;

-- Grant permissions if necessary (usually public has insert on feedback)
GRANT ALL ON TABLE public.feedback TO anon;
GRANT ALL ON TABLE public.feedback TO authenticated;
GRANT ALL ON TABLE public.feedback TO service_role;
