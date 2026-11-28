import { RouterProvider } from 'react-router';
import { router } from '@/app/router';
import { ThemeProvider } from '@/design/theme-provider';

export function App() {
   return (
      <ThemeProvider>
         <RouterProvider router={router} />
      </ThemeProvider>
   );
}
