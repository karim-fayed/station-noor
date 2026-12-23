import React from 'react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend
} from 'recharts';
import { TimeSeriesDataPoint } from '@/types/analytics.types';
import { format } from 'date-fns';

interface TrendsChartProps {
    data: TimeSeriesDataPoint[];
    language: 'ar' | 'en';
}

const TrendsChart: React.FC<TrendsChartProps> = ({ data, language }) => {
    const isRTL = language === 'ar';

    const formatDate = (dateStr: string) => {
        try {
            return format(new Date(dateStr), "MMM dd");
        } catch (e) {
            return dateStr;
        }
    };

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white p-3 border border-gray-100 shadow-lg rounded-lg text-sm">
                    <p className="font-bold mb-2">{formatDate(label)}</p>
                    {payload.map((entry: any, index: number) => (
                        <div key={index} className="flex items-center gap-2 mb-1">
                            <div
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: entry.color }}
                            />
                            <span className="text-gray-500">
                                {entry.name}:
                            </span>
                            <span className="font-bold">
                                {entry.value}
                            </span>
                        </div>
                    ))}
                </div>
            );
        }
        return null;
    };

    return (
        <div className="w-full h-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                    data={data}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                    <defs>
                        <linearGradient id="colorSearches" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6633cc" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#6633cc" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorClicks" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ffb020" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#ffb020" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis
                        dataKey="date"
                        tickFormatter={formatDate}
                        tick={{ fontSize: 11, fill: '#9ca3af' }}
                        axisLine={false}
                        tickLine={false}
                    />
                    <YAxis
                        orientation={isRTL ? 'right' : 'left'}
                        tick={{ fontSize: 11, fill: '#9ca3af' }}
                        axisLine={false}
                        tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                        verticalAlign="top"
                        align="right"
                        height={36}
                        iconType="circle"
                        wrapperStyle={{ fontSize: 12, fontWeight: 500, paddingBottom: 10 }}
                    />
                    <Area
                        name={isRTL ? "عمليات البحث" : "Searches"}
                        type="monotone"
                        dataKey="searches"
                        stroke="#6633cc"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorSearches)"
                        animationDuration={1500}
                    />
                    <Area
                        name={isRTL ? "النقرات" : "Clicks"}
                        type="monotone"
                        dataKey="clicks"
                        stroke="#ffb020"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorClicks)"
                        animationDuration={2000}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};

export default TrendsChart;
