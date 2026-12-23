import React from 'react';

interface SimpleLoadingProps {
  message?: string;
  className?: string;
}

const SimpleLoading: React.FC<SimpleLoadingProps> = ({ 
  message = "جاري التحميل...",
  className = ""
}) => {
  return (
    <div className={`flex items-center justify-center min-h-screen bg-gray-50 ${className}`}>
      <div className="text-center">
        <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-gray-600 text-sm">{message}</p>
      </div>
    </div>
  );
};

export default SimpleLoading;
