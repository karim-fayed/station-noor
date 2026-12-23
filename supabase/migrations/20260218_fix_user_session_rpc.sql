-- Fix for update_user_session RPC type mismatch
-- The error "COALESCE types text and inet cannot be matched" occurs because
-- p_ip_address is TEXT while the column in user_sessions is INET.

CREATE OR REPLACE FUNCTION public.update_user_session(
    p_user_id UUID,
    p_session_token TEXT DEFAULT NULL,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
    v_ip INET;
BEGIN
    -- Try to cast IP address safely
    BEGIN
        IF p_ip_address IS NOT NULL AND p_ip_address <> '' THEN
            v_ip := p_ip_address::INET;
        ELSE
            v_ip := NULL;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        v_ip := NULL;
    END;

    -- Update existing active session if possible, or insert new one
    UPDATE public.user_sessions
    SET last_activity = NOW(),
        ip_address = COALESCE(v_ip, ip_address),
        user_agent = COALESCE(p_user_agent, user_agent)
    WHERE user_id = p_user_id AND is_active = true;

    IF NOT FOUND THEN
        INSERT INTO public.user_sessions (user_id, session_token, ip_address, user_agent)
        VALUES (p_user_id, p_session_token, v_ip, p_user_agent);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
