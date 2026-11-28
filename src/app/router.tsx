import { createBrowserRouter, Navigate, Outlet, type RouteObject } from 'react-router';
import { AppShell } from '@/layouts/AppShell';
import { StubPage } from '@/features/stubs/StubPage';
import { NAV_ITEMS } from '@/app/nav';
import { GalleryPage } from '@/features/gallery/GalleryPage';
import { RadarPage } from '@/features/radar/RadarPage';
import { TodayPage } from '@/features/today/TodayPage';
import { ProjectsPage } from '@/features/projects/ProjectsPage';
import { ProjectWorkspace } from '@/features/project/ProjectWorkspace';
import { LibraryPage } from '@/features/library/LibraryPage';
import { JobsPage } from '@/features/jobs/JobsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

const SCREENS: Record<string, React.ReactElement> = {
   '/today': <TodayPage />,
   '/radar': <RadarPage />,
   '/projects': <ProjectsPage />,
   '/library': <LibraryPage />,
   '/jobs': <JobsPage />,
   '/settings': <SettingsPage />,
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
         { path: '/projects/:projectId', element: <ProjectWorkspace /> },
         { path: '/projects/:projectId/:stage', element: <ProjectWorkspace /> },
         { path: '/gallery/*', element: <GalleryPage /> },
      ],
   },
];

export const router = createBrowserRouter(routes);
