/**
 * Analytics Aggregation Service
 * 
 * Purpose: Fetch and aggregate real data from station_analytics_events
 * used for displaying metrics and charts in the Deep System Analytics dashboard.
 * 
 * Includes:
 * - Full city filtering support
 * - Dynamic pagination chunks via PostgREST range() to prevent 1,000 / 10,000 row truncation
 * - Real KPI calculations without mock data
 * - Historical data bounds discovery (min/max date, total events)
 */

import { supabase } from '@/integrations/supabase/client';
import {
    StationMetrics,
    CityMetrics,
    KPIMetrics,
    TimeSeriesDataPoint,
    InteractionDistribution,
    AnalyticsDateRange
} from '@/types/analytics.types';

export interface AnalyticsHistoricalSummary {
    totalEvents: number;
    earliestDate: Date | null;
    latestDate: Date | null;
    availableCities: string[];
}

class AnalyticsAggregationService {
    /**
     * Helper to reliably fetch all events across PostgREST pagination limits (default 1000)
     */
    private async fetchPagedEvents<T>(
        buildQuery: (from: number, to: number) => Promise<{ data: T[] | null; error: any }>
    ): Promise<T[]> {
        const PAGE_SIZE = 1000;
        const MAX_TOTAL = 50000; // Safeguard against unbounded memory consumption
        const allRows: T[] = [];
        let from = 0;

        while (from < MAX_TOTAL) {
            const to = from + PAGE_SIZE - 1;
            const { data, error } = await buildQuery(from, to);
            if (error) throw error;
            if (!data || data.length === 0) break;
            allRows.push(...data);
            if (data.length < PAGE_SIZE) break; // Finished reading all available rows
            from += PAGE_SIZE;
        }

        return allRows;
    }

    /**
     * Get historical overview of events recorded in the database
     */
    async getHistoricalSummary(): Promise<AnalyticsHistoricalSummary> {
        try {
            // 1. Get exact total count
            const { count: totalEvents, error: countErr } = await supabase
                .from('station_analytics_events')
                .select('*', { count: 'exact', head: true });

            if (countErr) throw countErr;
            if (!totalEvents || totalEvents === 0) {
                return {
                    totalEvents: 0,
                    earliestDate: null,
                    latestDate: null,
                    availableCities: []
                };
            }

            // 2. Get earliest date
            const { data: earliestRows } = await supabase
                .from('station_analytics_events')
                .select('created_at')
                .order('created_at', { ascending: true })
                .limit(1);

            // 3. Get latest date
            const { data: latestRows } = await supabase
                .from('station_analytics_events')
                .select('created_at')
                .order('created_at', { ascending: false })
                .limit(1);

            // 4. Fetch cities using paged read to collect full distinct list
            const cityRows = await this.fetchPagedEvents<{ city: string | null }>((from, to) =>
                supabase
                    .from('station_analytics_events')
                    .select('city')
                    .not('city', 'is', null)
                    .order('created_at', { ascending: false })
                    .range(from, to)
            );

            const citiesSet = new Set<string>();
            cityRows.forEach(r => {
                if (r.city && r.city.trim()) citiesSet.add(r.city.trim());
            });

            return {
                totalEvents: totalEvents,
                earliestDate: earliestRows?.[0] ? new Date(earliestRows[0].created_at) : null,
                latestDate: latestRows?.[0] ? new Date(latestRows[0].created_at) : null,
                availableCities: Array.from(citiesSet).sort()
            };
        } catch (err) {
            console.error('Error fetching historical summary:', err);
            return {
                totalEvents: 0,
                earliestDate: null,
                latestDate: null,
                availableCities: []
            };
        }
    }

