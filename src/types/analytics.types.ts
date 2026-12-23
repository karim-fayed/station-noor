/**
 * Analytics Type Definitions
 * 
 * TypeScript interfaces for analytics data structures
 */

import { GasStation } from './station';

// ============================================
// Event Types
// ============================================

export type AnalyticsEventType = 'search' | 'click' | 'view' | 'call';

export interface AnalyticsEvent {
    id: string;
    event_type: AnalyticsEventType;
    station_id?: string;
    station_name?: string;
    city?: string;
    user_id?: string;
    session_id: string;
    ip_address?: string;
    user_agent?: string;
    search_query?: string;
    created_at: string;
}

// ============================================
// Aggregated Metrics
// ============================================

export interface StationMetrics {
    station_id: string;
    station_name: string;
    city: string;
    searches: number;
    clicks: number;
    views: number;
    calls: number;
    total_interactions: number;
    interaction_rate: number; // clicks / searches * 100
}

export interface CityMetrics {
    city: string;
    searches: number;
    clicks: number;
    views: number;
    total_interactions: number;
    station_count: number;
}

export interface KPIMetrics {
    total_searches: number;
    total_clicks: number;
    total_views: number;
    total_calls: number;
    total_stations: number;
    avg_interaction_rate: number;
    unique_sessions: number;
}

export interface TimeSeriesDataPoint {
    date: string; // ISO date string
    searches: number;
    clicks: number;
    views: number;
    calls: number;
}

export interface InteractionDistribution {
    event_type: AnalyticsEventType;
    count: number;
    percentage: number;
}

// ============================================
// Filter Types
// ============================================

export interface AnalyticsDateRange {
    start: Date;
    end: Date;
}

export interface AnalyticsFilters {
    dateRange: AnalyticsDateRange;
    city?: string;
    stationId?: string;
    eventType?: AnalyticsEventType;
}

// ============================================
// Chart Data Types
// ============================================

export interface BarChartData {
    name: string;
    value: number;
    color?: string;
}

export interface LineChartData {
    date: string;
    [key: string]: string | number; // Dynamic keys for multiple lines
}

export interface PieChartData {
    name: string;
    value: number;
    color: string;
}

// ============================================
// Table Data Types
// ============================================

export interface AnalyticsTableRow extends StationMetrics {
    rank: number;
}

export type SortField = 'searches' | 'clicks' | 'views' | 'calls' | 'interaction_rate';
export type SortDirection = 'asc' | 'desc';

export interface TableSortConfig {
    field: SortField;
    direction: SortDirection;
}
