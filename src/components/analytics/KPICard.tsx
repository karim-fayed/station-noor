import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, LucideIcon } from "lucide-react";

interface KPICardProps {
    title: string;
    value: string | number;
    icon: LucideIcon;
    trend?: {
        value: number;
        isUp: boolean;
    };
    description?: string;
    className?: string;
    delay?: number;
    isLoading?: boolean;
}

const KPICard: React.FC<KPICardProps> = ({
    title,
    value,
    icon: Icon,
    trend,
    description,
    className,
    delay = 0,
    isLoading = false
}) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay }}
        >
            <Card className={cn(
                "overflow-hidden border border-purple-100 shadow-sm hover:shadow-xl transition-all duration-500",
                "bg-white/90 backdrop-blur-sm rounded-2xl",
                className
            )}>
                <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-gradient-to-br from-noor-purple/10 to-noor-orange/5 rounded-xl relative group">
                            <div className="absolute inset-0 bg-gradient-to-br from-noor-purple to-noor-orange opacity-0 group-hover:opacity-10 rounded-xl transition-opacity duration-300" />
                            <Icon className="h-6 w-6 text-noor-purple" />
                        </div>

                        {trend && (
                            <div className={cn(
                                "flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full shadow-sm",
                                trend.isUp ? "text-green-600 bg-green-50 border border-green-100" : "text-red-600 bg-red-50 border border-red-100"
                            )}>
                                {trend.isUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                                {Math.abs(trend.value)}%
                            </div>
                        )}
                    </div>

                    <div>
                        <h3 className="text-gray-500 font-bold text-xs uppercase tracking-wider mb-1">{title}</h3>
                        <div className="flex items-baseline gap-2">
                            {isLoading ? (
                                <div className="h-8 w-24 bg-gray-100 animate-pulse rounded-lg" />
                            ) : (
                                <span className="text-3xl font-black tracking-tight text-gray-900">{value}</span>
                            )}
                        </div>
                        {description && (
                            <p className="text-[10px] font-medium text-gray-400 mt-2 uppercase tracking-tight">{description}</p>
                        )}
                    </div>
                </CardContent>
                <div className="h-1.5 w-full bg-gray-50/50 overflow-hidden">
                    <motion.div
                        className="h-full bg-gradient-to-r from-noor-purple to-noor-orange"
                        initial={{ width: 0 }}
                        animate={{ width: "100%" }}
                        transition={{ duration: 1.5, ease: "easeOut", delay: delay + 0.3 }}
                    />
                </div>
            </Card>
        </motion.div>
    );
};

export default KPICard;
