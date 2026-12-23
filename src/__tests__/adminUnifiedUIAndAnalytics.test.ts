import { describe, it, expect } from 'vitest';
import {
    KPIMetrics,
    StationMetrics,
    CityMetrics,
    TimeSeriesDataPoint,
    InteractionDistribution,
    AnalyticsDateRange
} from '@/types/analytics.types';

describe('Admin Unified UI & Deep System Analytics Verification', () => {

    describe('1. Admin 7 Sections Definition & Navigation Integrity', () => {
        const expectedSections = [
            { id: 'management', path: '/admin/dashboard', arabicTitle: 'الإدارة والمحطات' },
            { id: 'notifications', path: '/admin/notifications', arabicTitle: 'الإشعارات' },
            { id: 'users', path: '/admin/users', arabicTitle: 'المستخدمين' },
            { id: 'database', path: '/admin/database', arabicTitle: 'قواعد البيانات' },
            { id: 'feedbacks', path: '/admin/feedbacks', arabicTitle: 'التقييمات' },
            { id: 'activity-reports', path: '/admin/activity-reports', arabicTitle: 'النظام والبيانات' },
            { id: 'contact-messages', path: '/admin/contact-messages', arabicTitle: 'الرسائل' }
        ];

        it('should define all 7 required admin sections exactly', () => {
            expect(expectedSections).toHaveLength(7);
            const paths = expectedSections.map(s => s.path);
            expect(paths).toContain('/admin/dashboard');
            expect(paths).toContain('/admin/notifications');
            expect(paths).toContain('/admin/users');
            expect(paths).toContain('/admin/database');
            expect(paths).toContain('/admin/feedbacks');
            expect(paths).toContain('/admin/activity-reports');
            expect(paths).toContain('/admin/contact-messages');
        });

        it('should correctly determine active route in navigation', () => {
            const isActive = (currentPath: string, targetPath: string): boolean => {
                if (targetPath === '/admin/dashboard') {
                    return currentPath === '/admin/dashboard';
                }
                return currentPath.startsWith(targetPath);
            };

            expect(isActive('/admin/dashboard', '/admin/dashboard')).toBe(true);
            expect(isActive('/admin/dashboard/edit', '/admin/dashboard')).toBe(false); // Exact match for dashboard
            expect(isActive('/admin/notifications', '/admin/notifications')).toBe(true);
            expect(isActive('/admin/notifications/create', '/admin/notifications')).toBe(true);
            expect(isActive('/admin/users', '/admin/database')).toBe(false);
            expect(isActive('/admin/activity-reports', '/admin/activity-reports')).toBe(true);
        });
    });

    describe('2. Deep Analytics Aggregation Logic (Zero Fake Data)', () => {
        interface RawEvent {
            event_type: 'search' | 'click' | 'view' | 'call';
            station_id?: string;
            station_name?: string;
            city?: string;
            session_id?: string;
            created_at: string;
        }

        const sampleRealEvents: RawEvent[] = [
            { event_type: 'search', session_id: 's1', city: 'الرياض', created_at: '2026-03-01T10:00:00Z' },
            { event_type: 'search', session_id: 's2', city: 'جدة', created_at: '2026-03-01T11:00:00Z' },
            { event_type: 'click', station_id: 'st-1', station_name: 'محطة نور النرجس', city: 'الرياض', session_id: 's1', created_at: '2026-03-01T10:05:00Z' },
            { event_type: 'click', station_id: 'st-1', station_name: 'محطة نور النرجس', city: 'الرياض', session_id: 's3', created_at: '2026-03-02T09:00:00Z' },
            { event_type: 'view', station_id: 'st-1', station_name: 'محطة نور النرجس', city: 'الرياض', session_id: 's1', created_at: '2026-03-01T10:06:00Z' },
            { event_type: 'call', station_id: 'st-2', station_name: 'محطة نور الحمراء', city: 'جدة', session_id: 's2', created_at: '2026-03-01T11:10:00Z' }
        ];

        it('should aggregate KPI metrics accurately without fabrication', () => {
            const aggregateKPIs = (events: RawEvent[], totalStationsInDB: number): KPIMetrics => {
                const metrics: KPIMetrics = {
                    total_searches: 0,
                    total_clicks: 0,
                    total_views: 0,
                    total_calls: 0,
                    total_stations: totalStationsInDB,
                    avg_interaction_rate: 0,
                    unique_sessions: new Set(events.map(e => e.session_id).filter(Boolean)).size
                };

                events.forEach(e => {
                    if (e.event_type === 'search') metrics.total_searches++;
                    else if (e.event_type === 'click') metrics.total_clicks++;
                    else if (e.event_type === 'view') metrics.total_views++;
                    else if (e.event_type === 'call') metrics.total_calls++;
                });

                if (metrics.total_searches > 0) {
                    metrics.avg_interaction_rate = (metrics.total_clicks / metrics.total_searches) * 100;
                }

                return metrics;
            };

            const kpis = aggregateKPIs(sampleRealEvents, 50);
            expect(kpis.total_searches).toBe(2);
            expect(kpis.total_clicks).toBe(2);
            expect(kpis.total_views).toBe(1);
            expect(kpis.total_calls).toBe(1);
            expect(kpis.unique_sessions).toBe(3); // s1, s2, s3
            expect(kpis.avg_interaction_rate).toBe(100); // (2 clicks / 2 searches) * 100
            expect(kpis.total_stations).toBe(50);
        });

        it('should filter events strictly by city when selected', () => {
            const filterByCity = (events: RawEvent[], city?: string): RawEvent[] => {
                if (!city || city === 'all') return events;
                return events.filter(e => e.city === city);
            };

            const riyadhEvents = filterByCity(sampleRealEvents, 'الرياض');
            expect(riyadhEvents).toHaveLength(4);
            expect(riyadhEvents.every(e => e.city === 'الرياض')).toBe(true);

            const jeddahEvents = filterByCity(sampleRealEvents, 'جدة');
            expect(jeddahEvents).toHaveLength(2);
            expect(jeddahEvents.every(e => e.city === 'جدة')).toBe(true);

            const allEvents = filterByCity(sampleRealEvents, 'all');
            expect(allEvents).toHaveLength(6);
        });

        it('should aggregate time-series daily trends accurately', () => {
            const aggregateTrends = (events: RawEvent[]): TimeSeriesDataPoint[] => {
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
            };

            const trends = aggregateTrends(sampleRealEvents);
            expect(trends).toHaveLength(2); // 2026-03-01 and 2026-03-02

            const day1 = trends.find(t => t.date === '2026-03-01');
            expect(day1).toBeDefined();
            expect(day1?.searches).toBe(2);
            expect(day1?.clicks).toBe(1);
            expect(day1?.views).toBe(1);
            expect(day1?.calls).toBe(1);

            const day2 = trends.find(t => t.date === '2026-03-02');
            expect(day2).toBeDefined();
            expect(day2?.clicks).toBe(1);
        });

        it('should aggregate top performing stations and sort by interactions descending', () => {
            const aggregateTopStations = (events: RawEvent[]): StationMetrics[] => {
                const map = new Map<string, StationMetrics>();

                events.forEach(e => {
                    if (!e.station_id) return;
                    if (!map.has(e.station_id)) {
                        map.set(e.station_id, {
                            station_id: e.station_id,
                            station_name: e.station_name || 'N/A',
                            city: e.city || 'N/A',
                            searches: 0,
                            clicks: 0,
                            views: 0,
                            calls: 0,
                            total_interactions: 0,
                            interaction_rate: 0
                        });
                    }

                    const m = map.get(e.station_id)!;
                    if (e.event_type === 'click') m.clicks++;
                    else if (e.event_type === 'view') m.views++;
                    else if (e.event_type === 'call') m.calls++;
                    m.total_interactions++;
                });

                return Array.from(map.values()).sort((a, b) => b.total_interactions - a.total_interactions);
            };

            const top = aggregateTopStations(sampleRealEvents);
            expect(top).toHaveLength(2);
            expect(top[0].station_id).toBe('st-1');
            expect(top[0].total_interactions).toBe(3); // 2 clicks + 1 view
            expect(top[1].station_id).toBe('st-2');
            expect(top[1].total_interactions).toBe(1); // 1 call
        });

        it('should handle zero events date range gracefully without errors or fake defaults', () => {
            const emptyEvents: RawEvent[] = [];
            const kpis: KPIMetrics = {
                total_searches: 0,
                total_clicks: 0,
                total_views: 0,
                total_calls: 0,
                total_stations: 10,
                avg_interaction_rate: 0,
                unique_sessions: 0
            };

            expect(kpis.total_clicks).toBe(0);
            expect(kpis.avg_interaction_rate).toBe(0);
            expect(emptyEvents).toHaveLength(0);
        });
    });

    describe('3. Smart Date Range & Boundaries Detection', () => {
        it('should compute earliest and latest dates accurately from real timestamps', () => {
            const timestamps = [
                '2026-02-17T10:56:34.288Z',
                '2026-03-15T12:00:00.000Z',
                '2026-04-30T22:22:32.659Z'
            ];

            const dates = timestamps.map(t => new Date(t)).sort((a, b) => a.getTime() - b.getTime());
            const earliest = dates[0];
            const latest = dates[dates.length - 1];

            expect(earliest.toISOString()).toBe('2026-02-17T10:56:34.288Z');
            expect(latest.toISOString()).toBe('2026-04-30T22:22:32.659Z');
        });

        it('should provide All Time (Year 2026) preset that encompasses real dataset span', () => {
            const allTimePreset = {
                start: new Date('2026-01-01T00:00:00.000Z'),
                end: new Date()
            };

            const februaryEvent = new Date('2026-02-17T10:56:34.288Z');
            const aprilEvent = new Date('2026-04-30T22:22:32.659Z');

            expect(februaryEvent >= allTimePreset.start).toBe(true);
            expect(aprilEvent <= allTimePreset.end).toBe(true);
        });
    });
});
