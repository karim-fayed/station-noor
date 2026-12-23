import React from "react";
import { motion } from "framer-motion";

interface ManagementWrapperProps {
    children: React.ReactNode;
    title: string;
    description?: string;
    icon?: React.ReactNode;
}

const ManagementWrapper: React.FC<ManagementWrapperProps> = ({ children, title, description, icon }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
        >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-6">
                <div className="flex items-center gap-4">
                    {icon && (
                        <div className="p-3 bg-purple-50 rounded-lg text-noor-purple">
                            {icon}
                        </div>
                    )}
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
                        {description && <p className="text-gray-500 text-sm mt-1">{description}</p>}
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                {children}
            </div>
        </motion.div>
    );
};

export default ManagementWrapper;