    /**
     * Get overall KPI metrics for a date range and optional city
     */
    async getKPIMetrics(dateRange: AnalyticsDateRange, city?: string): Promise<KPIMetrics> {
        try {
            const { start, end } = dateRange;

            const events = await this.fetchPagedEvents<{ event_type: string; session_id: string | null; city: string | null }>((from, to) => {
                let q = supabase
                    .from('station_analytics_events')
                    .select('event_type, session_id, city')
                    .gte('created_at', start.toISOString())
                    .lte('created_at', end.toISOString());

                if (city && city !== 'all') {
                    q = q.eq('city', city);
                }

                return q.range(from, to);
            });

            const metrics: KPIMetrics = {
                total_searches: 0,
                total_clicks: 0,
                total_views: 0,
                total_calls: 0,
                total_stations: 0,
                avg_interaction_rate: 0,
                unique_sessions: new Set(events.map(e => e.session_id).filter(Boolean)).size
            };

            events.forEach(event => {
                if (event.event_type === 'search') metrics.total_searches++;
                else if (event.event_type === 'click') metrics.total_clicks++;
                else if (event.event_type === 'view') metrics.total_views++;
                else if (event.event_type === 'call') metrics.total_calls++;
            });

            // Fetch total stations count
            let stationsQuery = supabase
                .from('stations')
                .select('*', { count: 'exact', head: true })
                .or('status.neq.deleted,status.is.null');

            if (city && city !== 'all') {
                stationsQuery = stationsQuery.eq('city', city);
            }

            const { count: stationsCount } = await stationsQuery;
            metrics.total_stations = stationsCount || 0;

            // Calculate interaction rate: (clicks / searches) * 100
            if (metrics.total_searches > 0) {
                metrics.avg_interaction_rate = (metrics.total_clicks / metrics.total_searches) * 100;
            }

            return metrics;
        } catch (error) {
            console.error('Error fetching KPI metrics:', error);
            return {
                total_searches: 0,
                total_clicks: 0,
                total_views: 0,
                total_calls: 0,
                total_stations: 0,
                avg_interaction_rate: 0,
                unique_sessions: 0
            };
        }
    }

    /**
     * Get top performing stations by interactions
     */
    async getTopStations(limit: number = 10, dateRange: AnalyticsDateRange, city?: string): Promise<StationMetrics[]> {
        try {
            const { start, end } = dateRange;

            const events = await this.fetchPagedEvents<{ station_id: string | null; station_name: string | null; city: string | null; event_type: string }>((from, to) => {
                let q = supabase
                    .from('station_analytics_events')
                    .select('station_id, station_name, city, event_type')
                    .not('station_id', 'is', null)
                    .gte('created_at', start.toISOString())
                    .lte('created_at', end.toISOString());

                if (city && city !== 'all') {
                    q = q.eq('city', city);
                }

                return q.range(from, to);
            });

            const stationMap = new Map<string, StationMetrics>();

            events.forEach(event => {
                const id = event.station_id!;
                if (!stationMap.has(id)) {
                    stationMap.set(id, {
                        station_id: id,
                        station_name: event.station_name || 'محطة غير معنونة',
                        city: event.city || 'غير محدد',
                        searches: 0,
                        clicks: 0,
                        views: 0,
                        calls: 0,
                        total_interactions: 0,
                        interaction_rate: 0
                    });
                }

                const metrics = stationMap.get(id)!;
                if (event.event_type === 'click') metrics.clicks++;
                else if (event.event_type === 'view') metrics.views++;
                else if (event.event_type === 'call') metrics.calls++;
                else if (event.event_type === 'search') metrics.searches++;

                metrics.total_interactions++;
            });

            // Calculate interaction rate per station: clicks / views or total_interactions
            stationMap.forEach(s => {
                if (s.views > 0) {
                    s.interaction_rate = (s.clicks / s.views) * 100;
                } else if (s.searches > 0) {
                    s.interaction_rate = (s.clicks / s.searches) * 100;
                }
            });

            return Array.from(stationMap.values())
                .sort((a, b) => b.total_interactions - a.total_interactions)
                .slice(0, limit);
        } catch (error) {
            console.error('Error fetching top stations:', error);
            return [];
        }
    }

