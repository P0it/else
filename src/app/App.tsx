import { RouterProvider } from 'react-router';
import { router } from '@/app/router';
import { ThemeProvider } from '@/design/theme-provider';
import { QueryProvider } from '@/app/query';

export function App() {
   return (
      <QueryProvider>
         <ThemeProvider>
            <RouterProvider router={router} />
         </ThemeProvider>
      </QueryProvider>
   );
}
