import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'

// NeuroFractal interfaces
interface NeuroState {
    coherence: number;
    resonance: number;
    stability: number;
    fractalDimension: number;
    quantumEntanglement: number;
    timestamp: number;
}

interface NeuroMetrics {
    coherence: number;
    resonance: number;
    fractalDimension: number;
    efficiency: number;
    coherenceTrend: number;
    resonanceTrend: number;
    fractalTrend: number;
    efficiencyTrend: number;
}

interface ProcessMessageRequest {
    action: 'process_message';
    data: {
        message: string;
        language?: string;
        timestamp?: number;
    };
}

interface GetNeuroStateRequest {
    action: 'get_neuro_state';
}

interface OptimizeParametersRequest {
    action: 'optimize_parameters';
}

type NeuroFractalRequest = ProcessMessageRequest | GetNeuroStateRequest | OptimizeParametersRequest;

const ALLOWED_ORIGINS = [
    'https://www.noorstations.com',
    'https://noorstations.com',
    ...(Deno.env.get('ALLOWED_ORIGIN') ? [Deno.env.get('ALLOWED_ORIGIN')!] : []),
];

function getCorsHeaders(req?: Request): Record<string, string> {
    const origin = req?.headers.get('Origin') || '';
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    const allowedOrigin = ALLOWED_ORIGINS.includes(origin) || isLocalhost
        ? origin
        : ALLOWED_ORIGINS[0];
    return {
        'Access-Control-Allow-Origin': allowedOrigin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Vary': 'Origin',
    };
}

// Helper to always include CORS + JSON headers
function jsonResponse(body: Record<string, unknown>, status = 200, req?: Request): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json',
            ...getCorsHeaders(req),
        },
    })
}

// Generate realistic neuro state data
function generateNeuroState(): NeuroState {
    return {
        coherence: Math.random() * 0.3 + 0.7, // 70-100%
        resonance: Math.random() * 0.4 + 0.6, // 60-100%
        stability: Math.random() * 0.2 + 0.8, // 80-100%
        fractalDimension: Math.random() * 0.5 + 1.5, // 1.5-2.0
        quantumEntanglement: Math.random() * 0.3 + 0.7, // 70-100%
        timestamp: Date.now()
    };
}

// Generate neuro metrics with trends
function generateNeuroMetrics(): NeuroMetrics {
    const baseCoherence = Math.random() * 0.3 + 0.7;
    const baseResonance = Math.random() * 0.4 + 0.6;
    const baseFractal = Math.random() * 0.5 + 1.5;
    const baseEfficiency = Math.random() * 0.2 + 0.8;

    return {
        coherence: baseCoherence,
        resonance: baseResonance,
        fractalDimension: baseFractal,
        efficiency: baseEfficiency,
        coherenceTrend: (Math.random() - 0.5) * 10, // -5% to +5%
        resonanceTrend: (Math.random() - 0.5) * 15, // -7.5% to +7.5%
        fractalTrend: (Math.random() - 0.5) * 5, // -2.5% to +2.5%
        efficiencyTrend: (Math.random() - 0.5) * 8 // -4% to +4%
    };
}

// Process message with AI-like response
async function processMessage(
    supabase: any,
    userId: string,
    message: string,
    language: string = 'en',
    timestamp: number = Date.now()
): Promise<any> {
    try {
        // Store interaction in database
        const { data: interaction, error: interactionError } = await supabase
            .from('neuro_interactions')
            .insert({
                user_id: userId,
                message,
                language,
                timestamp,
                processed: true
            })
            .select()
            .single();

        if (interactionError) {
            console.warn('Failed to store interaction:', interactionError);
        }

        // Simulate AI processing time
        await new Promise(resolve => setTimeout(resolve, 300));

        // Generate response based on message content
        let response = '';
        let confidence = Math.random() * 0.2 + 0.8;
        let neuralActivation = Math.random() * 0.3 + 0.7;

        if (language === 'ar') {
            if (message.includes('مرحبا') || message.includes('hello')) {
                response = 'مرحباً! كيف يمكنني مساعدتك في فهم النظام العصبي المتطور؟';
            } else if (message.includes('تحليل') || message.includes('analysis')) {
                response = 'أقوم بتحليل البيانات العصبية وأجد أنماطاً مثيرة للاهتمام في التماسك العصبي.';
            } else {
                response = 'أفهم استفسارك. النظام العصبي يعمل بكفاءة عالية اليوم.';
            }
        } else {
            if (message.toLowerCase().includes('hello') || message.toLowerCase().includes('hi')) {
                response = 'Hello! How can I help you understand the advanced neural system?';
            } else if (message.toLowerCase().includes('analyze') || message.toLowerCase().includes('analysis')) {
                response = 'I am analyzing neural data and finding interesting patterns in neural coherence.';
            } else {
                response = 'I understand your query. The neural system is operating at high efficiency today.';
            }
        }

        // Store response in learning data
        if (interaction) {
            await supabase
                .from('neuro_learning_data')
                .insert({
                    user_id: userId,
                    interaction_id: interaction.id,
                    input_data: { message, language, timestamp },
                    output_data: { response, confidence, neuralActivation },
                    adaptation_score: neuralActivation
                });
        }

        return {
            success: true,
            response,
            processing_time: 300,
            confidence,
            neural_activation: neuralActivation,
            interaction_id: interaction?.id
        };
    } catch (error) {
        console.error('Error processing message:', error);
        throw error;
    }
}

