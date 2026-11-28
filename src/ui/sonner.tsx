// Vendored from ln-dev7/circle (MIT) @ b0ba7dd — see src/ui/NOTICE.md
// Modified: next-themes replaced by reading html[data-theme] (else/ui ThemeProvider sets it).
import { Toaster as Sonner, type ToasterProps } from 'sonner';

function currentTheme(): ToasterProps['theme'] {
   if (typeof document === 'undefined') return 'dark';
   const t = document.documentElement.dataset.theme;
   return t === 'light' ? 'light' : 'dark';
}

const Toaster = ({ ...props }: ToasterProps) => {
   return (
      <Sonner
         theme={currentTheme()}
         className="toaster group"
         toastOptions={{
            classNames: {
               toast: 'group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg',
               description: 'group-[.toast]:text-muted-foreground',
               actionButton:
                  'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground font-medium',
               cancelButton:
                  'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground font-medium',
            },
         }}
         {...props}
      />
   );
};

export { Toaster };