    /**
     * Get top searched / interacted cities
     */
    async getTopCities(limit: number = 10, dateRange: AnalyticsDateRange, city?: string): Promise<CityMetrics[]> {
        try {
            const { start, end } = dateRange;

            const events = await this.fetchPagedEvents<{ city: string | null; event_type: string }>((from, to) => {
                let q = supabase
                    .from('station_analytics_events')
                    .select('city, event_type')
                    .not('city', 'is', null)
                    .gte('created_at', start.toISOString())
                    .lte('created_at', end.toISOString());

                if (city && city !== 'all') {
                    q = q.eq('city', city);
                }

                return q.range(from, to);
            });

            const cityMap = new Map<string, CityMetrics>();

            events.forEach(event => {
                const cityName = event.city!.trim();
                if (!cityName) return;

                if (!cityMap.has(cityName)) {
                    cityMap.set(cityName, {
                        city: cityName,
                        searches: 0,
                        clicks: 0,
                        views: 0,
                        total_interactions: 0,
                        station_count: 0
                    });
                }

                const metrics = cityMap.get(cityName)!;
                if (event.event_type === 'search') metrics.searches++;
                else if (event.event_type === 'click') metrics.clicks++;
                else if (event.event_type === 'view') metrics.views++;

                metrics.total_interactions++;
            });

            return Array.from(cityMap.values())
                .sort((a, b) => b.total_interactions - a.total_interactions)
                .slice(0, limit);
        } catch (error) {
            console.error('Error fetching top cities:', error);
            return [];
        }
    }

    /**
     * Get search and interaction trends over time
     */
    async getTrends(dateRange: AnalyticsDateRange, city?: string): Promise<TimeSeriesDataPoint[]> {
        try {
            const { start, end } = dateRange;

            const events = await this.fetchPagedEvents<{ event_type: string; created_at: string; city: string | null }>((from, to) => {
                let q = supabase
                    .from('station_analytics_events')
                    .select('event_type, created_at, city')
                    .gte('created_at', start.toISOString())
                    .lte('created_at', end.toISOString())
                    .order('created_at', { ascending: true });

                if (city && city !== 'all') {
                    q = q.eq('city', city);
                }

                return q.range(from, to);
            });

            // Group by date (YYYY-MM-DD)
            const trendsMap = new Map<string, TimeSeriesDataPoint>();

            events.forEach(event => {
                const dateStr = new Date(event.created_at).toISOString().split('T')[0];

                if (!trendsMap.has(dateStr)) {
                    trendsMap.set(dateStr, {
                        date: dateStr,
                        searches: 0,
                        clicks: 0,
                        views: 0,
                        calls: 0
                    });
                }

                const point = trendsMap.get(dateStr)!;
                if (event.event_type === 'search') point.searches++;
                else if (event.event_type === 'click') point.clicks++;
                else if (event.event_type === 'view') point.views++;
                else if (event.event_type === 'call') point.calls++;
            });

            return Array.from(trendsMap.values());
        } catch (error) {
            console.error('Error fetching trends:', error);
            return [];
        }
    }

    /**
     * Get interaction distribution (Pie Chart)
     */
    async getInteractionDistribution(dateRange: AnalyticsDateRange, city?: string): Promise<InteractionDistribution[]> {
        try {
            const { start, end } = dateRange;

            const events = await this.fetchPagedEvents<{ event_type: string; city: string | null }>((from, to) => {
                let q = supabase
                    .from('station_analytics_events')
                    .select('event_type, city')
                    .gte('created_at', start.toISOString())
                    .lte('created_at', end.toISOString());

                if (city && city !== 'all') {
                    q = q.eq('city', city);
                }

                return q.range(from, to);
            });

            const distribution = {
                search: 0,
                click: 0,
                view: 0,
                call: 0
            };

            events.forEach(event => {
                if (event.event_type in distribution) {
                    distribution[event.event_type as keyof typeof distribution]++;
                }
            });

            const total = events.length || 1;

            return Object.entries(distribution).map(([type, count]) => ({
                event_type: type as any,
                count,
                percentage: (count / total) * 100
            }));
        } catch (error) {
            console.error('Error fetching distribution:', error);
            return [];
        }
    }
}

export const analyticsAggregationService = new AnalyticsAggregationService();
export default analyticsAggregationService;
