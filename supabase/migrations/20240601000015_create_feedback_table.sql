-- Create feedback table for customer reviews and ratings
CREATE TABLE IF NOT EXISTS feedback (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    customer_name TEXT NOT NULL,
    quality_rating INTEGER NOT NULL CHECK (quality_rating >= 1 AND quality_rating <= 5),
    app_rating INTEGER NOT NULL CHECK (app_rating >= 1 AND app_rating <= 5),
    suggestion TEXT,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable RLS for feedback table
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

-- Create policies for feedback table
-- Allow anyone to insert feedback (public can submit feedback)
CREATE POLICY "Allow public to insert feedback"
    ON feedback FOR INSERT
    WITH CHECK (true);

-- Allow admins and owners to view all feedback
CREATE POLICY "Allow admins to view all feedback"
    ON feedback FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND (admin_users.role = 'admin' OR admin_users.role = 'owner')
        )
    );

-- Allow admins and owners to delete feedback
CREATE POLICY "Allow admins to delete feedback"
    ON feedback FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM admin_users
            WHERE admin_users.id = auth.uid()
            AND (admin_users.role = 'admin' OR admin_users.role = 'owner')
        )
    );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_quality_rating ON feedback(quality_rating);
CREATE INDEX IF NOT EXISTS idx_feedback_app_rating ON feedback(app_rating);
CREATE INDEX IF NOT EXISTS idx_feedback_customer_name ON feedback(customer_name);

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_feedback_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_feedback_updated_at
    BEFORE UPDATE ON feedback
    FOR EACH ROW
    EXECUTE FUNCTION update_feedback_updated_at();

-- Add comment to the table
COMMENT ON TABLE feedback IS 'جدول تقييمات العملاء للخدمة والتطبيق';
COMMENT ON COLUMN feedback.customer_name IS 'اسم العميل';
COMMENT ON COLUMN feedback.quality_rating IS 'تقييم جودة الخدمة (1-5)';
COMMENT ON COLUMN feedback.app_rating IS 'تقييم التطبيق (1-5)';
COMMENT ON COLUMN feedback.suggestion IS 'اقتراحات العميل (اختياري)';
COMMENT ON COLUMN feedback.latitude IS 'خط العرض للموقع الجغرافي';
COMMENT ON COLUMN feedback.longitude IS 'خط الطول للموقع الجغرافي';
