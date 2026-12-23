import { supabase } from '@/integrations/supabase/client';

export interface NotificationData {
    title: string;
    body: string;
    imageUrl?: string;
    linkUrl?: string;
}

export interface NotificationLog {
    id: string;
    title: string;
    body: string;
    image_url?: string;
    link_url?: string;
    created_at: string;
    sent_count: number;
}

// Save FCM token to database
export const saveFCMToken = async (token: string) => {
    try {
        console.log('💾 Saving FCM token to Supabase...', { length: token?.length });

        const userAgent = navigator.userAgent;

        // Get current user if logged in, but allow anonymous users
        const { data: { user } } = await supabase.auth.getUser();

        const tokenStr = String(token).trim();
        if (!tokenStr || tokenStr.length < 10) {
            console.warn('⚠️ Invalid FCM token provided');
            return false;
        }

        // المسار الآمن والوحيد المعتمد: دالة register_fcm_token (Zero-Table-Privilege Architecture)
        const { error: rpcError } = await supabase.rpc('register_fcm_token', {
            p_token: tokenStr,
            p_user_agent: userAgent
        });

        if (rpcError) {
            console.warn('⚠️ FCM token registration failed via secure RPC:', { 
                code: rpcError.code, 
                message: rpcError.message 
            });
            return false;
        }

        console.log('✅ FCM token registered securely via RPC');
        return true;
    } catch (error: any) {
        console.error('❌ Error saving FCM token:', {
            message: error?.message,
            details: error?.details,
            hint: error?.hint,
            code: error?.code,
        });
        return false;
    }
};

// Send notification to all users via Edge Function
export const sendNotificationToAll = async (notification: NotificationData) => {
    try {
        // Get current session
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('User not authenticated');

        // Call Edge Function
        const { data, error } = await supabase.functions.invoke('send-notification', {
            body: { notification },
            headers: {
                Authorization: `Bearer ${session.access_token}`,
            },
        });

        if (error) throw error;

        return {
            success: true,
            sentCount: data.sentCount || 0,
            failedCount: data.failedCount || 0,
            totalTokens: data.totalTokens || 0,
        };
    } catch (error) {
        console.error('Error sending notification:', error);
        throw error;
    }
};

// Get notification history
export const getNotificationHistory = async () => {
    try {
        const { data, error } = await supabase
            .from('notifications')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) throw error;
        return data as NotificationLog[];
    } catch (error) {
        console.error('Error fetching notification history:', error);
        return [];
    }
};

// Get token count (Admin-only restricted by RLS)
export const getActiveTokenCount = async () => {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            // Unauthenticated visitors do not have access to private token counts
            return 0;
        }

        const { count, error } = await supabase
            .from('user_fcm_tokens')
            .select('*', { count: 'exact', head: true });

        if (error) {
            console.debug('[FCM] Token count requires admin privileges:', error.message);
            return 0;
        }
        return count || 0;
    } catch (error) {
        return 0;
    }
};