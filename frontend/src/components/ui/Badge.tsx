import { forwardRef, HTMLAttributes } from 'react';
import { cn } from '../../utils';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'lime' | 'violet';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', dot, children, ...props }, ref) => {
    const variants = {
      default: 'bg-pulso-border text-pulso-textSecondary',
      success: 'bg-pulso-success/20 text-pulso-success',
      warning: 'bg-pulso-warning/20 text-pulso-warning',
      error: 'bg-pulso-error/20 text-pulso-error',
      info: 'bg-pulso-info/20 text-pulso-info',
      lime: 'bg-pulso-lime/20 text-pulso-lime',
      violet: 'bg-pulso-violet/20 text-pulso-violet',
    };

    const sizes = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-3 py-1 text-xs',
    };

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full font-medium',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {dot && <span className={`w-1.5 h-1.5 rounded-full ${variant === 'default' ? 'bg-pulso-textMuted' : `bg-${variant === 'lime' ? 'pulso-lime' : variant === 'violet' ? 'pulso-violet' : variant}`}`} />}
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';