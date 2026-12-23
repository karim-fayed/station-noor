import React from 'react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, RotateCcw, Sparkles } from "lucide-react";
import {
    Popover,
    PopoverContent,
    PopoverTrigger
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { arSA } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { AnalyticsDateRange } from '@/types/analytics.types';

interface AnalyticsFiltersProps {
    dateRange: AnalyticsDateRange;
    onDateRangeChange: (range: AnalyticsDateRange) => void;
    cities: string[];
    selectedCity: string;
    onCityChange: (city: string) => void;
    onReset: () => void;
    language: 'ar' | 'en';
}

const AnalyticsFilters: React.FC<AnalyticsFiltersProps> = ({
    dateRange,
    onDateRangeChange,
    cities,
    selectedCity,
    onCityChange,
    onReset,
    language
}) => {
    const isRTL = language === 'ar';
    const t = (ar: string, en: string) => (isRTL ? ar : en);

    const predefinedRanges = [
        {
            id: 'all_time',
            label: t('كل الأوقات', 'All Time'),
            getRange: () => ({
                start: new Date('2020-01-01T00:00:00.000Z'),
                end: new Date(Date.now() + 86400000)
            }),
            highlight: true
        },
        {
            id: 'last_90',
            label: t('آخر 90 يوم', 'Last 90 Days'),
            getRange: () => {
                const end = new Date();
                const start = new Date();
                start.setDate(end.getDate() - 90);
                return { start, end };
            }
        },
        {
            id: 'last_30',
            label: t('آخر 30 يوم', 'Last 30 Days'),
            getRange: () => {
                const end = new Date();
                const start = new Date();
                start.setDate(end.getDate() - 30);
                return { start, end };
            }
        },
        {
            id: 'last_7',
            label: t('آخر 7 أيام', 'Last 7 Days'),
            getRange: () => {
                const end = new Date();
                const start = new Date();
                start.setDate(end.getDate() - 7);
                return { start, end };
            }
        }
    ];

    return (
        <div className={cn(
            "flex flex-wrap items-center justify-between gap-3 p-4 bg-white/70 backdrop-blur-md rounded-2xl border border-purple-100 shadow-xs mb-6",
            isRTL ? "flex-row" : "flex-row"
        )}>
            {/* Date Range Predefined Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
                {predefinedRanges.map((range) => (
                    <Button
                        key={range.id}
                        variant="outline"
                        size="sm"
                        className={cn(
                            "rounded-xl text-xs h-9 px-3.5 font-bold transition-all duration-200 border",
                            range.highlight
                                ? "bg-gradient-to-r from-purple-50 to-orange-50 border-purple-200 text-noor-purple hover:bg-noor-purple hover:text-white hover:border-noor-purple"
                                : "border-slate-200 text-slate-700 hover:border-purple-200 hover:bg-purple-50 hover:text-noor-purple"
                        )}
                        onClick={() => onDateRangeChange(range.getRange())}
                    >
                        {range.highlight && <Sparkles className="w-3.5 h-3.5 ml-1 text-noor-orange" />}
                        {range.label}
                    </Button>
                ))}
            </div>

            {/* Custom Date Range Picker & City Selector */}
            <div className="flex flex-wrap items-center gap-2">
                {/* Custom Date Picker */}
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            size="sm"
                            className={cn(
                                "justify-start font-bold rounded-xl h-9 text-xs min-w-[210px] border-slate-200 hover:border-purple-200 bg-white text-slate-700 shadow-2xs transition-all",
                                !dateRange && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className={cn("h-4 w-4 text-noor-purple", isRTL ? "ml-2" : "mr-2")} />
                            {dateRange?.start ? (
                                dateRange.start.getFullYear() <= 2020 ? (
                                    <span>{t('كامل السجل التاريخي', 'All Recorded History')}</span>
                                ) : dateRange.end ? (
                                    <>
                                        {format(dateRange.start, "dd MMM yyyy", { locale: isRTL ? arSA : undefined })} -{" "}
                                        {format(dateRange.end, "dd MMM yyyy", { locale: isRTL ? arSA : undefined })}
                                    </>
                                ) : (
                                    format(dateRange.start, "dd MMM yyyy", { locale: isRTL ? arSA : undefined })
                                )
                            ) : (
                                <span>{t('اختر الفترة المخصصة', 'Pick custom dates')}</span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 rounded-2xl overflow-hidden border-purple-100 shadow-xl" align="start">
                        <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={dateRange?.start}
                            selected={{
                                from: dateRange?.start,
                                to: dateRange?.end
                            }}
                            onSelect={(range: any) => {
                                if (range?.from && range?.to) {
                                    onDateRangeChange({ start: range.from, end: range.to });
                                }
                            }}
                            numberOfMonths={2}
                        />
                    </PopoverContent>
                </Popover>

                {/* City Filter */}
                <div className="min-w-[160px]">
                    <Select value={selectedCity} onValueChange={onCityChange}>
                        <SelectTrigger className="rounded-xl h-9 text-xs font-bold border-slate-200 bg-white shadow-2xs hover:border-purple-200 transition-all text-slate-700">
                            <SelectValue placeholder={t('كل المدن', 'All Cities')} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-purple-100 max-h-64">
                            <SelectItem value="all" className="font-bold text-xs">{t('كل المدن', 'All Cities')}</SelectItem>
                            {cities.map((city) => (
                                <SelectItem key={city} value={city} className="font-medium text-xs">
                                    {city}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Reset Button */}
                <Button
                    onClick={onReset}
                    variant="ghost"
                    size="sm"
                    className="h-9 px-3 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                    title={t('إعادة تعيين الفلاتر', 'Reset Filters')}
                >
                    <RotateCcw className="w-4 h-4 ml-1" />
                    <span className="text-xs font-medium">{t('إعادة تعيين', 'Reset')}</span>
                </Button>
            </div>
        </div>
    );
};

export default AnalyticsFilters;
