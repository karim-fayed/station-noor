import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

// Firebase Admin SDK types
interface ServiceAccount {
    type: string
    project_id: string
    private_key_id: string
    private_key: string
    client_email: string
    client_id: string
    auth_uri: string
    token_uri: string
    auth_provider_x509_cert_url: string
    client_x509_cert_url: string
}

interface NotificationPayload {
    title: string
    body: string
    imageUrl?: string
    linkUrl?: string
    notificationId: string
}

// Get OAuth2 access token for Firebase
async function getAccessToken(serviceAccount: ServiceAccount): Promise<string> {
    const jwtHeader = btoa(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))

    const now = Math.floor(Date.now() / 1000)
    const jwtClaimSet = {
        iss: serviceAccount.client_email,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
    }

    const jwtClaimSetEncoded = btoa(JSON.stringify(jwtClaimSet))
    const signatureInput = `${jwtHeader}.${jwtClaimSetEncoded}`

    // Import private key
    const privateKey = await crypto.subtle.importKey(
        'pkcs8',
        pemToArrayBuffer(serviceAccount.private_key),
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['sign']
    )

    // Sign JWT
    const signature = await crypto.subtle.sign(
        'RSASSA-PKCS1-v1_5',
        privateKey,
        new TextEncoder().encode(signatureInput)
    )

    const jwtSignature = btoa(String.fromCharCode(...new Uint8Array(signature)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '')

    const jwt = `${signatureInput}.${jwtSignature}`

    // Exchange JWT for access token
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
    })

    const tokenData = await tokenResponse.json()
    return tokenData.access_token
}

// Helper to convert PEM to ArrayBuffer
function pemToArrayBuffer(pem: string): ArrayBuffer {
    const b64 = pem
        .replace(/-----BEGIN PRIVATE KEY-----/, '')
        .replace(/-----END PRIVATE KEY-----/, '')
        .replace(/\s/g, '')

    const binary = atob(b64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
    }
    return bytes.buffer
}

