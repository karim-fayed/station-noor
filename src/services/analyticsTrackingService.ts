/**
 * Analytics Tracking Service
 * 
 * Purpose: Track user interactions with gas stations for analytics
 * Events: search, click, view, call
 * 
 * Features:
 * - Anonymous session tracking
 * - Non-blocking fire-and-forget
 * - Event batching for performance
 * - Graceful error handling
 * 
 * Privacy: No PII collected, optional user_id for logged-in users only
 */

import { supabase } from '@/integrations/supabase/client';
import { GasStation } from '@/types/station';

// ============================================
// Types
// ============================================

export type AnalyticsEventType = 'search' | 'click' | 'view' | 'call';

export interface AnalyticsEvent {
    event_type: AnalyticsEventType;
    station_id?: string;
    station_name?: string;
    city?: string;
    session_id: string;
    search_query?: string;
    user_agent?: string;
}

interface EventBatch {
    events: AnalyticsEvent[];
    timeout: NodeJS.Timeout;
}

// ============================================
// Constants
// ============================================

const SESSION_STORAGE_KEY = 'analytics_session_id';
const SESSION_DURATION = 30 * 60 * 1000; // 30 minutes
const BATCH_SIZE = 10; // Send events in batches of 10
const BATCH_TIMEOUT = 5000; // Or after 5 seconds
const DEBUG = false; // Set to true for development logging
const isValidUUID = (id?: string | null): boolean => {
    if (!id || typeof id !== 'string') return false;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.trim());
};

// ============================================
// Analytics Tracking Service
// ============================================

class AnalyticsTrackingService {
    private sessionId: string | null = null;
    private sessionExpiry: number = 0;
    private eventBatch: EventBatch | null = null;

    /**
     * Get or create anonymous session ID
     * Uses localStorage for persistence across page loads
     */
    public getSessionId(): string {
        const now = Date.now();

        // Check if session is still valid
        if (this.sessionId && this.sessionExpiry > now) {
            return this.sessionId;
        }

        // Try to restore from localStorage
        try {
            const stored = localStorage.getItem(SESSION_STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed.expiry > now) {
                    this.sessionId = parsed.id;
                    this.sessionExpiry = parsed.expiry;
                    return this.sessionId;
                }
            }
        } catch (error) {
            if (DEBUG) console.warn('[Analytics] Failed to restore session:', error);
        }

        // Create new session
        this.sessionId = this.generateSessionId();
        this.sessionExpiry = now + SESSION_DURATION;

        // Save to localStorage
        try {
            localStorage.setItem(
                SESSION_STORAGE_KEY,
                JSON.stringify({
                    id: this.sessionId,
                    expiry: this.sessionExpiry,
                })
            );
        } catch (error) {
            if (DEBUG) console.warn('[Analytics] Failed to save session:', error);
        }

        return this.sessionId;
    }

    /**
     * Track a search event
     */
    public trackSearch(query: string, city?: string): void {
        if (!query || query.trim().length === 0) return;

        this.queueEvent({
            event_type: 'search',
            search_query: query.trim(),
            city: city || undefined,
            session_id: this.getSessionId(),
            user_agent: this.getUserAgent(),
        });
    }

    /**
     * Track a station card click
     */
    public trackStationClick(station: GasStation): void {
        if (!station || !station.id) return;

        this.queueEvent({
            event_type: 'click',
            station_id: isValidUUID(station.id) ? station.id : undefined,
            station_name: station.name,
            city: station.region || station.sub_region || undefined,
            session_id: this.getSessionId(),
            user_agent: this.getUserAgent(),
        });
    }

    /**
     * Track a station detail view
     */
    public trackStationView(station: GasStation): void {
        if (!station || !station.id) return;

        this.queueEvent({
            event_type: 'view',
            station_id: isValidUUID(station.id) ? station.id : undefined,
            station_name: station.name,
            city: station.region || station.sub_region || undefined,
            session_id: this.getSessionId(),
            user_agent: this.getUserAgent(),
        });
    }

    /**
     * Track a phone call button click
     */
    public trackCall(station: GasStation): void {
        if (!station || !station.id) return;

        this.queueEvent({
            event_type: 'call',
            station_id: isValidUUID(station.id) ? station.id : undefined,
            station_name: station.name,
            city: station.region || station.sub_region || undefined,
            session_id: this.getSessionId(),
            user_agent: this.getUserAgent(),
        });
    }

    /**
     * Queue an event for batched insertion
     * Events are sent in batches to reduce database load
     */
    private queueEvent(event: AnalyticsEvent): void {
        try {
            // Initialize batch if needed
            if (!this.eventBatch) {
                this.eventBatch = {
                    events: [],
                    timeout: setTimeout(() => this.flushBatch(), BATCH_TIMEOUT),
                };
            }

            // Add event to batch
            this.eventBatch.events.push(event);

            if (DEBUG) {
                console.log('[Analytics] Event queued:', event.event_type, {
                    batch_size: this.eventBatch.events.length,
                });
            }

            // Flush if batch is full
            if (this.eventBatch.events.length >= BATCH_SIZE) {
                this.flushBatch();
            }
        } catch (error) {
            // Silently fail - tracking should never break the app
            if (DEBUG) console.error('[Analytics] Failed to queue event:', error);
        }
    }

    /**
     * Flush the event batch to database
     * Fire-and-forget: doesn't block UI
     */
    private async flushBatch(): Promise<void> {
        if (!this.eventBatch || this.eventBatch.events.length === 0) return;

        const eventsToSend = [...this.eventBatch.events];
        clearTimeout(this.eventBatch.timeout);
        this.eventBatch = null;

        try {
            if (DEBUG) {
                console.log('[Analytics] Flushing batch:', eventsToSend.length, 'events');
            }

            const { error } = await supabase
                .from('station_analytics_events')
                .insert(eventsToSend);

            if (error) {
                if (DEBUG) console.error('[Analytics] Failed to insert events:', error);
            } else {
                if (DEBUG) console.log('[Analytics] Batch sent successfully');
            }
        } catch (error) {
            // Silently fail - tracking should never break the app
            if (DEBUG) console.error('[Analytics] Batch flush error:', error);
        }
    }

    /**
     * Force flush any pending events
     * Called on page unload
     */
    public flush(): void {
        this.flushBatch();
    }

    /**
     * Generate a unique session ID
     */
    private generateSessionId(): string {
        const timestamp = Date.now().toString(36);
        const randomPart = Math.random().toString(36).substring(2, 15);
        return `sess_${timestamp}_${randomPart}`;
    }

    /**
     * Get user agent string
     */
    private getUserAgent(): string {
        return navigator.userAgent;
    }

    /**
     * Get current user ID (if logged in)
     * This is optional and only for admin tracking
     */
    private async getUserId(): Promise<string | null> {
        try {
            const {
                data: { session },
            } = await supabase.auth.getSession();
            return session?.user?.id || null;
        } catch {
            return null;
        }
    }
}

// ============================================
// Singleton Instance
// ============================================

export const analyticsService = new AnalyticsTrackingService();

// Flush events on page unload
if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
        analyticsService.flush();
    });
}

export default analyticsService;
