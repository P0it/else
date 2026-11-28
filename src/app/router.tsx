import { createBrowserRouter, Navigate, Outlet, type RouteObject } from 'react-router';
import { AppShell } from '@/layouts/AppShell';
import { StubPage } from '@/features/stubs/StubPage';
import { NAV_ITEMS } from '@/app/nav';

function ShellLayout() {
   return (
      <AppShell>
         <Outlet />
      </AppShell>
   );
}

// Gallery element is swapped for GalleryPage in Task 6.
const GalleryPlaceholder = () => <StubPage title="갤러리" />;

export const routes: RouteObject[] = [
   {
      path: '/',
      element: <ShellLayout />,
      children: [
         { index: true, element: <Navigate to="/today" replace /> },
         ...NAV_ITEMS.map((n) => ({ path: n.to, element: <StubPage title={n.label} /> })),
         { path: '/gallery/*', element: <GalleryPlaceholder /> },
      ],
   },
];

export const router = createBrowserRouter(routes);
