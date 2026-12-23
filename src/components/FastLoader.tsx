import React, { useState, useEffect } from 'react';
import { EmergencyLoading } from '@/components/ui/emergency-loading';

interface FastLoaderProps {
  children: React.ReactNode;
  delay?: number;
  fallback?: React.ReactNode;
  className?: string;
}

const FastLoader: React.FC<FastLoaderProps> = ({ 
  children, 
  delay = 100, 
  fallback,
  className = ""
}) => {
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShouldRender(true);
    }, delay);

    return () => clearTimeout(timer);
  }, [delay]);

  if (!shouldRender) {
    return (
      <div className={`flex items-center justify-center min-h-[200px] ${className}`}>
        {fallback || <EmergencyLoading />}
      </div>
    );
  }

  return <>{children}</>;
};

export default FastLoader;