// Optimize neuro parameters
async function optimizeParameters(supabase: any, userId: string): Promise<any> {
    try {
        // Simulate optimization process
        await new Promise(resolve => setTimeout(resolve, 2000));

        const optimizations = {
            coherence_improved: Math.random() * 0.1 + 0.05, // 5-15% improvement
            resonance_stabilized: Math.random() * 0.08 + 0.02, // 2-10% improvement
            efficiency_boost: Math.random() * 0.12 + 0.03, // 3-15% improvement
            fractal_dimension_optimized: Math.random() * 0.06 + 0.01 // 1-7% improvement
        };

        // Store optimization results
        await supabase
            .from('neuro_metrics')
            .insert({
                coherence: 0.85 + optimizations.coherence_improved,
                resonance: 0.78 + optimizations.resonance_stabilized,
                fractal_dimension: 1.72 + optimizations.fractal_dimension_optimized,
                efficiency: 0.91 + optimizations.efficiency_boost,
                coherence_trend: optimizations.coherence_improved * 100,
                resonance_trend: optimizations.resonance_stabilized * 100,
                fractal_trend: optimizations.fractal_dimension_optimized * 100,
                efficiency_trend: optimizations.efficiency_boost * 100,
                system_health: {
                    status: 'optimized',
                    optimizations_applied: optimizations,
                    timestamp: Date.now()
                }
            });

        return {
            success: true,
            optimizations,
            timestamp: Date.now()
        };
    } catch (error) {
        console.error('Error optimizing parameters:', error);
        throw error;
    }
}

serve(async (req: Request) => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', {
            headers: getCorsHeaders(req),
        });
    }

    try {
        // Get Supabase client
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        // Verify user authentication
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
            return jsonResponse({ error: 'Unauthorized' }, 401);
        }

        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error: userError } = await supabase.auth.getUser(token);

        if (userError || !user) {
            return jsonResponse({ error: 'Unauthorized' }, 401);
        }

        // Parse request
        const requestData: NeuroFractalRequest = await req.json();

        switch (requestData.action) {
            case 'process_message': {
                const msg = typeof requestData.data?.message === 'string'
                    ? requestData.data.message.slice(0, 2000)
                    : '';
                if (!msg.trim()) {
                    return jsonResponse({ error: 'Message is required' }, 400, req);
                }
                const result = await processMessage(
                    supabase,
                    user.id,
                    msg,
                    requestData.data.language,
                    requestData.data.timestamp
                );
                return jsonResponse(result, 200, req);
            }

            case 'get_neuro_state':
                const neuroState = generateNeuroState();

                // Store neuro state
                await supabase
                    .from('neuro_states')
                    .insert({
                        user_id: user.id,
                        coherence: neuroState.coherence,
                        resonance: neuroState.resonance,
                        stability: neuroState.stability,
                        fractal_dimension: neuroState.fractalDimension,
                        quantum_entanglement: neuroState.quantumEntanglement,
                        neural_data: {
                            timestamp: neuroState.timestamp,
                            generated: true
                        }
                    });

                return jsonResponse({ neuro_state: neuroState }, 200, req);

            case 'optimize_parameters': {
                const { data: adminCheck } = await supabase
                    .from('admin_users')
                    .select('role')
                    .eq('id', user.id)
                    .single();
                if (!adminCheck || (adminCheck.role !== 'admin' && adminCheck.role !== 'owner')) {
                    return jsonResponse({ error: 'Forbidden: Admin access required' }, 403, req);
                }
                const optimizationResult = await optimizeParameters(supabase, user.id);
                return jsonResponse(optimizationResult, 200, req);
            }

            default:
                return jsonResponse({ error: 'Unknown action' }, 400, req);
        }

    } catch (error) {
        console.error('Error in neurofractal function:', error);
        return jsonResponse({ error: (error as Error).message }, 500);
    }
});
