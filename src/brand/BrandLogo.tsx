import { cva, type VariantProps } from 'class-variance-authority';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

/**
 * else. wordmark. Live text (final outlined SVG pending approval — BRAND.md §2).
 * primary  = monochrome (period follows text color)
 * signature = period in brand periwinkle (dark) / accent (light), identical geometry.
 */
const logoVariants = cva(
   'inline-flex items-baseline select-none font-semibold leading-none tracking-logo text-text-primary',
   {
      variants: {
         size: {
            sm: 'text-logo-sm',
            md: 'text-logo-md',
            lg: 'text-logo-lg',
            xl: 'text-logo-xl',
         },
      },
      defaultVariants: { size: 'md' },
   }
);

export type BrandLogoProps = VariantProps<typeof logoVariants> & {
   variant?: 'primary' | 'signature';
   href?: string;
   className?: string;
   /** Gallery comparison only: override the latin font family. */
   fontFamily?: string;
};

export function BrandLogo({ variant = 'primary', size, href, className, fontFamily }: BrandLogoProps) {
   const tone = variant === 'signature' ? 'periwinkle' : 'mono';
   const style = fontFamily ? { fontFamily } : undefined;
   const inner = (
      <>
         else
         <span
            data-period
            data-tone={tone}
            className={cn(tone === 'periwinkle' && 'text-brand-periwinkle [html[data-theme=light]_&]:text-accent')}
         >
            .
         </span>
      </>
   );
   const classes = cn(logoVariants({ size }), className);
   if (href) {
      return (
         <Link
            to={href}
            aria-label="else. 홈"
            data-size={size ?? 'md'}
            data-variant={variant}
            className={cn(classes, 'rounded-control outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50')}
            style={style}
         >
            {inner}
         </Link>
      );
   }
   return (
      <span role="img" aria-label="else." data-size={size ?? 'md'} data-variant={variant} className={classes} style={style}>
         {inner}
      </span>
   );
}