// Send notification via FCM v1 API
async function sendNotification(
    accessToken: string,
    projectId: string,
    token: string,
    payload: NotificationPayload
): Promise<boolean> {
    try {
        const response = await fetch(
            `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: {
                        token: token,
                        notification: {
                            title: payload.title,
                            body: payload.body,
                            image: payload.imageUrl,
                        },
                        data: {
                            notificationId: payload.notificationId,
                            link: payload.linkUrl || '/',
                        },
                        webpush: {
                            headers: {
                                Urgency: 'high',
                            },
                            notification: {
                                icon: '/lovable-uploads/7d04d515-ba22-4ed7-9bba-9b93a0f1eba3.png',
                                badge: '/lovable-uploads/7d04d515-ba22-4ed7-9bba-9b93a0f1eba3.png',
                                requireInteraction: true,
                                vibrate: [200, 100, 200],
                            },
                            fcm_options: {
                                link: payload.linkUrl || '/',
                            },
                        },
                    },
                }),
            }
        )

        return response.ok
    } catch (error) {
        console.error('Error sending notification:', error)
        return false
    }
}

const ALLOWED_ORIGINS = [
    'https://www.noorstations.com',
    'https://noorstations.com',
    ...(Deno.env.get('ALLOWED_ORIGIN') ? [Deno.env.get('ALLOWED_ORIGIN')!] : []),
]

function getCorsHeaders(req?: Request): Record<string, string> {
    const origin = req?.headers.get('Origin') || ''
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
    const allowedOrigin = ALLOWED_ORIGINS.includes(origin) || isLocalhost
        ? origin
        : ALLOWED_ORIGINS[0]
    return {
        'Access-Control-Allow-Origin': allowedOrigin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Vary': 'Origin',
    }
}

// Helper to always include CORS + JSON headers
function jsonResponse(
    body: Record<string, unknown>,
    status = 200,
    req?: Request,
): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json',
            ...getCorsHeaders(req),
        },
    })
}

serve(async (req: Request) => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', {
            headers: getCorsHeaders(req),
        })
    }

    try {
        // Get service account from environment
        const serviceAccountJson = Deno.env.get('FIREBASE_SERVICE_ACCOUNT')
        if (!serviceAccountJson) {
            throw new Error('FIREBASE_SERVICE_ACCOUNT not configured')
        }

        const serviceAccount: ServiceAccount = JSON.parse(serviceAccountJson)

        // Parse request
        const { notification } = await req.json()

        if (!notification || !notification.title || !notification.body) {
            return jsonResponse({ error: 'Missing required fields' }, 400)
        }

        // Get Supabase client
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseKey)

        // Verify user is admin
        const authHeader = req.headers.get('Authorization')
        if (!authHeader) {
            return jsonResponse({ error: 'Unauthorized' }, 401)
        }

        const token = authHeader.replace('Bearer ', '')
        const { data: { user }, error: userError } = await supabase.auth.getUser(token)

        if (userError || !user) {
            return jsonResponse({ error: 'Unauthorized' }, 401)
        }

        // Check if user is admin
        const { data: adminUser } = await supabase
            .from('admin_users')
            .select('role')
            .eq('id', user.id)
            .single()

        if (!adminUser || adminUser.role !== 'owner') {
            return jsonResponse({ error: 'Forbidden: Admin access required' }, 403)
        }

        // Save notification to database
        const { data: savedNotification, error: saveError } = await supabase
            .from('notifications')
            .insert({
                title: notification.title,
                body: notification.body,
                image_url: notification.imageUrl,
                link_url: notification.linkUrl,
                created_by: user.id,
            })
            .select()
            .single()

        if (saveError) {
            throw saveError
        }

        // Get all FCM tokens
        const { data: tokens, error: tokensError } = await supabase
            .from('user_fcm_tokens')
            .select('id, token')
            .order('last_used', { ascending: false })

        if (tokensError) {
            throw tokensError
        }

        if (!tokens || tokens.length === 0) {
            return jsonResponse({
                success: true,
                sentCount: 0,
                failedCount: 0,
                message: 'No active tokens found',
            })
        }

        // Get access token for Firebase
        const accessToken = await getAccessToken(serviceAccount)

        // Send notifications
        const payload: NotificationPayload = {
            title: notification.title,
            body: notification.body,
            imageUrl: notification.imageUrl,
            linkUrl: notification.linkUrl,
            notificationId: savedNotification.id,
        }

        let sentCount = 0
        let failedCount = 0

        // Send in batches to avoid timeout
        const batchSize = 100
        for (let i = 0; i < tokens.length; i += batchSize) {
            const batch = tokens.slice(i, i + batchSize)

            const results = await Promise.allSettled(
                batch.map(({ id, token }: { id: string; token: string }) =>
                    sendNotification(accessToken, serviceAccount.project_id, token, payload)
                        .then(success => ({ id, success }))
                )
            )

            const logEntries: Array<{ notification_id: string; token_id: string; status: string }> = []
            for (const result of results) {
                if (result.status === 'fulfilled' && result.value.success) {
                    sentCount++
                    logEntries.push({
                        notification_id: savedNotification.id,
                        token_id: result.value.id,
                        status: 'sent',
                    })
                } else {
                    failedCount++
                    if (result.status === 'fulfilled') {
                        logEntries.push({
                            notification_id: savedNotification.id,
                            token_id: result.value.id,
                            status: 'failed',
                        })
                    }
                }
            }
            if (logEntries.length > 0) {
                await supabase.from('notification_logs').insert(logEntries)
            }
        }

        // Update notification sent count
        await supabase
            .from('notifications')
            .update({ sent_count: sentCount })
            .eq('id', savedNotification.id)

        return jsonResponse({
            success: true,
            sentCount,
            failedCount,
            totalTokens: tokens.length,
        })
    } catch (error) {
        console.error('Error in send-notification function:', error)
        return jsonResponse({ error: (error as Error).message }, 500)
    }
})
