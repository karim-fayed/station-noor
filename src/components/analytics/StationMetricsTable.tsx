import React from 'react';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { motion } from "framer-motion";
import { AnalyticsTableRow, SortField, SortDirection } from '@/types/analytics.types';
import { ArrowUpDown, ArrowUp, ArrowDown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface StationMetricsTableProps {
    data: AnalyticsTableRow[];
    sortConfig?: {
        field: SortField;
        direction: SortDirection;
    };
    sortField?: SortField;
    sortDirection?: SortDirection;
    isLoading?: boolean;
    onSort: (field: SortField) => void;
    language: 'ar' | 'en';
}

const StationMetricsTable: React.FC<StationMetricsTableProps> = ({
    data,
    sortConfig,
    sortField,
    sortDirection,
    isLoading = false,
    onSort,
    language
}) => {
    const isRTL = language === 'ar';

    const activeSortField = sortConfig?.field ?? sortField ?? 'interaction_rate';
    const activeSortDirection = sortConfig?.direction ?? sortDirection ?? 'desc';

    const headers = [
        { key: 'rank', label: isRTL ? '#' : '#', sortable: false },
        { key: 'station_name', label: isRTL ? 'المحطة' : 'Station', sortable: false },
        { key: 'city', label: isRTL ? 'المدينة' : 'City', sortable: false },
        { key: 'searches', label: isRTL ? 'البحث' : 'Searches', sortable: true },
        { key: 'clicks', label: isRTL ? 'النقرات' : 'Clicks', sortable: true },
        { key: 'views', label: isRTL ? 'المشاهدات' : 'Views', sortable: true },
        { key: 'interaction_rate', label: isRTL ? 'معدل التفاعل' : 'Interaction %', sortable: true },
    ];

    const getSortIcon = (field: string) => {
        if (activeSortField !== field) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-50" />;
        return activeSortDirection === 'asc' ?
            <ArrowUp className="h-3 w-3 ml-1 text-noor-purple" /> :
            <ArrowDown className="h-3 w-3 ml-1 text-noor-purple" />;
    };

    return (
        <div className="rounded-xl border border-gray-100 overflow-hidden bg-white/50">
            <Table>
                <TableHeader className="bg-gray-50/50">
                    <TableRow>
                        {headers.map((header) => (
                            <TableHead key={header.key} className={cn(
                                "text-xs font-bold text-gray-500 px-4 py-3",
                                isRTL && "text-right"
                            )}>
                                {header.sortable ? (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 px-2 hover:bg-noor-purple/5 -ml-2"
                                        onClick={() => onSort(header.key as SortField)}
                                    >
                                        {header.label}
                                        {getSortIcon(header.key)}
                                    </Button>
                                ) : (
                                    header.label
                                )}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.length > 0 ? (
                        data.map((row) => (
                            <TableRow key={row.station_id} className="hover:bg-noor-purple/[0.02] transition-colors group">
                                <TableCell className="font-medium text-gray-400">{row.rank}</TableCell>
                                <TableCell className="font-bold text-gray-900">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-lg bg-noor-purple/5 flex items-center justify-center group-hover:bg-noor-purple/10 transition-colors">
                                            <MapPin className="h-4 w-4 text-noor-purple" />
                                        </div>
                                        {row.station_name}
                                    </div>
                                </TableCell>
                                <TableCell className="text-gray-600">{row.city}</TableCell>
                                <TableCell className="font-medium">{row.searches.toLocaleString()}</TableCell>
                                <TableCell className="font-medium text-noor-purple">{row.clicks.toLocaleString()}</TableCell>
                                <TableCell>{row.views.toLocaleString()}</TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <div className="flex-1 h-1.5 bg-gray-100 rounded-full max-w-[60px] overflow-hidden">
                                            <motion.div
                                                className="h-full bg-noor-orange"
                                                initial={{ width: 0 }}
                                                animate={{ width: `${Math.min(row.interaction_rate, 100)}%` }}
                                                transition={{ duration: 1 }}
                                            />
                                        </div>
                                        <span className="text-xs font-bold text-noor-orange">
                                            {row.interaction_rate.toFixed(1)}%
                                        </span>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={headers.length} className="text-center py-8 text-gray-400">
                                No data found matching your filters
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
    );
};

export default StationMetricsTable;
