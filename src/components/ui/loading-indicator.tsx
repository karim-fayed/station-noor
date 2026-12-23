import React from 'react';

interface LoadingIndicatorProps {
  className?: string;
}

// مكون بسيط بدون تعقيدات
const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({ className = "" }) => {
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm ${className}`}>
      <div className="animate-spin">
        <svg
          className="w-10 h-10 text-purple-600"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      </div>
    </div>
  );
};

// تصدير بسيط وواضح
export { LoadingIndicator };
export default LoadingIndicator;
