import { createBrowserRouter, Navigate, Outlet, type RouteObject } from 'react-router';

// Placeholder elements; replaced by AppShell + StubPage in Task 5 and GalleryPage in Task 6.
const Placeholder = ({ name }: { name: string }) => <div>{name}</div>;

export const PRIMARY_PATHS = ['/today', '/radar', '/projects', '/library', '/jobs', '/settings'] as const;

export const routes: RouteObject[] = [
   {
      path: '/',
      element: <Outlet />,
      children: [
         { index: true, element: <Navigate to="/today" replace /> },
         ...PRIMARY_PATHS.map((path) => ({ path, element: <Placeholder name={path} /> })),
         { path: '/gallery/*', element: <Placeholder name="gallery" /> },
      ],
   },
];

export const router = createBrowserRouter(routes);
