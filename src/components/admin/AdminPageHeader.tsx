import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, Home, ChevronLeft, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/i18n/LanguageContext';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface AdminPageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  badgeText?: string;
  badgeVariant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'purple';
  actions?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  backUrl?: string;
  backLabel?: string;
  className?: string;
  children?: React.ReactNode;
}

export const AdminPageHeader: React.FC<AdminPageHeaderProps> = ({
  title,
  description,
  icon: Icon,
  badgeText,
  badgeVariant = 'purple',
  actions,
  breadcrumbs,
  backUrl,
  backLabel,
  className,
  children
}) => {
  const { language } = useLanguage();
  const isAr = language === 'ar';

  const badgeStyles: Record<string, string> = {
    default: 'bg-primary/10 text-primary border-primary/20',
    secondary: 'bg-slate-100 text-slate-700 border-slate-200',
    outline: 'border-slate-300 text-slate-600',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    purple: 'bg-purple-50 text-noor-purple border-purple-200'
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className={cn(
        'relative bg-white rounded-2xl shadow-sm border border-purple-100/70 overflow-hidden mb-6',
        className
      )}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Decorative Brand Gradient Bar */}
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-noor-purple via-purple-500 to-noor-orange" />

      {/* Subtle Background Glow Accent */}
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-gradient-to-br from-noor-purple/10 to-noor-orange/10 rounded-full blur-2xl pointer-events-none" />

      <div className="p-5 md:p-6 relative z-10">
        {/* Breadcrumbs Row */}
        {(breadcrumbs && breadcrumbs.length > 0) || backUrl ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-3 pb-3 border-b border-slate-100">
            <Link
              to="/admin/dashboard"
              className="inline-flex items-center gap-1.5 hover:text-noor-purple transition-colors"
            >
              <Home className="w-3.5 h-3.5 text-slate-400" />
              <span>{isAr ? 'لوحة الإدارة' : 'Admin'}</span>
            </Link>

            {breadcrumbs && breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={idx}>
                <ChevronLeft className={cn('w-3 h-3 text-slate-300', !isAr && 'rotate-180')} />
                {crumb.href ? (
                  <Link
                    to={crumb.href}
                    className="hover:text-noor-purple transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-slate-800 font-semibold">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}

            {backUrl && (
              <div className={cn('flex items-center gap-1', isAr ? 'mr-auto' : 'ml-auto')}>
                <Link to={backUrl}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs px-2.5 text-slate-600 hover:text-noor-purple hover:bg-purple-50 rounded-lg"
                  >
                    <ChevronLeft className={cn('w-3.5 h-3.5', !isAr && 'rotate-180', isAr ? 'ml-1' : 'mr-1')} />
                    {backLabel || (isAr ? 'العودة' : 'Back')}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        ) : null}

        {/* Main Header Content */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Title & Icon */}
          <div className="flex items-start sm:items-center gap-3.5">
            {Icon && (
              <div className="relative shrink-0">
                <div className="absolute inset-0 bg-gradient-to-tr from-noor-purple to-noor-orange rounded-xl blur-md opacity-25" />
                <div className="relative w-12 h-12 rounded-xl bg-gradient-to-tr from-purple-50 to-orange-50 border border-purple-100 flex items-center justify-center text-noor-purple shadow-sm">
                  <Icon className="w-6 h-6 text-noor-purple" />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-noor-purple to-noor-orange bg-clip-text text-transparent tracking-tight">
                  {title}
                </h1>
                {badgeText && (
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs font-bold px-2.5 py-0.5 rounded-full border shadow-2xs',
                      badgeStyles[badgeVariant] || badgeStyles.purple
                    )}
                  >
                    <Sparkles className="w-3 h-3 ml-1 text-noor-orange" />
                    {badgeText}
                  </Badge>
                )}
              </div>

              {description && (
                <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed">
                  {description}
                </p>
              )}
            </div>
          </div>

          {/* Action Buttons Slot */}
          {actions && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {actions}
            </div>
          )}
        </div>

        {/* Optional Extra Content (Tabs / Filters / Summary bar) */}
        {children && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            {children}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default AdminPageHeader;
