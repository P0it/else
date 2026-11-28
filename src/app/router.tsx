import { createBrowserRouter, Navigate, Outlet, type RouteObject } from 'react-router';
import { AppShell } from '@/layouts/AppShell';
import { StubPage } from '@/features/stubs/StubPage';
import { NAV_ITEMS } from '@/app/nav';
import { GalleryPage } from '@/features/gallery/GalleryPage';
import { RadarPage } from '@/features/radar/RadarPage';

const SCREENS: Record<string, React.ReactElement> = {
   '/radar': <RadarPage />,
};

function ShellLayout() {
   return (
      <AppShell>
         <Outlet />
      </AppShell>
   );
}

export const routes: RouteObject[] = [
   {
      path: '/',
      element: <ShellLayout />,
      children: [
         { index: true, element: <Navigate to="/today" replace /> },
         ...NAV_ITEMS.map((n) => ({ path: n.to, element: SCREENS[n.to] ?? <StubPage title={n.label} /> })),
         { path: '/gallery/*', element: <GalleryPage /> },
      ],
   },
];

export const router = createBrowserRouter(routes);
