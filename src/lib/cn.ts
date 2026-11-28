// Vendored from ln-dev7/circle (MIT) @ b0ba7dd — see src/ui/NOTICE.md
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
   return twMerge(clsx(inputs));
}
