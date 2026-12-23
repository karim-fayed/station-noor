-- NeuroFractal System Tables
-- This migration creates all necessary tables for the NeuroFractal AI system

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Neuro States table - stores neural network states
CREATE TABLE IF NOT EXISTS neuro_states (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    coherence DECIMAL(3,2) NOT NULL CHECK (coherence >= 0 AND coherence <= 1),
    resonance DECIMAL(3,2) NOT NULL CHECK (resonance >= 0 AND resonance <= 1),
    stability DECIMAL(3,2) NOT NULL CHECK (stability >= 0 AND stability <= 1),
    fractal_dimension DECIMAL(3,2) NOT NULL CHECK (fractal_dimension >= 1 AND fractal_dimension <= 2),
    quantum_entanglement DECIMAL(3,2) NOT NULL CHECK (quantum_entanglement >= 0 AND quantum_entanglement <= 1),
    neural_data JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Neuro Interactions table - stores user interactions for learning
CREATE TABLE IF NOT EXISTS neuro_interactions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT NOT NULL,
    message TEXT NOT NULL,
    language TEXT DEFAULT 'en',
    response TEXT,
    processing_time INTEGER, -- in milliseconds
    confidence DECIMAL(3,2) CHECK (confidence >= 0 AND confidence <= 1),
    neural_activation DECIMAL(3,2) CHECK (neural_activation >= 0 AND neural_activation <= 1),
    metadata JSONB DEFAULT '{}',
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Neuro Learning Data table - stores data for AI training
CREATE TABLE IF NOT EXISTS neuro_learning_data (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    interaction_id UUID REFERENCES neuro_interactions(id) ON DELETE CASCADE,
    input_data JSONB NOT NULL,
    output_data JSONB NOT NULL,
    adaptation_score DECIMAL(3,2) CHECK (adaptation_score >= 0 AND adaptation_score <= 1),
    learned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    model_version TEXT DEFAULT '1.0.0'
);

-- Neuro Metrics table - stores system performance metrics
CREATE TABLE IF NOT EXISTS neuro_metrics (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    coherence DECIMAL(3,2) NOT NULL,
    resonance DECIMAL(3,2) NOT NULL,
    fractal_dimension DECIMAL(3,2) NOT NULL,
    efficiency DECIMAL(3,2) NOT NULL,
    coherence_trend DECIMAL(4,2),
    resonance_trend DECIMAL(4,2),
    fractal_trend DECIMAL(4,2),
    efficiency_trend DECIMAL(4,2),
    system_health JSONB DEFAULT '{}'
);

-- Neuro Sessions table - tracks user sessions
CREATE TABLE IF NOT EXISTS neuro_sessions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    session_token TEXT UNIQUE NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE,
    duration INTEGER, -- in seconds
    total_interactions INTEGER DEFAULT 0,
    average_coherence DECIMAL(3,2),
    average_resonance DECIMAL(3,2),
    session_metadata JSONB DEFAULT '{}'
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_neuro_states_user_id ON neuro_states(user_id);
CREATE INDEX IF NOT EXISTS idx_neuro_states_session_id ON neuro_states(session_id);
CREATE INDEX IF NOT EXISTS idx_neuro_states_created_at ON neuro_states(created_at);

CREATE INDEX IF NOT EXISTS idx_neuro_interactions_user_id ON neuro_interactions(user_id);
CREATE INDEX IF NOT EXISTS idx_neuro_interactions_session_id ON neuro_interactions(session_id);
CREATE INDEX IF NOT EXISTS idx_neuro_interactions_timestamp ON neuro_interactions(timestamp);

CREATE INDEX IF NOT EXISTS idx_neuro_learning_data_user_id ON neuro_learning_data(user_id);
CREATE INDEX IF NOT EXISTS idx_neuro_learning_data_interaction_id ON neuro_learning_data(interaction_id);
CREATE INDEX IF NOT EXISTS idx_neuro_learning_data_learned_at ON neuro_learning_data(learned_at);

CREATE INDEX IF NOT EXISTS idx_neuro_metrics_timestamp ON neuro_metrics(timestamp);

CREATE INDEX IF NOT EXISTS idx_neuro_sessions_user_id ON neuro_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_neuro_sessions_session_token ON neuro_sessions(session_token);

-- Row Level Security (RLS) Policies

-- Enable RLS on all tables
ALTER TABLE neuro_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE neuro_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE neuro_learning_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE neuro_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE neuro_sessions ENABLE ROW LEVEL SECURITY;

-- Neuro States policies
CREATE POLICY "Users can view their own neuro states" ON neuro_states
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own neuro states" ON neuro_states
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own neuro states" ON neuro_states
    FOR UPDATE USING (auth.uid() = user_id);

-- Neuro Interactions policies
CREATE POLICY "Users can view their own interactions" ON neuro_interactions
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own interactions" ON neuro_interactions
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Neuro Learning Data policies
CREATE POLICY "Users can view their own learning data" ON neuro_learning_data
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own learning data" ON neuro_learning_data
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Neuro Metrics policies (read-only for authenticated users)
CREATE POLICY "Authenticated users can view metrics" ON neuro_metrics
    FOR SELECT TO authenticated USING (true);

-- Neuro Sessions policies
CREATE POLICY "Users can view their own sessions" ON neuro_sessions
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own sessions" ON neuro_sessions
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own sessions" ON neuro_sessions
    FOR UPDATE USING (auth.uid() = user_id);

-- Functions for NeuroFractal operations

-- Function to get latest neuro state for a user
CREATE OR REPLACE FUNCTION get_latest_neuro_state(user_uuid UUID)
RETURNS TABLE (
    coherence DECIMAL(3,2),
    resonance DECIMAL(3,2),
    stability DECIMAL(3,2),
    fractal_dimension DECIMAL(3,2),
    quantum_entanglement DECIMAL(3,2),
    created_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT
        ns.coherence,
        ns.resonance,
        ns.stability,
        ns.fractal_dimension,
        ns.quantum_entanglement,
        ns.created_at
    FROM neuro_states ns
    WHERE ns.user_id = user_uuid
    ORDER BY ns.created_at DESC
    LIMIT 1;
END;
$$;

-- Function to calculate average metrics for a user
CREATE OR REPLACE FUNCTION get_user_neuro_metrics(user_uuid UUID, days_back INTEGER DEFAULT 7)
RETURNS TABLE (
    avg_coherence DECIMAL(3,2),
    avg_resonance DECIMAL(3,2),
    avg_stability DECIMAL(3,2),
    total_interactions BIGINT,
    avg_processing_time DECIMAL(10,2)
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT
        ROUND(AVG(ns.coherence)::numeric, 2) as avg_coherence,
        ROUND(AVG(ns.resonance)::numeric, 2) as avg_resonance,
        ROUND(AVG(ns.stability)::numeric, 2) as avg_stability,
        COUNT(ni.id) as total_interactions,
        ROUND(AVG(ni.processing_time)::numeric, 2) as avg_processing_time
    FROM neuro_states ns
    LEFT JOIN neuro_interactions ni ON ns.user_id = ni.user_id
        AND ni.timestamp >= NOW() - INTERVAL '1 day' * days_back
    WHERE ns.user_id = user_uuid
        AND ns.created_at >= NOW() - INTERVAL '1 day' * days_back;
END;
$$;

-- Function to clean old data (keep last 30 days)
CREATE OR REPLACE FUNCTION cleanup_old_neuro_data()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    deleted_count INTEGER := 0;
BEGIN
    -- Delete old neuro states (keep last 30 days)
    DELETE FROM neuro_states
    WHERE created_at < NOW() - INTERVAL '30 days';

    GET DIAGNOSTICS deleted_count = ROW_COUNT;

    -- Delete old interactions (keep last 30 days)
    DELETE FROM neuro_interactions
    WHERE timestamp < NOW() - INTERVAL '30 days';

    -- Delete old learning data (keep last 30 days)
    DELETE FROM neuro_learning_data
    WHERE learned_at < NOW() - INTERVAL '30 days';

    -- Delete old metrics (keep last 7 days)
    DELETE FROM neuro_metrics
    WHERE timestamp < NOW() - INTERVAL '7 days';

    RETURN deleted_count;
END;
$$;

-- Create a view for user neuro dashboard
CREATE OR REPLACE VIEW user_neuro_dashboard AS
SELECT
    u.id as user_id,
    u.email,
    COUNT(DISTINCT ns.id) as total_states,
    COUNT(DISTINCT ni.id) as total_interactions,
    ROUND(AVG(ns.coherence)::numeric, 2) as avg_coherence,
    ROUND(AVG(ns.resonance)::numeric, 2) as avg_resonance,
    ROUND(AVG(ns.stability)::numeric, 2) as avg_stability,
    MAX(ns.created_at) as last_activity,
    COUNT(DISTINCT DATE(ns.created_at)) as active_days_last_30
FROM auth.users u
LEFT JOIN neuro_states ns ON u.id = ns.user_id
    AND ns.created_at >= NOW() - INTERVAL '30 days'
LEFT JOIN neuro_interactions ni ON u.id = ni.user_id
    AND ni.timestamp >= NOW() - INTERVAL '30 days'
GROUP BY u.id, u.email;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON neuro_states TO authenticated;
GRANT ALL ON neuro_interactions TO authenticated;
GRANT ALL ON neuro_learning_data TO authenticated;
GRANT SELECT ON neuro_metrics TO authenticated;
GRANT ALL ON neuro_sessions TO authenticated;

-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION get_latest_neuro_state(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_neuro_metrics(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_old_neuro_data() TO service_role;

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_neuro_states_updated_at
    BEFORE UPDATE ON neuro_states
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert initial system metrics
INSERT INTO neuro_metrics (
    coherence, resonance, fractal_dimension, efficiency,
    coherence_trend, resonance_trend, fractal_trend, efficiency_trend,
    system_health
) VALUES (
    0.85, 0.78, 1.72, 0.91,
    2.5, -1.2, 0.8, 3.1,
    '{"status": "initializing", "uptime": 0, "version": "1.0.0"}'::jsonb
);

-- Create notification for successful setup
DO $$
BEGIN
    RAISE NOTICE 'NeuroFractal database tables created successfully!';
    RAISE NOTICE 'Tables created: neuro_states, neuro_interactions, neuro_learning_data, neuro_metrics, neuro_sessions';
    RAISE NOTICE 'RLS policies configured for authenticated users';
    RAISE NOTICE 'Functions created: get_latest_neuro_state, get_user_neuro_metrics, cleanup_old_neuro_data';
    RAISE NOTICE 'View created: user_neuro_dashboard';
END $$;
