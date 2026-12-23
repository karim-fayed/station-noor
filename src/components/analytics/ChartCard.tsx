import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

interface ChartCardProps {
    title: string;
    description?: string;
    children: React.ReactNode;
    className?: string;
    isLoading?: boolean;
    isEmpty?: boolean;
    delay?: number;
}

const ChartCard: React.FC<ChartCardProps> = ({
    title,
    description,
    children,
    className,
    isLoading,
    isEmpty,
    delay = 0
}) => {
    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay }}
            className="h-full"
        >
            <Card className={cn(
                "h-full flex flex-col overflow-hidden border-0 shadow-md",
                "bg-white/80 backdrop-blur-sm",
                className
            )}>
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-bold text-gray-800">{title}</CardTitle>
                    {description && <CardDescription className="text-sm">{description}</CardDescription>}
                </CardHeader>
                <CardContent className="flex-1 relative min-h-[300px] flex items-center justify-center p-4">
                    {isLoading ? (
                        <div className="flex flex-col items-center gap-3">
                            <div className="h-8 w-8 border-4 border-noor-purple/20 border-t-noor-purple rounded-full animate-spin" />
                            <p className="text-sm text-gray-400">Loading data...</p>
                        </div>
                    ) : isEmpty ? (
                        <div className="text-center">
                            <p className="text-gray-400">No data available for this range</p>
                        </div>
                    ) : (
                        <div className="w-full h-full">
                            {children}
                        </div>
                    )}
                </CardContent>
            </Card>
        </motion.div>
    );
};

export default ChartCard;
