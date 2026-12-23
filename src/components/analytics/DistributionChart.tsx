import React from 'react';
import {
    PieChart,
    Pie,
    Cell,
    Tooltip,
    ResponsiveContainer,
    Legend
} from 'recharts';
import { InteractionDistribution } from '@/types/analytics.types';

interface DistributionChartProps {
    data: InteractionDistribution[];
    language: 'ar' | 'en';
}

const COLORS = ['#6633cc', '#ffb020', '#10b981', '#ef4444'];

const DistributionChart: React.FC<DistributionChartProps> = ({ data, language }) => {
    const isRTL = language === 'ar';

    const getEventName = (type: string) => {
        switch (type) {
            case 'search': return isRTL ? 'بحث' : 'Search';
            case 'click': return isRTL ? 'نقرة' : 'Click';
            case 'view': return isRTL ? 'مشاهدة' : 'View';
            case 'call': return isRTL ? 'تواصل' : 'Call';
            default: return type;
        }
    };

    const chartData = data.map(item => ({
        name: getEventName(item.event_type),
        value: item.count,
        percentage: item.percentage
    }));

    const CustomTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className="bg-white p-3 border border-gray-100 shadow-lg rounded-lg text-sm">
                    <p className="font-bold flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: payload[0].payload.fill || payload[0].color }} />
                        {data.name}
                    </p>
                    <div className="mt-2 space-y-1">
                        <p className="text-gray-500">
                            {isRTL ? 'العدد:' : 'Count:'} <span className="font-bold text-gray-900">{data.value}</span>
                        </p>
                        <p className="text-gray-500">
                            {isRTL ? 'النسبة:' : 'Percentage:'} <span className="font-bold text-gray-900">{data.percentage.toFixed(1)}%</span>
                        </p>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="w-full h-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={chartData}
                        cx="50%"
                        cy="45%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        animationDuration={1500}
                        animationBegin={300}
                    >
                        {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                        verticalAlign="bottom"
                        align="center"
                        iconType="circle"
                        wrapperStyle={{ fontSize: 12, fontWeight: 500, paddingTop: 20 }}
                    />
                </PieChart>
            </ResponsiveContainer>
        </div>
    );
};

export default DistributionChart;
